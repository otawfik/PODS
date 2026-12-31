import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { tap } from '../utils/haptics';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  options: string[];
  isSelected: (option: string) => boolean;
  onPress: (option: string) => void;
}

/** Chips you tap on and off. */
export default function ChoiceChips({ options, isSelected, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <View style={s.wrap}>
      {options.map((option) => {
        const on = isSelected(option);
        return (
          <PressableScale
            key={option}
            accessibilityState={{ selected: on }}
            onPress={() => {
              void tap();
              onPress(option);
            }}
            style={[
              s.chip,
              on
                ? { backgroundColor: colors.primaryGlow, borderColor: colors.primary }
                : { borderColor: colors.inputBorder },
            ]}
          >
            <Text style={[s.text, { color: on ? colors.primary : colors.text }, on && s.on]}>
              {option}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1.5,
  },
  text: { fontSize: 14, fontWeight: '500' },
  on: { fontWeight: '700' },
});
