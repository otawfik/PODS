import React, { useState } from 'react';
import {
  View, StyleSheet, ScrollView, TouchableOpacity, Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { logoutUser } from '../../services/auth';
import ProfileHeader from '../../components/ProfileHeader';
import ChatBackgroundPicker from '../../components/ChatBackgroundPicker';
import DeleteAccountModal from '../../components/DeleteAccountModal';
import BlockedUsersSection from '../../components/BlockedUsersSection';
import { Text } from '../../components/Typography';
import { FONTS } from '../../constants/typography';
import { LINKS } from '../../constants/links';
import { ProfileStackParamList } from '../../types';

type Props = { navigation: NativeStackNavigationProp<ProfileStackParamList, 'ProfileMain'> };

export default function ProfileScreen({ navigation }: Props) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { userProfile } = useAuth();
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);

  if (!userProfile) return null;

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
        <View style={s.headerCard}>
          <ProfileHeader person={userProfile} />
          <TouchableOpacity accessibilityRole="button" style={s.editBtn} onPress={() => navigation.navigate('EditProfile')}>
            <Ionicons name="pencil" size={16} color={colors.primary} />
            <Text style={s.editBtnText}>Edit profile</Text>
          </TouchableOpacity>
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
          <Text style={s.bioText}>{userProfile.bio || 'No bio yet.'}</Text>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Interests</Text>
          {userProfile.interests.length ? (
            <View style={s.chipWrap}>
              {userProfile.interests.map((label) => (
                <View key={label} style={s.chip}>
                  <Text style={s.chipText}>{label}</Text>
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
            { label: 'Member since', value: joinDate },
          ].map((item) => (
            <View key={item.label} style={s.infoRow}>
              <Text style={s.infoLabel}>{item.label}</Text>
              <Text style={s.infoValue}>{item.value}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Chats</Text>
          <TouchableOpacity style={s.linkRow} accessibilityRole="button" onPress={() => setBackgroundOpen(true)}>
            <Ionicons name="color-palette-outline" size={18} color={colors.subtext} />
            <Text style={s.linkRowText}>Chat background</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.subtext} />
          </TouchableOpacity>
        </View>

        <BlockedUsersSection />

        <View style={s.section}>
          <Text style={s.sectionTitle}>About Pods</Text>
          {[
            { label: 'Help & support', icon: 'help-circle-outline' as const, url: LINKS.support },
            { label: 'Remove a photo of me', icon: 'image-outline' as const, url: LINKS.removePhoto },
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

        <TouchableOpacity style={s.deleteBtn} onPress={() => setDeleteVisible(true)} testID="delete-account-open">
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <Text style={s.deleteBtnText}>Delete account</Text>
        </TouchableOpacity>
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
  headerCard: { marginBottom: 16, gap: 12 },
  statsRow: { flexDirection: 'row', backgroundColor: c.card, borderRadius: 6, padding: 16, marginBottom: 20, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontFamily: FONTS.display, fontSize: 24, fontWeight: '800', color: c.primary },
  statLabel: { fontSize: 12, color: c.subtext, marginTop: 4 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', color: c.subtext, marginBottom: 12 },
  bioText: { fontSize: 15, color: c.text, lineHeight: 22 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1.5, backgroundColor: c.primaryGlow, borderColor: c.primary },
  chipText: { fontSize: 13, color: c.primary, fontWeight: '600' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.border },
  infoLabel: { fontSize: 14, color: c.subtext },
  infoValue: { fontSize: 14, fontWeight: '500', color: c.text, flex: 1, textAlign: 'right' },
  editBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: c.primary, borderRadius: 6, paddingVertical: 14, gap: 8 },
  editBtnText: { fontSize: 15, fontWeight: '600', color: c.primary },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  linkRowText: { flex: 1, fontSize: 15, color: c.text },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, gap: 8, marginTop: 24 },
  deleteBtnText: { fontSize: 14, fontWeight: '600', color: c.danger },
});
