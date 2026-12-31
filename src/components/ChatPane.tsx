import React, { ReactNode, useContext, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type TextInputInstance,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useChatBackground } from '../context/ChatBackgroundContext';
import { useTheme } from '../context/ThemeContext';
import { ChatRoom } from '../hooks/useChatRoom';
import { Message } from '../types';
import { buildChatItems } from '../utils/chatLayout';
import { chooseAction } from '../utils/chooseAction';
import { play } from '../utils/haptics';
import { usePeople } from '../hooks/usePeople';
import ChatBackdrop from './ChatBackdrop';
import DaySeparator from './DaySeparator';
import MessageBubble from './MessageBubble';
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
  // The keyboard covers the tab bar, so the chat only moves by the difference.
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const [text, setText] = useState('');
  const [atEnd, setAtEnd] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const listRef = useRef<ScrollViewInstance>(null);
  const inputRef = useRef<TextInputInstance>(null);
  // The first jump to the newest message is instant; later ones glide.
  const settled = useRef(false);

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
    if (!settled.current || atEnd || newestIsMine) scrollToNewest(settled.current);
    settled.current = true;
  };

  const handleSend = () => {
    const message = text.trim();
    if (!message) return;
    setText('');
    room.send(message);
  };

  const openActions = (m: Message) => {
    void play('hold');
    chooseAction([
      { label: 'Copy', onPress: () => void Clipboard.setStringAsync(m.message) },
      ...(m.senderId === uid
        ? []
        : [{ label: 'Report', destructive: true, onPress: () => onReport(m) }]),
    ]);
  };

  const openFailed = (m: Message) =>
    chooseAction(
      [
        { label: 'Try again', onPress: () => room.retry(m.messageId) },
        {
          label: 'Edit',
          onPress: () => {
            room.discard(m.messageId);
            setText(m.message);
            inputRef.current?.focus();
          },
        },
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
                onLongPress={item.message.status ? undefined : () => openActions(item.message)}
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
          <KeyboardStickyView offset={{ opened: tabBarHeight }} style={styles.jump}>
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
          </KeyboardStickyView>
        ) : null}
      </View>

      <KeyboardStickyView offset={{ opened: tabBarHeight }}>
        {footer ?? (
          <View
            style={[styles.bar, { backgroundColor: colors.card, borderTopColor: colors.border }]}
          >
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
              multiline
              maxLength={500}
            />
            <SendButton onPress={handleSend} disabled={!text.trim()} />
          </View>
        )}
      </KeyboardStickyView>
    </View>
  );
}

const MAINTAIN = { minIndexForVisible: 0 };

const styles = StyleSheet.create({
  pane: { flex: 1, overflow: 'hidden' },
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
