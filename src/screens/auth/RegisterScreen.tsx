import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
  Linking,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { registerUser } from '../../services/auth';
import { isEduEmail, getUniversityFromEmail } from '../../constants/categories';
import { Text, TextInput } from '../../components/Typography';
import BackButton from '../../components/BackButton';
import { FONTS } from '../../constants/typography';
import { LINKS } from '../../constants/links';

type Props = { navigation: NativeStackNavigationProp<AuthStackParamList, 'Register'> };

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { startVerification } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState('');

  const detectedUniversity = email.includes('@') && isEduEmail(email) ? getUniversityFromEmail(email) : null;

  const handleEmailChange = (val: string) => {
    setEmail(val);
    setEmailError(val.includes('@') && !isEduEmail(val) ? 'Please use your .edu college email address' : '');
  };

  // The button and the keyboard's "go" key can both fire before the
  // loading state re-renders; the ref lets only the first one through.
  const submitting = useRef(false);
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleRegister = async () => {
    if (submitting.current) return;
    if (!displayName.trim()) return Alert.alert('Error', 'Please enter your name');
    if (!isEduEmail(email)) return Alert.alert('Error', 'Please use a .edu email address');
    if (password.length < 6) return Alert.alert('Error', 'Password must be at least 6 characters');
    submitting.current = true;
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await registerUser(normalizedEmail, password, displayName.trim());
      // Account created; Supabase emailed a code. Show the code screen.
      startVerification(normalizedEmail);
    } catch (err: any) {
      Alert.alert('Registration Failed', err.message);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const s = makeStyles(colors);

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <BackButton onPress={() => navigation.goBack()} color={colors.primary} style={s.backBtn} />
          <Text style={s.title}>Create Account</Text>
          <Text style={s.subtitle}>Join your campus community</Text>

          <View style={s.field}>
            <Text style={s.label}>Display Name</Text>
            <TextInput style={s.input} placeholder="Your name" placeholderTextColor={colors.subtext}
              value={displayName} onChangeText={setDisplayName} autoCapitalize="words"
              accessibilityLabel="Display Name" textContentType="name" autoComplete="name" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => emailRef.current?.focus()} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>College Email</Text>
            <TextInput ref={emailRef} style={[s.input, emailError ? s.inputError : null]} placeholder="you@university.edu"
              placeholderTextColor={colors.subtext} value={email} onChangeText={handleEmailChange}
              keyboardType="email-address" autoCapitalize="none"
              accessibilityLabel="College Email" textContentType="username" autoComplete="email" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
            {emailError ? (
              <Text style={s.errorText}>{emailError}</Text>
            ) : detectedUniversity ? (
              <View style={s.universityDetected}>
                <Text style={s.universityText}>🎓 {detectedUniversity}</Text>
              </View>
            ) : null}
          </View>

          <View style={s.field}>
            <Text style={s.label}>Password</Text>
            <TextInput ref={passwordRef} style={s.input} placeholder="Min. 6 characters" placeholderTextColor={colors.subtext}
              value={password} onChangeText={setPassword} secureTextEntry
              accessibilityLabel="Password" textContentType="newPassword" autoComplete="new-password"
              returnKeyType="go" onSubmitEditing={handleRegister} />
          </View>

          <TouchableOpacity style={[s.submitBtn, loading && s.submitBtnDisabled]} onPress={handleRegister} disabled={loading} accessibilityRole="button">
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.submitBtnText}>Create Account</Text>}
          </TouchableOpacity>

          {/* App Store guideline 1.2: users agree to the terms (zero tolerance for abuse). */}
          <Text style={s.legalText}>
            By creating an account, you agree to our{' '}
            <Text style={s.legalLink} onPress={() => Linking.openURL(LINKS.terms)} accessibilityRole="link">
              Terms of Use
            </Text>{' '}
            and{' '}
            <Text style={s.legalLink} onPress={() => Linking.openURL(LINKS.privacy)} accessibilityRole="link">
              Privacy Policy
            </Text>
            .
          </Text>

          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={s.loginLink} accessibilityRole="button">
            <Text style={s.loginLinkText}>Already have an account? <Text style={s.loginLinkBold}>Log In</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  scroll: { padding: 24 },
  backBtn: { alignSelf: 'flex-start', marginBottom: 24 },
  title: { fontFamily: FONTS.display, fontSize: 30, fontWeight: '800', color: c.text, marginBottom: 6 },
  subtitle: { fontSize: 16, color: c.subtext, marginBottom: 32 },
  field: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 8 },
  input: { backgroundColor: c.inputBackground, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: c.text, borderWidth: 1.5, borderColor: c.inputBorder },
  inputError: { borderColor: c.danger },
  errorText: { color: c.danger, fontSize: 12, marginTop: 6 },
  universityDetected: { backgroundColor: c.primaryGlow, borderRadius: 4, padding: 10, marginTop: 8 },
  universityText: { color: c.success, fontWeight: '600', fontSize: 13 },
  submitBtn: { backgroundColor: c.primary, borderRadius: 6, paddingVertical: 16, alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 17 },
  legalText: { color: c.subtext, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: -6, marginBottom: 20 },
  legalLink: { color: c.primary, fontWeight: '600', textDecorationLine: 'underline' },
  loginLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  loginLinkText: { color: c.subtext, fontSize: 15 },
  loginLinkBold: { color: c.primary, fontWeight: '700' },
});
