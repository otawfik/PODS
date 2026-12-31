import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { FONTS } from '../constants/typography';
import { useTheme } from '../context/ThemeContext';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  title: string;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
}

/** Cancel, title, Save: the top of a sheet that edits something. */
export default function FormHeader({ title, onCancel, onSave, saving }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[s.header, { borderBottomColor: colors.border }]}>
      <PressableScale onPress={onCancel} style={s.button}>
        <Text style={[s.text, { color: colors.subtext }]}>Cancel</Text>
      </PressableScale>
      <Text style={[s.title, { color: colors.text }]}>{title}</Text>
      <PressableScale
        onPress={onSave}
        disabled={saving}
        accessibilityLabel="Save"
        accessibilityState={{ busy: saving, disabled: saving }}
        style={[s.button, s.right]}
      >
        {saving ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <Text style={[s.text, s.save, { color: colors.primary }]}>Save</Text>
        )}
      </PressableScale>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  button: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  text: { fontSize: 16 },
  save: { fontWeight: '700' },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
});
