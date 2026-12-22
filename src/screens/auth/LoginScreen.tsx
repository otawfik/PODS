import React, { useRef, useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, SafeAreaView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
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
import BackButton from '../../components/BackButton';
import { FONTS } from '../../constants/typography';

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

  // The button and the keyboard's "go" key can both fire before the
  // loading state re-renders; the ref lets only the first one through.
  const submitting = useRef(false);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const handleLogin = async () => {
    if (submitting.current) return;
    if (!email.trim() || !password) return Alert.alert('Error', 'Please fill in all fields');
    submitting.current = true;
    setLoading(true);
    try {
      await loginUser(email.trim().toLowerCase(), password);
    } catch (err: any) {
      if (err instanceof EmailNotConfirmedError) {
        // Unverified account: a fresh code was sent; show the code screen.
        startVerification(err.email);
      } else {
        Alert.alert('Login Failed', err.message);
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const target = email.trim().toLowerCase();
    if (!target) {
      Alert.alert('Enter your email', 'Type your account email above, then tap "Forgot Password?"');
      return;
    }
    try {
      await sendPasswordResetCode(target);
      setResetEmail(target);
      setResetCode('');
      setNewPassword('');
      Alert.alert('Check your inbox', `A password reset code was sent to ${target}.`);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Could not send reset code');
    }
  };

  const handleResetPassword = async () => {
    if (!resetEmail) return;
    if (resetCode.trim().length < 6) return Alert.alert('Error', 'Enter the code from the email');
    if (newPassword.length < 6) return Alert.alert('Error', 'Password must be at least 6 characters');
    setResetting(true);
    try {
      // Signs the user in on success; the navigator then opens the app.
      await resetPasswordWithCode(resetEmail, resetCode, newPassword);
      Alert.alert('Password updated', 'You are now signed in with your new password.');
    } catch (err: any) {
      Alert.alert('Reset failed', err.message ?? 'That code is wrong or has expired.');
      setResetting(false);
    }
  };

  const s = makeStyles(colors);

  if (resetEmail) {
    return (
      <SafeAreaView style={s.container}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
            <BackButton onPress={() => setResetEmail(null)} color={colors.primary} style={s.backBtn} />
            <Text style={s.title}>Reset Password</Text>
            <Text style={s.subtitle}>Enter the code we sent to {resetEmail} and choose a new password.</Text>

            <View style={s.field}>
              <Text style={s.label}>Reset code</Text>
              <TextInput style={s.input} placeholder="123456" placeholderTextColor={colors.subtext}
                value={resetCode} onChangeText={(v) => setResetCode(v.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={10} />
            </View>

            <View style={s.field}>
              <Text style={s.label}>New password</Text>
              <TextInput style={s.input} placeholder="Min. 6 characters" placeholderTextColor={colors.subtext}
                value={newPassword} onChangeText={setNewPassword} secureTextEntry
              accessibilityLabel="New password" textContentType="newPassword" autoComplete="new-password" />
            </View>

            <TouchableOpacity style={[s.submitBtn, resetting && s.submitBtnDisabled]} onPress={handleResetPassword} disabled={resetting}>
              {resetting ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.submitBtnText}>Set New Password</Text>}
            </TouchableOpacity>

            <TouchableOpacity onPress={handleForgotPassword} style={s.forgotLink} accessibilityRole="button">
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
        <View style={s.content}>
          <BackButton onPress={() => navigation.goBack()} color={colors.primary} style={s.backBtn} />
          <Text style={s.title}>Welcome Back</Text>
          <Text style={s.subtitle}>Sign in to your account</Text>

          <View style={s.field}>
            <Text style={s.label}>Email</Text>
            <TextInput style={s.input} placeholder="you@university.edu" placeholderTextColor={colors.subtext}
              value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"
              accessibilityLabel="Email" textContentType="username" autoComplete="email" returnKeyType="next"
              submitBehavior="submit" onSubmitEditing={() => passwordRef.current?.focus()} />
          </View>

          <View style={s.field}>
            <Text style={s.label}>Password</Text>
            <TextInput ref={passwordRef} style={s.input} placeholder="Your password" placeholderTextColor={colors.subtext}
              value={password} onChangeText={setPassword} secureTextEntry
              accessibilityLabel="Password" textContentType="password" autoComplete="current-password"
              returnKeyType="go" onSubmitEditing={handleLogin} />
          </View>

          <TouchableOpacity style={[s.submitBtn, loading && s.submitBtnDisabled]} onPress={handleLogin} disabled={loading} accessibilityRole="button">
            {loading ? <ActivityIndicator color={colors.onPrimary} /> : <Text style={s.submitBtnText}>Log In</Text>}
          </TouchableOpacity>

          <TouchableOpacity onPress={handleForgotPassword} style={s.forgotLink} accessibilityRole="button">
            <Text style={s.forgotLinkText}>Forgot Password?</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('Register')} style={s.registerLink} accessibilityRole="button">
            <Text style={s.registerLinkText}>Don&apos;t have an account? <Text style={s.registerLinkBold}>Sign Up</Text></Text>
          </TouchableOpacity>
        </View>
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
  submitBtn: { backgroundColor: c.primary, borderRadius: 6, paddingVertical: 16, alignItems: 'center', marginTop: 8, marginBottom: 20 },
  submitBtnDisabled: { opacity: 0.6 },
  submitBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 17 },
  forgotLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44, marginBottom: 8 },
  forgotLinkText: { color: c.primary, fontSize: 14, fontWeight: '600' },
  registerLink: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  registerLinkText: { color: c.subtext, fontSize: 15 },
  registerLinkBold: { color: c.primary, fontWeight: '700' },
});
