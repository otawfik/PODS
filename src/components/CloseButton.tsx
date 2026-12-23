import React from 'react';
import { StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import PressableScale from './PressableScale';

interface Props {
  onPress: () => void;
}

/** The ✕ that dismisses a full-screen form, in a 44-point labelled target. */
export default function CloseButton({ onPress }: Props) {
  const { colors } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel="Close" style={styles.target}>
      <Ionicons name="close" size={26} color={colors.text} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  target: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -9 },
});
