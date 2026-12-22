import React, { useState } from 'react';
import { Animated, GestureResponderEvent, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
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

const SPRING = { speed: 40, bounciness: 6, useNativeDriver: true } as const;

/**
 * A button or card that springs slightly smaller while held, and can buzz
 * on press. Reduce Motion turns the spring off; the press still works.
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
  const [scale] = useState(() => new Animated.Value(1));
  const reduceMotion = useReduceMotion();

  const springTo = (toValue: number) => {
    if (reduceMotion) return;
    Animated.spring(scale, { toValue, ...SPRING }).start();
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (haptic) void play(haptic);
    onPress?.(e);
  };

  return (
    <AnimatedPressable
      accessibilityRole={accessibilityRole}
      disabled={disabled}
      onPressIn={(e) => {
        springTo(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        springTo(1);
        onPressOut?.(e);
      }}
      onPress={handlePress}
      style={[style, { transform: [{ scale }] }]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
