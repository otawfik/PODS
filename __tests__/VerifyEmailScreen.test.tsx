import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import VerifyEmailScreen from '../src/screens/auth/VerifyEmailScreen';
import { resendVerificationCode, verifyEmailCode } from '../src/services/auth';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/services/auth', () => ({
  verifyEmailCode: jest.fn(),
  resendVerificationCode: jest.fn(),
}));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({ pendingVerificationEmail: 'me@bu.edu', cancelVerification: jest.fn() }),
}));

jest.setTimeout(30_000);
const alertSpy = jest.spyOn(Alert, 'alert');

beforeEach(async () => {
  jest.clearAllMocks();
  await render(<VerifyEmailScreen />);
});

/** Whether an element sits inside a scroll view (so a small screen can reach it). */
const insideScrollView = (el: { parent: unknown }) => {
  for (let node = el.parent as { type?: unknown; parent: unknown; props?: Record<string, unknown> } | null; node; node = node.parent as typeof node) {
    if (node.type === 'RCTScrollView') return node.props ?? {};
  }
  return null;
};

const CODE_HINT = 'Enter the 6-digit code from the email.';
const BAD_CODE = 'That code is wrong or has expired. Check the email or send a new code.';

it('asks for the full code under the field', async () => {
  await fireEvent.changeText(screen.getByLabelText('Verification code'), '12');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify and continue' }));
  expect(screen.getByRole('alert', { name: CODE_HINT })).toBeTruthy();
  expect(verifyEmailCode).not.toHaveBeenCalled();
  expect(alertSpy).not.toHaveBeenCalled();
});

it('explains a wrong or expired code and clears it when the code is edited', async () => {
  jest.mocked(verifyEmailCode).mockRejectedValue(new Error('Token has expired or is invalid'));
  await fireEvent.changeText(screen.getByLabelText('Verification code'), '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify and continue' }));
  expect(await screen.findByRole('alert', { name: BAD_CODE })).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Verification code'), '12345');
  expect(screen.queryByRole('alert', { name: BAD_CODE })).toBeNull();
  expect(alertSpy).not.toHaveBeenCalled();
});

it('confirms a resent code inline', async () => {
  jest.mocked(resendVerificationCode).mockResolvedValue(undefined);
  await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
  expect(await screen.findByText('New code sent to me@bu.edu.')).toBeTruthy();
  expect(alertSpy).not.toHaveBeenCalled();
});

it('says when the code could not be resent', async () => {
  jest.mocked(resendVerificationCode).mockRejectedValue(new Error('Network request failed'));
  await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
  expect(await screen.findByRole('alert', { name: "You're offline. Check your connection and try again." })).toBeTruthy();
  expect(alertSpy).not.toHaveBeenCalled();
});

it('clears a wrong-code error once a new code is sent', async () => {
  jest.mocked(verifyEmailCode).mockRejectedValue(new Error('Token has expired or is invalid'));
  jest.mocked(resendVerificationCode).mockResolvedValue(undefined);
  await fireEvent.changeText(screen.getByLabelText('Verification code'), '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify and continue' }));
  await screen.findByRole('alert', { name: BAD_CODE });
  await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
  await screen.findByText('New code sent to me@bu.edu.');
  expect(screen.queryByRole('alert', { name: BAD_CODE })).toBeNull();
});

it('scrolls, so the buttons and messages stay reachable on a small phone with the keyboard up', () => {
  const scroller = insideScrollView(screen.getByRole('button', { name: 'Use a different account' }));
  expect(scroller).not.toBeNull();
  expect(scroller).toMatchObject({ keyboardShouldPersistTaps: 'handled' });
});
