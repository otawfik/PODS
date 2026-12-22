import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import PressableScale from './PressableScale';

interface Props {
  onPress: () => void;
  /** Icon color; defaults to the theme's text color. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}

/** The iOS back chevron in a 44-point target, labelled for VoiceOver. */
export default function BackButton({ onPress, color, style }: Props) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel="Back" style={[styles.target, style]}>
      <Ionicons name="chevron-back" size={28} color={color ?? colors.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  target: { minWidth: 44, minHeight: 44, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
});
