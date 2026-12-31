import { act, renderHook } from '@testing-library/react-native';
import { useChatRoom } from '../src/hooks/useChatRoom';
import { play } from '../src/utils/haptics';
import { Gif, Message } from '../src/types';

jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

const msg = (id: string, over: Partial<Message> = {}): Message => ({
  messageId: id, senderId: 'ana', senderName: 'Ana', message: id, timestamp: 1000, ...over,
});

type Send = (id: string, text: string, gif?: Gif) => Promise<void>;
type React = (id: string, emoji: string | null) => Promise<void>;
const GIF: Gif = { url: 'https://static.klipy.com/a.webp', width: 10, height: 10, slug: 'a' };

async function setup(send: jest.Mock<Promise<void>, Parameters<Send>> = jest.fn<Promise<void>, Parameters<Send>>(() => Promise.resolve()), react = jest.fn<Promise<void>, Parameters<React>>(() => Promise.resolve())) {
  let push: (m: Message[]) => void = () => {};
  let fail: () => void = () => {};
  const unsubscribe = jest.fn();
  const subscribe = jest.fn((cb: (m: Message[]) => void, onError: () => void) => {
    push = cb;
    fail = onError;
    return unsubscribe;
  });
  const hook = await renderHook(() =>
    useChatRoom({ subscribe, send, react, me: { uid: 'omar', name: 'Omar' } }),
  );
  return {
    ...hook, send, subscribe,
    push: (m: Message[]) => act(async () => push(m)),
    fail: () => act(async () => fail()),
  };
}
const texts = (ms: Message[]) => ms.map((m) => m.message);

beforeEach(() => jest.clearAllMocks());

describe('useChatRoom', () => {
  it('shows your message at once, before the server answers', async () => {
    const { result, push } = await setup(jest.fn<Promise<void>, Parameters<Send>>(() => new Promise<void>(() => {})));
    await push([msg('hi')]);
    await act(async () => result.current.send('on my way'));
    expect(texts(result.current.messages)).toEqual(['hi', 'on my way']);
    expect(result.current.messages[1]).toMatchObject({ senderId: 'omar', status: 'sending' });
  });

  it('shows it once when the server copy arrives', async () => {
    const { result, push, send } = await setup();
    await push([]);
    await act(async () => result.current.send('hey'));
    expect(result.current.messages[0].status).toBeUndefined();
    const id = send.mock.calls[0][0];
    await push([msg(id, { senderId: 'omar', message: 'hey' })]);
    expect(texts(result.current.messages)).toEqual(['hey']);
  });

  it('keeps a failed message with the reason, buzzes, and retries it under the same id', async () => {
    const send = jest.fn<Promise<void>, Parameters<Send>>(() => Promise.resolve());
    send.mockRejectedValueOnce(new Error('Please keep it friendly'));
    const { result, push } = await setup(send);
    await push([]);
    await act(async () => result.current.send('oops'));
    expect(result.current.messages[0]).toMatchObject({ status: 'failed', error: 'Please keep it friendly' });
    expect(play).toHaveBeenCalledWith('warn');
    const id = result.current.messages[0].messageId;
    await act(async () => result.current.retry(id));
    expect(send).toHaveBeenLastCalledWith(id, 'oops', undefined);
    expect(result.current.messages[0].status).toBeUndefined();
  });

  it('can drop a failed message', async () => {
    const { result, push } = await setup(jest.fn<Promise<void>, Parameters<Send>>(() => Promise.reject(new Error('no'))));
    await push([]);
    await act(async () => result.current.send('oops'));
    await act(async () => result.current.discard(result.current.messages[0].messageId));
    expect(result.current.messages).toEqual([]);
  });

  it('sends quick messages one after another, so they arrive in order', async () => {
    const release: (() => void)[] = [];
    const send = jest.fn<Promise<void>, Parameters<Send>>(() => new Promise<void>((r) => { release.push(r); }));
    const { result, push } = await setup(send);
    await push([]);
    await act(async () => { result.current.send('one'); result.current.send('two'); });
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => release[0]());
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('marks only messages that arrive while you watch as live', async () => {
    const { result, push } = await setup();
    await push([msg('old')]);
    await push([msg('old'), msg('new')]);
    expect(result.current.messages.map((m) => !!m.live)).toEqual([false, true]);
  });

  it('reports loading, then a load failure, then recovers', async () => {
    const { result, push, fail } = await setup();
    expect(result.current.state).toBe('loading');
    await fail();
    expect(result.current.state).toBe('error');
    await push([]);
    expect(result.current.state).toBe('ready');
  });

  it('sends a GIF like any message, and retries the same one', async () => {
    const send = jest.fn<Promise<void>, Parameters<Send>>(() => Promise.reject(new Error('no')));
    const { result, push } = await setup(send);
    await push([]);
    await act(async () => result.current.send('GIF', GIF));
    const { messageId, gif } = result.current.messages[0];
    expect(gif).toEqual(GIF);
    await act(async () => result.current.retry(messageId));
    expect(send).toHaveBeenLastCalledWith(messageId, 'GIF', GIF);
  });

  describe('reacting', () => {
    it('shows at once and stays once the server has it', async () => {
      let done: () => void = () => {};
      const react = jest.fn<Promise<void>, Parameters<React>>(() => new Promise((r) => (done = r)));
      const { result, push } = await setup(undefined, react);
      await push([msg('hi', { reactions: { ana: '😂' } })]);
      await act(async () => result.current.react('hi', '❤️'));
      expect(react).toHaveBeenCalledWith('hi', '❤️');
      expect(result.current.messages[0].reactions).toEqual({ ana: '😂', omar: '❤️' });
      await act(async () => done());
      expect(result.current.messages[0].reactions).toEqual({ ana: '😂', omar: '❤️' });
      // From here on the server's word counts, including a later removal elsewhere.
      await push([msg('hi', { reactions: {} })]);
      expect(result.current.messages[0].reactions).toEqual({});
    });

    it('takes it back at once', async () => {
      const { result, push } = await setup();
      await push([msg('hi', { reactions: { omar: '❤️' } })]);
      await act(async () => result.current.react('hi', null));
      expect(result.current.messages[0].reactions).toEqual({});
    });

    it('undoes it with a buzz when it did not go through', async () => {
      const react = jest.fn<Promise<void>, Parameters<React>>(() => Promise.reject(new Error('no')));
      const { result, push } = await setup(undefined, react);
      await push([msg('hi', { reactions: { omar: '😂' } })]);
      await act(async () => result.current.react('hi', '❤️'));
      expect(result.current.messages[0].reactions).toEqual({ omar: '😂' });
      expect(play).toHaveBeenCalledWith('warn');
    });

    it('ends on your last choice when you change your mind quickly', async () => {
      const finish: (() => void)[] = [];
      const react = jest.fn<Promise<void>, Parameters<React>>(
        () => new Promise((r) => finish.push(r)),
      );
      const { result, push } = await setup(undefined, react);
      await push([msg('hi')]);
      await act(async () => result.current.react('hi', '❤️'));
      await act(async () => result.current.react('hi', '🔥'));
      await act(async () => finish[0]());
      expect(result.current.messages[0].reactions).toEqual({ omar: '🔥' });
      expect(react).toHaveBeenCalledTimes(2); // in order, one after the other
      await act(async () => finish[1]());
      expect(result.current.messages[0].reactions).toEqual({ omar: '🔥' });
    });
  });

  it('holds the half-typed message, so it survives the chat being closed', async () => {
    const { result, rerender } = await setup();
    await act(async () => result.current.setDraft('Meet at the'));
    await rerender({});
    expect(result.current.draft).toBe('Meet at the');
  });
});
