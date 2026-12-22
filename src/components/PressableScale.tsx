import React, { useState } from 'react';
import { GestureResponderEvent, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { cubicBezier, type CSSStyle } from 'react-native-reanimated';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { HapticKind, play } from '../utils/haptics';

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Haptic to play on press; none by default. */
  haptic?: HapticKind | false;
  /** How far the control shrinks while held. */
  scaleTo?: number;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * A button or card that shrinks slightly while held (a 120 ms Reanimated
 * CSS transition on the UI thread) and can buzz on press. With Reduce
 * Motion on it dims instead of shrinking; the press still works.
 */
export default function PressableScale({
  style,
  haptic = false,
  scaleTo = 0.97,
  accessibilityRole = 'button',
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  children,
  ...rest
}: PressableScaleProps) {
  const [pressed, setPressed] = useState(false);
  const reduceMotion = useReduceMotion();

  const handlePress = (e: GestureResponderEvent) => {
    if (haptic) void play(haptic);
    onPress?.(e);
  };

  const feedback = pressed && reduceMotion ? styles.dimmed : null;
  const scale = pressed && !reduceMotion ? scaleTo : 1;

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      disabled={disabled}
      pressRetentionOffset={16}
      onPressIn={(e) => {
        setPressed(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        onPressOut?.(e);
      }}
      onPress={handlePress}
      style={[style, transition, feedback, { transform: [{ scale }] }]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}

// Reanimated CSS transition: runs on the UI thread, eases out over 120 ms.
const transition: CSSStyle = {
  transitionProperty: 'transform',
  transitionDuration: '120ms',
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};

const styles = StyleSheet.create({
  dimmed: { opacity: 0.7 },
});
