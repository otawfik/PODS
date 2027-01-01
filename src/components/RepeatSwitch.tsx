import React, { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { setActivityRepeat } from '../services/activities';
import FieldError from './FieldError';
import { Text } from './Typography';

interface Props {
  activityId: string;
  value: boolean;
  onChange: (weekly: boolean) => void;
}

/** For the host: whether next week's plan is posted when this one ends. */
export default function RepeatSwitch({ activityId, value, onChange }: Props) {
  const { colors } = useTheme();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const change = async (weekly: boolean) => {
    setSaving(true);
    setError(undefined);
    onChange(weekly);
    try {
      await setActivityRepeat(activityId, weekly);
    } catch (err: unknown) {
      console.warn('Could not change repeating', err);
      onChange(!weekly);
      setError('Couldn’t save that. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[s.box, { backgroundColor: colors.card }]}>
      <View style={s.row}>
        <View style={s.text}>
          <Text style={[s.label, { color: colors.text }]}>Repeat every week</Text>
          <Text style={[s.hint, { color: colors.subtext }]}>
            Next week’s is posted when this one ends. Stops after 3 weeks with nobody else in it.
          </Text>
        </View>
        <Switch
          value={value}
          onValueChange={change}
          disabled={saving}
          trackColor={{ true: colors.primary, false: colors.border }}
          accessibilityLabel="Repeat every week"
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

const s = StyleSheet.create({
  box: { borderRadius: 6, padding: 16, marginBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1 },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18, marginTop: 2 },
});
