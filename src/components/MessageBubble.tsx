import React, { useRef } from 'react';
import { View, StyleSheet, Pressable, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { cubicBezier, type CSSStyle } from 'react-native-reanimated';
import { Message, User } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { senderColor } from '../utils/chatLayout';
import { bigEmojiCount } from '../utils/emoji';
import { summarizeReactions } from '../utils/reactions';
import AvatarInitials from './AvatarInitials';
import GifImage from './GifImage';
import ReactionPill from './ReactionPill';
import { Text } from './Typography';

interface Props {
  message: Message;
  isOwn: boolean;
  /** The sender's profile, once loaded, for their photo. */
  person?: Pick<User, 'profilePhoto' | 'avatarColor'>;
  /** Tap action, for a message that failed to send. */
  onPress?: () => void;
  /** Long-press actions (react, copy, report). */
  onLongPress?: () => void;
  onDoubleTap?: () => void;
  /** Tapping the reactions under the message. */
  onReactionsPress?: () => void;
  /** Whose phone this is, to mark their own reaction. */
  uid?: string;
  /** First bubble of a run from one sender: shows their name. Default true. */
  groupStart?: boolean;
  /** Last bubble of a run: shows the avatar and the tail corner. Default true. */
  groupEnd?: boolean;
}

const AVATAR = 28;
const DOUBLE_TAP_MS = 300;
/** Text size for a message of only 1, 2 or 3 emoji. */
const BIG_EMOJI = [0, 56, 48, 42];

export default function MessageBubble({
  message,
  isOwn,
  person,
  onPress,
  onLongPress,
  onDoubleTap,
  onReactionsPress,
  uid = '',
  groupStart = true,
  groupEnd = true,
}: Props) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReduceMotion();
  const failed = message.status === 'failed';
  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  const metaColor = isOwn ? colors.bubbleOwnMeta : colors.subtext;
  const reactions = summarizeReactions(message.reactions, uid);
  const emojiSize = message.gif ? 0 : BIG_EMOJI[bigEmojiCount(message.message)];
  // GIFs and a few emoji stand on their own, without a bubble.
  const bare = Boolean(message.gif) || emojiSize > 0;

  const lastTap = useRef(0);
  const handlePress = () => {
    if (onPress) return onPress();
    const now = Date.now();
    const isSecond = now - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = isSecond ? 0 : now;
    if (isSecond) onDoubleTap?.();
  };
  const state = failed ? ', not sent' : message.status === 'sending' ? ', sending' : '';

  return (
    <Animated.View
      style={[
        styles.row,
        isOwn && styles.rowOwn,
        { marginTop: groupStart ? 8 : bare ? 6 : 2 },
        message.live ? (reduceMotion ? fadeIn : isOwn ? riseOwn : riseOther) : null,
      ]}
    >
      {!isOwn && (
        <View style={styles.avatarSlot}>
          {groupEnd ? (
            <AvatarInitials
              name={message.senderName}
              size={AVATAR}
              backgroundColor={senderColor(message.senderId)}
              person={person}
            />
          ) : null}
        </View>
      )}
      <View style={[styles.column, isOwn && styles.columnOwn]}>
        <Pressable
          onPress={handlePress}
          onLongPress={onLongPress}
          delayLongPress={300}
          disabled={!onPress && !onLongPress && !onDoubleTap}
          // VoiceOver's own double tap means "open", so hearting is a named action.
          accessibilityActions={
            onDoubleTap ? [{ name: 'activate' }, { name: 'heart', label: 'Heart' }] : undefined
          }
          onAccessibilityAction={
            onDoubleTap
              ? (e) => (e.nativeEvent.actionName === 'heart' ? onDoubleTap() : onLongPress?.())
              : undefined
          }
          accessibilityLabel={`${isOwn ? 'You' : message.senderName}: ${message.message}, ${time}${state}`}
          accessibilityHint={
            failed
              ? 'Shows ways to send it again'
              : onLongPress
                ? 'Reactions and more options'
                : undefined
          }
          style={({ pressed }) => [
            bare ? styles.bare : styles.bubble,
            bare
              ? isOwn && styles.bareOwn
              : isOwn
                ? { backgroundColor: colors.bubbleOwn }
                : {
                    backgroundColor: colors.bubbleOther,
                  },
            // The tail: the corner nearest the sender is squared on the last bubble of a run.
            !bare && groupEnd && (isOwn ? styles.tailOwn : styles.tailOther),
            pressed && styles.pressed,
          ]}
        >
          {!isOwn && groupStart && (
            <Text
              style={[
                styles.senderName,
                bare && [styles.label, { backgroundColor: colors.bubbleOther }],
                { color: senderColor(message.senderId, isDark ? 'dark' : 'light') },
              ]}
              numberOfLines={1}
            >
              {message.senderName}
            </Text>
          )}
          {message.gif ? (
            <GifImage gif={message.gif} />
          ) : emojiSize ? (
            <Text
              style={{ fontSize: emojiSize, lineHeight: emojiSize * 1.25 }}
              maxFontSizeMultiplier={1.3}
            >
              {message.message}
            </Text>
          ) : (
            <Text style={[styles.messageText, { color: isOwn ? colors.onBubbleOwn : colors.text }]}>
              {message.message}
              {/* Invisible spacer so the last line of text never runs under the time. */}
              <Text style={styles.timeSpacer}>{`  ${time} ${isOwn ? '     ' : ''}`}</Text>
            </Text>
          )}
          <View
            style={[
              styles.meta,
              bare && [
                message.gif ? styles.metaOnGif : styles.metaBelow,
                { backgroundColor: isOwn ? colors.bubbleOwn : colors.bubbleOther },
              ],
            ]}
          >
            <Text style={[styles.time, { color: metaColor }]}>{time}</Text>
            {isOwn ? (
              <Ionicons
                name={failed ? 'alert-circle' : message.status ? 'time-outline' : 'checkmark'}
                size={13}
                color={metaColor}
              />
            ) : null}
          </View>
        </Pressable>
        {reactions ? (
          <View style={[styles.reactions, bare && styles.reactionsBare]}>
            <ReactionPill summary={reactions} onPress={onReactionsPress} />
          </View>
        ) : null}
        {failed ? (
          <Text
            style={[styles.failed, { color: colors.danger, backgroundColor: colors.background }]}
          >
            {`${message.error ?? 'Not sent'} Tap for options.`}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

// New messages settle in over 200 ms on the UI thread; ones already there don't move.
const settle = {
  animationDuration: '200ms',
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
} as const;
const rise = {
  from: { opacity: 0, transform: [{ translateY: 14 }, { scale: 0.96 }] },
  to: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
};
const riseOwn: CSSStyle<ViewStyle> = {
  ...settle,
  animationName: rise,
  transformOrigin: 'right bottom',
};
const riseOther: CSSStyle<ViewStyle> = {
  ...settle,
  animationName: rise,
  transformOrigin: 'left bottom',
};
const fadeIn: CSSStyle<ViewStyle> = {
  ...settle,
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', marginHorizontal: 10 },
  rowOwn: { justifyContent: 'flex-end' },
  avatarSlot: { width: AVATAR, marginRight: 6 },
  column: { maxWidth: '78%', alignItems: 'flex-start' },
  columnOwn: { alignItems: 'flex-end' },
  bubble: { borderRadius: 18, paddingHorizontal: 12, paddingVertical: 7 },
  bare: { alignItems: 'flex-start' },
  bareOwn: { alignItems: 'flex-end' },
  pressed: { opacity: 0.8 },
  tailOwn: { borderBottomRightRadius: 5 },
  tailOther: { borderBottomLeftRadius: 5 },
  senderName: { fontSize: 13, fontWeight: '700', marginBottom: 2 },
  messageText: { fontSize: 16, lineHeight: 21 },
  timeSpacer: { fontSize: 11, color: 'transparent' },
  meta: {
    position: 'absolute',
    right: 10,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  // Without a bubble, small print gets its own backing so it reads on any background.
  label: { borderRadius: 9, paddingHorizontal: 8, paddingVertical: 2, overflow: 'hidden' },
  metaOnGif: { right: 6, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 2 },
  metaBelow: {
    position: 'relative',
    right: 0,
    bottom: 0,
    marginTop: 2,
    borderRadius: 9,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  // Overlaps the bubble's lower edge.
  reactions: { marginTop: -5, marginHorizontal: 8, marginBottom: 2 },
  reactionsBare: { marginTop: 3, marginHorizontal: 0 },
  time: { fontSize: 11 },
  failed: {
    fontSize: 12,
    marginTop: 3,
    textAlign: 'right',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
