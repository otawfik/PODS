import React from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import PressableScale from './PressableScale';

interface Props {
  onPress: () => void;
  disabled?: boolean;
  /** A message is on its way: shows a spinner. */
  sending?: boolean;
}

/** Round send button for chat bars: 44 points, labelled, with a tap haptic. */
export default function SendButton({ onPress, disabled = false, sending = false }: Props) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="tap"
      accessibilityLabel={sending ? 'Sending message' : 'Send message'}
      style={[styles.button, { backgroundColor: colors.primary }, disabled && styles.disabled]}
    >
      {sending ? (
        <ActivityIndicator size="small" color={colors.onPrimary} />
      ) : (
        <Ionicons name="send" size={18} color={colors.onPrimary} />
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
});
