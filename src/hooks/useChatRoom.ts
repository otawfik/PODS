import { useEffect, useRef, useState } from 'react';
import { Gif, Message } from '../types';
import { friendlyError } from '../utils/friendlyError';
import { play } from '../utils/haptics';
import { uuid } from '../utils/uuid';

export interface ChatRoom {
  /** Oldest first: what the server has, then your messages still on their way. */
  messages: Message[];
  state: 'loading' | 'ready' | 'error';
  /** What's typed but not sent. Lives here so it outlasts the chat's own view. */
  draft: string;
  setDraft: (text: string) => void;
  send: (text: string, gif?: Gif) => void;
  /** Your reaction to a message; null takes it back. */
  react: (messageId: string, emoji: string | null) => void;
  retry: (messageId: string) => void;
  discard: (messageId: string) => void;
}

const withReaction = (m: Message, uid: string, emoji: string | null): Message => {
  const { [uid]: _mine, ...others } = m.reactions ?? {};
  return { ...m, reactions: emoji ? { ...others, [uid]: emoji } : others };
};

interface Options {
  /** Must be stable (useCallback); a new one resubscribes. Null: not allowed to read. */
  subscribe: ((onMessages: (messages: Message[]) => void, onError: () => void) => () => void) | null;
  send: (messageId: string, text: string, gif?: Gif) => Promise<void>;
  react: (messageId: string, emoji: string | null) => Promise<void>;
  me: { uid: string; name: string };
}

/**
 * A live chat that feels instant: your message shows the moment you send it
 * and is matched to the server's copy by an id the app chose.
 */
export function useChatRoom({ subscribe, send, react, me }: Options): ChatRoom {
  const [server, setServer] = useState<Message[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [outbox, setOutbox] = useState<Message[]>([]);
  // One at a time, so messages sent in quick succession arrive in order.
  const queue = useRef<Promise<void>>(Promise.resolve());
  // Your reactions that the server hasn't confirmed yet, drawn over its copy.
  const [reacting, setReacting] = useState<Record<string, { emoji: string | null; turn: number }>>(
    {},
  );
  const reactQueue = useRef<Promise<void>>(Promise.resolve());
  const turns = useRef(0);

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

  const deliver = (id: string, text: string, gif?: Gif) => {
    queue.current = queue.current.then(async () => {
      try {
        await send(id, text, gif);
        patch(id, { status: undefined, error: undefined });
      } catch (err: unknown) {
        patch(id, { status: 'failed', error: friendlyError(err, 'Not sent') });
        void play('warn');
      }
    });
  };

  const handleReact = (id: string, emoji: string | null) => {
    const turn = ++turns.current;
    setReacting((prev) => ({ ...prev, [id]: { emoji, turn } }));
    // Only the latest choice may clear what's shown.
    const settle = () =>
      setReacting((prev) => {
        if (prev[id]?.turn !== turn) return prev;
        const { [id]: _done, ...rest } = prev;
        return rest;
      });
    reactQueue.current = reactQueue.current.then(async () => {
      try {
        await react(id, emoji);
        setServer(
          (prev) =>
            prev?.map((m) => (m.messageId === id ? withReaction(m, me.uid, emoji) : m)) ?? prev,
        );
      } catch (err: unknown) {
        console.warn('Reaction failed', err);
        void play('warn');
      }
      settle();
    });
  };

  const shown = (server ?? []).map((m) => {
    const mine = reacting[m.messageId];
    return mine ? withReaction(m, me.uid, mine.emoji) : m;
  });

  return {
    messages: [...shown, ...outbox],
    state: server ? 'ready' : failed ? 'error' : 'loading',
    draft,
    setDraft,
    react: handleReact,
    send: (text, gif) => {
      const id = uuid();
      setOutbox((prev) => [
        ...prev,
        {
          messageId: id,
          senderId: me.uid,
          senderName: me.name,
          message: text,
          gif,
          timestamp: Date.now(),
          status: 'sending',
          live: true,
        },
      ]);
      deliver(id, text, gif);
    },
    retry: (id) => {
      const message = outbox.find((m) => m.messageId === id);
      if (!message) return;
      patch(id, { status: 'sending', error: undefined });
      deliver(id, message.message, message.gif);
    },
    discard: (id) => setOutbox((prev) => prev.filter((m) => m.messageId !== id)),
  };
}
