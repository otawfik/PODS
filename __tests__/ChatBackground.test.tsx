import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import ChatBackdrop from '../src/components/ChatBackdrop';
import ChatBackgroundPicker from '../src/components/ChatBackgroundPicker';
import { ChatBackgroundProvider, useChatBackground } from '../src/context/ChatBackgroundContext';
import { deleteChatPhoto, pickChatPhoto } from '../src/services/chatPhoto';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/services/chatPhoto', () => ({
  pickChatPhoto: jest.fn(),
  deleteChatPhoto: jest.fn(),
  chatPhotoUri: (file: string) => `file:///docs/${file}`,
}));

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ChatBackgroundProvider>{children}</ChatBackgroundProvider>
);
const saved = async () => JSON.parse((await AsyncStorage.getItem('@pods_chat_background')) ?? 'null');
const sky = { kind: 'color', id: 'sky', doodles: false } as const;
const photo = (file: string) => ({ kind: 'photo', file }) as const;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

describe('chat background settings', () => {
  it('starts on paper with doodles', async () => {
    const { result } = await renderHook(() => useChatBackground(), { wrapper });
    expect(result.current.lookFor('pod:1')).toEqual({ kind: 'color', id: 'paper', doodles: true });
  });

  it('one chat can differ from the rest, and both survive a restart', async () => {
    const first = await renderHook(() => useChatBackground(), { wrapper });
    await act(async () => first.result.current.setLook(sky, 'pod:1'));
    expect(first.result.current.lookFor('pod:1')).toEqual(sky);
    expect(first.result.current.lookFor('pod:2')).toMatchObject({ id: 'paper' });
    const second = await renderHook(() => useChatBackground(), { wrapper });
    await waitFor(() => expect(second.result.current.lookFor('pod:1')).toEqual(sky));
  });

  it('"all chats" from inside a chat also replaces that chat\'s own background', async () => {
    const { result } = await renderHook(() => useChatBackground(), { wrapper });
    await act(async () => result.current.setLook({ ...sky, id: 'moss' }, 'pod:1'));
    await act(async () => result.current.setLookForAll(sky));
    expect(result.current.lookFor('pod:1')).toEqual(sky);
    expect(result.current.lookFor('pod:9')).toEqual(sky);
  });

  it('deletes a photo from the phone once no chat uses it', async () => {
    const { result } = await renderHook(() => useChatBackground(), { wrapper });
    await act(async () => result.current.setLookForAll(photo('a.jpg')));
    await act(async () => result.current.setLook(photo('a.jpg'), 'pod:1'));
    await act(async () => result.current.setLook(sky, 'pod:1'));
    expect(deleteChatPhoto).not.toHaveBeenCalled();
    await act(async () => result.current.setLookForAll(sky));
    expect(deleteChatPhoto).toHaveBeenCalledWith('a.jpg');
  });

  it.each(['not json', '{"all":{"kind":"color","id":"gone","doodles":true},"rooms":{}}', '{"all":7}'])(
    'ignores damaged or outdated settings: %s',
    async (value) => {
      await AsyncStorage.setItem('@pods_chat_background', value);
      const { result } = await renderHook(() => useChatBackground(), { wrapper });
      await act(async () => {});
      expect(result.current.lookFor('x')).toMatchObject({ id: 'paper' });
    },
  );
});

describe('ChatBackdrop', () => {
  it('falls back to paper when the photo is gone', async () => {
    await render(<ChatBackdrop look={photo('a.jpg')} />);
    await fireEvent(screen.getByTestId('chat-photo'), 'error');
    expect(screen.queryByTestId('chat-photo')).toBeNull();
    expect(screen.getByTestId('chat-doodles')).toBeTruthy();
  });

  it('can go without doodles', async () => {
    await render(<ChatBackdrop look={sky} />);
    expect(screen.queryByTestId('chat-doodles')).toBeNull();
  });
});

describe('ChatBackgroundPicker', () => {
  const onClose = jest.fn();
  const open = (room?: { key: string; name: string }) =>
    render(<ChatBackgroundPicker visible onClose={onClose} room={room} />, { wrapper });

  it('saves the color you pick, only when you tap Done', async () => {
    await open();
    await fireEvent.press(screen.getByRole('radio', { name: 'Sky' }));
    expect(await saved()).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect((await saved()).all).toEqual({ kind: 'color', id: 'sky', doodles: true });
    expect(onClose).toHaveBeenCalled();
  });

  it('turns doodles off', async () => {
    await open();
    await fireEvent(screen.getByLabelText('Campus doodles'), 'valueChange', false);
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect((await saved()).all.doodles).toBe(false);
  });

  it('applies to all chats unless you say only this one', async () => {
    await open({ key: 'pod:1', name: 'CS Study Group' });
    await fireEvent.press(screen.getByRole('radio', { name: 'Moss' }));
    await fireEvent(screen.getByLabelText('Only in CS Study Group'), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(await saved()).toMatchObject({ all: { id: 'paper' }, rooms: { 'pod:1': { id: 'moss' } } });
  });

  it('uses your own photo, and throws it away if you cancel', async () => {
    jest.mocked(pickChatPhoto).mockResolvedValue('new.jpg');
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Your photo' }));
    await waitFor(() => expect(screen.getByTestId('chat-photo')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(deleteChatPhoto).toHaveBeenCalledWith('new.jpg');
    expect(await saved()).toBeNull();
  });

  it('says so when a photo cannot be used', async () => {
    jest.mocked(pickChatPhoto).mockRejectedValue(new Error('bad file'));
    await open();
    await fireEvent.press(screen.getByRole('button', { name: 'Your photo' }));
    expect(await screen.findByText(/Couldn’t use that photo/)).toBeTruthy();
  });
});
