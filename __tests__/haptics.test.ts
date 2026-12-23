import * as Haptics from 'expo-haptics';
import { play, success, tap } from '../src/utils/haptics';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));

beforeEach(() => jest.clearAllMocks());

test('tap plays a light impact', async () => {
  await tap();
  expect(Haptics.impactAsync).toHaveBeenCalledTimes(1);
  expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
});

test('success plays the success notification', async () => {
  await success();
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
});

test('play("warn") plays the warning notification', async () => {
  await play('warn');
  expect(Haptics.notificationAsync).toHaveBeenCalledWith('warning');
});

test('a phone without haptics does not throw', async () => {
  jest.mocked(Haptics.impactAsync).mockRejectedValueOnce(new Error('not available'));
  await expect(tap()).resolves.toBeUndefined();
});
