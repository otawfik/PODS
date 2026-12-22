import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import FieldError from '../src/components/FieldError';
import FormMessage from '../src/components/FormMessage';
import { lightTheme } from '../src/constants/colors';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let announce: jest.SpyInstance;
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});
afterEach(() => announce.mockRestore());

describe('FieldError', () => {
  it('shows nothing without a message', async () => {
    await render(<FieldError message="" />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  it('shows the message as an alert and reads it to VoiceOver', async () => {
    await render(<FieldError message="Enter your name." />);
    expect(screen.getByRole('alert', { name: 'Enter your name.' })).toHaveStyle({ color: lightTheme.danger });
    expect(announce).toHaveBeenCalledWith('Enter your name.');
  });
});

describe('FormMessage', () => {
  it('shows a confirmation in the success color', async () => {
    await render(<FormMessage message="We sent a code to me@bu.edu." tone="success" />);
    expect(screen.getByText('We sent a code to me@bu.edu.')).toHaveStyle({ color: lightTheme.success });
    expect(announce).toHaveBeenCalledWith('We sent a code to me@bu.edu.');
  });

  it('shows a server error in the danger color', async () => {
    await render(<FormMessage message="Too many tries." tone="error" />);
    expect(screen.getByRole('alert', { name: 'Too many tries.' })).toHaveStyle({ color: lightTheme.danger });
  });

  it('shows nothing without a message', async () => {
    await render(<FormMessage message={null} tone="error" />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
