import React from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import FieldError from '../src/components/FieldError';
import FormMessage from '../src/components/FormMessage';
import { lightTheme } from '../src/constants/colors';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let announce: jest.SpyInstance;
let plainAnnounce: jest.SpyInstance;
beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockImplementation(() => {});
  plainAnnounce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});
afterEach(() => {
  announce.mockRestore();
  plainAnnounce.mockRestore();
});

describe('several errors at once', () => {
  it('queues every one for VoiceOver instead of each cutting off the last', async () => {
    await render(
      <>
        <FieldError message="Enter your name." />
        <FieldError message="Use your .edu college email." />
        <FieldError message="Use at least 6 characters." />
      </>,
    );
    expect(announce.mock.calls).toEqual([
      ['Enter your name.', { queue: true }],
      ['Use your .edu college email.', { queue: true }],
      ['Use at least 6 characters.', { queue: true }],
    ]);
    expect(plainAnnounce).not.toHaveBeenCalled();
  });

  it('leaves Android to the live region, so TalkBack reads it once', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await render(<FieldError message="Enter your name." />);
      expect(announce).not.toHaveBeenCalled();
      expect(plainAnnounce).not.toHaveBeenCalled();
    } finally {
      os.restore();
    }
  });
});

describe('FieldError', () => {
  it('shows nothing without a message', async () => {
    await render(<FieldError message="" />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(announce).not.toHaveBeenCalled();
  });

  it('shows the message as an alert and reads it to VoiceOver', async () => {
    await render(<FieldError message="Enter your name." />);
    expect(screen.getByRole('alert', { name: 'Enter your name.' })).toHaveStyle({ color: lightTheme.danger });
    expect(announce).toHaveBeenCalledWith('Enter your name.', { queue: true });
  });
});

describe('FormMessage', () => {
  it('shows a confirmation in the success color', async () => {
    await render(<FormMessage message="We sent a code to me@bu.edu." tone="success" />);
    expect(screen.getByText('We sent a code to me@bu.edu.')).toHaveStyle({ color: lightTheme.success });
    expect(announce).toHaveBeenCalledWith('We sent a code to me@bu.edu.', { queue: true });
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
