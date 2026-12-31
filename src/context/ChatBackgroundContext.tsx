import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChatBackgrounds } from '../constants/colors';
import { deleteChatPhoto } from '../services/chatPhoto';

/** What sits behind a chat. Private to this phone; nobody else sees it. */
export type ChatLook =
  { kind: 'color'; id: string; doodles: boolean } | { kind: 'photo'; file: string };

interface Settings {
  all: ChatLook;
  /** Chats with their own background, by room key (podChatKey, activityChatKey). */
  rooms: Record<string, ChatLook>;
}

interface ChatBackgroundValue {
  lookFor: (room?: string) => ChatLook;
  /** Set one chat's own background. */
  setLook: (look: ChatLook, room: string) => void;
  /** Set the background of every chat, dropping per-chat ones. */
  setLookForAll: (look: ChatLook) => void;
}

export const DEFAULT_LOOK: ChatLook = { kind: 'color', id: ChatBackgrounds[0].id, doodles: true };
const KEY = '@pods_chat_background';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Settings outlive app versions, so anything unfamiliar becomes the default. */
function readLook(v: unknown): ChatLook | null {
  if (!isRecord(v)) return null;
  if (v.kind === 'photo' && typeof v.file === 'string') return { kind: 'photo', file: v.file };
  if (v.kind === 'color' && ChatBackgrounds.some((b) => b.id === v.id)) {
    return { kind: 'color', id: String(v.id), doodles: v.doodles !== false };
  }
  return null;
}

function readSettings(raw: string | null): Settings {
  let value: unknown = null;
  try {
    value = JSON.parse(raw ?? 'null');
  } catch {
    // Damaged: start over.
  }
  const rooms: Record<string, ChatLook> = {};
  if (isRecord(value) && isRecord(value.rooms)) {
    for (const [room, v] of Object.entries(value.rooms)) {
      const look = readLook(v);
      if (look) rooms[room] = look;
    }
  }
  return { all: (isRecord(value) && readLook(value.all)) || DEFAULT_LOOK, rooms };
}

const photosIn = (s: Settings) =>
  new Set([s.all, ...Object.values(s.rooms)].flatMap((l) => (l.kind === 'photo' ? [l.file] : [])));

const ChatBackgroundContext = createContext<ChatBackgroundValue>({
  lookFor: () => DEFAULT_LOOK,
  setLook: () => {},
  setLookForAll: () => {},
});

export function ChatBackgroundProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>({ all: DEFAULT_LOOK, rooms: {} });

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => setSettings(readSettings(raw)))
      .catch((err: unknown) => console.warn('Could not read chat background', err));
  }, []);

  const save = (next: Settings) => {
    const kept = photosIn(next);
    for (const file of photosIn(settings)) if (!kept.has(file)) deleteChatPhoto(file);
    setSettings(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((err: unknown) =>
      console.warn('Could not save chat background', err),
    );
  };

  return (
    <ChatBackgroundContext.Provider
      value={{
        lookFor: (room) => (room ? settings.rooms[room] : undefined) ?? settings.all,
        setLook: (look, room) => save({ ...settings, rooms: { ...settings.rooms, [room]: look } }),
        setLookForAll: (look) => save({ all: look, rooms: {} }),
      }}
    >
      {children}
    </ChatBackgroundContext.Provider>
  );
}

export const useChatBackground = () => useContext(ChatBackgroundContext);
