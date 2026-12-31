import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, SafeAreaView, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform,
  Linking,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { registerUser } from '../../services/auth';
import { isEduEmail, getUniversityFromEmail } from '../../constants/categories';
import { Text, TextInput } from '../../components/Typography';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import FieldError from '../../components/FieldError';
import FormMessage from '../../components/FormMessage';
import { friendlyError } from '../../utils/friendlyError';
import BackButton from '../../components/BackButton';
import { FONTS } from '../../constants/typography';
import { LINKS } from '../../constants/links';
import { markPolicySeen } from '../../utils/policyNotice';

type Props = { navigation: NativeStackNavigationProp<AuthStackParamList, 'Register'> };

type FieldErrors = { name?: string; email?: string; password?: string };

const COPY = {
  nameRequired: 'Enter your name.',
  eduEmail: 'Use your .edu college email.',
  passwordShort: 'Use at least 6 characters.',
};

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { startVerification } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');

  const detectedUniversity = email.includes('@') && isEduEmail(email) ? getUniversityFromEmail(email) : null;

  // Editing a field clears its own error and any server error.
  const edit = (field: keyof FieldErrors, set: (v: string) => void) => (val: string) => {
    set(val);
    setFormError('');
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const handleEmailChange = (val: string) => {
    edit('email', setEmail)(val);
    // Point out a non-.edu address while typing, once it has an @.
    if (val.includes('@') && !isEduEmail(val)) setErrors((e) => ({ ...e, email: COPY.eduEmail }));
  };

  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleRegister = async () => {
    const found: FieldErrors = {
      name: displayName.trim() ? undefined : COPY.nameRequired,
      email: isEduEmail(email) ? undefined : COPY.eduEmail,
      password: password.length >= 6 ? undefined : COPY.passwordShort,
    };
    setErrors(found);
    setFormError('');
    if (found.name || found.email || found.password) return;
    setLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      await registerUser(normalizedEmail, password, displayName.trim());
      void markPolicySeen(); // They just agreed to the current one.
      // Account created; Supabase emailed a code. Show the code screen.
      startVerification(normalizedEmail);
    } catch (err: unknown) {
      setFormError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  };

  // One request at a time, whatever the button and keyboard do.
  const register = useSingleFlight(handleRegister);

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
            <TextInput style={[s.input, errors.name ? s.inputError : null]} placeholder="Your name" placeholderTextColor={colors.subtext}
              value={displayName} onChangeText={edit('name', setDisplayName)} autoCapitalize="words"
              accessibilityLabel="Display Name" textContentType="name" autoComplete="name" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => emailRef.current?.focus()} />
            <FieldError message={errors.name} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>College Email</Text>
            <TextInput ref={emailRef} style={[s.input, errors.email ? s.inputError : null]} placeholder="you@university.edu"
              placeholderTextColor={colors.subtext} value={email} onChangeText={handleEmailChange}
              keyboardType="email-address" autoCapitalize="none"
              accessibilityLabel="College Email" textContentType="username" autoComplete="email" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
            {errors.email ? (
              <FieldError message={errors.email} />
            ) : detectedUniversity ? (
              <View style={s.universityDetected}>
                <Text style={s.universityText}>🎓 {detectedUniversity}</Text>
              </View>
            ) : null}
          </View>

          <View style={s.field}>
            <Text style={s.label}>Password</Text>
            <TextInput ref={passwordRef} style={[s.input, errors.password ? s.inputError : null]} placeholder="Min. 6 characters" placeholderTextColor={colors.subtext}
              value={password} onChangeText={edit('password', setPassword)} secureTextEntry
              accessibilityLabel="Password" textContentType="newPassword" autoComplete="new-password"
              returnKeyType="go" onSubmitEditing={register} />
            <FieldError message={errors.password} />
          </View>

          <FormMessage message={formError} tone="error" />

          <TouchableOpacity style={[s.submitBtn, loading && s.submitBtnDisabled]} onPress={register} disabled={loading} accessibilityRole="button">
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
