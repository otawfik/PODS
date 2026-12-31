import React, { useCallback, useEffect, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { MessagesStackParamList, Message } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { reactToMessage, sendMessage, subscribeToMessages } from '../../services/chat';
import { getActivity } from '../../services/activities';
import { activityChatKey, setActiveChat } from '../../services/notifications';
import { countdown } from '../../utils/dates';
import ReportSheet, { ReportTarget } from '../../components/ReportSheet';
import ChatBackgroundPicker from '../../components/ChatBackgroundPicker';
import PressableScale from '../../components/PressableScale';
import ChatPane from '../../components/ChatPane';
import { useChatRoom } from '../../hooks/useChatRoom';
import { Text } from '../../components/Typography';
import BackButton from '../../components/BackButton';
import { FONTS } from '../../constants/typography';

type Props = {
  navigation: NativeStackNavigationProp<MessagesStackParamList, 'Chat'>;
  route: RouteProp<MessagesStackParamList, 'Chat'>;
};

export default function ChatScreen({ navigation, route }: Props) {
  const { activityId, activityTitle: titleParam, expiresAt: expiresAtParam } = route.params;
  const { colors } = useTheme();
  const { userProfile } = useAuth();
  // Opened from the Messages list, the title and expiry come with the route.
  // Opened from a notification or link, only the id does, so load the rest.
  const [loaded, setLoaded] = useState<{ id: string; title: string; expiresAt: string } | null>(null);
  const [loadFailure, setLoadFailure] = useState<{ id: string; message: string } | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const needsLoad = !titleParam || !expiresAtParam;
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  // Bumped after a block so the chat reloads without the blocked user's messages.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!needsLoad) return;
    let cancelled = false;
    getActivity(activityId)
      .then((activity) => {
        if (cancelled) return;
        if (!activity) {
          setLoadFailure({ id: activityId, message: 'This chat is no longer available.' });
        } else {
          setLoaded({ id: activityId, title: activity.title, expiresAt: activity.expiresAt });
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : 'Could not load this chat';
        setLoadFailure({ id: activityId, message });
      });
    return () => {
      cancelled = true;
    };
  }, [needsLoad, activityId, loadAttempt]);

  const retryLoad = () => {
    setLoadFailure(null);
    setLoadAttempt((n) => n + 1);
  };
  const loadError = loadFailure?.id === activityId ? loadFailure.message : null;

  const details = !needsLoad
    ? { title: titleParam, expiresAt: expiresAtParam }
    : loaded?.id === activityId
      ? loaded
      : null;
  const activityTitle = details?.title ?? '';
  const expiresAt = details?.expiresAt ?? null;
  const isExpired = expiresAt ? new Date(expiresAt) <= new Date() : false;

  // Re-render every 30 s so the countdown (and the expired lock) stay current.
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(timer);
  }, []);
  const timeLeft = expiresAt ? countdown(expiresAt) : '';

  // While this chat is on screen, its own pushes stay quiet.
  useFocusEffect(useCallback(() => setActiveChat(activityChatKey(activityId)), [activityId]));

  const subscribe = useCallback(
    (onMessages: (m: Message[]) => void, onError: () => void) =>
      subscribeToMessages(activityId, onMessages, onError),
    // reloadKey: a block hides that person's messages, so read the chat again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activityId, reloadKey],
  );
  const uid = userProfile?.uid ?? '';
  const name = userProfile?.displayName ?? '';
  const room = useChatRoom({
    subscribe,
    send: (id, text, gif) => sendMessage(activityId, uid, name, text, id, gif),
    react: reactToMessage,
    me: { uid, name },
  });

  const reportMessage = (m: Message) =>
    setReportTarget({
      type: 'message',
      id: m.messageId,
      summary: `${m.senderName}: ${m.message}`,
      author: { uid: m.senderId, name: m.senderName },
    });

  const s = makeStyles(colors);

  if (!details) {
    return (
      <SafeAreaView style={s.container} edges={['top']}>
        <View style={s.header}>
          <BackButton onPress={() => navigation.goBack()} style={s.backBtn} />
        </View>
        <View style={s.loadState}>
          {loadError ? (
            <>
              <Text style={s.loadErrorText}>{loadError}</Text>
              <TouchableOpacity onPress={retryLoad} style={s.retryBtn}>
                <Text style={s.retryBtnText}>Retry</Text>
              </TouchableOpacity>
            </>
          ) : (
            <ActivityIndicator size="large" color={colors.primary} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <BackButton onPress={() => navigation.goBack()} style={s.backBtn} />
        <View style={[s.headerAvatar, { backgroundColor: colors.ink }]}>
          <Text style={s.headerAvatarText}>{activityTitle.trim().charAt(0).toUpperCase() || '#'}</Text>
        </View>
        <View style={s.headerInfo}>
          <Text style={s.headerTitle} numberOfLines={1}>{activityTitle}</Text>
          <Text style={[s.headerCountdown, { color: isExpired ? colors.danger : colors.subtext }]} numberOfLines={1}>
            {isExpired ? 'Chat locked' : `Temporary chat · ${timeLeft} remaining`}
          </Text>
        </View>
        <PressableScale style={s.headerBtn} onPress={() => setBackgroundOpen(true)} accessibilityLabel="Chat background">
          <Ionicons name="color-palette-outline" size={23} color={colors.text} />
        </PressableScale>
      </View>

      <ChatPane
        key={activityId}
        room={room}
        roomKey={activityChatKey(activityId)}
        uid={uid}
        placeholder="Message"
        emptyText="Be the first to say something!"
        onReport={reportMessage}
        footer={isExpired ? (
          <View style={[s.expiredBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <Ionicons name="lock-closed" size={16} color={colors.subtext} />
            <Text style={[s.expiredBarText, { color: colors.subtext }]}>This chat has expired and is now locked</Text>
          </View>
        ) : undefined}
      />

      <ChatBackgroundPicker
        visible={backgroundOpen}
        onClose={() => setBackgroundOpen(false)}
        room={{ key: activityChatKey(activityId), name: activityTitle }}
      />
      <ReportSheet
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onBlocked={() => setReloadKey((k) => k + 1)}
      />
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border, backgroundColor: c.card },
  backBtn: { marginRight: 4 },
  headerAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  headerAvatarText: { color: c.onInk, fontSize: 15, fontWeight: '700' },
  loadState: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadErrorText: { fontSize: 15, color: c.subtext, textAlign: 'center', marginBottom: 16 },
  retryBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 12, paddingHorizontal: 28, paddingVertical: 12 },
  retryBtnText: { color: c.primary, fontWeight: '700', fontSize: 15 },
  headerInfo: { flex: 1 },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: FONTS.display, fontSize: 16, fontWeight: '700', color: c.text },
  headerCountdown: { fontSize: 12, marginTop: 2 },
  expiredBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderTopWidth: 1, gap: 8 },
  expiredBarText: { fontSize: 14 },
});
