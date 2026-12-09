import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { FONTS } from '../constants/typography';
import { Pod } from '../types';
import { Text } from './Typography';

interface Props {
  pod: Pod;
  isMember?: boolean;
  onPress: () => void;
  onJoin?: () => void;
}

/** Campus Paper pod listing: a colored rule, category kicker, serif name. */
export default function PodCard({ pod, isMember = false, onPress, onJoin }: Props) {
  const { colors } = useTheme();
  const s = makeStyles(colors);

  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.8}>
      <View style={[s.rule, { backgroundColor: pod.bannerColor }]} />
      <View style={s.content}>
        <Text style={s.category}>
          {pod.category.toUpperCase()}{pod.visibility === 'private' ? ' · PRIVATE' : ''}
        </Text>
        <Text style={s.name}>{pod.name}</Text>
        {!!pod.description && <Text style={s.description} numberOfLines={2}>{pod.description}</Text>}
        <View style={s.footer}>
          <Text style={s.members}>{pod.memberCount} {pod.memberCount === 1 ? 'member' : 'members'}</Text>
          {!isMember && onJoin && (
            <TouchableOpacity style={s.joinBtn} onPress={onJoin} accessibilityRole="button">
              <Text style={s.joinBtnText}>Join pod</Text>
            </TouchableOpacity>
          )}
          {isMember && <Text style={s.memberText}>Member ✓</Text>}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (c: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  card: {
    backgroundColor: c.card,
    borderRadius: 6,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  rule: { width: 6 },
  content: { flex: 1, padding: 14 },
  category: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, color: c.primary },
  name: { fontFamily: FONTS.display, fontSize: 20, fontWeight: '600', color: c.text, marginTop: 2, marginBottom: 4 },
  description: { fontSize: 14, lineHeight: 20, color: c.subtext, marginBottom: 10 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  members: { fontSize: 13, color: c.subtext },
  joinBtn: { borderWidth: 1.5, borderColor: c.primary, borderRadius: 4, paddingHorizontal: 14, minHeight: 36, justifyContent: 'center' },
  joinBtnText: { color: c.primary, fontWeight: '700', fontSize: 13 },
  memberText: { fontWeight: '700', fontSize: 13, color: c.success },
});
