import { useEffect, useRef, useState } from 'react';
import { Message } from '../types';
import { friendlyError } from '../utils/friendlyError';
import { play } from '../utils/haptics';
import { uuid } from '../utils/uuid';

export interface ChatRoom {
  /** Oldest first: what the server has, then your messages still on their way. */
  messages: Message[];
  state: 'loading' | 'ready' | 'error';
  send: (text: string) => void;
  retry: (messageId: string) => void;
  discard: (messageId: string) => void;
}

interface Options {
  /** Must be stable (useCallback); a new one resubscribes. Null: not allowed to read. */
  subscribe: ((onMessages: (messages: Message[]) => void, onError: () => void) => () => void) | null;
  send: (messageId: string, text: string) => Promise<void>;
  me: { uid: string; name: string };
}

/**
 * A live chat that feels instant: your message shows the moment you send it
 * and is matched to the server's copy by an id the app chose.
 */
export function useChatRoom({ subscribe, send, me }: Options): ChatRoom {
  const [server, setServer] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [outbox, setOutbox] = useState<Message[]>([]);
  // One at a time, so messages sent in quick succession arrive in order.
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!subscribe) return undefined;
    return subscribe(
      (incoming) => {
        setFailed(false);
        setServer((prev) => {
          if (prev === null) return incoming;
          const known = new Map(prev.map((m) => [m.messageId, m]));
          return incoming.map((m) => ({
            ...m,
            live: known.has(m.messageId) ? known.get(m.messageId)?.live : true,
          }));
        });
        const arrived = new Set(incoming.map((m) => m.messageId));
        setOutbox((prev) => prev.filter((m) => !arrived.has(m.messageId)));
      },
      () => setFailed(true),
    );
  }, [subscribe]);

  const patch = (id: string, change: Partial<Message>) =>
    setOutbox((prev) => prev.map((m) => (m.messageId === id ? { ...m, ...change } : m)));

  const deliver = (id: string, text: string) => {
    queue.current = queue.current.then(async () => {
      try {
        await send(id, text);
        patch(id, { status: undefined, error: undefined });
      } catch (err: unknown) {
        patch(id, { status: 'failed', error: friendlyError(err, 'Not sent') });
        void play('warn');
      }
    });
  };

  return {
    messages: [...(server ?? []), ...outbox],
    state: server ? 'ready' : failed ? 'error' : 'loading',
    send: (text) => {
      const id = uuid();
      setOutbox((prev) => [
        ...prev,
        {
          messageId: id,
          senderId: me.uid,
          senderName: me.name,
          message: text,
          timestamp: Date.now(),
          status: 'sending',
          live: true,
        },
      ]);
      deliver(id, text);
    },
    retry: (id) => {
      const message = outbox.find((m) => m.messageId === id);
      if (!message) return;
      patch(id, { status: 'sending', error: undefined });
      deliver(id, message.message);
    },
    discard: (id) => setOutbox((prev) => prev.filter((m) => m.messageId !== id)),
  };
}
