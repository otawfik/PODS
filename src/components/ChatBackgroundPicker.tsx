import React, { useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChatBackgrounds } from '../constants/colors';
import { FONTS } from '../constants/typography';
import { ChatLook, useChatBackground } from '../context/ChatBackgroundContext';
import { useTheme } from '../context/ThemeContext';
import { deleteChatPhoto, pickChatPhoto } from '../services/chatPhoto';
import { tap } from '../utils/haptics';
import ChatBackdrop from './ChatBackdrop';
import MessageBubble from './MessageBubble';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Opened from a chat: offers to change only that one. */
  room?: { key: string; name: string };
}

/** Sheet to choose what sits behind your chats, with a live preview. */
export default function ChatBackgroundPicker({ visible, onClose, room }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? <Sheet onClose={onClose} room={room} /> : null}
    </Modal>
  );
}

function Sheet({ onClose, room }: Omit<Props, 'visible'>) {
  const { colors, isDark } = useTheme();
  const { lookFor, setLook, setLookForAll } = useChatBackground();
  const current = lookFor(room?.key);
  const [look, setDraft] = useState<ChatLook>(current);
  const [onlyHere, setOnlyHere] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSaved = (l: ChatLook) =>
    l.kind === 'photo' && current.kind === 'photo' && l.file === current.file;
  const choose = (next: ChatLook) => {
    // A photo picked in this sheet and then swapped out was never saved.
    if (look.kind === 'photo' && !isSaved(look)) deleteChatPhoto(look.file);
    setError(null);
    setDraft(next);
  };

  const cancel = () => {
    if (look.kind === 'photo' && !isSaved(look)) deleteChatPhoto(look.file);
    onClose();
  };
  const done = () => {
    if (room && onlyHere) setLook(look, room.key);
    else setLookForAll(look);
    onClose();
  };

  const choosePhoto = async () => {
    setBusy(true);
    setError(null);
    try {
      const file = await pickChatPhoto();
      if (file) choose({ kind: 'photo', file });
    } catch (err: unknown) {
      console.warn('Chat photo failed', err);
      setError('Couldn’t use that photo. Try another one.');
    } finally {
      setBusy(false);
    }
  };

  const doodles = look.kind === 'color' ? look.doodles : true;
  const switchColors = { true: colors.primary, false: colors.border };

  return (
    <SafeAreaView style={[s.sheet, { backgroundColor: colors.background }]} edges={['bottom']}>
      <View style={s.header}>
        <PressableScale onPress={cancel} style={s.headerBtn}>
          <Text style={[s.headerText, { color: colors.subtext }]}>Cancel</Text>
        </PressableScale>
        <Text style={[s.title, { color: colors.text }]}>Chat background</Text>
        <PressableScale onPress={done} disabled={busy} style={[s.headerBtn, s.headerRight]}>
          <Text style={[s.headerText, s.done, { color: colors.primary }]}>Done</Text>
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={s.body}>
        <View style={[s.preview, { borderColor: colors.border }]}>
          <ChatBackdrop look={look} />
          <MessageBubble message={SAMPLE[0]} isOwn={false} />
          <MessageBubble message={SAMPLE[1]} isOwn />
        </View>

        <View style={s.swatches} accessibilityRole="radiogroup">
          {ChatBackgrounds.map((b) => {
            const selected = look.kind === 'color' && look.id === b.id;
            return (
              <PressableScale
                key={b.id}
                accessibilityRole="radio"
                accessibilityLabel={b.name}
                accessibilityState={{ selected, checked: selected }}
                onPress={() => {
                  void tap();
                  choose({ kind: 'color', id: b.id, doodles });
                }}
                style={s.option}
              >
                <View
                  style={[
                    s.swatch,
                    {
                      backgroundColor: b[isDark ? 'dark' : 'light'].color,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                    selected && s.swatchOn,
                  ]}
                >
                  {selected ? <Ionicons name="checkmark" size={22} color={colors.primary} /> : null}
                </View>
                <Text style={[s.optionText, { color: colors.text }]}>{b.name}</Text>
              </PressableScale>
            );
          })}
        </View>

        <PressableScale
          onPress={choosePhoto}
          disabled={busy}
          accessibilityLabel="Your photo"
          style={[
            s.row,
            {
              backgroundColor: colors.card,
              borderColor: look.kind === 'photo' ? colors.primary : colors.border,
            },
          ]}
        >
          <Ionicons name="image-outline" size={22} color={colors.primary} />
          <View style={s.rowText}>
            <Text style={[s.rowLabel, { color: colors.text }]}>
              {look.kind === 'photo' ? 'Change photo' : 'Use your own photo'}
            </Text>
            <Text style={[s.rowHint, { color: colors.subtext }]}>
              Stays on this phone. Only you see it.
            </Text>
          </View>
          {busy ? <ActivityIndicator color={colors.primary} /> : null}
        </PressableScale>
        {error ? (
          <Text style={[s.error, { color: colors.danger }]} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        {look.kind === 'color' ? (
          <View style={[s.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[s.rowLabel, s.rowText, { color: colors.text }]}>Campus doodles</Text>
            <Switch
              value={look.doodles}
              onValueChange={(on) => choose({ ...look, doodles: on })}
              trackColor={switchColors}
              accessibilityLabel="Campus doodles"
            />
          </View>
        ) : null}

        {room ? (
          <View style={[s.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={s.rowText}>
              <Text style={[s.rowLabel, { color: colors.text }]}>Only in this chat</Text>
              <Text style={[s.rowHint, { color: colors.subtext }]}>
                {onlyHere ? 'Your other chats stay as they are.' : 'Changes all your chats.'}
              </Text>
            </View>
            <Switch
              value={onlyHere}
              onValueChange={setOnlyHere}
              trackColor={switchColors}
              accessibilityLabel={`Only in ${room.name}`}
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const SAMPLE = [
  { messageId: 's1', senderId: 'maya', senderName: 'Maya', message: 'Library at 7?', timestamp: 0 },
  {
    messageId: 's2',
    senderId: 'me',
    senderName: 'You',
    message: 'Saving you a seat',
    timestamp: 0,
  },
].map((m) => ({ ...m, timestamp: new Date(2027, 0, 1, 18, 42).getTime() }));

const s = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  headerBtn: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  headerRight: { alignItems: 'flex-end' },
  headerText: { fontSize: 16 },
  done: { fontWeight: '700' },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  body: { padding: 16, gap: 12 },
  preview: {
    minHeight: 210,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginVertical: 8,
  },
  option: { width: '30%', alignItems: 'center', gap: 6 },
  swatch: {
    width: '100%',
    height: 64,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchOn: { borderWidth: 2.5 },
  optionText: { fontSize: 13, fontWeight: '500' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, fontWeight: '500' },
  rowHint: { fontSize: 13, marginTop: 2 },
  error: { fontSize: 13 },
});
