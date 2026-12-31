import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen, fireEvent } from '@testing-library/react-native';
import MessageBubble from '../src/components/MessageBubble';
import { Message } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const message: Message = {
  messageId: 'm1',
  senderId: 'ana',
  senderName: 'Ana Lopez',
  message: 'Library at 7?',
  timestamp: new Date('2026-11-27T19:05:00').getTime(),
};

describe('MessageBubble', () => {
  it("shows the sender's name and initials on a single message from someone else", async () => {
    await render(<MessageBubble message={message} isOwn={false} />);
    expect(screen.getByText('Ana Lopez')).toBeTruthy();
    expect(screen.getByText('AL')).toBeTruthy();
    expect(screen.getByText(/Library at 7\?/)).toBeTruthy();
  });

  it('hides the name in the middle of a run and the avatar until the last bubble', async () => {
    await render(
      <MessageBubble message={message} isOwn={false} groupStart={false} groupEnd={false} />,
    );
    expect(screen.queryByText('Ana Lopez')).toBeNull();
    expect(screen.queryByText('AL')).toBeNull();
  });

  it('never shows a name or avatar on your own messages', async () => {
    await render(<MessageBubble message={message} isOwn />);
    expect(screen.queryByText('Ana Lopez')).toBeNull();
    expect(screen.queryByText('AL')).toBeNull();
  });

  it('calls onLongPress, and reads out sender, text and time for screen readers', async () => {
    const onLongPress = jest.fn();
    await render(<MessageBubble message={message} isOwn={false} onLongPress={onLongPress} />);
    const bubble = screen.getByLabelText(/^Ana Lopez: Library at 7\?, /);
    fireEvent(bubble, 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });

  it('draws up to three emoji big, and anything else as text', async () => {
    const { rerender } = await render(<MessageBubble message={{ ...message, message: '😂' }} isOwn />);
    const size = (t: string) => StyleSheet.flatten(screen.getByText(t).props.style).fontSize;
    expect(size('😂')).toBeGreaterThan(40);
    await rerender(<MessageBubble message={{ ...message, message: '😂🔥☕' }} isOwn />);
    expect(size('😂🔥☕')).toBeGreaterThan(36);
    await rerender(<MessageBubble message={{ ...message, message: 'ha 😂' }} isOwn />);
    expect(StyleSheet.flatten(screen.getByText(/^ha 😂/).props.style).fontSize).toBe(16);
  });

  it('lets VoiceOver heart a message or open its menu', async () => {
    const onDoubleTap = jest.fn();
    const onLongPress = jest.fn();
    await render(
      <MessageBubble message={message} isOwn={false} onDoubleTap={onDoubleTap} onLongPress={onLongPress} />,
    );
    const bubble = screen.getByLabelText(/^Ana Lopez: Library/);
    const action = (actionName: string) =>
      fireEvent(bubble, 'accessibilityAction', { nativeEvent: { actionName } });
    await action('heart');
    expect(onDoubleTap).toHaveBeenCalledTimes(1);
    await action('activate');
    expect(onLongPress).toHaveBeenCalledTimes(1);
  });
});
