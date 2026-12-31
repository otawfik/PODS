import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { cubicBezier, type CSSStyle } from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { ReactionSummary } from '../utils/reactions';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  summary: ReactionSummary;
  /** Shows who reacted. */
  onPress?: () => void;
}

const SHOWN = 3;

/** The reactions on a message: its top emoji and, past one, how many. */
export default function ReactionPill({ summary, onPress }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  // Pops when it changes on screen, not for every message as a chat opens.
  const now = `${summary.emoji.join('')}${summary.total}`;
  const [atFirst] = useState(now);
  const people = `${summary.total} ${summary.total === 1 ? 'person' : 'people'}`;

  return (
    <Animated.View key={now} style={now !== atFirst && !reduceMotion ? pop : null}>
      <PressableScale
        onPress={onPress}
        disabled={!onPress}
        hitSlop={{ top: 6, bottom: 12, left: 10, right: 10 }}
        accessibilityLabel={`${summary.emoji.join(' ')}, from ${people}${summary.mine ? ', including you' : ''}`}
        accessibilityHint={onPress ? 'Shows who reacted' : undefined}
        style={[
          styles.pill,
          {
            backgroundColor: colors.elevatedCard,
            borderColor: summary.mine ? colors.primary : colors.border,
          },
        ]}
      >
        <Text style={styles.emoji} maxFontSizeMultiplier={1.4}>
          {summary.emoji.slice(0, SHOWN).join('')}
        </Text>
        {summary.total > 1 ? (
          <Text style={[styles.count, { color: colors.subtext }]} maxFontSizeMultiplier={1.4}>
            {summary.total}
          </Text>
        ) : null}
      </PressableScale>
    </Animated.View>
  );
}

const pop: CSSStyle<ViewStyle> = {
  animationName: {
    from: { opacity: 0, transform: [{ scale: 0.6 }] },
    '60%': { opacity: 1, transform: [{ scale: 1.12 }] },
    to: { opacity: 1, transform: [{ scale: 1 }] },
  },
  animationDuration: '220ms',
  animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 13,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  emoji: { fontSize: 14, lineHeight: 20 },
  count: { fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
