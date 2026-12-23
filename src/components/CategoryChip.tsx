import React from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { CategoryColors } from '../constants/colors';
import { useTheme } from '../context/ThemeContext';
import { Text } from './Typography';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  small?: boolean;
}

/** Square-cornered "printed label" chip. Selected = filled with the category's color. */
export default function CategoryChip({ label, selected = false, onPress, small = false }: Props) {
  const { colors } = useTheme();
  const categoryColor = CategoryColors[label] ?? colors.primary;
  // Category colors are all dark enough for white text; the accent fallback
  // needs onPrimary, which turns dark in dark mode.
  const selectedText = CategoryColors[label] ? colors.white : colors.onPrimary;

  return (
    <TouchableOpacity
      style={[
        styles.chip,
        { backgroundColor: selected ? categoryColor : colors.mutedSurface },
        small && styles.small,
      ]}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.75}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={onPress ? { selected } : undefined}
    >
      <Text style={[styles.text, { color: selected ? selectedText : colors.text }, small && styles.smallText]}>
        {small ? label.toUpperCase() : label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 8, minHeight: 44, justifyContent: 'center', borderRadius: 4, marginRight: 8, marginBottom: 8 },
  small: { minHeight: 0, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6, marginBottom: 0, alignSelf: 'flex-start' },
  text: { fontWeight: '600', fontSize: 13 },
  smallText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
});
