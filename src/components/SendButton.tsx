import React from 'react';
import { StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import PressableScale from './PressableScale';

interface Props {
  onPress: () => void;
  disabled?: boolean;
}

/** Round send button for chat bars: 44 points, labelled, with a tap haptic. */
export default function SendButton({ onPress, disabled = false }: Props) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="tap"
      accessibilityLabel="Send message"
      style={[styles.button, { backgroundColor: colors.primary }, disabled && styles.disabled]}
    >
      <Ionicons name="arrow-up" size={24} color={colors.onPrimary} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
