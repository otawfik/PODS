import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View, FlatList, StyleSheet, TouchableOpacity, ActivityIndicator,
  RefreshControl, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import MapView, { Marker } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { DiscoverStackParamList, Activity, Pod } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { getActivitiesForPods, getUniversityActivities, requestJoinActivity } from '../../services/activities';
import { getPublicPods, joinPod } from '../../services/pods';
import { getUserProfile } from '../../services/auth';
import { regionAround } from '../../services/location';
import { FONTS } from '../../constants/typography';
import { dayLabel, mastheadDate, timeParts } from '../../utils/dates';
import ActivityCard from '../../components/ActivityCard';
import { Text } from '../../components/Typography';
import { success, tap } from '../../utils/haptics';

type Props = { navigation: NativeStackNavigationProp<DiscoverStackParamList, 'DiscoverFeed'> };
type Filter = 'All' | 'My Pods' | 'Campus';
const FILTERS: Filter[] = ['All', 'My Pods', 'Campus'];

export default function DiscoverScreen({ navigation }: Props) {
  const { colors, isDark } = useTheme();
  const { userProfile, refreshProfile } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [joinedPodIds, setJoinedPodIds] = useState<string[]>([]);
  const [discoverPods, setDiscoverPods] = useState<Pod[]>([]);
  const [filter, setFilter] = useState<Filter>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joiningPodId, setJoiningPodId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      if (!userProfile) return;
      // Fetch fresh podsJoined so we don't rely on a stale cached profile.
      const freshProfile = await getUserProfile(userProfile.uid);
      const podIds = freshProfile?.podsJoined ?? userProfile.podsJoined;
      setJoinedPodIds(podIds);

      // Fetch independently — a failure in one won't block the other.
      const [podActivities, universityActivities] = await Promise.all([
        getActivitiesForPods(podIds).catch(() => [] as Activity[]),
        getUniversityActivities(userProfile.university).catch(() => [] as Activity[]),
      ]);
      // Merge, dedupe by id, and drop expired activities.
      const merged = new Map<string, Activity>();
      for (const a of [...podActivities, ...universityActivities]) merged.set(a.activityId, a);
      const now = new Date();
      const visible = [...merged.values()]
        .filter((a) => a.status === 'active' && new Date(a.expiresAt) > now)
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
      setActivities(visible);

      const podData = await getPublicPods().catch(() => [] as Pod[]);
      setDiscoverPods(podData.filter((p) => !podIds.includes(p.podId)).slice(0, 10));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userProfile]);

  // Reload whenever the screen comes back into view (e.g. after creating something).
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const handleRequestJoin = async (activityId: string) => {
    if (!userProfile) return;
    try {
      await requestJoinActivity(activityId, userProfile.uid);
      void success();
      await load();
    } catch (err: any) {
      Alert.alert('Could not join', err.message ?? 'Something went wrong');
    }
  };

  const handleJoinPod = async (podId: string) => {
    if (!userProfile) return;
    setJoiningPodId(podId);
    try {
      void tap();
      await joinPod(podId, userProfile.uid);
      void success();
      await refreshProfile();
      await load();
    } catch (err: any) {
      Alert.alert('Could not join pod', err.message ?? 'Something went wrong');
    } finally {
      setJoiningPodId(null);
    }
  };

  const s = makeStyles(colors);
  const uid = userProfile?.uid ?? '';

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  const filtered = activities.filter((a) =>
    filter === 'All' ? true : filter === 'My Pods' ? joinedPodIds.includes(a.podId) : a.visibility === 'university'
  );
  const [lead, ...rest] = filtered;
  const openActivity = (a: Activity) => navigation.navigate('ActivityDetail', { activityId: a.activityId });

  const renderLeadAction = (a: Activity) => {
    const isHost = a.hostId === uid;
    if (isHost) return <Text style={s.leadStatus}>You’re hosting</Text>;
    if (a.participants.includes(uid)) return <Text style={[s.leadStatus, { color: colors.success }]}>You’re going ✓</Text>;
    if (a.pendingRequests.includes(uid)) return <Text style={[s.leadStatus, { color: colors.warning }]}>Request pending</Text>;
    if (a.currentParticipants >= a.maxParticipants) return <Text style={s.leadStatus}>Full</Text>;
    return (
      <TouchableOpacity style={s.primaryBtn} onPress={() => handleRequestJoin(a.activityId)} accessibilityRole="button">
        <Text style={s.primaryBtnText}>Request to Join</Text>
      </TouchableOpacity>
    );
  };

  const Header = (
    <View>
      {lead ? (
        <TouchableOpacity style={s.lead} onPress={() => openActivity(lead)} activeOpacity={0.8}>
          <Text style={s.kicker}>
            {`${dayLabel(lead.startTime)} · ${timeParts(lead.startTime).time} ${timeParts(lead.startTime).period} · ${lead.category}`.toUpperCase()}
          </Text>
          <Text style={s.leadTitle}>{lead.title}</Text>
          <Text style={s.leadDek}>
            {lead.hostName} is hosting{lead.location ? ` at ${lead.location.name || lead.location.address}` : ''}.
            {' '}{lead.currentParticipants} of {lead.maxParticipants} spots taken.
          </Text>
          {lead.location && (
            <View style={s.leadMap} pointerEvents="none">
              <MapView
                style={StyleSheet.absoluteFill}
                initialRegion={regionAround(lead.location, 0.008)}
                scrollEnabled={false}
                zoomEnabled={false}
                rotateEnabled={false}
                pitchEnabled={false}
                toolbarEnabled={false}
                liteMode
                userInterfaceStyle={isDark ? 'dark' : 'light'}
              >
                <Marker coordinate={{ latitude: lead.location.latitude, longitude: lead.location.longitude }} pinColor={colors.primary} />
              </MapView>
            </View>
          )}
          <View style={s.leadFooter}>
            {renderLeadAction(lead)}
            <Text style={s.readMore}>Details →</Text>
          </View>
        </TouchableOpacity>
      ) : null}
      {rest.length > 0 && <Text style={s.sectionLabel}>ALSO ON THE CALENDAR</Text>}
    </View>
  );

  const Footer = (
    <View style={{ paddingBottom: 40 }}>
      {discoverPods.length > 0 && (
        <View style={s.shelf}>
          <View style={s.shelfHeader}>
            <Text style={s.sectionLabelInline}>PODS TO JOIN</Text>
            <TouchableOpacity onPress={() => navigation.navigate('PodDiscovery')} style={s.seeAllBtn} accessibilityRole="link">
              <Text style={s.seeAllText}>See all</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shelfScroll}>
            {discoverPods.map((pod) => (
              <View key={pod.podId} style={s.podCard}>
                <View style={[s.podCardRule, { backgroundColor: pod.bannerColor }]} />
                <Text style={s.podCardCategory}>{pod.category.toUpperCase()}</Text>
                <Text style={s.podCardName} numberOfLines={2}>{pod.name}</Text>
                <Text style={s.podCardMembers}>{pod.memberCount} members</Text>
                <TouchableOpacity
                  style={[s.podJoinBtn, joiningPodId === pod.podId && { opacity: 0.5 }]}
                  onPress={() => handleJoinPod(pod.podId)}
                  disabled={joiningPodId === pod.podId}
                >
                  {joiningPodId === pod.podId
                    ? <ActivityIndicator size="small" color={colors.primary} />
                    : <Text style={s.podJoinBtnText}>Join Pod</Text>}
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.masthead}>
        <View style={s.mastheadRow}>
          <Text style={s.mastheadTitle}>The Pods Daily</Text>
          <Text style={s.mastheadDate}>{mastheadDate()}</Text>
        </View>
        <View style={s.ruleThick} />
        <View style={s.ruleThin} />
        <View style={s.segment} accessibilityRole="tablist">
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f}
              style={[s.segmentBtn, filter === f && s.segmentBtnOn]}
              onPress={() => setFilter(f)}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === f }}
            >
              <Text style={[s.segmentText, filter === f && s.segmentTextOn]}>{f}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <FlatList
        data={rest}
        keyExtractor={(item) => item.activityId}
        renderItem={({ item }) => (
          <ActivityCard activity={item} currentUserId={uid}
            onPress={() => openActivity(item)}
            onRequestJoin={() => handleRequestJoin(item.activityId)} />
        )}
        ListHeaderComponent={Header}
        ListFooterComponent={Footer}
        ListEmptyComponent={
          lead ? undefined : (
            <View style={s.empty}>
              <Text style={s.emptyTitle}>Nothing on the calendar</Text>
              <Text style={s.emptyText}>
                {filter === 'All'
                  ? 'Join a pod below or post an activity from one of your pods.'
                  : filter === 'My Pods'
                    ? 'None of your pods have anything planned yet.'
                    : 'No campus-wide activities right now.'}
              </Text>
            </View>
          )
        }
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background },
  // Masthead
  masthead: { paddingHorizontal: 20, paddingTop: 8 },
  mastheadRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingBottom: 8 },
  mastheadTitle: { fontFamily: FONTS.display, fontSize: 30, fontWeight: '800', color: c.text },
  mastheadDate: { fontSize: 12, fontWeight: '700', color: c.subtext, letterSpacing: 0.5 },
  ruleThick: { height: 2, backgroundColor: c.text },
  ruleThin: { height: 1, backgroundColor: c.text, marginTop: 2 },
  segment: { flexDirection: 'row', backgroundColor: c.mutedSurface, borderRadius: 6, padding: 3, marginTop: 14, marginBottom: 6 },
  segmentBtn: { flex: 1, minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  segmentBtnOn: { backgroundColor: c.ink },
  segmentText: { fontSize: 14, fontWeight: '700', color: c.subtext },
  segmentTextOn: { color: c.onInk },
  // Lead story
  lead: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 18 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: c.primary },
  leadTitle: { fontFamily: FONTS.display, fontSize: 32, fontWeight: '800', color: c.text, lineHeight: 36, marginTop: 4, marginBottom: 6 },
  leadDek: { fontSize: 15, lineHeight: 22, color: c.subtext },
  leadMap: { height: 130, borderRadius: 6, overflow: 'hidden', marginTop: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  leadFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  leadStatus: { fontSize: 14, fontWeight: '700', color: c.subtext },
  readMore: { fontSize: 14, fontWeight: '700', color: c.primary },
  primaryBtn: { backgroundColor: c.primary, borderRadius: 6, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' },
  primaryBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 15 },
  // Sections
  sectionLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: c.subtext, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 8 },
  sectionLabelInline: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, color: c.subtext },
  // Pods shelf
  shelf: { paddingTop: 22, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  shelfHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginBottom: 12 },
  seeAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  seeAllText: { fontSize: 14, color: c.primary, fontWeight: '600' },
  shelfScroll: { paddingHorizontal: 20, gap: 12 },
  podCard: { width: 160, backgroundColor: c.card, borderRadius: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, padding: 12, overflow: 'hidden' },
  podCardRule: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  podCardCategory: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: c.primary, marginTop: 4 },
  podCardName: { fontFamily: FONTS.display, fontSize: 17, fontWeight: '600', color: c.text, marginTop: 2, minHeight: 44 },
  podCardMembers: { fontSize: 12, color: c.subtext, marginTop: 2, marginBottom: 10 },
  podJoinBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 4, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  podJoinBtnText: { color: c.primary, fontWeight: '700', fontSize: 13 },
  // Empty
  empty: { paddingTop: 40, paddingHorizontal: 32, alignItems: 'center' },
  emptyTitle: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '600', color: c.text, marginBottom: 8 },
  emptyText: { fontSize: 14, color: c.subtext, textAlign: 'center', lineHeight: 20 },
});
