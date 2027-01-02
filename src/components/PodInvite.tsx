import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { FONTS } from '../constants/typography';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { joinPodWithCode } from '../services/pods';
import { getPodInvite, PodInvitePreview } from '../services/share';
import { success } from '../utils/haptics';
import FieldError from './FieldError';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  podId: string;
  /** From the link. */
  code: string;
  onJoined: () => void;
  onClose: () => void;
}

/** Someone followed a link to a private pod they aren't in yet. */
export default function PodInvite({ podId, code, onJoined, onClose }: Props) {
  const { colors } = useTheme();
  const { userProfile, refreshProfile } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'error'>('loading');
  const [pod, setPod] = useState<PodInvitePreview | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string>();

  useEffect(() => {
    let cancelled = false;
    getPodInvite(podId, code)
      .then((found) => {
        if (cancelled) return;
        setPod(found);
        setState(found ? 'ready' : 'gone');
      })
      .catch((err: unknown) => {
        console.warn('Could not load the invite', err);
        if (!cancelled) setState('error');
      });
    return () => {
      cancelled = true;
    };
  }, [podId, code, attempt]);

  const join = async () => {
    setJoining(true);
    setJoinError(undefined);
    try {
      await joinPodWithCode(code, userProfile?.uid ?? '');
      void success();
      await refreshProfile();
      onJoined();
    } catch (err: unknown) {
      setJoinError(err instanceof Error ? err.message : 'Could not join. Please try again.');
    } finally {
      setJoining(false);
    }
  };

  const button = (label: string, onPress: () => void, filled = false) => (
    <PressableScale
      onPress={onPress}
      disabled={joining}
      accessibilityLabel={label}
      style={[s.button, { backgroundColor: filled ? colors.primary : 'transparent' }]}
    >
      {filled && joining ? (
        <ActivityIndicator color={colors.onPrimary} />
      ) : (
        <Text style={[s.buttonText, { color: filled ? colors.onPrimary : colors.primary }]}>
          {label}
        </Text>
      )}
    </PressableScale>
  );

  if (state === 'loading') return <ActivityIndicator size="large" color={colors.primary} />;
  return (
    <View style={s.box}>
      {state === 'ready' && pod ? (
        <>
          <Text style={[s.kicker, { color: colors.primary }]}>You’re invited</Text>
          <Text style={[s.name, { color: colors.text }]} accessibilityRole="header">
            {pod.name}
          </Text>
          <Text style={[s.text, { color: colors.subtext }]}>
            {`Private pod · ${pod.members} member${pod.members === 1 ? '' : 's'}`}
          </Text>
          {pod.description ? (
            <Text style={[s.text, { color: colors.text }]}>{pod.description}</Text>
          ) : null}
          <FieldError message={joinError} />
          {button('Join pod', join, true)}
          {button('Not now', onClose)}
        </>
      ) : (
        <>
          <Text style={[s.text, { color: colors.text }]}>
            {state === 'gone'
              ? 'This invite link no longer works. Ask whoever sent it for a new one.'
              : 'Couldn’t load this invite. Check your connection.'}
          </Text>
          {state === 'error'
            ? button(
                'Try again',
                () => {
                  setState('loading');
                  setAttempt((n) => n + 1);
                },
                true,
              )
            : null}
          {button('Go back', onClose)}
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { alignSelf: 'stretch', paddingHorizontal: 32, gap: 12 },
  kicker: { fontSize: 14, fontWeight: '700' },
  name: { fontFamily: FONTS.display, fontSize: 32, lineHeight: 38, fontWeight: '800' },
  text: { fontSize: 16, lineHeight: 23 },
  button: { minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
