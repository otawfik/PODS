import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import type { usePhotoUpload } from '../hooks/usePhotoUpload';
import FieldError from './FieldError';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  upload: ReturnType<typeof usePhotoUpload>;
  hasPhoto: boolean;
}

/** Add, change or remove a photo, with progress and the reason if it was turned away. */
export default function PhotoButtons({ upload, hasPhoto }: Props) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={s.row}>
        <PressableScale
          onPress={upload.choose}
          disabled={upload.busy}
          accessibilityState={{ busy: upload.busy, disabled: upload.busy }}
          style={[s.button, { borderColor: colors.primary }]}
        >
          {upload.busy ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="camera-outline" size={18} color={colors.primary} />
          )}
          <Text style={[s.text, { color: colors.primary }]}>
            {upload.busy ? 'Checking photo…' : hasPhoto ? 'Change photo' : 'Add a photo'}
          </Text>
        </PressableScale>
        {hasPhoto && !upload.busy ? (
          <PressableScale
            onPress={upload.remove}
            style={s.remove}
            accessibilityLabel="Remove photo"
          >
            <Text style={[s.text, { color: colors.danger }]}>Remove</Text>
          </PressableScale>
        ) : null}
      </View>
      <FieldError message={upload.error} />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    borderWidth: 1.5,
    borderRadius: 22,
    paddingHorizontal: 16,
  },
  remove: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  text: { fontSize: 15, fontWeight: '600' },
});
