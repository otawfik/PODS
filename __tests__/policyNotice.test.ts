import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Linking } from 'react-native';
import { markPolicySeen, showPolicyNotice } from '../src/utils/policyNotice';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let alert: jest.SpyInstance;
beforeEach(async () => {
  await AsyncStorage.clear();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  alert.mockClear();
});

it('tells someone about the new policy once, with a way to read it', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await showPolicyNotice();
  await showPolicyNotice();
  expect(alert).toHaveBeenCalledTimes(1);
  const [, text, buttons] = alert.mock.calls[0];
  expect(text).toMatch(/Anthropic/);
  expect(text).toMatch(/KLIPY/);
  buttons.find((b: { text: string }) => b.text === 'Read It').onPress();
  expect(open).toHaveBeenCalledWith('https://podsapp.app/privacy');
});

it('skips people who just agreed to it when they signed up', async () => {
  await markPolicySeen();
  await showPolicyNotice();
  expect(alert).not.toHaveBeenCalled();
});

it('stays quiet when the phone cannot remember it was shown', async () => {
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('full'));
  await showPolicyNotice();
  expect(alert).not.toHaveBeenCalled();
});
