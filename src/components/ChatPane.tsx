import React, { ReactElement, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Platform, ScrollViewProps, StyleSheet, View, type TextInputInstance,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { KeyboardChatScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useTheme } from '../context/ThemeContext';
import { ChatRoom } from '../hooks/useChatRoom';
import { Message } from '../types';
import { buildChatItems, ChatItem } from '../utils/chatLayout';
import { chooseAction } from '../utils/chooseAction';
import { play } from '../utils/haptics';
import DaySeparator from './DaySeparator';
import MessageBubble from './MessageBubble';
import PressableScale from './PressableScale';
import SendButton from './SendButton';
import { Text, TextInput } from './Typography';

interface Props {
  room: ChatRoom;
  uid: string;
  placeholder: string;
  emptyText: string;
  onReport: (message: Message) => void;
  /** Shown instead of the text box when this person can't write. */
  footer?: ReactNode;
}

/**
 * Messages plus text box, shared by pod and activity chats. The list is
 * inverted (it starts at the newest message) and it and the text box ride the
 * keyboard's real position, so nothing is covered or has to jump afterwards.
 */
export default function ChatPane({ room, uid, placeholder, emptyText, onReport, footer }: Props) {
  const { colors } = useTheme();
  // The keyboard covers the tab bar, so the chat only moves by the difference.
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const [text, setText] = useState('');
  const [atEnd, setAtEnd] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const listRef = useRef<FlatList<ChatItem>>(null);
  const inputRef = useRef<TextInputInstance>(null);
  // Room the keyboard takes at the newest end. iOS counts it as negative scroll.
  const inset = useRef(0);

  const items = buildChatItems(room.messages, uid).reverse();
  const newest = room.messages.at(-1);
  const newestId = newest?.messageId;
  const newestIsMine = newest?.senderId === uid;

  // Count what arrives while someone reads older messages, instead of moving them.
  const [countedId, setCountedId] = useState(newestId);
  if (countedId !== newestId) {
    setCountedId(newestId);
    if (countedId && !atEnd && !newestIsMine) setUnseen((n) => n + 1);
  }

  const scrollToNewest = useCallback((animated = true) => {
    const offset = Platform.OS === 'ios' ? -inset.current : 0;
    listRef.current?.scrollToOffset({ offset, animated });
  }, []);

  const follow = atEnd || newestIsMine;
  const followRef = useRef(follow);
  useEffect(() => {
    followRef.current = follow;
  }, [follow]);
  useEffect(() => {
    if (!newestId || !followRef.current) return undefined;
    // After the list has laid out the new row.
    const frame = requestAnimationFrame(() => scrollToNewest());
    return () => cancelAnimationFrame(frame);
  }, [newestId, scrollToNewest]);

  const renderScroll = useCallback(
    (props: ScrollViewProps): ReactElement<ScrollViewProps> => (
      <KeyboardChatScrollView
        {...props}
        inverted
        offset={tabBarHeight}
        onContentInsetChange={(insets) => {
          inset.current = insets.top;
        }}
        onEndVisible={(visible) => {
          setAtEnd(visible);
          if (visible) setUnseen(0);
        }}
      />
    ),
    [tabBarHeight],
  );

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
      <View style={styles.list}>
        <FlatList
          ref={listRef}
          testID="chat-list"
          inverted
          data={items}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) =>
            item.kind === 'day' ? (
              <DaySeparator label={item.label} />
            ) : (
              <MessageBubble
                message={item.message}
                isOwn={item.isOwn}
                groupStart={item.groupStart}
                groupEnd={item.groupEnd}
                onPress={item.message.status === 'failed' ? () => openFailed(item.message) : undefined}
                onLongPress={item.message.status ? undefined : () => openActions(item.message)}
              />
            )
          }
          renderScrollComponent={renderScroll}
          // Rows added at the newest end must not push the ones being read.
          maintainVisibleContentPosition={MAINTAIN}
          keyboardDismissMode="interactive"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        />
        {empty ? (
          <View style={styles.empty} pointerEvents="none">
            {room.state === 'loading' ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              <Text style={[styles.emptyText, { color: colors.subtext }]}>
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
  content: { paddingVertical: 8 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyText: { fontSize: 15, textAlign: 'center' },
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
