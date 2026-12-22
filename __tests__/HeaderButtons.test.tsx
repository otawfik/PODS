import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CloseButton from '../src/components/CloseButton';
import SendButton from '../src/components/SendButton';
import { play } from '../src/utils/haptics';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

beforeEach(() => jest.clearAllMocks());

describe('CloseButton', () => {
  it('is a 44-point button labelled Close that closes', async () => {
    const onPress = jest.fn();
    await render(<CloseButton onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toHaveStyle({ minWidth: 44, minHeight: 44 });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('SendButton', () => {
  it('is a 44-point button labelled "Send message" that sends with a tap haptic', async () => {
    const onPress = jest.fn();
    await render(<SendButton onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Send message' });
    expect(button).toHaveStyle({ width: 44, height: 44 });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith('tap');
  });

  it('does nothing while disabled', async () => {
    const onPress = jest.fn();
    await render(<SendButton onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    expect(onPress).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
  });

  it('says it is sending while a message is on its way', async () => {
    await render(<SendButton onPress={() => {}} disabled sending />);
    expect(screen.getByRole('button', { name: 'Sending message' })).toBeTruthy();
  });
});
