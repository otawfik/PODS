import React, { useCallback, useEffect, useState } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Activity, User } from '../../types';
import { CategoryColors } from '../../constants/colors';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { getActivity, requestJoinActivity, leaveActivity, deleteActivity } from '../../services/activities';
import { getUserProfiles } from '../../services/auth';
import CategoryChip from '../../components/CategoryChip';
import AvatarInitials from '../../components/AvatarInitials';
import ActivityMap from '../../components/ActivityMap';
import ReportSheet, { ReportTarget } from '../../components/ReportSheet';
import { Text } from '../../components/Typography';
import { success, tap } from '../../utils/haptics';
import { sharePlan } from '../../utils/share';
import BackButton from '../../components/BackButton';
import FieldError from '../../components/FieldError';
import PressableScale from '../../components/PressableScale';
import RepeatSwitch from '../../components/RepeatSwitch';
import { FONTS } from '../../constants/typography';

type AnyStackWithActivityDetail = {
  ActivityDetail: { activityId: string };
  JoinRequests: { activityId: string; activityTitle: string };
  [key: string]: object | undefined;
};

type Props = {
  navigation: NativeStackNavigationProp<AnyStackWithActivityDetail, 'ActivityDetail'>;
  route: RouteProp<AnyStackWithActivityDetail, 'ActivityDetail'>;
};

export default function ActivityDetailScreen({ navigation, route }: Props) {
  const { activityId } = route.params;
  const { colors } = useTheme();
  const { userProfile } = useAuth();
  const [activity, setActivity] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [participantProfiles, setParticipantProfiles] = useState<Record<string, User>>({});
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const d = await getActivity(activityId);
      setActivity(d);
      // A link can point at an activity that was deleted, or that only its pod may see.
      setError(d ? null : 'This activity is over, or it’s not open to you. Some are only for one pod or one school.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not load this activity');
    } finally {
      setLoading(false);
    }
  }, [activityId]);
  // Reload whenever the screen comes back into view.
  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Resolve participant uids to real profile names (like PodDetailScreen does).
  // Keyed on the participant list itself, so a reload with the same people
  // doesn't refetch their profiles.
  const participantKey = activity?.participants.join('|');
  useEffect(() => {
    if (participantKey === undefined) return;
    const participants = participantKey ? participantKey.split('|') : [];
    let cancelled = false;
    // One query for all participants; on failure names fall back to "Member".
    getUserProfiles(participants)
      .then((profiles) => { if (!cancelled) setParticipantProfiles(profiles); })
      .catch((err: unknown) => console.warn('Could not load participant profiles', err));
    return () => { cancelled = true; };
  }, [participantKey]);

  const s = makeStyles(colors);
  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (error || !activity) {
    return (
      <View style={s.center}>
        <Text style={s.loadErrorText}>{error ?? 'This activity is no longer available.'}</Text>
        <TouchableOpacity onPress={() => { setLoading(true); load(); }} style={s.loadErrorBtn}>
          <Text style={[s.loadErrorBtnText, { color: colors.primary }]}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.loadErrorBtn}>
          <Text style={[s.loadErrorBtnText, { color: colors.subtext }]}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const uid = userProfile?.uid ?? '';
  const isHost = activity.hostId === uid;
  const isParticipant = activity.participants.includes(uid);
  const isPending = activity.pendingRequests.includes(uid);
  const isFull = activity.currentParticipants >= activity.maxParticipants;
  const isExpired = activity.status === 'expired' || new Date(activity.expiresAt) < new Date();
  const accentColor = CategoryColors[activity.category] ?? colors.primary;

  const handleAction = async () => {
    setActionLoading(true);
    try {
      if (isParticipant && !isHost) await leaveActivity(activityId, uid);
      else if (!isParticipant && !isPending) {
        void tap();
        await requestJoinActivity(activityId, uid);
        void success();
      }
      await load();
    } catch (err: any) { Alert.alert('Error', err.message); }
    finally { setActionLoading(false); }
  };

  const handleDelete = () => {
    Alert.alert('Delete Activity', `Delete "${activity.title}" and its chat? This cannot be undone.${activity.repeatsWeekly ? ' It won’t come back next week.' : ''}`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await deleteActivity(activityId, uid);
            navigation.goBack();
          } catch (err: any) {
            Alert.alert('Error', err.message);
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const renderActionButton = () => {
    if (isHost) return (
      <View style={s.hostActions}>
        <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.primary }]}
          onPress={() => navigation.navigate('JoinRequests', { activityId, activityTitle: activity.title })}>
          <Text style={s.actionBtnText}>Manage Requests ({activity.pendingRequests.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.actionBtn, s.deleteBtn]} onPress={handleDelete}>
          {actionLoading ? <ActivityIndicator color={colors.danger} /> : <Text style={s.deleteBtnText}>Delete Activity</Text>}
        </TouchableOpacity>
      </View>
    );
    if (isExpired) return <Text style={[s.statusText, { color: colors.subtext }]}>This activity has expired</Text>;
    if (isParticipant) return (
      <TouchableOpacity style={[s.actionBtn, s.deleteBtn]} onPress={handleAction}>
        {actionLoading ? <ActivityIndicator color={colors.danger} /> : <Text style={s.deleteBtnText}>Leave Activity</Text>}
      </TouchableOpacity>
    );
    if (isPending) return <Text style={[s.statusText, { color: colors.warning }]}>Request Pending…</Text>;
    if (isFull) return <Text style={[s.statusText, { color: colors.subtext }]}>Activity is Full</Text>;
    return (
      <TouchableOpacity style={[s.actionBtn, { backgroundColor: colors.primary }]} onPress={handleAction}>
        {actionLoading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.actionBtnText}>Request to Join</Text>}
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={[s.hero, { backgroundColor: colors.ink }]}>
        <BackButton style={s.backBtn} onPress={() => navigation.goBack()} color={colors.onInk} />
        {isExpired ? null : (
          <PressableScale
            style={s.shareBtn}
            accessibilityLabel="Share activity"
            onPress={() => {
              setShareError(undefined);
              sharePlan(activity).catch((err: unknown) =>
                setShareError(err instanceof Error ? err.message : 'Could not share this activity.'),
              );
            }}
          >
            <Ionicons name="share-outline" size={24} color={colors.onInk} />
          </PressableScale>
        )}
        <View style={s.heroContent}>
          <CategoryChip label={activity.category} selected small />
          <Text style={s.heroTitle}>{activity.title}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <FieldError message={shareError} />
        <View style={s.hostRow}>
          <AvatarInitials name={activity.hostName} size={44} backgroundColor={accentColor} person={participantProfiles[activity.hostId]} />
          <View style={s.hostInfo}>
            <Text style={s.hostName}>{activity.hostName}</Text>
            <Text style={s.hostLabel}>Activity Host</Text>
          </View>
        </View>

        <View style={s.infoGrid}>
          {[
            { label: 'Start Time', value: new Date(activity.startTime).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) },
            { label: 'Expires', value: new Date(activity.expiresAt).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) },
            { label: 'Spots', value: `${activity.currentParticipants} / ${activity.maxParticipants}` },
            { label: 'Visibility', value: activity.visibility === 'pod' ? 'Pod Members Only' : 'University-Wide' },
            ...(activity.repeatsWeekly ? [{ label: 'Repeats', value: 'Every week' }] : []),
          ].map((item) => (
            <View key={item.label} style={s.infoItem}>
              <Text style={s.infoLabel}>{item.label}</Text>
              <Text style={s.infoValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        {isHost && !isExpired ? (
          <RepeatSwitch
            activityId={activityId}
            value={!!activity.repeatsWeekly}
            onChange={(repeatsWeekly) => setActivity((a) => a && { ...a, repeatsWeekly })}
          />
        ) : null}

        {activity.location && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Location</Text>
            <ActivityMap location={activity.location} accentColor={accentColor} />
          </View>
        )}

        {activity.tags.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Tags</Text>
            <View style={s.tagsRow}>
              {activity.tags.map((tag) => (
                <View key={tag} style={s.tag}><Text style={s.tagText}>{tag}</Text></View>
              ))}
            </View>
          </View>
        )}

        <View style={s.section}>
          <Text style={s.sectionTitle}>Participants ({activity.currentParticipants})</Text>
          {activity.participants.map((pid) => {
            const profileName = participantProfiles[pid]?.displayName;
            const name = pid === uid
              ? `${userProfile?.displayName ?? 'You'} (You)`
              : profileName ?? 'Member';
            return (
              <View key={pid} style={s.participantRow}>
                <AvatarInitials name={name} size={32} person={participantProfiles[pid]} />
                <Text style={s.participantName}>{name}</Text>
                {pid === activity.hostId && <View style={s.hostBadge}><Text style={s.hostBadgeText}>Host</Text></View>}
              </View>
            );
          })}
        </View>

        <View style={s.actionContainer}>{renderActionButton()}</View>

        {!isHost && (
          <TouchableOpacity
            style={s.reportLink}
            onPress={() => setReportTarget({
              type: 'activity',
              id: activityId,
              summary: `${activity.title} · hosted by ${activity.hostName}`,
              author: { uid: activity.hostId, name: activity.hostName },
            })}
          >
            <Ionicons name="flag-outline" size={14} color={colors.subtext} />
            <Text style={s.reportLinkText}>Report this activity</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={() => navigation.goBack()}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background },
  loadErrorText: { fontSize: 15, color: c.subtext, textAlign: 'center', paddingHorizontal: 24, marginBottom: 8 },
  loadErrorBtn: { paddingHorizontal: 28, paddingVertical: 10 },
  loadErrorBtnText: { fontWeight: '700', fontSize: 15 },
  hero: { paddingBottom: 24, paddingTop: 8 },
  // marginLeft must be explicit: it outranks `margin` and BackButton sets -8.
  // alignSelf keeps it from stretching across the header, which centered the arrow.
  backBtn: { margin: 8, marginLeft: 8, alignSelf: 'flex-start' },
  shareBtn: { position: 'absolute', top: 16, right: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heroContent: { paddingHorizontal: 20, gap: 10 },
  heroTitle: { fontFamily: FONTS.display, fontSize: 30, fontWeight: '800', color: c.onInk, marginTop: 8, lineHeight: 36 },
  scroll: { padding: 20, paddingBottom: 40 },
  hostRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  hostInfo: { marginLeft: 12 },
  hostName: { fontSize: 16, fontWeight: '700', color: c.text },
  hostLabel: { fontSize: 13, color: c.subtext },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 24, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.border },
  infoItem: { width: '50%', paddingVertical: 12, paddingRight: 16 },
  infoLabel: { fontSize: 11, color: c.subtext, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoValue: { fontSize: 14, fontWeight: '600', color: c.text },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: c.subtext, marginBottom: 12 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  tag: { backgroundColor: c.mutedSurface, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, marginBottom: 8 },
  tagText: { color: c.text, fontSize: 13, fontWeight: '500' },
  participantRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  participantName: { fontSize: 14, color: c.text, marginLeft: 12, flex: 1 },
  hostBadge: { backgroundColor: c.primary, borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3 },
  hostBadgeText: { color: c.onPrimary, fontSize: 11, fontWeight: '600' },
  actionContainer: { paddingTop: 8, alignItems: 'center' },
  hostActions: { width: '100%', gap: 12 },
  actionBtn: { borderRadius: 6, paddingVertical: 15, paddingHorizontal: 40, alignItems: 'center', width: '100%' },
  actionBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
  deleteBtn: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: c.danger },
  deleteBtnText: { color: c.danger, fontWeight: '700', fontSize: 16 },
  statusText: { fontSize: 15, fontWeight: '600' },
  reportLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24, padding: 8 },
  reportLinkText: { fontSize: 13, color: c.subtext },
});
