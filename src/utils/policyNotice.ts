import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LINKS } from '../constants/links';

// The privacy policy promises to say so in the app when it changes in a way
// that matters. Change VERSION and the text together with site/privacy.
const KEY = '@pods_policy_seen';
const VERSION = 'photos-and-gifs';

/** Someone signing up agrees to the current policy, so they need no notice. */
export async function markPolicySeen(): Promise<void> {
  await AsyncStorage.setItem(KEY, VERSION).catch(() => {});
}

/** Shows what changed, once per phone. */
export async function showPolicyNotice(): Promise<void> {
  // If storage fails, stay quiet rather than ask at every launch.
  const seen = await AsyncStorage.getItem(KEY).catch(() => VERSION);
  if (seen === VERSION) return;
  await markPolicySeen();
  Alert.alert(
    'We updated our Privacy Policy',
    'Pods now has photos and GIFs. Photos you add are checked by Claude, an AI service from Anthropic. GIFs come from KLIPY, which gets what you search for and your IP address.',
    [
      { text: 'Read It', onPress: () => void Linking.openURL(LINKS.privacy) },
      { text: 'OK', style: 'default' },
    ],
  );
}
