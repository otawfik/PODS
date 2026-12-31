import React, { useState } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { logoutUser, updateUserProfile } from '../../services/auth';
import AvatarInitials from '../../components/AvatarInitials';
import ChatBackgroundPicker from '../../components/ChatBackgroundPicker';
import DeleteAccountModal from '../../components/DeleteAccountModal';
import BlockedUsersSection from '../../components/BlockedUsersSection';
import { INTEREST_SUGGESTIONS } from '../../constants/categories';
import { Text, TextInput } from '../../components/Typography';
import { FONTS } from '../../constants/typography';
import { LINKS } from '../../constants/links';

const MAX_INTERESTS = 20;

export default function ProfileScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { userProfile, refreshProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [bio, setBio] = useState(userProfile?.bio ?? '');
  const [displayName, setDisplayName] = useState(userProfile?.displayName ?? '');
  const [major, setMajor] = useState(userProfile?.major ?? '');
  const [interests, setInterests] = useState<string[]>(userProfile?.interests ?? []);
  const [customInterest, setCustomInterest] = useState('');
  const [saving, setSaving] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  if (!userProfile) return null;

  const startEditing = () => {
    setBio(userProfile.bio ?? '');
    setDisplayName(userProfile.displayName);
    setMajor(userProfile.major);
    setInterests(userProfile.interests);
    setEditing(true);
  };

  const toggleInterest = (label: string) => {
    setInterests((cur) => {
      const has = cur.some((i) => i.toLowerCase() === label.toLowerCase());
      if (has) return cur.filter((i) => i.toLowerCase() !== label.toLowerCase());
      return cur.length >= MAX_INTERESTS ? cur : [...cur, label];
    });
  };

  const addCustomInterest = () => {
    const label = customInterest.trim().slice(0, 30);
    if (label && !interests.some((i) => i.toLowerCase() === label.toLowerCase())) toggleInterest(label);
    setCustomInterest('');
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateUserProfile(userProfile.uid, { bio, displayName, major: major.trim(), interests });
      await refreshProfile();
      setEditing(false);
    }
    catch (err: any) { Alert.alert('Error', err.message); }
    finally { setSaving(false); }
  };

  const handleLogout = () => Alert.alert('Log out of Pods?', 'You’ll need your college email and password to log back in.', [
  { text: 'Cancel', style: 'cancel' },
  { 
    text: 'Log Out', 
    style: 'destructive', 
    onPress: async () => {
      try {
        await logoutUser();
      } catch (err: any) {
        Alert.alert('Error', err.message);
      }
    }
  },
]);
  const joinDate = new Date(userProfile.joinDate).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const s = makeStyles(colors);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <View style={s.header}>
        <Text style={s.title}>Profile</Text>
        <View style={s.headerActions}>
          <TouchableOpacity accessibilityRole="button" onPress={toggleTheme} style={s.iconBtn} accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}>
            <Ionicons name={isDark ? 'sunny' : 'moon'} size={22} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" onPress={handleLogout} style={s.iconBtn} accessibilityLabel="Log out">
            <Ionicons name="log-out-outline" size={24} color={colors.danger} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.profileCard}>
          <AvatarInitials name={userProfile.displayName} size={80} />
          <View style={s.profileInfo}>
            {editing ? (
              <TextInput style={s.nameInput} value={displayName} onChangeText={setDisplayName} placeholder="Display name" placeholderTextColor={colors.subtext} />
            ) : (
              <Text style={s.name}>{userProfile.displayName}</Text>
            )}
            <View style={s.universityBadge}>
              <Text style={s.universityBadgeText}>🎓 {userProfile.university}</Text>
            </View>
            <Text style={s.joinDate}>Member since {joinDate}</Text>
          </View>
        </View>

        <View style={s.statsRow}>
          {[
            { label: 'Pods', value: userProfile.podsJoined.length },
            { label: 'Commendations', value: userProfile.commendations },
            { label: 'Posts', value: userProfile.postsCount },
          ].map((stat) => (
            <View key={stat.label} style={s.stat}>
              <Text style={s.statValue}>{stat.value}</Text>
              <Text style={s.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Bio</Text>
          {editing ? (
            <TextInput style={s.bioInput} value={bio} onChangeText={setBio}
              placeholder="Tell your campus who you are..." placeholderTextColor={colors.subtext}
              multiline numberOfLines={3} maxLength={200} />
          ) : (
            <Text style={s.bioText}>{userProfile.bio || 'No bio yet. Tap edit to add one!'}</Text>
          )}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Major</Text>
          {editing ? (
            <TextInput style={s.textInput} value={major} onChangeText={setMajor}
              placeholder="e.g. Computer Science" placeholderTextColor={colors.subtext} maxLength={80} />
          ) : (
            <Text style={s.bioText}>{userProfile.major || 'Not set'}</Text>
          )}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Interests</Text>
          {editing ? (
            <>
              <View style={s.chipWrap}>
                {[...new Set([...INTEREST_SUGGESTIONS, ...interests])].map((label) => {
                  const on = interests.some((i) => i.toLowerCase() === label.toLowerCase());
                  return (
                    <TouchableOpacity key={label} style={[s.chip, on && s.chipOn]} onPress={() => toggleInterest(label)}>
                      <Text style={[s.chipText, on && s.chipTextOn]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput style={s.textInput} value={customInterest} onChangeText={setCustomInterest}
                onSubmitEditing={addCustomInterest} returnKeyType="done" maxLength={30}
                placeholder="Add your own and press return" placeholderTextColor={colors.subtext} />
              <Text style={s.hint}>{interests.length}/{MAX_INTERESTS} · used to recommend pods</Text>
            </>
          ) : userProfile.interests.length ? (
            <View style={s.chipWrap}>
              {userProfile.interests.map((label) => (
                <View key={label} style={[s.chip, s.chipOn]}>
                  <Text style={[s.chipText, s.chipTextOn]}>{label}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={s.bioText}>Add interests to get pod recommendations.</Text>
          )}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Account</Text>
          {[
            { label: 'Email', value: userProfile.email },
            { label: 'University', value: userProfile.university },
          ].map((item) => (
            <View key={item.label} style={s.infoRow}>
              <Text style={s.infoLabel}>{item.label}</Text>
              <Text style={s.infoValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        {!editing && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Chats</Text>
            <TouchableOpacity style={s.linkRow} accessibilityRole="button" onPress={() => setBackgroundOpen(true)}>
              <Ionicons name="color-palette-outline" size={18} color={colors.subtext} />
              <Text style={s.linkRowText}>Chat background</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.subtext} />
            </TouchableOpacity>
          </View>
        )}

        {!editing && <BlockedUsersSection />}

        {editing ? (
          <View style={s.editActions}>
            <TouchableOpacity style={s.cancelBtn} onPress={() => setEditing(false)}>
              <Text style={s.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.saveBtn} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.saveBtnText}>Save</Text>}
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={s.editBtn} onPress={startEditing}>
            <Ionicons name="pencil" size={16} color={colors.primary} />
            <Text style={s.editBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        )}

        {!editing && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>About Pods</Text>
            {[
              { label: 'Help & support', icon: 'help-circle-outline' as const, url: LINKS.support },
              { label: 'Privacy Policy', icon: 'shield-checkmark-outline' as const, url: LINKS.privacy },
              { label: 'Terms of Use', icon: 'document-text-outline' as const, url: LINKS.terms },
            ].map((item) => (
              <TouchableOpacity
                key={item.label}
                style={s.linkRow}
                onPress={() => Linking.openURL(item.url)}
                accessibilityRole="link"
              >
                <Ionicons name={item.icon} size={18} color={colors.subtext} />
                <Text style={s.linkRowText}>{item.label}</Text>
                <Ionicons name="open-outline" size={16} color={colors.subtext} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {!editing && (
          <TouchableOpacity style={s.deleteBtn} onPress={() => setDeleteVisible(true)} testID="delete-account-open">
            <Ionicons name="trash-outline" size={16} color={colors.danger} />
            <Text style={s.deleteBtnText}>Delete account</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
      <ChatBackgroundPicker visible={backgroundOpen} onClose={() => setBackgroundOpen(false)} />
      <DeleteAccountModal visible={deleteVisible} onClose={() => setDeleteVisible(false)} />
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  title: { fontFamily: FONTS.display, fontSize: 28, fontWeight: '800', color: c.text },
  headerActions: { flexDirection: 'row', gap: 4 },
  iconBtn: { padding: 6 },
  scroll: { padding: 20, paddingBottom: 40 },
  profileCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: c.card, borderRadius: 6, padding: 20, marginBottom: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  profileInfo: { marginLeft: 16, flex: 1 },
  name: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '800', color: c.text, marginBottom: 6 },
  nameInput: { fontSize: 20, fontWeight: '700', color: c.text, borderBottomWidth: 2, borderBottomColor: c.primary, paddingBottom: 4, marginBottom: 6 },
  universityBadge: { backgroundColor: c.primaryGlow, borderRadius: 4, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 6 },
  universityBadgeText: { fontSize: 12, color: c.primary, fontWeight: '600' },
  joinDate: { fontSize: 12, color: c.subtext },
  statsRow: { flexDirection: 'row', backgroundColor: c.card, borderRadius: 6, padding: 16, marginBottom: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: FONTS.display, fontSize: 24, fontWeight: '800', color: c.primary },
  statLabel: { fontSize: 12, color: c.subtext, marginTop: 4 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: c.subtext, marginBottom: 12 },
  bioText: { fontSize: 15, color: c.text, lineHeight: 22 },
  bioInput: { backgroundColor: c.inputBackground, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: c.text, borderWidth: 1.5, borderColor: c.primary, height: 90, textAlignVertical: 'top' },
  textInput: { backgroundColor: c.inputBackground, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: c.text, borderWidth: 1.5, borderColor: c.inputBorder },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1.5, borderColor: c.border },
  chipOn: { backgroundColor: c.primaryGlow, borderColor: c.primary },
  chipText: { fontSize: 13, color: c.subtext, fontWeight: '500' },
  chipTextOn: { color: c.primary, fontWeight: '600' },
  hint: { fontSize: 12, color: c.subtext, marginTop: 6 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  infoLabel: { fontSize: 14, color: c.subtext },
  infoValue: { fontSize: 14, fontWeight: '500', color: c.text, flex: 1, textAlign: 'right' },
  editActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, borderWidth: 1.5, borderColor: c.border, borderRadius: 6, paddingVertical: 14, alignItems: 'center' },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: c.subtext },
  saveBtn: { flex: 1, backgroundColor: c.primary, borderRadius: 6, paddingVertical: 14, alignItems: 'center' },
  saveBtnText: { fontSize: 15, fontWeight: '700', color: c.onPrimary },
  editBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: c.primary, borderRadius: 6, paddingVertical: 14, gap: 8, marginTop: 8 },
  editBtnText: { fontSize: 15, fontWeight: '600', color: c.primary },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  linkRowText: { flex: 1, fontSize: 15, color: c.text },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8, marginTop: 24 },
  deleteBtnText: { fontSize: 14, fontWeight: '600', color: c.danger },
});
