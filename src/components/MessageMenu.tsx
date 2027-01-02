import React, { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { QUICK_REACTIONS, REACTIONS } from '../constants/reactions';
import { useTheme } from '../context/ThemeContext';
import { Message } from '../types';
import BottomSheet from './BottomSheet';
import PressableScale from './PressableScale';
import { Text } from './Typography';

export interface MenuAction {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  destructive?: boolean;
}

interface Props {
  /** The held message; null closes the menu. */
  message: Message | null;
  uid: string;
  /** What can be done with a message, besides reacting. */
  actionsFor: (message: Message) => MenuAction[];
  /** Leave out where reacting isn't possible. */
  onReact?: (emoji: string | null) => void;
  onClose: () => void;
}

/** What holding a message opens: reactions on top, then copy and report. */
export default function MessageMenu({ message, uid, actionsFor, onReact, onClose }: Props) {
  // Kept while the sheet slides away, so it doesn't leave empty.
  const [shown, setShown] = useState(message);
  if (message && message !== shown) setShown(message);
  // An action may open its own sheet. iOS shows only one at a time, so it
  // waits until this one is gone.
  const next = useRef<(() => void) | null>(null);
  const runNext = () => {
    const run = next.current;
    next.current = null;
    run?.();
  };
  const closeThen = (run: () => void) => {
    next.current = run;
    onClose();
    if (Platform.OS !== 'ios') runNext();
  };
  return (
    <BottomSheet
      testID="message-menu"
      visible={Boolean(message)}
      onClose={onClose}
      onDismiss={runNext}
    >
      {shown ? (
        <Menu
          message={shown}
          mine={shown.reactions?.[uid]}
          own={shown.senderId === uid}
          actions={actionsFor(shown).map((a) => ({ ...a, onPress: () => closeThen(a.onPress) }))}
          onReact={
            onReact &&
            ((emoji) => {
              onReact(emoji);
              onClose();
            })
          }
        />
      ) : null}
    </BottomSheet>
  );
}

interface MenuProps {
  message: Message;
  mine?: string;
  own: boolean;
  actions: MenuAction[];
  onReact?: (emoji: string | null) => void;
}

function Menu({ message, mine, own, actions, onReact }: MenuProps) {
  const { colors } = useTheme();
  const [all, setAll] = useState(false);

  const reaction = (emoji: string) => (
    <PressableScale
      key={emoji}
      haptic="tap"
      onPress={() => onReact?.(emoji === mine ? null : emoji)}
      accessibilityLabel={emoji === mine ? `Remove ${emoji}` : `React with ${emoji}`}
      accessibilityState={{ selected: emoji === mine }}
      style={[styles.reaction, emoji === mine && { backgroundColor: colors.mutedSurface }]}
    >
      <Text style={styles.emoji} maxFontSizeMultiplier={1.2}>
        {emoji}
      </Text>
    </PressableScale>
  );

  return (
    <View>
      <Text style={[styles.preview, { color: colors.subtext }]} numberOfLines={1}>
        {`${own ? 'You' : message.senderName}: ${message.message}`}
      </Text>
      {!onReact ? null : all ? (
        <ScrollView style={styles.all} contentContainerStyle={styles.grid}>
          {REACTIONS.map(reaction)}
        </ScrollView>
      ) : (
        <View style={styles.quick}>
          {QUICK_REACTIONS.map(reaction)}
          <PressableScale
            onPress={() => setAll(true)}
            accessibilityLabel="More reactions"
            style={[styles.reaction, { backgroundColor: colors.mutedSurface }]}
          >
            <Ionicons name="add" size={24} color={colors.text} />
          </PressableScale>
        </View>
      )}
      {actions.map((a) => (
        <PressableScale
          key={a.label}
          onPress={a.onPress}
          style={[styles.action, { borderTopColor: colors.border }]}
        >
          <Ionicons name={a.icon} size={21} color={a.destructive ? colors.danger : colors.text} />
          <Text style={[styles.label, { color: a.destructive ? colors.danger : colors.text }]}>
            {a.label}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { fontSize: 14, marginBottom: 10, marginHorizontal: 4 },
  quick: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  all: { maxHeight: 250, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 4 },
  reaction: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 28, lineHeight: 36 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 52,
    paddingHorizontal: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: { fontSize: 16, fontWeight: '500' },
});
