import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import LoginScreen from '../src/screens/auth/LoginScreen';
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

  it('has a labelled back button that goes back', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('announces "Sign Up" and "Forgot password?" as tappable', () => {
    expect(screen.getByRole('link', { name: /Sign Up/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Forgot password?' })).toBeTruthy();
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

  it('has a labelled back button that goes back', async () => {
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('announces "Log In" as tappable', () => {
    expect(screen.getByRole('link', { name: /Log In/ })).toBeTruthy();
  });
});
