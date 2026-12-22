import React, { useState } from 'react';
import {
  View, StyleSheet, TouchableOpacity, SafeAreaView, ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { verifyEmailCode, resendVerificationCode } from '../../services/auth';
import { Text, TextInput } from '../../components/Typography';
import { useSingleFlight } from '../../hooks/useSingleFlight';
import FieldError from '../../components/FieldError';
import FormMessage from '../../components/FormMessage';
import { FRIENDLY, friendlyError } from '../../utils/friendlyError';
import { FONTS } from '../../constants/typography';

/**
 * Gate shown after sign-up (or a login attempt on an unverified account).
 * PODS is students-only, so the user must enter the code emailed to their
 * .edu address. A correct code signs them in.
 */
const CODE_REQUIRED = 'Enter the 6-digit code from the email.';
const SEND_FAILED = "Couldn't send the code. Check your connection and try again.";

export default function VerifyEmailScreen() {
  const { colors } = useTheme();
  const { pendingVerificationEmail, cancelVerification } = useAuth();
  const [code, setCode] = useState('');
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [resendNote, setResendNote] = useState('');
  // Bumped on every sent code: remounts the note so a repeat is read out again.
  const [resendNoteKey, setResendNoteKey] = useState(0);
  const [resendError, setResendError] = useState('');

  const email = pendingVerificationEmail ?? '';

  const handleResend = async () => {
    setResending(true);
    setResendNote('');
    setResendError('');
    try {
      await resendVerificationCode(email);
      setResendNote(`New code sent to ${email}.`);
      setResendNoteKey((k) => k + 1);
      setCodeError('');
    } catch (err: unknown) {
      setResendError(friendlyError(err, SEND_FAILED));
    } finally {
      setResending(false);
    }
  };

  const handleVerify = async () => {
    if (code.trim().length < 6) {
      setCodeError(CODE_REQUIRED);
      return;
    }
    setCodeError('');
    setChecking(true);
    try {
      // On success the auth listener signs the user in and leaves this screen.
      await verifyEmailCode(email, code);
    } catch (err: unknown) {
      setCodeError(friendlyError(err, FRIENDLY.badCode));
      setChecking(false);
    }
  };

  // One request at a time, however fast the buttons are tapped.
  const verify = useSingleFlight(handleVerify);
  const resend = useSingleFlight(handleResend);

  const s = makeStyles(colors);

  return (
    <SafeAreaView style={s.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <View style={[s.iconCircle, { backgroundColor: colors.primaryGlow }]}>
            <Ionicons name="mail-unread-outline" size={44} color={colors.primary} />
          </View>
          <Text style={s.title}>Verify your email</Text>
          <Text style={s.subtitle}>
            We sent a verification code to{'\n'}
            <Text style={s.email}>{email}</Text>
            {'\n\n'}PODS is for verified students only — enter the code below.
          </Text>

          <TextInput
            style={[s.codeInput, codeError ? s.codeInputError : null]}
            value={code}
            onChangeText={(v) => {
              setCode(v.replace(/[^0-9]/g, ''));
              setCodeError('');
            }}
            accessibilityLabel="Verification code"
            placeholder="123456"
            placeholderTextColor={colors.subtext}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={10}
            autoFocus
          />
          <View style={s.feedback}>
            <FieldError message={codeError} />
          </View>

          <TouchableOpacity style={s.primaryBtn} onPress={verify} disabled={checking} accessibilityRole="button">
            {checking
              ? <ActivityIndicator color={colors.onPrimary} />
              : <Text style={s.primaryBtnText}>Verify and continue</Text>}
          </TouchableOpacity>

          <TouchableOpacity style={s.secondaryBtn} onPress={resend} disabled={resending} accessibilityRole="button">
            {resending
              ? <ActivityIndicator color={colors.primary} />
              : <Text style={s.secondaryBtnText}>Resend code</Text>}
          </TouchableOpacity>
          <View style={s.feedback}>
            <FormMessage key={resendNoteKey} message={resendNote} tone="success" />
            <FormMessage message={resendError} tone="error" />
          </View>

          <TouchableOpacity style={s.logoutBtn} onPress={cancelVerification} accessibilityRole="button">
            <Text style={s.logoutBtnText}>Use a different account</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.background },
  // flexGrow keeps it centred on tall screens and scrollable on short ones.
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 24 },
  iconCircle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { fontFamily: FONTS.display, fontSize: 26, fontWeight: '800', color: c.text, marginBottom: 12, textAlign: 'center' },
  subtitle: { fontSize: 15, color: c.subtext, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
  email: { fontWeight: '700', color: c.text },
  codeInput: { width: '100%', backgroundColor: c.inputBackground, borderRadius: 6, paddingVertical: 14, fontSize: 24, letterSpacing: 8, textAlign: 'center', color: c.text, borderWidth: 1.5, borderColor: c.inputBorder },
  codeInputError: { borderColor: c.danger },
  feedback: { width: '100%', marginBottom: 16 },
  primaryBtn: { width: '100%', backgroundColor: c.primary, borderRadius: 6, paddingVertical: 16, alignItems: 'center', marginBottom: 12 },
  primaryBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
  secondaryBtn: { width: '100%', borderWidth: 1.5, borderColor: c.primary, borderRadius: 6, paddingVertical: 15, alignItems: 'center', marginBottom: 12 },
  secondaryBtnText: { color: c.primary, fontWeight: '600', fontSize: 15 },
  logoutBtn: { paddingVertical: 12 },
  logoutBtnText: { color: c.subtext, fontSize: 14, fontWeight: '600' },
});
