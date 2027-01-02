import React from 'react';
import { ActionSheetIOS } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { KeyboardController } from 'react-native-keyboard-controller';
import ChatPane from '../src/components/ChatPane';
import { play } from '../src/utils/haptics';
import { gifsAvailable, searchGifs } from '../src/services/gifs';
import { Message } from '../src/types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialIcons: () => null }));
jest.mock('../src/services/chatPhoto', () => ({ chatPhotoUri: (f: string) => f, deleteChatPhoto: jest.fn() }));
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-image', () => ({ Image: jest.requireActual('react-native').View }));
jest.mock('../src/services/chat', () => ({ GIF_TEXT: 'GIF' }));
jest.mock('../src/services/auth', () => ({ getUserProfiles: jest.fn(() => Promise.resolve({})) }));
jest.mock('../src/services/gifs', () => ({
  gifsAvailable: jest.fn(() => true),
  searchGifs: jest.fn(() => Promise.resolve({ gifs: [], hasMore: false })),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

// The library's own mock, plus a handle so tests can see where the list scrolls.
let mockEnd: jest.Mock = jest.fn();
const mockScrollToEnd = (fn: jest.Mock) => {
  mockEnd = fn;
};
// What the phone's keyboard would report.
const mockKeyboard: { up: boolean; onShow: (e: { height: number }) => void } = { up: false, onShow: () => {} };
jest.mock('react-native-keyboard-controller', () => {
  const { forwardRef, useImperativeHandle, createElement } = jest.requireActual('react');
  const { ScrollView } = jest.requireActual('react-native');
  return {
    ...jest.requireActual('react-native-keyboard-controller/jest'),
    KeyboardController: {
      isVisible: () => mockKeyboard.up,
      dismiss: jest.fn(() => {
        mockKeyboard.up = false;
        return Promise.resolve();
      }),
    },
    KeyboardEvents: {
      addListener: (name: string, fn: (e: { height: number }) => void) => {
        if (name === 'keyboardDidShow') mockKeyboard.onShow = fn;
        return { remove: () => {} };
      },
    },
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

const actions = { send: jest.fn(), retry: jest.fn(), discard: jest.fn(), react: jest.fn() };
const onReport = jest.fn();
type PaneProps = React.ComponentProps<typeof ChatPane>;
/** The screen around the chat: it owns the room, half-typed message included. */
function Screen({ open = true, ...props }: PaneProps & { open?: boolean }) {
  const [draft, setDraft] = React.useState('');
  return open ? <ChatPane {...props} room={{ ...props.room, draft, setDraft }} /> : null;
}
const pane = (messages: Message[], over: Partial<PaneProps> & { open?: boolean } = {}) => (
  <Screen
    room={{ messages, state: 'ready', draft: '', setDraft: () => {}, ...actions }}
    roomKey="pod:1" uid="omar" placeholder="Message" emptyText="Say hi" onReport={onReport} {...over}
  />
);
let sheet: jest.SpyInstance;
const keyboardUp = () =>
  React.act(async () => {
    mockKeyboard.up = true;
    mockKeyboard.onShow({ height: 336 });
  });
beforeEach(() => {
  jest.clearAllMocks();
  mockKeyboard.up = false;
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

    it('stays put when a reaction makes an older message taller', async () => {
      const { rerender } = await render(pane([msg('a'), mine('b')]));
      await grow();
      await fireEvent(screen.getByTestId('chat-list'), 'endVisible', false);
      scrollToEnd.mockClear();
      await rerender(pane([msg('a', { reactions: { omar: '❤️' } }), mine('b')]));
      await grow();
      expect(scrollToEnd).not.toHaveBeenCalled();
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

  it('keeps a half-typed message while you look at the pod page', async () => {
    const { rerender } = await render(pane([]));
    await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'Meet at the');
    await rerender(pane([], { open: false }));
    await rerender(pane([]));
    expect(screen.getByPlaceholderText('Message').props.value).toBe('Meet at the');
  });

  it('takes no reactions once the chat is locked, but still copies and reports', async () => {
    await render(pane([msg('hello')], { footer: <></> }));
    const bubble = () => screen.getByLabelText(/^Ana: hello/);
    await fireEvent.press(bubble());
    await fireEvent.press(bubble());
    expect(actions.react).not.toHaveBeenCalled();
    await fireEvent(bubble(), 'longPress');
    expect(screen.queryByRole('button', { name: /React with/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Report' })).toBeTruthy();
  });

  describe('holding a message', () => {
    const holdIt = (label: RegExp) => fireEvent(screen.getByLabelText(label), 'longPress');
    // iOS runs the chosen action once the menu has slid away.
    const pick = async (name: string) => {
      const { onDismiss } = screen.getByTestId('message-menu').props;
      await fireEvent.press(screen.getByRole('button', { name }));
      expect(screen.queryByTestId('message-menu')).toBeNull();
      await React.act(async () => onDismiss());
    };

    it('offers reactions, copy and report, with a buzz', async () => {
      await render(pane([msg('hello')]));
      await holdIt(/^Ana: hello/);
      expect(play).toHaveBeenCalledWith('hold');
      await pick('Copy');
      expect(Clipboard.setStringAsync).toHaveBeenCalledWith('hello');
      await holdIt(/^Ana: hello/);
      await pick('Report');
      expect(onReport).toHaveBeenCalledWith(expect.objectContaining({ messageId: 'hello' }));
      await holdIt(/^Ana: hello/);
      await fireEvent.press(screen.getByRole('button', { name: 'React with 😂' }));
      expect(actions.react).toHaveBeenCalledWith('hello', '😂');
    });

    it('has more reactions behind the plus, and takes yours back', async () => {
      await render(pane([msg('hello', { reactions: { omar: '🏀' } })]));
      await holdIt(/^Ana: hello/);
      expect(screen.queryByRole('button', { name: 'Remove 🏀' })).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: 'More reactions' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Remove 🏀' }));
      expect(actions.react).toHaveBeenCalledWith('hello', null);
    });

    it('does not offer to report your own message, or to copy a GIF', async () => {
      const gif = { url: 'https://static.klipy.com/a.webp', width: 200, height: 100, slug: 'a' };
      await render(pane([mine('GIF', { gif })]));
      await holdIt(/^You: GIF/);
      expect(screen.queryByRole('button', { name: 'Report' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Copy' })).toBeNull();
    });
  });

  describe('double tap', () => {
    const tapTwice = async (label: RegExp) => {
      await fireEvent.press(screen.getByLabelText(label));
      await fireEvent.press(screen.getByLabelText(label));
    };
    it('hearts a message, and again takes it back', async () => {
      const { rerender } = await render(pane([msg('hello')]));
      await fireEvent.press(screen.getByLabelText(/^Ana: hello/));
      expect(actions.react).not.toHaveBeenCalled();
      await fireEvent.press(screen.getByLabelText(/^Ana: hello/));
      expect(actions.react).toHaveBeenLastCalledWith('hello', '❤️');
      expect(play).toHaveBeenCalledWith('tap');
      await rerender(pane([msg('hello', { reactions: { omar: '❤️' } })]));
      await tapTwice(/^Ana: hello/);
      expect(actions.react).toHaveBeenLastCalledWith('hello', null);
    });

    it('waits until your own message has been sent', async () => {
      await render(pane([mine('hello', { status: 'sending' })]));
      await tapTwice(/^You: hello/);
      expect(actions.react).not.toHaveBeenCalled();
    });
  });

  it('shows who reacted, and lets you take yours back there', async () => {
    await render(pane([msg('hello', { reactions: { ana: '😂', omar: '❤️' } })]));
    await fireEvent.press(screen.getByRole('button', { name: /from 2 people, including you/ }));
    expect(screen.getByLabelText('Someone, 😂')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'You, ❤️. Tap to remove' }));
    expect(actions.react).toHaveBeenCalledWith('hello', null);
  });

  it('does not reopen the reactions sheet by itself', async () => {
    const { rerender } = await render(pane([msg('hello', { reactions: { ana: '😂' } })]));
    await fireEvent.press(screen.getByRole('button', { name: /from 1 person/ }));
    await rerender(pane([msg('hello', { reactions: {} })]));
    expect(screen.getByText('No reactions left')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    await rerender(pane([msg('hello', { reactions: { ana: '🔥' } })]));
    expect(screen.queryByText('Reactions')).toBeNull();
  });

  describe('GIFs', () => {
    const result = {
      url: 'https://static.klipy.com/md.webp', preview: 'https://static.klipy.com/sm.webp',
      width: 498, height: 280, slug: 'hi-1', title: 'Hello',
    };
    it('sends the one you tap', async () => {
      jest.mocked(searchGifs).mockResolvedValue({ gifs: [result], hasMore: false });
      await render(pane([]));
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      expect(screen.getByPlaceholderText('Search KLIPY')).toBeTruthy();
      await fireEvent.press(await screen.findByRole('button', { name: 'Send GIF: Hello' }));
      const { url, width, height, slug } = result;
      expect(actions.send).toHaveBeenCalledWith('GIF', { url, width, height, slug });
      expect(screen.queryByPlaceholderText('Search KLIPY')).toBeNull();
    });

    it('opens under the text box, and the same button brings the keyboard back', async () => {
      await render(pane([msg('hello')]));
      await keyboardUp();
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      // It takes the keyboard's place, at the keyboard's height.
      expect(KeyboardController.dismiss).toHaveBeenCalled();
      expect(screen.getByTestId('gif-panel')).toHaveStyle({ height: 336 });
      expect(screen.getByLabelText(/^Ana: hello/)).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Show keyboard' }));
      await fireEvent(screen.getByPlaceholderText('Message'), 'focus');
      await keyboardUp();
      expect(screen.queryByTestId('gif-panel')).toBeNull();
      expect(screen.getByRole('button', { name: 'Add a GIF' })).toBeTruthy();
    });

    it('keeps what you were typing', async () => {
      await render(pane([]));
      await fireEvent.changeText(screen.getByPlaceholderText('Message'), 'half a tho');
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      expect(screen.getByPlaceholderText('Message').props.value).toBe('half a tho');
    });

    it('stays open while you search it', async () => {
      await render(pane([]));
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      await fireEvent(screen.getByPlaceholderText('Search KLIPY'), 'focus');
      await keyboardUp();
      expect(screen.getByTestId('gif-panel')).toBeTruthy();
    });

    it('closes when you scroll the chat', async () => {
      await render(pane([msg('hello')]));
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      expect(screen.getByTestId('gif-panel')).toBeTruthy();
      await fireEvent(screen.getByTestId('chat-list'), 'scrollBeginDrag');
      await React.act(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
      expect(screen.queryByTestId('gif-panel')).toBeNull();
    });

    it('says when nothing loads, and tries again', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {});
      jest.mocked(searchGifs).mockRejectedValueOnce(new Error('offline'));
      jest.mocked(searchGifs).mockResolvedValue({ gifs: [result], hasMore: false });
      await render(pane([]));
      await fireEvent.press(screen.getByRole('button', { name: 'Add a GIF' }));
      await fireEvent.press(await screen.findByRole('button', { name: 'Try again' }));
      expect(await screen.findByRole('button', { name: 'Send GIF: Hello' })).toBeTruthy();
    });

    it('has no button until the app has a KLIPY key', async () => {
      jest.mocked(gifsAvailable).mockReturnValueOnce(false);
      await render(pane([]));
      expect(screen.queryByRole('button', { name: 'Add a GIF' })).toBeNull();
    });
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
    const { rerender } = await render(pane([], { room: { messages: [], state: 'loading', draft: '', setDraft: () => {}, ...actions } }));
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
