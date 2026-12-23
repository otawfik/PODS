import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Reads a form message aloud once.
 * iOS: queued, so several errors appearing together are all read instead of
 * each interrupting the last. Android: nothing here; the message's
 * `accessibilityLiveRegion` makes TalkBack read it, and announcing as well
 * would read it twice.
 */
export function announce(message: string): void {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
}
