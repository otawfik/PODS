import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { announce } from '../utils/announce';
import { useTheme } from '../context/ThemeContext';
import { Text } from './Typography';

interface Props {
  message?: string | null;
}

/** A validation message under a form field. Read out by VoiceOver when it appears. */
export default function FieldError({ message }: Props) {
  const { colors } = useTheme();

  useEffect(() => {
    if (message) announce(message);
  }, [message]);

  if (!message) return null;
  return (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.text, { color: colors.danger }]}
    >
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { fontSize: 13, lineHeight: 18, marginTop: 6 },
});
