import React from 'react';
import {
  View, StyleSheet,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Text } from './Typography';

interface Props {
  name: string;
  size?: number;
  backgroundColor?: string;
}

export default function AvatarInitials({ name, size = 40, backgroundColor }: Props) {
  const { colors } = useTheme();
  // Default to navy ink; callers pass a category/banner color for variety.
  const bg = backgroundColor ?? colors.ink;
  const fg = backgroundColor ? colors.white : colors.onInk;
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <View style={[styles.container, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={[styles.text, { fontSize: size * 0.38, color: fg }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
  text: { fontWeight: '700' },
});
