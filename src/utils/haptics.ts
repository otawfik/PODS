import * as Haptics from 'expo-haptics';

/**
 * The one place Pods plays haptics, so they can be tuned or muted together.
 * Every call resolves quietly: a phone without haptics (or the web) just
 * skips the buzz, and the action it accompanies still happens.
 */
export type HapticKind = 'tap' | 'hold' | 'success' | 'warn';

async function safely(run: () => Promise<void>): Promise<void> {
  if (process.env.EXPO_OS === 'web') return;
  try {
    await run();
  } catch {
    // Haptics are a nicety; never let one break an action.
  }
}

/** Light impact: join, request, send, create. */
export function tap(): Promise<void> {
  return safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
}

/** Medium impact: a long press caught (message actions). */
export function hold(): Promise<void> {
  return safely(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
}

/** An action finished: request sent, pod created. */
export function success(): Promise<void> {
  return safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Something needs attention: a failed action. */
export function warn(): Promise<void> {
  return safely(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

export function play(kind: HapticKind): Promise<void> {
  if (kind === 'success') return success();
  if (kind === 'warn') return warn();
  if (kind === 'hold') return hold();
  return tap();
}
