import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../src/screens/auth/LoginScreen';
import { loginUser, registerUser } from '../src/services/auth';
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

  it('announces "Log In" as tappable, with a 44-point target', () => {
    expect(screen.getByRole('button', { name: /Already have an account/ })).toHaveStyle({ minHeight: 44 });
  });
});
