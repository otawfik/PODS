import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { PodBannerColors } from '../constants/colors';
import { FONTS } from '../constants/typography';
import { User } from '../types';
import AvatarInitials from './AvatarInitials';
import BannerArt from './BannerArt';
import { Text } from './Typography';

type Person = Pick<
  User,
  | 'displayName'
  | 'university'
  | 'major'
  | 'profilePhoto'
  | 'avatarColor'
  | 'coverColor'
  | 'classYear'
  | 'pronouns'
>;

export const DEFAULT_COVER = PodBannerColors[0];

const AVATAR = 88;

/** Cover, photo and the few lines that say who someone is. */
export default function ProfileHeader({ person }: { person: Person }) {
  const { colors } = useTheme();
  const studies = [person.major, person.classYear ? `Class of ${person.classYear}` : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <BannerArt color={person.coverColor ?? DEFAULT_COVER} pattern="doodles" style={s.cover} />
      <View style={s.body}>
        <View style={[s.avatar, { backgroundColor: colors.card }]}>
          <AvatarInitials name={person.displayName} size={AVATAR} person={person} />
        </View>
        <Text style={[s.name, { color: colors.text }]}>{person.displayName}</Text>
        {person.pronouns ? (
          <Text style={[s.line, { color: colors.subtext }]}>{person.pronouns}</Text>
        ) : null}
        {studies ? <Text style={[s.line, { color: colors.text }]}>{studies}</Text> : null}
        {person.university ? (
          <Text style={[s.line, s.school, { color: colors.primary }]}>{person.university}</Text>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  cover: { height: 96 },
  body: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 18 },
  avatar: { marginTop: -(AVATAR / 2 + 4), padding: 4, borderRadius: AVATAR / 2 + 4 },
  name: {
    fontFamily: FONTS.display,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 8,
    textAlign: 'center',
  },
  line: { fontSize: 15, marginTop: 4, textAlign: 'center' },
  school: { fontWeight: '600' },
});
