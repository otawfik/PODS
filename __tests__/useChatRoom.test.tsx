import { act, renderHook } from '@testing-library/react-native';
import { useChatRoom } from '../src/hooks/useChatRoom';
import { play } from '../src/utils/haptics';
import { Message } from '../src/types';

jest.mock('../src/utils/haptics', () => ({ play: jest.fn() }));

const msg = (id: string, over: Partial<Message> = {}): Message => ({
  messageId: id, senderId: 'ana', senderName: 'Ana', message: id, timestamp: 1000, ...over,
});

type Send = (id: string, text: string) => Promise<void>;

async function setup(send: jest.Mock<Promise<void>, Parameters<Send>> = jest.fn<Promise<void>, Parameters<Send>>(() => Promise.resolve())) {
  let push: (m: Message[]) => void = () => {};
  let fail: () => void = () => {};
  const unsubscribe = jest.fn();
  const subscribe = jest.fn((cb: (m: Message[]) => void, onError: () => void) => {
    push = cb;
    fail = onError;
    return unsubscribe;
  });
  const hook = await renderHook(() =>
    useChatRoom({ subscribe, send, me: { uid: 'omar', name: 'Omar' } }),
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
    expect(send).toHaveBeenLastCalledWith(id, 'oops');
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
});
