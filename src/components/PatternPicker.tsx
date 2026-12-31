import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { BannerPattern } from '../types';
import { tap } from '../utils/haptics';
import BannerArt from './BannerArt';
import PressableScale from './PressableScale';
import { Text } from './Typography';

const PATTERNS: { id: BannerPattern; name: string }[] = [
  { id: 'plain', name: 'Plain' },
  { id: 'doodles', name: 'Doodles' },
  { id: 'dots', name: 'Dots' },
  { id: 'stripes', name: 'Stripes' },
];

interface Props {
  color: string;
  value: BannerPattern;
  onChange: (pattern: BannerPattern) => void;
}

export default function PatternPicker({ color, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View style={s.row} accessibilityRole="radiogroup">
      {PATTERNS.map(({ id, name }) => {
        const selected = value === id;
        return (
          <PressableScale
            key={id}
            accessibilityRole="radio"
            accessibilityLabel={`${name} pattern`}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => {
              void tap();
              onChange(id);
            }}
            style={s.option}
          >
            <BannerArt
              color={color}
              pattern={id}
              style={[s.tile, { borderColor: selected ? colors.text : 'transparent' }]}
            />
            <Text style={[s.name, { color: selected ? colors.text : colors.subtext }]}>{name}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  option: { flex: 1, alignItems: 'center', gap: 6 },
  tile: { width: '100%', height: 48, borderRadius: 10, borderWidth: 2 },
  name: { fontSize: 13, fontWeight: '500' },
});
