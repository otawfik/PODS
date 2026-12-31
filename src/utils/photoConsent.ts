import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@pods_photo_check_ok';

/**
 * Asked once before the first upload: photos go to an outside AI service to
 * be checked (App Store guideline 5.1.2(i): say who, and get permission).
 */
export async function askPhotoConsent(): Promise<boolean> {
  if ((await AsyncStorage.getItem(KEY).catch(() => null)) === 'yes') return true;
  const agreed = await new Promise<boolean>((resolve) => {
    Alert.alert(
      'Photos are checked first',
      'To keep Pods safe, your photo is sent to Claude, an AI service from Anthropic, which checks that it’s OK to show. After that, anyone on Pods can see it.',
      [
        { text: 'Not Now', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Agree', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
  if (agreed) await AsyncStorage.setItem(KEY, 'yes').catch(() => {});
  return agreed;
}
