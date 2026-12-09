import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { AuthStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { FONTS } from '../../constants/typography';
import { mastheadDate } from '../../utils/dates';
import { Text } from '../../components/Typography';

type Props = { navigation: NativeStackNavigationProp<AuthStackParamList, 'Welcome'> };

const FEATURES: { icon: keyof typeof Ionicons.glyphMap; label: string }[] = [
  { icon: 'people-outline', label: 'Join pods for your classes, clubs and interests' },
  { icon: 'calendar-outline', label: 'Post and join real activities around campus' },
  { icon: 'chatbubbles-outline', label: 'Chat with the group until it’s over' },
];

export default function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const s = makeStyles(colors);

  return (
    <SafeAreaView style={s.container}>
      <View style={s.top}>
        <View style={s.mastheadRow}>
          <Text style={s.edition}>CAMPUS EDITION</Text>
          <Text style={s.edition}>{mastheadDate()}</Text>
        </View>
        <View style={s.ruleThick} />
        <View style={s.ruleThin} />
        <Text style={s.logo}>Pods</Text>
        <View style={s.ruleThin} />
        <Text style={s.tagline}>Do what you want to do,{'\n'}with good company.</Text>
      </View>

      <View style={s.features}>
        {FEATURES.map((f) => (
          <View key={f.label} style={s.featureItem}>
            <Ionicons name={f.icon} size={22} color={colors.primary} />
            <Text style={s.featureLabel}>{f.label}</Text>
          </View>
        ))}
      </View>

      <View style={s.buttons}>
        <TouchableOpacity style={s.primaryBtn} onPress={() => navigation.navigate('Register')} accessibilityRole="button">
          <Text style={s.primaryBtnText}>Get started</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.secondaryBtn} onPress={() => navigation.navigate('Login')} accessibilityRole="button">
          <Text style={s.secondaryBtnText}>I already have an account</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  top: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  mastheadRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  edition: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: c.subtext },
  ruleThick: { height: 2, backgroundColor: c.text },
  ruleThin: { height: 1, backgroundColor: c.text, marginTop: 2 },
  logo: { fontFamily: FONTS.display, fontSize: 88, fontWeight: '800', color: c.text, textAlign: 'center', lineHeight: 104, marginVertical: 6 },
  tagline: { fontFamily: FONTS.display, fontSize: 22, fontWeight: '600', color: c.text, textAlign: 'center', lineHeight: 30, marginTop: 20 },
  features: { paddingHorizontal: 32, marginBottom: 28, gap: 16 },
  featureItem: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  featureLabel: { flex: 1, fontSize: 15, color: c.text, lineHeight: 21 },
  buttons: { paddingHorizontal: 24, paddingBottom: 24 },
  primaryBtn: { backgroundColor: c.primary, borderRadius: 6, minHeight: 54, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  primaryBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 17 },
  secondaryBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryBtnText: { color: c.text, fontSize: 15, fontWeight: '600' },
});
