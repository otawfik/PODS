import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { ChatBackgrounds } from '../constants/colors';
import { ChatLook, DEFAULT_LOOK } from '../context/ChatBackgroundContext';
import { useTheme } from '../context/ThemeContext';
import { chatPhotoUri } from '../services/chatPhoto';

/** Fills its parent with a chat background: a color, usually with campus doodles, or a photo. */
export default function ChatBackdrop({ look }: { look: ChatLook }) {
  const { colors, isDark } = useTheme();
  const [missing, setMissing] = useState<string | null>(null);

  if (look.kind === 'photo' && missing !== look.file) {
    return (
      <View style={[styles.fill, { backgroundColor: colors.background }]} pointerEvents="none">
        <Image
          testID="chat-photo"
          source={{ uri: chatPhotoUri(look.file) }}
          resizeMode="cover"
          style={styles.image}
          onError={() => setMissing(look.file)}
        />
        {isDark ? (
          <View style={[styles.fill, styles.dim, { backgroundColor: colors.black }]} />
        ) : null}
      </View>
    );
  }

  const { id, doodles } = look.kind === 'color' ? look : { id: DEFAULT_ID, doodles: true };
  const tone = (ChatBackgrounds.find((b) => b.id === id) ?? ChatBackgrounds[0])[
    isDark ? 'dark' : 'light'
  ];
  return (
    <View style={[styles.fill, { backgroundColor: tone.color }]} pointerEvents="none">
      {doodles ? (
        <Image
          testID="chat-doodles"
          source={require('../../assets/chat-doodles.png')}
          resizeMode="repeat"
          tintColor={tone.pattern}
          style={styles.image}
        />
      ) : null}
    </View>
  );
}

const DEFAULT_ID = DEFAULT_LOOK.kind === 'color' ? DEFAULT_LOOK.id : ChatBackgrounds[0].id;

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  dim: { opacity: 0.2 },
});
