import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PodBannerColorNames, PodBannerColors } from '../constants/colors';
import { useTheme } from '../context/ThemeContext';
import { tap } from '../utils/haptics';
import PressableScale from './PressableScale';

interface Props {
  /** What the color is for, read out after its name: "Moss banner". */
  noun: string;
  value: string;
  onChange: (color: string) => void;
}

/** A row of the app's printed colors to pick from. White text reads on all of them. */
export default function ColorSwatches({ noun, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View style={s.row} accessibilityRole="radiogroup">
      {PodBannerColors.map((color) => {
        const selected = value === color;
        return (
          <PressableScale
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={`${PodBannerColorNames[color] ?? 'Custom'} ${noun}`}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => {
              void tap();
              onChange(color);
            }}
            style={[s.ring, { borderColor: selected ? colors.text : 'transparent' }]}
          >
            <View style={[s.dot, { backgroundColor: color }]}>
              {selected ? <Ionicons name="checkmark" size={18} color={colors.white} /> : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, padding: 2 },
  dot: { flex: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
