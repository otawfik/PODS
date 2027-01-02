import React, { ReactNode, useContext, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { KeyboardChatScrollView } from 'react-native-keyboard-controller';
import Animated from 'react-native-reanimated';
import { useChatBackground } from '../context/ChatBackgroundContext';
import { useTheme } from '../context/ThemeContext';
import { ChatRoom } from '../hooks/useChatRoom';
import { HEART } from '../constants/reactions';
import { gifsAvailable } from '../services/gifs';
import { GIF_TEXT } from '../services/chat';
import { Message } from '../types';
import { buildChatItems } from '../utils/chatLayout';
import { chooseAction } from '../utils/chooseAction';
import { play } from '../utils/haptics';
import { useKeyboardPanel } from '../hooks/useKeyboardPanel';
import { usePeople } from '../hooks/usePeople';
import ChatBackdrop from './ChatBackdrop';
import DaySeparator from './DaySeparator';
import GifPanel from './GifPanel';
import MessageBubble from './MessageBubble';
import MessageMenu, { MenuAction } from './MessageMenu';
import ReactionList from './ReactionList';
import PressableScale from './PressableScale';
import SendButton from './SendButton';
import { Text, TextInput } from './Typography';

interface Props {
  room: ChatRoom;
  /** Which chat this is, for its own background (podChatKey, activityChatKey). */
  roomKey: string;
  uid: string;
  placeholder: string;
  emptyText: string;
  onReport: (message: Message) => void;
  /** Shown instead of the text box when this person can't write. */
  footer?: ReactNode;
}

/**
 * Messages plus text box, shared by pod and activity chats. Both ride the
 * keyboard's real position, so nothing is covered or has to jump afterwards.
 *
 * A plain scroll view, on purpose: a chat holds the latest 50 messages, so
 * there is nothing to virtualize, and an inverted FlatList can paint blank on
 * iOS 27 (facebook/react-native#59731).
 */
export default function ChatPane({
  room,
  roomKey,
  uid,
  placeholder,
  emptyText,
  onReport,
  footer,
}: Props) {
  const { colors } = useTheme();
  const { lookFor } = useChatBackground();
  const { draft: text, setDraft: setText } = room;
  // No text box means the chat is closed to this person, reactions included.
  const locked = Boolean(footer);
  // The keyboard covers the tab bar, so the chat only moves by the difference.
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const [atEnd, setAtEnd] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const gifs = useKeyboardPanel(tabBarHeight);
  // By id, so an open sheet follows the message as new reactions come in.
  const [heldId, setHeldId] = useState<string | null>(null);
  const [listedId, setListedId] = useState<string | null>(null);
  const listRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);
  // The first jump to the newest message is instant; later ones glide.
  const settled = useRef(false);
  const lastFollowed = useRef<string | undefined>(undefined);

  const items = buildChatItems(room.messages, uid);
  const people = usePeople(room.messages.map((m) => m.senderId).filter((id) => id !== uid));
  const newest = room.messages.at(-1);
  const newestId = newest?.messageId;
  const newestIsMine = newest?.senderId === uid;

  // Count what arrives while someone reads older messages, instead of moving them.
  const [countedId, setCountedId] = useState(newestId);
  if (countedId !== newestId) {
    setCountedId(newestId);
    if (countedId && !atEnd && !newestIsMine) setUnseen((n) => n + 1);
  }

  const scrollToNewest = (animated = true) => listRef.current?.scrollToEnd({ animated });

  // Runs once the new row has been laid out, so the end is really the end.
  const handleContentSize = () => {
    if (!newestId) return;
    // Rows also grow when someone reacts; only a new message of yours may move you.
    const justSent = newestIsMine && newestId !== lastFollowed.current;
    lastFollowed.current = newestId;
    if (!settled.current || atEnd || justSent) scrollToNewest(settled.current);
    settled.current = true;
  };

  const handleSend = () => {
    const message = text.trim();
    if (!message) return;
    setText('');
    room.send(message);
  };

  const find = (id: string | null) => room.messages.find((m) => m.messageId === id) ?? null;
  const held = find(heldId);

  const openMenu = (m: Message) => {
    void play('hold');
    setHeldId(m.messageId);
  };
  const actionsFor = (m: Message): MenuAction[] => [
    ...(m.gif
      ? []
      : [
          {
            label: 'Copy',
            icon: 'copy-outline' as const,
            onPress: () => void Clipboard.setStringAsync(m.message),
          },
        ]),
    ...(m.senderId === uid
      ? []
      : [
          {
            label: 'Report',
            icon: 'flag-outline' as const,
            destructive: true,
            onPress: () => onReport(m),
          },
        ]),
  ];

  const toggleHeart = (m: Message) => {
    void play('tap');
    room.react(m.messageId, m.reactions?.[uid] === HEART ? null : HEART);
  };

  const openFailed = (m: Message) =>
    chooseAction(
      [
        { label: 'Try again', onPress: () => room.retry(m.messageId) },
        ...(m.gif
          ? []
          : [
              {
                label: 'Edit',
                onPress: () => {
                  room.discard(m.messageId);
                  setText(m.message);
                  inputRef.current?.focus();
                },
              },
            ]),
        { label: 'Delete', destructive: true, onPress: () => room.discard(m.messageId) },
      ],
      m.error,
    );

  const empty = room.messages.length === 0;
  const newLabel = `${unseen} new message${unseen === 1 ? '' : 's'}`;

  return (
    <View style={styles.pane}>
      <ChatBackdrop look={lookFor(roomKey)} />
      <View style={styles.list}>
        <KeyboardChatScrollView
          ref={listRef}
          testID="chat-list"
          offset={tabBarHeight}
          {...gifs.list}
          onScrollBeginDrag={gifs.hide}
          // Reading older messages: let the keyboard cover them, don't move them.
          keyboardLiftBehavior="whenAtEnd"
          onContentSizeChange={handleContentSize}
          onEndVisible={(visible) => {
            setAtEnd(visible);
            if (visible) setUnseen(0);
          }}
          // The oldest message drops off as new ones come; hold the rest still.
          maintainVisibleContentPosition={MAINTAIN}
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {items.map((item) =>
            item.kind === 'day' ? (
              <DaySeparator key={item.key} label={item.label} />
            ) : (
              <MessageBubble
                key={item.key}
                message={item.message}
                isOwn={item.isOwn}
                person={people[item.message.senderId]}
                groupStart={item.groupStart}
                groupEnd={item.groupEnd}
                onPress={
                  item.message.status === 'failed' ? () => openFailed(item.message) : undefined
                }
                uid={uid}
                onLongPress={item.message.status ? undefined : () => openMenu(item.message)}
                onDoubleTap={
                  item.message.status || locked ? undefined : () => toggleHeart(item.message)
                }
                onReactionsPress={() => setListedId(item.message.messageId)}
              />
            ),
          )}
        </KeyboardChatScrollView>
        {empty ? (
          <View style={styles.empty} pointerEvents="none">
            {room.state === 'loading' ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text
                style={[
                  styles.emptyText,
                  { color: colors.subtext, backgroundColor: colors.elevatedCard },
                ]}
              >
                {room.state === 'error'
                  ? "Couldn't load messages. Check your connection."
                  : emptyText}
              </Text>
            )}
          </View>
        ) : null}
        {!atEnd ? (
          <Animated.View style={[styles.jump, gifs.liftStyle]}>
            <PressableScale
              onPress={() => scrollToNewest()}
              haptic="tap"
              accessibilityLabel={unseen ? newLabel : 'Go to newest message'}
              style={[
                styles.jumpButton,
                { backgroundColor: colors.elevatedCard, borderColor: colors.border },
              ]}
            >
              {unseen ? (
                <Text style={[styles.jumpText, { color: colors.primary }]}>{newLabel}</Text>
              ) : null}
              <Ionicons name="chevron-down" size={20} color={colors.primary} />
            </PressableScale>
          </Animated.View>
        ) : null}
      </View>

      <Animated.View style={gifs.liftStyle}>
        {footer ?? (
          <View
            style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border }]}
          >
            {gifsAvailable() ? (
              <PressableScale
                haptic="tap"
                onPress={gifs.open ? () => inputRef.current?.focus() : gifs.show}
                accessibilityLabel={gifs.open ? 'Show keyboard' : 'Add a GIF'}
                style={styles.gifButton}
              >
                {gifs.open ? (
                  <MaterialIcons name="keyboard" size={26} color={colors.primary} />
                ) : (
                  <Text
                    style={[styles.gifText, { color: colors.primary, borderColor: colors.primary }]}
                    maxFontSizeMultiplier={1.2}
                  >
                    GIF
                  </Text>
                )}
              </PressableScale>
            ) : null}
            <TextInput
              ref={inputRef}
              style={[
                styles.input,
                {
                  backgroundColor: colors.inputBackground,
                  borderColor: colors.inputBorder,
                  color: colors.text,
                },
              ]}
              placeholder={placeholder}
              placeholderTextColor={colors.subtext}
              value={text}
              onChangeText={setText}
              onFocus={gifs.onInputFocus}
              multiline
              maxLength={500}
            />
            <SendButton onPress={handleSend} disabled={!text.trim()} />
          </View>
        )}
      </Animated.View>

      {gifs.mounted ? (
        <Animated.View
          testID="gif-panel"
          onAccessibilityEscape={gifs.hide}
          style={[
            styles.panel,
            { height: gifs.height, backgroundColor: colors.card },
            gifs.panelStyle,
          ]}
        >
          <GifPanel
            hidden={gifs.hidden}
            onSearchFocus={gifs.onSearchFocus}
            onSearchBlur={gifs.onSearchBlur}
            onPick={(gif) => {
              gifs.hide();
              room.send(GIF_TEXT, gif);
            }}
          />
        </Animated.View>
      ) : null}

      <MessageMenu
        message={held}
        uid={uid}
        actionsFor={actionsFor}
        onReact={locked ? undefined : (emoji) => held && room.react(held.messageId, emoji)}
        onClose={() => setHeldId(null)}
      />
      <ReactionList
        message={find(listedId)}
        uid={uid}
        onRemoveMine={locked ? undefined : () => listedId && room.react(listedId, null)}
        onClose={() => setListedId(null)}
      />
    </View>
  );
}

const MAINTAIN = { minIndexForVisible: 0 };

const styles = StyleSheet.create({
  gifButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  gifText: {
    fontSize: 12,
    fontWeight: '800',
    borderWidth: 1.5,
    borderRadius: 7,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  pane: { flex: 1, overflow: 'hidden' },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  list: { flex: 1 },
  // Short chats sit at the bottom, next to the text box.
  content: { flexGrow: 1, justifyContent: 'flex-end', paddingVertical: 8 },
  empty: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  // On a pill, so it stays readable over a photo.
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    overflow: 'hidden',
  },
  jump: { position: 'absolute', right: 12, bottom: 12 },
  jumpButton: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  jumpText: { fontSize: 14, fontWeight: '600' },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 16,
  },
});
