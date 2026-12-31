import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { FONTS } from '../constants/typography';
import { Pod } from '../types';
import BannerArt from './BannerArt';
import { Text } from './Typography';
import PressableScale from './PressableScale';

interface Props {
  pod: Pod;
  isMember?: boolean;
  onPress: () => void;
  onJoin?: () => void;
  /** Why this pod was recommended (shown as a highlighted line). */
  reason?: string;
}

/** Campus Paper pod listing: a colored rule, category kicker, serif name. */
export default function PodCard({ pod, isMember = false, onPress, onJoin, reason }: Props) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  // A pod with a photo or pattern shows it on top; the rest keep the printed rule.
  const dressed = !!pod.bannerPhoto || pod.bannerPattern !== 'plain';
  // VoiceOver reads the card as one element and can't reach the button
  // inside it, so the same action is offered on the card (swipe up/down).
  const joinAction = !isMember && onJoin ? [{ name: 'join', label: 'Join Pod' }] : undefined;
  // Spoken instead of the card's text, so VoiceOver doesn't read the join
  // button's words on an element whose double-tap opens the pod.
  const spokenLabel = [
    pod.name,
    pod.category,
    pod.visibility === 'private' ? 'private' : null,
    `${pod.memberCount} ${pod.memberCount === 1 ? 'member' : 'members'}`,
    isMember ? 'you’re a member' : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <PressableScale
      style={[s.card, dressed && s.dressed]}
      onPress={onPress}
      scaleTo={0.98}
      accessibilityLabel={spokenLabel}
      accessibilityHint="Opens the pod"
      accessibilityActions={joinAction}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'join') onJoin?.();
      }}
    >
      {dressed ? (
        <BannerArt
          color={pod.bannerColor}
          pattern={pod.bannerPattern}
          photo={pod.bannerPhoto}
          style={pod.bannerPhoto ? s.photo : s.strip}
        />
      ) : (
        <View style={[s.rule, { backgroundColor: pod.bannerColor }]} />
      )}
      <View style={s.content}>
        <Text style={s.category}>
          {pod.category.toUpperCase()}{pod.visibility === 'private' ? ' · PRIVATE' : ''}
        </Text>
        <Text style={s.name}>{pod.name}</Text>
        {!!pod.description && <Text style={s.description} numberOfLines={2}>{pod.description}</Text>}
        {reason ? (
          <View style={s.reasonBox}>
            <Ionicons name="sparkles-outline" size={14} color={colors.primary} />
            <Text style={s.reasonText} numberOfLines={2}>{reason}</Text>
          </View>
        ) : null}
        <View style={s.footer}>
          <Text style={s.members}>{pod.memberCount} {pod.memberCount === 1 ? 'member' : 'members'}</Text>
          {!isMember && onJoin && (
            <PressableScale style={s.joinBtn} onPress={onJoin} haptic="tap" accessibilityLabel={`Join ${pod.name}`}>
              <Text style={s.joinBtnText}>Join Pod</Text>
            </PressableScale>
          )}
          {isMember && <Text style={s.memberText}>Member ✓</Text>}
        </View>
      </View>
    </PressableScale>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  card: {
    backgroundColor: c.card,
    borderRadius: 6,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  dressed: { flexDirection: 'column' },
  rule: { width: 6 },
  strip: { height: 40 },
  photo: { height: 120 },
  content: { flexGrow: 1, flexShrink: 1, padding: 14 },
  category: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: c.primary },
  name: { fontFamily: FONTS.display, fontSize: 20, fontWeight: '600', color: c.text, marginTop: 2, marginBottom: 4 },
  description: { fontSize: 14, lineHeight: 20, color: c.subtext, marginBottom: 10 },
  reasonBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, backgroundColor: c.mutedSurface, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 7, marginBottom: 10 },
  reasonText: { flex: 1, fontSize: 13, lineHeight: 18, color: c.text },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  members: { fontSize: 13, color: c.subtext },
  joinBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 4, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' },
  joinBtnText: { color: c.primary, fontWeight: '700', fontSize: 13 },
  memberText: { fontWeight: '700', fontSize: 13, color: c.success },
});
