import React from 'react';
import { ActionSheetIOS } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { fireEvent, render, screen } from '@testing-library/react-native';
import ChatPane from '../src/components/ChatPane';
import { play } from '../src/utils/haptics';
import { Message } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/services/chatPhoto', () => ({ chatPhotoUri: (f: string) => f, deleteChatPhoto: jest.fn() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

// The library's own mock, plus a handle so tests can see where the list scrolls.
let mockEnd: jest.Mock = jest.fn();
const mockScrollToEnd = (fn: jest.Mock) => {
  mockEnd = fn;
};
jest.mock('react-native-keyboard-controller', () => {
  const { forwardRef, useImperativeHandle, createElement } = jest.requireActual('react');
  const { ScrollView } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('react-native-keyboard-controller/jest'),
    KeyboardChatScrollView: forwardRef((props: object, ref: unknown) => {
      useImperativeHandle(ref, () => ({ scrollToEnd: (o: object) => mockEnd(o) }));
      return createElement(ScrollView, props);
    }),
  };
});

const msg = (id: string, over: Partial<Message> = {}): Message => ({
  messageId: id, senderId: 'ana', senderName: 'Ana', message: id, timestamp: Date.now(), ...over,
});
const mine = (id: string, over: Partial<Message> = {}) => msg(id, { senderId: 'omar', senderName: 'Omar', ...over });

const actions = { send: jest.fn(), retry: jest.fn(), discard: jest.fn() };
const onReport = jest.fn();
const pane = (messages: Message[], over = {}) => (
  <ChatPane
    room={{ messages, state: 'ready', ...actions }}
    roomKey="pod:1" uid="omar" placeholder="Message" emptyText="Say hi" onReport={onReport} {...over}
  />
);
let sheet: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  sheet = jest.spyOn(ActionSheetIOS, 'showActionSheetWithOptions').mockImplementation(() => {});
});
const choose = (label: string) => {
  const [options, callback] = sheet.mock.calls.at(-1)!;
  callback(options.options.indexOf(label));
};

describe('ChatPane', () => {
  it('reads top to bottom in a plain list (inverted ones can go blank on iOS 27)', async () => {
    await render(pane([msg('first'), msg('second')]));
    const list = screen.getByTestId('chat-list');
    expect(list.props.inverted ?? list.props.isInvertedVirtualizedList).toBeFalsy();
    const order = screen.getAllByLabelText(/^Ana: /).map((n) => n.props.accessibilityLabel.split(',')[0]);
    expect(order).toEqual(['Ana: first', 'Ana: second']);
  });

  describe('following the newest message', () => {
    const scrollToEnd = jest.fn();
    const grow = () => fireEvent(screen.getByTestId('chat-list'), 'contentSizeChange', 300, 900);
    beforeEach(() => mockScrollToEnd(scrollToEnd));

    it('opens at the newest message without gliding, then glides to later ones', async () => {
      const { rerender } = await render(pane([msg('a')]));
      await grow();
      expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: false });
      await rerender(pane([msg('a'), msg('b')]));
      await grow();
      expect(scrollToEnd).toHaveBeenLastCalledWith({ animated: true });
    });

    it('leaves you where you are while you read older ones, unless you send', async () => {
      const { rerender } = await render(pane([msg('a')]));
      await grow();
      await fireEvent(screen.getByTestId('chat-list'), 'endVisible', false);
      scrollToEnd.mockClear();
      await rerender(pane([msg('a'), msg('b')]));
      await grow();
      expect(scrollToEnd).not.toHaveBeenCalled();
      await rerender(pane([msg('a'), msg('b'), mine('c')]));
      await grow();
      expect(scrollToEnd).toHaveBeenCalledTimes(1);
    });
  });

  it('empties the box the moment you send', async () => {
    await render(pane([]));
    const box = screen.getByPlaceholderText('Message');
    await fireEvent.changeText(box, '  on my way ');
    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }));
    expect(actions.send).toHaveBeenCalledWith('on my way');
    expect(screen.getByPlaceholderText('Message').props.value).toBe('');
  });

  it('offers copy and report on a held message, with a buzz', async () => {
    await render(pane([msg('hello')]));
    await fireEvent(screen.getByLabelText(/^Ana: hello/), 'longPress');
    expect(play).toHaveBeenCalledWith('hold');
    choose('Copy');
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('hello');
    choose('Report');
    expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ messageId: 'hello' }));
  });

  it('does not offer to report your own message', async () => {
    await render(pane([mine('hello')]));
    await fireEvent(screen.getByLabelText(/^You: hello/), 'longPress');
    expect(sheet.mock.calls[0][0].options).toEqual(['Copy', 'Cancel']);
  });

  it('lets you retry, edit or delete a message that failed', async () => {
    await render(pane([mine('m1', { message: 'oops', status: 'failed', error: 'No connection' })]));
    expect(screen.getByText(/No connection/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^You: oops/));
    choose('Try again');
    expect(actions.retry).toHaveBeenCalledWith('m1');
    await React.act(async () => choose('Edit'));
    expect(actions.discard).toHaveBeenCalledWith('m1');
    expect(screen.getByPlaceholderText('Message').props.value).toBe('oops');
  });

  it('counts new messages instead of moving you while you read older ones', async () => {
    const { rerender } = await render(pane([msg('a')]));
    await fireEvent(screen.getByTestId('chat-list'), 'endVisible', false);
    await rerender(pane([msg('a'), msg('b')]));
    expect(screen.getByRole('button', { name: '1 new message' })).toBeTruthy();
    await fireEvent(screen.getByTestId('chat-list'), 'endVisible', true);
    expect(screen.queryByRole('button', { name: '1 new message' })).toBeNull();
  });

  it('shows the empty note only once the chat has loaded', async () => {
    const { rerender } = await render(pane([], { room: { messages: [], state: 'loading', ...actions } }));
    expect(screen.queryByText('Say hi')).toBeNull();
    await rerender(pane([]));
    expect(screen.getByText('Say hi')).toBeTruthy();
  });

  it('replaces the text box with a footer when you cannot write', async () => {
    const { Text } = jest.requireActual('react-native');
    await render(pane([], { footer: <Text>Locked</Text> }));
    expect(screen.getByText('Locked')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Message')).toBeNull();
  });
});
