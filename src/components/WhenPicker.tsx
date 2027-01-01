import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { timeLabel } from '../utils/planTime';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  value: Date;
  onChange: (date: Date) => void;
}

/** The phone's own day and time picker. */
export default function WhenPicker({ value, onChange }: Props) {
  const { colors, isDark } = useTheme();
  // Fixed while the form is open, or the picker would move under the finger.
  const [earliest] = useState(() => new Date());

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={value}
        mode="datetime"
        display="compact"
        minimumDate={earliest}
        minuteInterval={5}
        accentColor={colors.primary}
        themeVariant={isDark ? 'dark' : 'light'}
        onValueChange={(_event, date) => onChange(date)}
        accessibilityLabel="Starts"
        style={s.ios}
      />
    );
  }

  // Android has one dialog for the day and one for the time. Each keeps the other half.
  const open = (mode: 'date' | 'time') =>
    DateTimePickerAndroid.open({
      value,
      mode,
      minimumDate: earliest,
      onValueChange: (_event, date) => onChange(date),
    });
  const button = (label: string, name: string, mode: 'date' | 'time') => (
    <PressableScale
      onPress={() => open(mode)}
      accessibilityLabel={`${name}: ${label}`}
      style={[s.button, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}
    >
      <Text style={[s.text, { color: colors.text }]}>{label}</Text>
    </PressableScale>
  );
  const day = value.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  return (
    <View style={s.row}>
      {button(day, 'Day', 'date')}
      {button(timeLabel(value), 'Time', 'time')}
    </View>
  );
}

const s = StyleSheet.create({
  // The native control keeps its own width; without this it sits centered.
  ios: { alignSelf: 'flex-start', marginLeft: -8 },
  row: { flexDirection: 'row', gap: 12 },
  button: { minHeight: 44, paddingHorizontal: 16, borderRadius: 6, borderWidth: 1.5, justifyContent: 'center' },
  text: { fontSize: 16, fontWeight: '600' },
});
