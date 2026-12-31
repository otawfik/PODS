import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { FONTS } from '../constants/typography';
import { useTheme } from '../context/ThemeContext';
import { usePeople } from '../hooks/usePeople';
import { Message } from '../types';
import AvatarInitials from './AvatarInitials';
import BottomSheet from './BottomSheet';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  /** The message to show reactions for; null closes the sheet. */
  message: Message | null;
  uid: string;
  /** Leave out where reacting isn't possible. */
  onRemoveMine?: () => void;
  onClose: () => void;
}

/** Who reacted to a message, and with what. */
export default function ReactionList({ message, uid, onRemoveMine, onClose }: Props) {
  const { colors } = useTheme();
  // Kept while the sheet slides away, so it doesn't leave empty.
  const [shown, setShown] = useState(message);
  if (message && message !== shown) setShown(message);
  const reactions = Object.entries(shown?.reactions ?? {});
  const people = usePeople(reactions.map(([id]) => id));
  // You first, so taking yours back is always in reach.
  const rows = [...reactions].sort(([a], [b]) => Number(b === uid) - Number(a === uid));

  return (
    <BottomSheet visible={Boolean(message)} onClose={onClose}>
      <Text style={[styles.title, { color: colors.text }]}>Reactions</Text>
      {rows.length === 0 ? (
        <Text style={[styles.hint, { color: colors.subtext }]}>No reactions left</Text>
      ) : null}
      <ScrollView style={styles.list}>
        {rows.map(([id, emoji]) => {
          const mine = id === uid;
          const removable = mine && Boolean(onRemoveMine);
          const name = mine ? 'You' : (people[id]?.displayName ?? 'Someone');
          return (
            <PressableScale
              key={id}
              disabled={!removable}
              onPress={() => {
                onRemoveMine?.();
                onClose();
              }}
              haptic="tap"
              accessibilityRole={removable ? 'button' : 'text'}
              accessibilityLabel={`${name}, ${emoji}${removable ? '. Tap to remove' : ''}`}
              style={styles.row}
            >
              <AvatarInitials
                name={people[id]?.displayName ?? name}
                size={36}
                person={people[id]}
              />
              <View style={styles.fill}>
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                  {name}
                </Text>
                {removable ? (
                  <Text style={[styles.hint, { color: colors.subtext }]}>Tap to remove</Text>
                ) : null}
              </View>
              <Text style={styles.emoji}>{emoji}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { fontFamily: FONTS.display, fontSize: 18, fontWeight: '700', marginBottom: 6 },
  list: { flexGrow: 0, maxHeight: 340 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  name: { fontSize: 16, fontWeight: '500' },
  hint: { fontSize: 13 },
  emoji: { fontSize: 24, lineHeight: 32 },
});
