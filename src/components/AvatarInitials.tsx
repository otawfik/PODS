import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { photoUrl } from '../services/photos';
import { User } from '../types';
import { Text } from './Typography';

interface Props {
  name: string;
  size?: number;
  backgroundColor?: string;
  /** Their photo and chosen color, when the profile has loaded. */
  person?: Pick<User, 'profilePhoto' | 'avatarColor'>;
}

/** A person's photo, or their initials on their color. */
export default function AvatarInitials({ name, size = 40, backgroundColor, person }: Props) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const chosen = person?.avatarColor ?? backgroundColor;
  // Default to navy ink; callers pass a category/banner color for variety.
  const bg = chosen ?? colors.ink;
  const fg = chosen ? colors.white : colors.onInk;
  const photo = person?.profilePhoto;
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg },
      ]}
    >
      <Text style={[styles.text, { fontSize: size * 0.38, color: fg }]} allowFontScaling={false}>
        {initials}
      </Text>
      {photo && failed !== photo ? (
        <Image
          testID="avatar-photo"
          source={{ uri: photoUrl('avatar', photo) }}
          style={styles.photo}
          onError={() => setFailed(photo)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  text: { fontWeight: '700' },
  photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
});
