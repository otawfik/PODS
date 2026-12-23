import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, SafeAreaView, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import {
  loginUser,
  EmailNotConfirmedError,
  sendPasswordResetCode,
  resetPasswordWithCode,
} from '../../services/auth';
import { Text, TextInput } from '../../components/Typography';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import FieldError from '../../components/FieldError';
import FormMessage from '../../components/FormMessage';
import { FRIENDLY, friendlyError } from '../../utils/friendlyError';
import BackButton from '../../components/BackButton';
import { FONTS } from '../../constants/typography';

type LoginErrors = { email?: string; password?: string };
type ResetErrors = { code?: string; password?: string };

const COPY = {
  emailRequired: 'Enter your email.',
  passwordRequired: 'Enter your password.',
  forgotNeedsEmail: 'Enter your email first, then tap Forgot Password?',
  sendFailed: "Couldn't send the code. Check your connection and try again.",
  codeRequired: 'Enter the 6-digit code from the email.',
  passwordShort: 'Use at least 6 characters.',
};

type Props = { navigation: NativeStackNavigationProp<AuthStackParamList, 'Login'> };

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { startVerification } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  // Password reset: after "Forgot Password?" the user enters the emailed code
  // and a new password on this same screen.
  const [resetEmail, setResetEmail] = useState<string | null>(null);
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetting, setResetting] = useState(false);
  const [errors, setErrors] = useState<LoginErrors>({});
  const [formError, setFormError] = useState('');
  const [resetErrors, setResetErrors] = useState<ResetErrors>({});
  const [resetFormError, setResetFormError] = useState('');
  const [resetNote, setResetNote] = useState('');
  // Bumped on every sent code: remounts the note so a repeat is read out again.
  const [resetNoteKey, setResetNoteKey] = useState(0);

  // Editing a field clears its own error and the form's server error.
  const editLogin = (field: keyof LoginErrors, set: (v: string) => void) => (val: string) => {
    set(val);
    setFormError('');
    setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const editReset = (field: keyof ResetErrors, set: (v: string) => void) => (val: string) => {
    set(val);
    setResetFormError('');
    setResetErrors((e) => ({ ...e, [field]: undefined }));
  };

  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleLogin = async () => {
    const found: LoginErrors = {
      email: email.trim() ? undefined : COPY.emailRequired,
      password: password ? undefined : COPY.passwordRequired,
    };
    setErrors(found);
    setFormError('');
    if (found.email || found.password) return;
    setLoading(true);
    try {
      await loginUser(email.trim().toLowerCase(), password);
    } catch (err: unknown) {
      if (err instanceof EmailNotConfirmedError) {
        // Unverified account: a fresh code was sent; show the code screen.
        startVerification(err.email);
      } else {
        setFormError(friendlyError(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const target = email.trim().toLowerCase();
    if (!target) {
      setErrors((e) => ({ ...e, email: COPY.forgotNeedsEmail }));
      return;
    }
    const onResetStep = resetEmail !== null;
    // Cleared first so a second resend shows (and announces) the note again.
    setResetNote('');
    try {
      await sendPasswordResetCode(target);
      setResetEmail(target);
      setFormError('');
      if (!onResetStep) {
        setResetCode('');
        setNewPassword('');
        setResetErrors({});
      }
      setResetFormError('');
      setResetErrors((e) => ({ ...e, code: undefined }));
      setResetNote(`We sent a code to ${target}.`);
      setResetNoteKey((k) => k + 1);
    } catch (err: unknown) {
      const message = friendlyError(err, COPY.sendFailed);
      if (onResetStep) {
        setResetNote('');
        setResetFormError(message);
      } else {
        setFormError(message);
      }
    }
  };

  const handleResetPassword = async () => {
    if (!resetEmail) return;
    const found: ResetErrors = {
      code: resetCode.trim().length >= 6 ? undefined : COPY.codeRequired,
      password: newPassword.length >= 6 ? undefined : COPY.passwordShort,
    };
    setResetErrors(found);
    setResetFormError('');
    if (found.code || found.password) return;
    setResetting(true);
    try {
      // Signs the user in on success; the navigator then opens the app,
      // which is the confirmation.
      await resetPasswordWithCode(resetEmail, resetCode, newPassword);
    } catch (err: unknown) {
      const message = friendlyError(err, FRIENDLY.badCode);
      setResetNote('');
      if (message === FRIENDLY.badCode) setResetErrors((e) => ({ ...e, code: message }));
      else setResetFormError(message);
      setResetting(false);
    }
  };

  // One request at a time, whatever the button and keyboard do.
  const logIn = useSingleFlight(handleLogin);
  const sendResetCode = useSingleFlight(handleForgotPassword);
  const submitNewPassword = useSingleFlight(handleResetPassword);

  const s = makeStyles(colors);

  if (resetEmail) {
    return (
      <SafeAreaView style={s.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <BackButton onPress={() => setResetEmail(null)} color={colors.primary} style={s.backBtn} />
            <Text style={s.title}>Reset Password</Text>
            <Text style={s.subtitle}>Enter the code we sent to {resetEmail} and choose a new password.</Text>
            <FormMessage key={resetNoteKey} message={resetNote} tone="success" />

            <View style={s.field}>
              <Text style={s.label}>Reset code</Text>
              <TextInput style={[s.input, resetErrors.code ? s.inputError : null]} placeholder="123456" placeholderTextColor={colors.subtext}
                value={resetCode} onChangeText={(v) => editReset('code', setResetCode)(v.replace(/[^0-9]/g, ''))}
                accessibilityLabel="Reset code"
                keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={10} />
              <FieldError message={resetErrors.code} />
            </View>

            <View style={s.field}>
              <Text style={s.label}>New password</Text>
              <TextInput style={[s.input, resetErrors.password ? s.inputError : null]} placeholder="Min. 6 characters" placeholderTextColor={colors.subtext}
                value={newPassword} onChangeText={editReset('password', setNewPassword)} secureTextEntry
                accessibilityLabel="New password" textContentType="newPassword" autoComplete="new-password"
                returnKeyType="go" onSubmitEditing={submitNewPassword} />
              <FieldError message={resetErrors.password} />
            </View>

            <FormMessage message={resetFormError} tone="error" />

            <TouchableOpacity style={[s.submitBtn, resetting && s.submitBtnDisabled]} onPress={submitNewPassword} disabled={resetting} accessibilityRole="button">
              {resetting ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.submitBtnText}>Set New Password</Text>}
            </TouchableOpacity>

            <TouchableOpacity onPress={sendResetCode} style={s.forgotLink} accessibilityRole="button">
              <Text style={s.forgotLinkText}>Resend code</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <BackButton onPress={() => navigation.goBack()} color={colors.primary} style={s.backBtn} />
          <Text style={s.title}>Welcome Back</Text>
          <Text style={s.subtitle}>Sign in to your account</Text>

          <View style={s.field}>
            <Text style={s.label}>Email</Text>
            <TextInput style={[s.input, errors.email ? s.inputError : null]} placeholder="you@university.edu" placeholderTextColor={colors.subtext}
              value={email} onChangeText={editLogin('email', setEmail)} keyboardType="email-address" autoCapitalize="none"
              accessibilityLabel="Email" textContentType="username" autoComplete="email" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
            <FieldError message={errors.email} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>Password</Text>
            <TextInput ref={passwordRef} style={[s.input, errors.password ? s.inputError : null]} placeholder="Your password" placeholderTextColor={colors.subtext}
              value={password} onChangeText={editLogin('password', setPassword)} secureTextEntry
              accessibilityLabel="Password" textContentType="password" autoComplete="current-password"
              returnKeyType="go" onSubmitEditing={logIn} />
            <FieldError message={errors.password} />
          </View>

          <FormMessage message={formError} tone="error" />

          <TouchableOpacity style={[s.submitBtn, loading && s.submitBtnDisabled]} onPress={logIn} disabled={loading} accessibilityRole="button">
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.submitBtnText}>Log In</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={sendResetCode} style={s.forgotLink} accessibilityRole="button">
            <Text style={s.forgotLinkText}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Register')} style={s.registerLink} accessibilityRole="button">
            <Text style={s.registerLinkText}>Don&apos;t have an account? <Text style={s.registerLinkBold}>Sign Up</Text></Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  content: { flexGrow: 1, padding: 24 },
  backBtn: { alignSelf: 'flex-start', marginBottom: 32 },
  title: { fontFamily: FONTS.display, fontSize: 30, fontWeight: '800', color: c.text, marginBottom: 6 },
  subtitle: { fontSize: 16, color: c.subtext, marginBottom: 40 },
  field: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 8 },
  input: { backgroundColor: c.inputBackground, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, color: c.text, borderWidth: 1.5, borderColor: c.inputBorder },
  inputError: { borderColor: c.danger },
  submitBtn: { backgroundColor: c.primary, borderRadius: 6, paddingVertical: 16, alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 17 },
  forgotLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginBottom: 8 },
  forgotLinkText: { color: c.primary, fontSize: 14, fontWeight: '600' },
  registerLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  registerLinkText: { color: c.subtext, fontSize: 15 },
  registerLinkBold: { color: c.primary, fontWeight: '700' },
});
