import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import ChoiceChips from '../../components/ChoiceChips';
import ColorSwatches from '../../components/ColorSwatches';
import FormField from '../../components/FormField';
import FormHeader from '../../components/FormHeader';
import FormMessage from '../../components/FormMessage';
import PhotoButtons from '../../components/PhotoButtons';
import ProfileHeader, { DEFAULT_COVER } from '../../components/ProfileHeader';
import { Text } from '../../components/Typography';
import { INTEREST_SUGGESTIONS } from '../../constants/categories';
import { PodBannerColors } from '../../constants/colors';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { usePhotoUpload } from '../../hooks/usePhotoUpload';
import { updateUserProfile } from '../../services/auth';
import { ProfileStackParamList, User } from '../../types';
import { friendlyError } from '../../utils/friendlyError';
import { success } from '../../utils/haptics';

type Props = { navigation: NativeStackNavigationProp<ProfileStackParamList, 'EditProfile'> };

const MAX_INTERESTS = 20;
const PRONOUNS = ['she/her', 'he/him', 'they/them'];

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export default function EditProfileScreen(props: Props) {
  const { userProfile } = useAuth();
  return userProfile ? <Form {...props} user={userProfile} /> : null;
}

function Form({ navigation, user }: Props & { user: User }) {
  const { colors } = useTheme();
  const { refreshProfile } = useAuth();
  const [name, setName] = useState(user.displayName);
  const [pronouns, setPronouns] = useState(user.pronouns ?? '');
  const [major, setMajor] = useState(user.major);
  const [classYear, setClassYear] = useState(user.classYear);
  const [bio, setBio] = useState(user.bio ?? '');
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);
  const [coverColor, setCoverColor] = useState(user.coverColor);
  const [interests, setInterests] = useState(user.interests);
  const [custom, setCustom] = useState('');
  const [nameError, setNameError] = useState<string>();
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const photo = usePhotoUpload({ kind: 'avatar' }, refreshProfile);

  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => thisYear + i);
  if (user.classYear && !years.includes(user.classYear)) years.unshift(user.classYear);

  const toggleInterest = (label: string) =>
    setInterests((cur) => {
      if (cur.some((i) => same(i, label))) return cur.filter((i) => !same(i, label));
      return cur.length >= MAX_INTERESTS ? cur : [...cur, label];
    });

  const addCustom = () => {
    const label = custom.trim();
    if (label && !interests.some((i) => same(i, label))) toggleInterest(label);
    setCustom('');
  };

  const save = async () => {
    if (!name.trim()) return setNameError('Add your name.');
    setSaving(true);
    setFormError('');
    try {
      await updateUserProfile(user.uid, {
        displayName: name.trim(),
        pronouns: pronouns.trim() || null,
        major: major.trim(),
        classYear: classYear ?? null,
        bio: bio.trim(),
        interests,
        avatarColor: avatarColor ?? null,
        coverColor: coverColor ?? null,
      });
      await refreshProfile();
      void success();
      navigation.goBack();
    } catch (err: unknown) {
      setFormError(friendlyError(err));
      setSaving(false);
    }
  };

  const heading = [s.heading, { color: colors.text }];

  return (
    <SafeAreaView
      style={[s.screen, { backgroundColor: colors.background }]}
      edges={Platform.OS === 'ios' ? [] : ['top']}
    >
      <FormHeader
        title="Edit profile"
        onCancel={() => navigation.goBack()}
        onSave={save}
        saving={saving}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={60}
        style={s.flex}
      >
        <ScrollView
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
        >
          <FormMessage message={formError} tone="error" />
          <ProfileHeader
            person={{
              ...user, // photo changes arrive here as soon as the server has them
              displayName: name.trim() || 'Your name',
              pronouns: pronouns.trim(),
              major: major.trim(),
              classYear,
              avatarColor,
              coverColor,
            }}
          />
          <View style={s.center}>
            <PhotoButtons upload={photo} hasPhoto={!!user.profilePhoto} />
          </View>
          <Text style={[s.note, { color: colors.subtext }]}>
            Everyone on Pods can see your profile.
          </Text>

          <View>
            <Text style={heading}>Cover color</Text>
            <ColorSwatches
              noun="cover"
              value={coverColor ?? DEFAULT_COVER}
              onChange={setCoverColor}
            />
          </View>
          {!user.profilePhoto ? (
            <View>
              <Text style={heading}>Initials color</Text>
              <ColorSwatches
                noun="initials"
                value={avatarColor ?? PodBannerColors[0]}
                onChange={setAvatarColor}
              />
            </View>
          ) : null}

          <FormField
            label="Name"
            value={name}
            error={nameError}
            onChangeText={(v) => {
              setName(v);
              setNameError(undefined);
            }}
            maxLength={60}
            textContentType="name"
            autoComplete="name"
          />
          <FormField
            label="Bio"
            value={bio}
            onChangeText={setBio}
            placeholder="Tell your campus who you are"
            maxLength={200}
            multiline
            hint={`${bio.length}/200`}
          />
          <FormField
            label="Major"
            value={major}
            onChangeText={setMajor}
            placeholder="e.g. Computer Science"
            maxLength={80}
          />
          <View>
            <Text style={heading}>Class of</Text>
            <ChoiceChips
              options={years.map(String)}
              isSelected={(y) => Number(y) === classYear}
              onPress={(y) => setClassYear(Number(y) === classYear ? undefined : Number(y))}
            />
          </View>
          <View>
            <Text style={heading}>Pronouns (optional)</Text>
            <ChoiceChips
              options={PRONOUNS}
              isSelected={(p) => same(p, pronouns.trim())}
              onPress={(p) => setPronouns(same(p, pronouns.trim()) ? '' : p)}
            />
            <View style={s.gap}>
              <FormField
                label="Or write your own"
                value={pronouns}
                onChangeText={setPronouns}
                maxLength={30}
                autoCapitalize="none"
              />
            </View>
          </View>
          <View>
            <Text style={heading}>Interests</Text>
            <ChoiceChips
              options={[...new Set([...INTEREST_SUGGESTIONS, ...interests])]}
              isSelected={(label) => interests.some((i) => same(i, label))}
              onPress={toggleInterest}
            />
            <View style={s.gap}>
              <FormField
                label="Add your own"
                value={custom}
                onChangeText={setCustom}
                onSubmitEditing={addCustom}
                returnKeyType="done"
                maxLength={30}
                hint={`${interests.length}/${MAX_INTERESTS} · used to recommend pods`}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  body: { padding: 16, paddingBottom: 60, gap: 22 },
  center: { alignItems: 'center' },
  note: { fontSize: 13, textAlign: 'center', marginTop: -10 },
  heading: { fontSize: 14, fontWeight: '600', marginBottom: 10 },
  gap: { marginTop: 14 },
});
