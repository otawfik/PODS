import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Text } from './Typography';

interface Props {
  message?: string | null;
  /** `error` for a failed request, `success` for a confirmation like "Code sent". */
  tone: 'error' | 'success';
}

/** A form-level note: a server error or a confirmation. Read out by VoiceOver when it appears. */
export default function FormMessage({ message, tone }: Props) {
  const { colors } = useTheme();

  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  return (
    <Text
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
      style={[styles.text, { color: tone === 'error' ? colors.danger : colors.success }]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 14, lineHeight: 20, fontWeight: '600', marginBottom: 16 },
});
