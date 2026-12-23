import React from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../src/screens/auth/LoginScreen';
import { loginUser, registerUser, resetPasswordWithCode, sendPasswordResetCode } from '../src/services/auth';
import RegisterScreen from '../src/screens/auth/RegisterScreen';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));
jest.mock('../src/services/auth', () => ({
  loginUser: jest.fn(),
  registerUser: jest.fn(),
  sendPasswordResetCode: jest.fn(),
  resetPasswordWithCode: jest.fn(),
  EmailNotConfirmedError: class extends Error {},
}));
jest.mock('../src/context/AuthContext', () => ({ useAuth: () => ({}) }));

jest.setTimeout(30_000);

const navigation = { navigate: jest.fn(), goBack: jest.fn() };
const alertSpy = jest.spyOn(Alert, 'alert');
/** Whether an element sits inside a scroll view (so a small screen can reach it). */
const insideScrollView = (el: { parent: unknown }) => {
  for (let node = el.parent as { type?: unknown; parent: unknown; props?: Record<string, unknown> } | null; node; node = node.parent as typeof node) {
    if (node.type === 'RCTScrollView') return node.props ?? {};
  }
  return null;
};


describe('Log in form', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await render(<LoginScreen navigation={navigation as never} />);
  });

  it('lets iOS fill in the saved email and password', () => {
    expect(screen.getByLabelText('Email')).toHaveProp('textContentType', 'username');
    expect(screen.getByLabelText('Email')).toHaveProp('autoComplete', 'email');
    expect(screen.getByLabelText('Password')).toHaveProp('textContentType', 'password');
    expect(screen.getByLabelText('Password')).toHaveProp('autoComplete', 'current-password');
  });

  it('has a labelled back button at the leading edge that goes back', async () => {
    expect(screen.getByRole('button', { name: 'Back' })).toHaveStyle({ alignSelf: 'flex-start' });
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('keeps the keyboard up when "next" moves from email to password', () => {
    expect(screen.getByLabelText('Email')).toHaveProp('returnKeyType', 'next');
    expect(screen.getByLabelText('Email')).toHaveProp('submitBehavior', 'submit');
  });

  it('logs in once when submitted twice while the first try is in flight', async () => {
    let finish = () => {};
    jest.mocked(loginUser).mockReturnValue(new Promise<never>((resolve) => { finish = () => resolve(undefined as never); }));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret123');
    // Two submits while the first is still in flight (e.g. the button, then "go").
    const submit = screen.getByLabelText('Password').props.onSubmitEditing;
    await act(async () => {
      submit();
      submit();
      finish();
    });
    expect(loginUser).toHaveBeenCalledTimes(1);
  });

  it('shows missing email and password under their fields', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
    expect(screen.getByRole('alert', { name: 'Enter your email.' })).toBeTruthy();
    expect(screen.getByRole('alert', { name: 'Enter your password.' })).toBeTruthy();
    expect(loginUser).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('explains a wrong password and clears it once the password is edited', async () => {
    jest.mocked(loginUser).mockRejectedValue(new Error('Invalid login credentials'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
    await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
    const message = "That email and password don't match. Try again or reset your password.";
    expect(await screen.findByRole('alert', { name: message })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong2');
    expect(screen.queryByRole('alert', { name: message })).toBeNull();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('asks for the email under the field before sending a reset code', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    expect(screen.getByRole('alert', { name: 'Enter your email first, then tap Forgot Password?' })).toBeTruthy();
    expect(sendPasswordResetCode).not.toHaveBeenCalled();
  });

  it('opens the reset step with a note saying where the code went', async () => {
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'Me@BU.edu');
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    expect(await screen.findByText('We sent a code to me@bu.edu.')).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('shows reset-code problems under the code field', async () => {
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    jest.mocked(resetPasswordWithCode).mockRejectedValue(new Error('Token has expired or is invalid'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    await fireEvent.press(screen.getByRole('button', { name: 'Set New Password' }));
    expect(screen.getByRole('alert', { name: 'Enter the 6-digit code from the email.' })).toBeTruthy();
    expect(screen.getByRole('alert', { name: 'Use at least 6 characters.' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Reset code'), '123456');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'newsecret');
    await fireEvent.press(screen.getByRole('button', { name: 'Set New Password' }));
    expect(
      await screen.findByRole('alert', { name: 'That code is wrong or has expired. Check the email or send a new code.' }),
    ).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('clears an old log-in error when the student goes to reset and comes back', async () => {
    jest.mocked(loginUser).mockRejectedValue(new Error('Invalid login credentials'));
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'wrong');
    await fireEvent.press(screen.getByRole('button', { name: 'Log In' }));
    const message = "That email and password don't match. Try again or reset your password.";
    await screen.findByRole('alert', { name: message });
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByRole('alert', { name: message })).toBeNull();
  });

  it('on the reset step, every resend shows and reads the note again', async () => {
    const spoken = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
    const notes = spoken.mock.calls.filter(([m]) => m === 'We sent a code to me@bu.edu.');
    expect(notes).toHaveLength(3);
    spoken.mockRestore();
  });

  it('on the reset step, a new code clears a wrong-code error', async () => {
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    jest.mocked(resetPasswordWithCode).mockRejectedValue(new Error('Token has expired or is invalid'));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    await fireEvent.changeText(screen.getByLabelText('Reset code'), '123456');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'newsecret');
    await fireEvent.press(screen.getByRole('button', { name: 'Set New Password' }));
    const badCode = 'That code is wrong or has expired. Check the email or send a new code.';
    await screen.findByRole('alert', { name: badCode });
    await fireEvent.press(screen.getByRole('button', { name: 'Resend code' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    expect(screen.queryByRole('alert', { name: badCode })).toBeNull();
  });

  it('sets the new password once even if "go" is pressed twice', async () => {
    jest.mocked(sendPasswordResetCode).mockResolvedValue(undefined);
    let finish = () => {};
    jest.mocked(resetPasswordWithCode).mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@bu.edu');
    await fireEvent.press(screen.getByRole('button', { name: 'Forgot Password?' }));
    await screen.findByText('We sent a code to me@bu.edu.');
    await fireEvent.changeText(screen.getByLabelText('Reset code'), '123456');
    await fireEvent.changeText(screen.getByLabelText('New password'), 'newsecret');
    const submit = screen.getByLabelText('New password').props.onSubmitEditing;
    await act(async () => {
      submit();
      submit();
      finish();
    });
    expect(resetPasswordWithCode).toHaveBeenCalledTimes(1);
  });

  it('scrolls, so the links stay reachable on a small phone with the keyboard up', () => {
    const scroller = insideScrollView(screen.getByRole('button', { name: /Sign Up/ }));
    expect(scroller).not.toBeNull();
    expect(scroller).toMatchObject({ keyboardShouldPersistTaps: 'handled' });
  });

  it('announces "Sign Up" and "Forgot Password?" as tappable, with 44-point targets', () => {
    expect(screen.getByRole('button', { name: /Sign Up/ })).toHaveStyle({ minHeight: 44 });
    expect(screen.getByRole('button', { name: 'Forgot Password?' })).toHaveStyle({ minHeight: 44 });
  });
});

describe('Sign-up form', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await render(<RegisterScreen navigation={navigation as never} />);
  });

  it('lets iOS fill in the name and email, and suggest a strong password', () => {
    expect(screen.getByLabelText('Display Name')).toHaveProp('textContentType', 'name');
    expect(screen.getByLabelText('College Email')).toHaveProp('textContentType', 'username');
    expect(screen.getByLabelText('College Email')).toHaveProp('autoComplete', 'email');
    expect(screen.getByLabelText('Password')).toHaveProp('textContentType', 'newPassword');
    expect(screen.getByLabelText('Password')).toHaveProp('autoComplete', 'new-password');
  });

  it('has a labelled back button at the leading edge that goes back', async () => {
    expect(screen.getByRole('button', { name: 'Back' })).toHaveStyle({ alignSelf: 'flex-start' });
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('keeps the keyboard up while "next" moves through name and email', () => {
    expect(screen.getByLabelText('Display Name')).toHaveProp('submitBehavior', 'submit');
    expect(screen.getByLabelText('College Email')).toHaveProp('submitBehavior', 'submit');
  });

  it('signs up once when submitted twice while the first try is in flight', async () => {
    let finish = () => {};
    jest.mocked(registerUser).mockReturnValue(new Promise<never>((resolve) => { finish = () => resolve(undefined as never); }));
    await fireEvent.changeText(screen.getByLabelText('Display Name'), 'Me');
    await fireEvent.changeText(screen.getByLabelText('College Email'), 'me@bu.edu');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret123');
    // Two submits while the first is still in flight (e.g. the button, then "go").
    const submit = screen.getByLabelText('Password').props.onSubmitEditing;
    await act(async () => {
      submit();
      submit();
      finish();
    });
    expect(registerUser).toHaveBeenCalledTimes(1);
  });

  it('shows every missing field under its field instead of a pop-up', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    expect(screen.getByRole('alert', { name: 'Enter your name.' })).toBeTruthy();
    expect(screen.getByRole('alert', { name: 'Use your .edu college email.' })).toBeTruthy();
    expect(screen.getByRole('alert', { name: 'Use at least 6 characters.' })).toBeTruthy();
    expect(registerUser).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('clears a field’s error as soon as that field is edited', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    await fireEvent.changeText(screen.getByLabelText('Display Name'), 'M');
    expect(screen.queryByRole('alert', { name: 'Enter your name.' })).toBeNull();
    expect(screen.getByRole('alert', { name: 'Use at least 6 characters.' })).toBeTruthy();
  });

  it('shows a server failure in plain words above the button', async () => {
    jest.mocked(registerUser).mockRejectedValue(new Error('Email rate limit exceeded'));
    await fireEvent.changeText(screen.getByLabelText('Display Name'), 'Me');
    await fireEvent.changeText(screen.getByLabelText('College Email'), 'me@bu.edu');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'secret123');
    await fireEvent.press(screen.getByRole('button', { name: 'Create Account' }));
    expect(await screen.findByRole('alert', { name: 'Too many tries. Wait a minute, then try again.' })).toBeTruthy();
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('announces "Log In" as tappable, with a 44-point target', () => {
    expect(screen.getByRole('button', { name: /Already have an account/ })).toHaveStyle({ minHeight: 44 });
  });
});
