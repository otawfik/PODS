import React from 'react';
import { StyleSheet, TextInputProps, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import FieldError from './FieldError';
import { Text, TextInput } from './Typography';

interface Props extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
}

/** A labelled text field with its error (or a hint) underneath. */
export default function FormField({ label, error, hint, style, multiline, ...input }: Props) {
  const { colors } = useTheme();
  return (
    <View>
      <Text style={[s.label, { color: colors.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.subtext}
        multiline={multiline}
        style={[
          s.input,
          {
            backgroundColor: colors.inputBackground,
            borderColor: error ? colors.danger : colors.inputBorder,
            color: colors.text,
          },
          multiline && s.tall,
          style,
        ]}
        {...input}
      />
      <FieldError message={error} />
      {hint && !error ? <Text style={[s.hint, { color: colors.subtext }]}>{hint}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: {
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  tall: { minHeight: 92, textAlignVertical: 'top' },
  hint: { fontSize: 13, marginTop: 6 },
});
