import React, { useEffect, useState, useCallback } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ActivityIndicator, FlatList, Alert, Modal, ScrollView, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { PodsStackParamList, Pod, Activity, Message, User, PodCategory } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import {
  getPod, joinPod, leavePod, grantAdmin, removeAdmin, updatePod, deletePod, isPodMuted, setPodMute,
} from '../../services/pods';
import { podChatKey, setActiveChat } from '../../services/notifications';
import { getPodMemberEmails, getUserProfiles } from '../../services/auth';
import { getActivitiesForPod, requestJoinActivity } from '../../services/activities';
import { sendPodMessage, subscribeToPodMessages } from '../../services/chat';
import { POD_CATEGORIES } from '../../constants/categories';
import { PodBannerColors, PodBannerColorNames } from '../../constants/colors';
import CategoryChip from '../../components/CategoryChip';
import ActivityCard from '../../components/ActivityCard';
import AvatarInitials from '../../components/AvatarInitials';
import ReportSheet, { ReportTarget } from '../../components/ReportSheet';
import { blockUser } from '../../services/moderation';
import { Text, TextInput } from '../../components/Typography';
import { success, tap } from '../../utils/haptics';
import BackButton from '../../components/BackButton';
import ChatBackgroundPicker from '../../components/ChatBackgroundPicker';
import ChatPane from '../../components/ChatPane';
import PressableScale from '../../components/PressableScale';
import { useChatRoom } from '../../hooks/useChatRoom';
import { FONTS } from '../../constants/typography';

type Props = {
  navigation: NativeStackNavigationProp<PodsStackParamList, 'PodDetail'>;
  route: RouteProp<PodsStackParamList, 'PodDetail'>;
};

type Tab = 'Chat' | 'Activities' | 'Members' | 'Info';
/** The pod's page. Chat is its own full screen, one tap away. */
const TABS: Tab[] = ['Activities', 'Members', 'Info'];

export default function PodDetailScreen({ navigation, route }: Props) {
  const { podId } = route.params;
  const { colors } = useTheme();
  const { userProfile, refreshProfile } = useAuth();

  const [pod, setPod] = useState<Pod | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [tab, setTab] = useState<Tab>('Chat');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Members state
  const [memberProfiles, setMemberProfiles] = useState<Record<string, User>>({});
  const [memberEmails, setMemberEmails] = useState<Record<string, string>>({});
  const [selectedMember, setSelectedMember] = useState<User | null>(null);
  const [memberModalVisible, setMemberModalVisible] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);

  // Report / block
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [memberError, setMemberError] = useState<string | null>(null);
  // Bumped after a block so the chat reloads without the blocked user's messages.
  const [chatReloadKey, setChatReloadKey] = useState(0);

  // Edit pod state (admin)
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState<PodCategory>('Social');
  const [editBannerColor, setEditBannerColor] = useState(PodBannerColors[0]);
  const [savingEdit, setSavingEdit] = useState(false);

  const [backgroundOpen, setBackgroundOpen] = useState(false);

  // Mute state (this user's notifications for this pod)
  const [muted, setMuted] = useState(false);
  const [muteSaving, setMuteSaving] = useState(false);
  const [muteError, setMuteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    // The mute switch is secondary: if it can't be read, the pod still loads.
    isPodMuted(podId).then(setMuted).catch((err: unknown) => console.warn('Could not load mute', err));
    try {
      const [podData, activityData] = await Promise.all([
        getPod(podId),
        getActivitiesForPod(podId),
      ]);
      setPod(podData);
      setActivities(activityData);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load pod');
    } finally {
      setLoading(false);
    }
  }, [podId]);

  // Reload whenever the screen comes back into view (e.g. after creating something).
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const uid = userProfile?.uid ?? '';
  // Derived from loaded pod (null until loaded) — safe default false.
  const isMember = pod?.members.includes(uid) ?? false;
  const isAdmin = pod?.admins.includes(uid) ?? false;

  // Pod chat — members only. Non-members see the join prompt instead of other
  // people's messages (also enforced by security rules).
  const subscribe = useCallback(
    (onMessages: (m: Message[]) => void, onError: () => void) =>
      subscribeToPodMessages(podId, onMessages, onError),
    // chatReloadKey: a block hides that person's messages, so read the chat again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [podId, chatReloadKey],
  );
  const myName = userProfile?.displayName ?? '';
  const room = useChatRoom({
    subscribe: isMember ? subscribe : null,
    send: (id, text) => sendPodMessage(podId, uid, myName, text, id),
    me: { uid, name: myName },
  });

  // While the pod chat is on screen, its own pushes stay quiet.
  useFocusEffect(
    useCallback(() => {
      if (!isMember || tab !== 'Chat') return undefined;
      return setActiveChat(podChatKey(podId));
    }, [podId, isMember, tab])
  );

  // Fetch member profiles when pod data is available, and again when the
  // member list changes.
  const memberKey = pod?.members.join('|');
  const loadedPodId = pod?.podId;
  useEffect(() => {
    if (memberKey === undefined || !loadedPodId) return;
    const members = memberKey ? memberKey.split('|') : [];
    let cancelled = false;
    // One query for all members; on failure names fall back to "Member".
    getUserProfiles(members)
      .then((profiles) => { if (!cancelled) setMemberProfiles(profiles); })
      .catch((err: unknown) => console.warn('Could not load member profiles', err));
    // Emails are only shared between members of the same pod.
    if (members.includes(uid)) {
      getPodMemberEmails(loadedPodId)
        .then((emails) => { if (!cancelled) setMemberEmails(emails); })
        .catch((err: unknown) => console.warn('Could not load member emails', err));
    }
    return () => { cancelled = true; };
  }, [memberKey, loadedPodId, uid]);

  const s = makeStyles(colors);

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  if (error || !pod) {
    return (
      <View style={s.center}>
        <Text style={s.errorText}>{error ?? 'Pod not found'}</Text>
        <TouchableOpacity onPress={load} style={s.retryBtn}>
          <Text style={s.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleJoin = async () => {
    try { void tap(); await joinPod(podId, uid); void success(); await refreshProfile(); await load(); }
    catch (err: any) { Alert.alert('Error', err.message); }
  };

  const handleLeave = () => Alert.alert('Leave Pod', `Leave ${pod?.name ?? 'this pod'}?`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Leave', style: 'destructive', onPress: async () => {
      try { await leavePod(podId, uid); await refreshProfile(); navigation.goBack(); }
      catch (err: any) { Alert.alert('Error', err.message); }
    }},
  ]);

  const openEditModal = () => {
    if (!pod) return;
    setEditName(pod.name);
    setEditDescription(pod.description);
    setEditCategory(pod.category);
    setEditBannerColor(pod.bannerColor);
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editName.trim()) return Alert.alert('Error', 'Pod name cannot be empty');
    setSavingEdit(true);
    try {
      await updatePod(podId, uid, {
        name: editName.trim(),
        description: editDescription.trim(),
        category: editCategory,
        bannerColor: editBannerColor,
      });
      setEditModalVisible(false);
      await load();
    } catch (err: any) {
      Alert.alert('Error', err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePod = () => Alert.alert(
    'Delete Pod',
    `Delete "${pod?.name ?? 'this pod'}" and all its activities and chats? This cannot be undone.`,
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await deletePod(podId, uid);
          await refreshProfile();
          navigation.goBack();
        } catch (err: any) {
          Alert.alert('Error', err.message);
        }
      }},
    ]
  );

  const handleToggleMute = async (next: boolean) => {
    setMuteError(null);
    setMuteSaving(true);
    setMuted(next); // optimistic; rolled back below if the server refuses
    try {
      await setPodMute(podId, next);
    } catch (err: unknown) {
      setMuted(!next);
      setMuteError(err instanceof Error ? err.message : 'Could not change notifications');
    } finally {
      setMuteSaving(false);
    }
  };

  const handleRequestJoin = async (activityId: string) => {
    try { await requestJoinActivity(activityId, uid); void success(); await load(); }
    catch (err: any) { Alert.alert('Error', err.message); }
  };

  const handleMemberTap = (memberId: string) => {
    const profile = memberProfiles[memberId];
    if (profile) {
      setMemberError(null);
      setSelectedMember(profile);
      setMemberModalVisible(true);
    }
  };

  const reportMessage = (m: Message) =>
    setReportTarget({
      type: 'message',
      id: m.messageId,
      summary: `${m.senderName}: ${m.message}`,
      author: { uid: m.senderId, name: m.senderName },
    });

  const handleBlock = (member: User) => Alert.alert(
    `Block ${member.displayName}?`,
    "You won't see each other's messages or campus activities, and they can't join yours. They are not told. You both stay in this pod.",
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Block', style: 'destructive', onPress: async () => {
        setBlocking(true);
        setMemberError(null);
        try {
          await blockUser(member.uid);
          setMemberModalVisible(false);
          setChatReloadKey((k) => k + 1);
        } catch (err: unknown) {
          setMemberError(err instanceof Error && err.message ? err.message : 'Could not block this user. Try again.');
        } finally {
          setBlocking(false);
        }
      }},
    ]
  );

  const handleGrantAdmin = async (memberId: string) => {
    setAdminLoading(true);
    try {
      await grantAdmin(podId, memberId);
      await load();
      Alert.alert('Success', `${memberProfiles[memberId]?.displayName ?? 'Member'} is now an admin.`);
      setMemberModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to grant admin');
    } finally {
      setAdminLoading(false);
    }
  };

  const handleRemoveAdmin = async (memberId: string) => {
    setAdminLoading(true);
    try {
      await removeAdmin(podId, memberId);
      await load();
      Alert.alert('Success', `${memberProfiles[memberId]?.displayName ?? 'Member'} is no longer an admin.`);
      setMemberModalVisible(false);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to remove admin');
    } finally {
      setAdminLoading(false);
    }
  };

  // The chat is for members; everyone else lands on the pod's page.
  const inChat = isMember && tab === 'Chat';
  const page: Tab = tab === 'Chat' && !isMember ? 'Activities' : tab;
  const memberLabel = `${pod.memberCount} member${pod.memberCount === 1 ? '' : 's'}`;

  const renderContent = () => {
    if (page === 'Activities') {
      return (
        <FlatList
          data={activities}
          keyExtractor={(a) => a.activityId}
          renderItem={({ item }) => (
            <ActivityCard activity={item} currentUserId={uid}
              onPress={() => navigation.navigate('ActivityDetail', { activityId: item.activityId })}
              onRequestJoin={() => handleRequestJoin(item.activityId)} />
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <Text style={s.emptyIcon}>📅</Text>
              <Text style={s.emptyTitle}>No activities yet</Text>
              <Text style={s.emptyText}>Be the first to create one!</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
        />
      );
    }

    if (page === 'Members') {
      return (
        <FlatList
          data={pod.members}
          keyExtractor={(m) => m}
          renderItem={({ item: memberId }) => {
            const profile = memberProfiles[memberId];
            const name = profile?.displayName ?? (memberId === uid ? userProfile?.displayName ?? 'You' : 'Loading...');
            const isMe = memberId === uid;
            return (
              <TouchableOpacity style={s.memberRow} onPress={() => handleMemberTap(memberId)} activeOpacity={0.6}>
                <AvatarInitials name={name} size={40} />
                <View style={s.memberInfo}>
                  <Text style={s.memberName}>{name}{isMe ? ' (You)' : ''}</Text>
                  {pod.admins.includes(memberId) && <Text style={s.adminBadge}>Admin</Text>}
                  {profile?.university ? <Text style={s.memberUniversity}>{profile.university}</Text> : null}
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={s.memberList}
          showsVerticalScrollIndicator={false}
        />
      );
    }

    // Info tab
    return (
      <ScrollView contentContainerStyle={s.infoTab} showsVerticalScrollIndicator={false}>
        {[
          { label: 'Category', value: pod.category },
          { label: 'Members', value: `${pod.memberCount}` },
          { label: 'Visibility', value: pod.visibility === 'public' ? 'Public' : 'Private' },
          { label: 'Created', value: new Date(pod.createdAt).toLocaleDateString() },
        ].map((item) => (
          <View key={item.label} style={s.infoRow}>
            <Text style={s.infoLabel}>{item.label}</Text>
            <Text style={s.infoValue}>{item.value}</Text>
          </View>
        ))}
        {isMember && pod.inviteCode ? (
          <View style={s.inviteCodeBox}>
            <View>
              <Text style={s.inviteCodeLabel}>Invite Code</Text>
              <Text style={s.inviteCodeHint}>Share it to let others join</Text>
            </View>
            <Text style={[s.inviteCodeValue, { color: colors.primary }]}>{pod.inviteCode}</Text>
          </View>
        ) : null}
        {isMember && (
          <View style={s.muteBox}>
            <View style={s.muteRow}>
              <View style={s.muteText}>
                <Text style={s.muteLabel}>Mute notifications</Text>
                <Text style={s.muteHint}>
                  No pushes for new activities or pod chat. Join requests and activities you joined still notify you.
                </Text>
              </View>
              <Switch
                value={muted}
                onValueChange={handleToggleMute}
                disabled={muteSaving}
                trackColor={{ true: colors.primary, false: colors.border }}
                accessibilityLabel="Mute notifications for this pod"
              />
            </View>
            {muteError ? <Text style={s.muteError}>{muteError}</Text> : null}
          </View>
        )}
        {isMember && (
          <TouchableOpacity accessibilityRole="button" style={s.settingRow} onPress={() => setBackgroundOpen(true)}>
            <Ionicons name="color-palette-outline" size={20} color={colors.primary} />
            <Text style={s.settingText}>Chat background</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.subtext} />
          </TouchableOpacity>
        )}
        <Text style={s.infoDescription}>{pod.description}</Text>
        {isMember && (
          <TouchableOpacity style={s.leaveBtn} onPress={handleLeave}>
            <Text style={s.leaveBtnText}>Leave Pod</Text>
          </TouchableOpacity>
        )}
        {isAdmin && (
          <>
            <TouchableOpacity style={s.editPodBtn} onPress={openEditModal}>
              <Text style={s.editPodBtnText}>Edit Pod</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.deletePodBtn} onPress={handleDeletePod}>
              <Text style={s.deletePodBtnText}>Delete Pod</Text>
            </TouchableOpacity>
          </>
        )}
        <TouchableOpacity
          style={s.reportLink}
          onPress={() => setReportTarget({ type: 'pod', id: podId, summary: pod.name })}
        >
          <Ionicons name="flag-outline" size={14} color={colors.subtext} />
          <Text style={s.reportLinkText}>Report this pod</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {inChat ? (
        <>
          <View style={s.bar}>
            <BackButton onPress={() => navigation.goBack()} style={s.barBack} />
            <PressableScale
              style={s.barTitle}
              onPress={() => setTab('Info')}
              accessibilityLabel={`${pod.name}, pod info`}
            >
              <View style={[s.barAvatar, { backgroundColor: pod.bannerColor }]}>
                <Text style={s.barLetter}>{pod.name[0]}</Text>
              </View>
              <View style={s.podInfo}>
                <Text style={s.barName} numberOfLines={1}>{pod.name}</Text>
                <Text style={s.barMeta}>{memberLabel}</Text>
              </View>
            </PressableScale>
            <PressableScale style={s.barBtn} onPress={() => setTab('Activities')} accessibilityLabel="Activities">
              <Ionicons name="calendar-outline" size={23} color={colors.text} />
            </PressableScale>
            <PressableScale style={s.barBtn} onPress={() => setTab('Info')} accessibilityLabel="Pod info">
              <Ionicons name="information-circle-outline" size={25} color={colors.text} />
            </PressableScale>
          </View>
          <ChatPane
            room={room}
            roomKey={podChatKey(podId)}
            uid={uid}
            placeholder="Message the pod"
            emptyText="No messages yet. Say hi to your pod!"
            onReport={reportMessage}
          />
        </>
      ) : (
        <>
          <View style={[s.banner, { backgroundColor: pod.bannerColor }]}>
            <BackButton
              style={s.backBtn}
              onPress={() => (isMember ? setTab('Chat') : navigation.goBack())}
              color={colors.white}
            />
            <View style={s.bannerContent}>
              <Text style={s.bannerLetter}>{pod.name[0]}</Text>
            </View>
          </View>

          <View style={s.podHeader}>
            <View style={s.podInfo}>
              <Text style={s.podName}>{pod.name}</Text>
              <Text style={s.podMeta}>{memberLabel} · {pod.category}</Text>
            </View>
            <TouchableOpacity style={s.joinBtn} onPress={isMember ? () => setTab('Chat') : handleJoin}>
              <Text style={s.joinBtnText}>{isMember ? 'Chat' : 'Join'}</Text>
            </TouchableOpacity>
          </View>

          <View style={s.tabs}>
            {TABS.map((t) => (
              <TouchableOpacity
                key={t}
                accessibilityRole="tab"
                accessibilityState={{ selected: page === t }}
                style={[s.tab, page === t && s.tabActive]}
                onPress={() => setTab(t)}
              >
                <Text style={[s.tabText, page === t && s.tabTextActive]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ flex: 1 }}>{renderContent()}</View>
        </>
      )}

      {isMember && page === 'Activities' && (
        <TouchableOpacity accessibilityRole="button" style={s.fab} onPress={() => navigation.navigate('CreateActivity', { podId })} accessibilityLabel="New activity">
          <Ionicons name="add" size={28} color={colors.onPrimary} />
        </TouchableOpacity>
      )}

      {/* Member Profile Modal */}
      <Modal
        visible={memberModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setMemberModalVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { backgroundColor: colors.card }]}>
            <View style={s.modalHeader}>
              <Text style={[s.modalTitle, { color: colors.text }]}>Member Profile</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => setMemberModalVisible(false)} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>

            {selectedMember && (
              <View style={s.profileSection}>
                <AvatarInitials name={selectedMember.displayName} size={72} />
                <Text style={[s.profileName, { color: colors.text }]}>{selectedMember.displayName}</Text>
                {memberEmails[selectedMember.uid] ? (
                  <Text style={[s.profileEmail, { color: colors.subtext }]}>{memberEmails[selectedMember.uid]}</Text>
                ) : null}
                {selectedMember.university ? (
                  <Text style={[s.profileUniversity, { color: colors.primary }]}>{selectedMember.university}</Text>
                ) : null}

                <View style={s.profileStats}>
                  <View style={s.statItem}>
                    <Text style={[s.statNumber, { color: colors.text }]}>{selectedMember.podsJoined?.length ?? 0}</Text>
                    <Text style={[s.statLabel, { color: colors.subtext }]}>Pods</Text>
                  </View>
                  <View style={s.statItem}>
                    <Text style={[s.statNumber, { color: colors.text }]}>{selectedMember.postsCount ?? 0}</Text>
                    <Text style={[s.statLabel, { color: colors.subtext }]}>Posts</Text>
                  </View>
                  <View style={s.statItem}>
                    <Text style={[s.statNumber, { color: colors.text }]}>{selectedMember.commendations ?? 0}</Text>
                    <Text style={[s.statLabel, { color: colors.subtext }]}>Kudos</Text>
                  </View>
                </View>

                {selectedMember.bio ? (
                  <Text style={[s.profileBio, { color: colors.text }]}>{selectedMember.bio}</Text>
                ) : null}

                <Text style={[s.profileJoinDate, { color: colors.subtext }]}>
                  Joined {new Date(selectedMember.joinDate).toLocaleDateString()}
                </Text>

                {/* Admin actions — only show if current user is admin AND the selected member is not themselves */}
                {isAdmin && selectedMember.uid !== uid && (
                  <View style={s.adminActions}>
                    {pod.admins.includes(selectedMember.uid) ? (
                      <TouchableOpacity
                        style={[s.adminActionBtn, { borderColor: colors.danger }]}
                        onPress={() => Alert.alert(
                          'Remove Admin',
                          `Remove admin privileges from ${selectedMember.displayName}?`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Remove', style: 'destructive', onPress: () => handleRemoveAdmin(selectedMember.uid) },
                          ]
                        )}
                        disabled={adminLoading}
                      >
                        {adminLoading ? (
                          <ActivityIndicator size="small" color={colors.danger} />
                        ) : (
                          <Text style={[s.adminActionText, { color: colors.danger }]}>Remove Admin</Text>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={[s.adminActionBtn, { borderColor: colors.primary }]}
                        onPress={() => Alert.alert(
                          'Grant Admin',
                          `Make ${selectedMember.displayName} an admin of this pod?`,
                          [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Grant Admin', onPress: () => handleGrantAdmin(selectedMember.uid) },
                          ]
                        )}
                        disabled={adminLoading}
                      >
                        {adminLoading ? (
                          <ActivityIndicator size="small" color={colors.primary} />
                        ) : (
                          <Text style={[s.adminActionText, { color: colors.primary }]}>Grant Admin</Text>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                {/* Safety actions: anyone, on anyone but themselves */}
                {selectedMember.uid !== uid && (
                  <View style={s.safetyActions}>
                    {memberError ? <Text style={s.memberError}>{memberError}</Text> : null}
                    <TouchableOpacity
                      style={s.safetyBtn}
                      onPress={() => {
                        const target: ReportTarget = {
                          type: 'user',
                          id: selectedMember.uid,
                          summary: selectedMember.displayName,
                        };
                        setMemberModalVisible(false);
                        // iOS can drop a modal that opens while another is still closing.
                        setTimeout(() => setReportTarget(target), 400);
                      }}
                    >
                      <Ionicons name="flag-outline" size={16} color={colors.danger} />
                      <Text style={[s.safetyBtnText, { color: colors.danger }]}>Report</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={s.safetyBtn} onPress={() => handleBlock(selectedMember)} disabled={blocking}>
                      {blocking ? (
                        <ActivityIndicator size="small" color={colors.danger} />
                      ) : (
                        <>
                          <Ionicons name="ban-outline" size={16} color={colors.danger} />
                          <Text style={[s.safetyBtnText, { color: colors.danger }]}>Block</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )}
          </View>
        </View>
      </Modal>
      <ChatBackgroundPicker
        visible={backgroundOpen}
        onClose={() => setBackgroundOpen(false)}
        room={{ key: podChatKey(podId), name: pod.name }}
      />
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={() => setChatReloadKey((k) => k + 1)}
      />
      {/* Edit Pod Modal (admin) */}
      <Modal
        visible={editModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={s.modalOverlay}>
          <View style={[s.modalContent, { backgroundColor: colors.card }]}>
            <View style={s.modalHeader}>
              <Text style={[s.modalTitle, { color: colors.text }]}>Edit Pod</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => setEditModalVisible(false)} accessibilityLabel="Close">
                <Ionicons name="close" size={24} color={colors.subtext} />
              </TouchableOpacity>
            </View>
            <View style={s.editForm}>
              <Text style={s.editLabel}>Pod Name</Text>
              <TextInput
                style={[s.editInput, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.inputBackground }]}
                value={editName}
                onChangeText={setEditName}
                maxLength={50}
                placeholderTextColor={colors.subtext}
              />
              <Text style={s.editLabel}>Description</Text>
              <TextInput
                style={[s.editInput, s.editTextarea, { color: colors.text, borderColor: colors.inputBorder, backgroundColor: colors.inputBackground }]}
                value={editDescription}
                onChangeText={setEditDescription}
                multiline
                numberOfLines={3}
                maxLength={200}
                placeholderTextColor={colors.subtext}
              />
              <Text style={s.editLabel}>Category</Text>
              <View style={s.editChipsRow}>
                {POD_CATEGORIES.map((cat) => (
                  <CategoryChip key={cat} label={cat} selected={editCategory === cat} onPress={() => setEditCategory(cat)} small />
                ))}
              </View>
              <Text style={s.editLabel}>Banner Color</Text>
              <View style={s.editColorRow}>
                {PodBannerColors.map((color) => (
                  <TouchableOpacity
                    key={color}
                    style={[s.editColorSwatch, { backgroundColor: color }, editBannerColor === color && s.editColorSwatchSelected]}
                    accessibilityRole="button"
                    accessibilityLabel={`${PodBannerColorNames[color] ?? 'Custom'} banner`}
                    accessibilityState={{ selected: editBannerColor === color }}
                    onPress={() => setEditBannerColor(color)}
                  >
                    {editBannerColor === color && <Ionicons name="checkmark" size={16} color={colors.white} />}
                  </TouchableOpacity>
                ))}
              </View>
              <TouchableOpacity style={s.editSaveBtn} onPress={handleSaveEdit} disabled={savingEdit}>
                {savingEdit
                  ? <ActivityIndicator size="small" color={colors.onPrimary} />
                  : <Text style={s.editSaveBtnText}>Save Changes</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: c.background },
  errorText: { fontSize: 15, color: c.subtext, textAlign: 'center', marginBottom: 16 },
  retryBtn: { backgroundColor: c.primary, borderRadius: 6, paddingHorizontal: 28, paddingVertical: 12 },
  retryBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 15 },
  banner: { height: 140, justifyContent: 'space-between' },
  // marginLeft must be explicit: it outranks `margin` and BackButton sets -8.
  // alignSelf keeps it from stretching across the header, which centered the arrow.
  backBtn: { margin: 8, marginLeft: 8, alignSelf: 'flex-start' },
  bannerContent: { paddingHorizontal: 20, paddingBottom: 16 },
  bannerLetter: { fontFamily: FONTS.display, fontSize: 40, fontWeight: '900', color: 'rgba(255,255,255,0.5)' },
  podHeader: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  podInfo: { flex: 1 },
  podName: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '800', color: c.text },
  podMeta: { fontSize: 14, color: c.subtext, marginTop: 3 },
  joinBtn: { backgroundColor: c.primary, borderRadius: 6, paddingHorizontal: 20, paddingVertical: 10 },
  joinBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 15 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.border },
  tab: { flex: 1, paddingVertical: 13, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2.5, borderBottomColor: c.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: c.subtext },
  tabTextActive: { color: c.primary },
  // Chat header
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, backgroundColor: c.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  barBack: { marginLeft: 0 },
  barTitle: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  barAvatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  barLetter: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '800', color: c.white },
  barName: { fontFamily: FONTS.display, fontSize: 17, fontWeight: '700', color: c.text },
  barMeta: { fontSize: 12, color: c.subtext, marginTop: 1 },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  // Activities
  empty: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyIcon: { fontSize: 40, marginBottom: 12 },
  emptyTitle: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '700', color: c.text, marginBottom: 6 },
  emptyText: { fontSize: 14, color: c.subtext },
  // Members
  memberRow: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: c.border },
  memberInfo: { marginLeft: 14, flex: 1 },
  memberName: { fontSize: 15, fontWeight: '600', color: c.text },
  adminBadge: { fontSize: 12, color: c.primary, fontWeight: '500', marginTop: 2 },
  memberUniversity: { fontSize: 12, color: c.subtext, marginTop: 2 },
  memberList: { paddingHorizontal: 4 },
  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: 40, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: c.border },
  modalTitle: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '700' },
  // Profile section inside modal
  profileSection: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20 },
  profileName: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '800', marginTop: 14 },
  profileEmail: { fontSize: 14, marginTop: 4 },
  profileUniversity: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  profileStats: { flexDirection: 'row', marginTop: 20, gap: 32 },
  statItem: { alignItems: 'center' },
  statNumber: { fontFamily: FONTS.display, fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 12, marginTop: 2 },
  profileBio: { fontSize: 14, textAlign: 'center', marginTop: 16, lineHeight: 20, paddingHorizontal: 12 },
  profileJoinDate: { fontSize: 12, marginTop: 12 },
  adminActions: { marginTop: 24, width: '100%', paddingHorizontal: 12 },
  adminActionBtn: { borderWidth: 1.5, borderRadius: 6, paddingVertical: 14, alignItems: 'center' },
  adminActionText: { fontWeight: '600', fontSize: 15 },
  safetyActions: { marginTop: 20, width: '100%', paddingHorizontal: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  safetyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1.5, borderColor: c.border },
  safetyBtnText: { fontWeight: '600', fontSize: 14 },
  memberError: { width: '100%', textAlign: 'center', color: c.danger, fontSize: 13 },
  reportLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 24, padding: 8 },
  reportLinkText: { fontSize: 13, color: c.subtext },
  // Info
  infoTab: { padding: 20 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: c.border },
  infoLabel: { fontSize: 14, color: c.subtext },
  infoValue: { fontSize: 14, fontWeight: '600', color: c.text },
  infoDescription: { marginTop: 20, fontSize: 15, color: c.text, lineHeight: 22 },
  inviteCodeBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, backgroundColor: c.primaryGlow, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 14 },
  inviteCodeLabel: { fontSize: 13, fontWeight: '700', color: c.text },
  inviteCodeHint: { fontSize: 12, color: c.subtext, marginTop: 2 },
  inviteCodeValue: { fontSize: 22, fontWeight: '800', letterSpacing: 3 },
  muteBox: { marginTop: 16, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14 },
  muteRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  muteText: { flex: 1 },
  muteLabel: { fontSize: 14, fontWeight: '700', color: c.text },
  muteHint: { fontSize: 12, color: c.subtext, marginTop: 2, lineHeight: 17 },
  muteError: { fontSize: 12, color: c.danger, marginTop: 8 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, marginTop: 12, borderWidth: 1, borderColor: c.border, borderRadius: 12, paddingHorizontal: 16 },
  settingText: { flex: 1, fontSize: 14, fontWeight: '700', color: c.text },
  leaveBtn: { marginTop: 32, borderWidth: 1.5, borderColor: c.danger, borderRadius: 6, paddingVertical: 14, alignItems: 'center' },
  leaveBtnText: { color: c.danger, fontWeight: '600', fontSize: 15 },
  editPodBtn: { marginTop: 12, borderWidth: 1.5, borderColor: c.primary, borderRadius: 6, paddingVertical: 14, alignItems: 'center' },
  editPodBtnText: { color: c.primary, fontWeight: '600', fontSize: 15 },
  deletePodBtn: { marginTop: 12, borderRadius: 6, paddingVertical: 14, alignItems: 'center', backgroundColor: c.danger },
  deletePodBtnText: { color: c.onStatus, fontWeight: '700', fontSize: 15 },
  // Edit pod modal
  editForm: { padding: 20, paddingBottom: 32 },
  editLabel: { fontSize: 13, fontWeight: '700', color: c.text, marginBottom: 8, marginTop: 14 },
  editInput: { borderRadius: 6, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, borderWidth: 1.5 },
  editTextarea: { height: 80, textAlignVertical: 'top' },
  editChipsRow: { flexDirection: 'row', flexWrap: 'wrap' },
  editColorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  editColorSwatch: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  editColorSwatchSelected: { borderWidth: 3, borderColor: c.white, shadowColor: c.black, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  editSaveBtn: { marginTop: 24, backgroundColor: c.primary, borderRadius: 6, paddingVertical: 15, alignItems: 'center' },
  editSaveBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
  fab: { position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center', shadowColor: c.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },
});