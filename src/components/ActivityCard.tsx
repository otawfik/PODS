import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Activity } from '../types';
import { FONTS } from '../constants/typography';
import { countdown, dayLabel, timeParts } from '../utils/dates';
import { Text } from './Typography';
import PressableScale from './PressableScale';

interface Props {
  activity: Activity;
  currentUserId: string;
  onPress: () => void;
  onRequestJoin: () => void;
}

/**
 * Campus Paper activity row: a time column on the left, then a kicker
 * (day · category), a serif headline and one line of details — like a
 * listing in a newspaper's events column.
 */
export default function ActivityCard({ activity, currentUserId, onPress, onRequestJoin }: Props) {
  const { colors } = useTheme();
  const [left, setLeft] = useState(countdown(activity.expiresAt));

  useEffect(() => {
    const timer = setInterval(() => setLeft(countdown(activity.expiresAt)), 30000);
    return () => clearInterval(timer);
  }, [activity.expiresAt]);

  const isParticipant = activity.participants.includes(currentUserId);
  const isPending = activity.pendingRequests.includes(currentUserId);
  const isFull = activity.currentParticipants >= activity.maxParticipants;
  const isHost = activity.hostId === currentUserId;
  const isExpired = activity.status === 'expired' || left === 'Expired';
  const { time, period } = timeParts(activity.startTime);
  const s = makeStyles(colors);
  // VoiceOver reads the card as one element and can't reach the button
  // inside it, so the same action is offered on the card (swipe up/down).
  const canRequestJoin = !isHost && !isExpired && !isParticipant && !isPending && !isFull;
  const joinAction = canRequestJoin ? [{ name: 'requestJoin', label: 'Request to Join' }] : undefined;
  const statusText = isHost
    ? 'You’re hosting'
    : isExpired
      ? 'Ended'
      : isParticipant
        ? 'Going'
        : isPending
          ? 'Request pending'
          : isFull
            ? 'Full'
            : null;
  // Spoken instead of the card's text, so VoiceOver doesn't read the join
  // button's words on an element whose double-tap opens the details.
  const spokenLabel = [
    activity.title,
    `${dayLabel(activity.startTime)} ${time}${period ? ` ${period}` : ''}`,
    `hosted by ${activity.hostName}`,
    `${activity.currentParticipants} of ${activity.maxParticipants} going`,
    !isExpired ? `ends in ${left}` : null,
    statusText,
  ]
    .filter(Boolean)
    .join(', ');

  const renderStatus = () => {
    if (isHost) return <Text style={[s.status, { color: colors.subtext }]}>You’re hosting</Text>;
    if (isExpired) return <Text style={[s.status, { color: colors.subtext }]}>Ended</Text>;
    if (isParticipant) return <Text style={[s.status, { color: colors.success }]}>Going ✓</Text>;
    if (isPending) return <Text style={[s.status, { color: colors.warning }]}>Request pending</Text>;
    if (isFull) return <Text style={[s.status, { color: colors.subtext }]}>Full</Text>;
    return (
      <PressableScale style={s.joinBtn} onPress={onRequestJoin} haptic="tap" accessibilityLabel="Request to Join">
        <Text style={s.joinBtnText}>Request to Join</Text>
      </PressableScale>
    );
  };

  return (
    <PressableScale
      style={s.row}
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={spokenLabel}
      accessibilityHint="Opens details"
      accessibilityActions={joinAction}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'requestJoin') onRequestJoin();
      }}
    >
      <View style={s.timeCol}>
        <Text style={s.time}>{time}</Text>
        {!!period && <Text style={s.period}>{period}</Text>}
      </View>
      <View style={s.body}>
        <Text style={s.kicker}>{`${dayLabel(activity.startTime)} · ${activity.category}`.toUpperCase()}</Text>
        <Text style={s.title}>{activity.title}</Text>
        <Text style={s.meta} numberOfLines={1}>
          {activity.hostName} · {activity.currentParticipants}/{activity.maxParticipants} going
          {!isExpired ? ` · ends in ${left}` : ''}
        </Text>
        {activity.location && (
          <View style={s.locationRow}>
            <Ionicons name="location-outline" size={13} color={colors.subtext} />
            <Text style={s.meta} numberOfLines={1}>
              {activity.location.name || activity.location.address || 'Pinned location'}
            </Text>
          </View>
        )}
        <View style={s.footer}>{renderStatus()}</View>
      </View>
    </PressableScale>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  row: { flexDirection: 'row', gap: 14, paddingHorizontal: 20, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  timeCol: { width: 56 },
  time: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '600', color: c.text },
  period: { fontSize: 11, fontWeight: '600', color: c.subtext, marginTop: 1 },
  body: { flex: 1 },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: c.primary },
  title: { fontFamily: FONTS.display, fontSize: 19, fontWeight: '600', color: c.text, marginTop: 2, marginBottom: 4, lineHeight: 24 },
  meta: { fontSize: 13, color: c.subtext, flexShrink: 1, fontVariant: ['tabular-nums'] },
  locationRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  footer: { marginTop: 10, alignItems: 'flex-start' },
  joinBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 4, paddingHorizontal: 14, paddingVertical: 8, minHeight: 44, justifyContent: 'center' },
  joinBtnText: { color: c.primary, fontWeight: '700', fontSize: 13 },
  status: { fontWeight: '600', fontSize: 13 },
});
