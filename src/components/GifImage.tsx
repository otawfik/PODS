import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { Gif } from '../types';
import { Text } from './Typography';

const MAX_WIDTH = 230;
const MAX_HEIGHT = 260;

/** A GIF in a chat, sized before it loads so nothing jumps. Still under Reduce Motion. */
export default function GifImage({ gif }: { gif: Gif }) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [failed, setFailed] = useState(false);
  const scale = Math.min(MAX_WIDTH / gif.width, MAX_HEIGHT / gif.height);
  const size = {
    // A very wide or tall one gets cropped rather than shown as a sliver.
    width: Math.max(120, Math.round(gif.width * scale)),
    height: Math.max(90, Math.round(gif.height * scale)),
  };
  return (
    <View style={[styles.box, size, { backgroundColor: colors.mutedSurface }]}>
      {failed ? (
        <Text style={[styles.failed, { color: colors.text }]}>GIF didn’t load</Text>
      ) : (
        <Image
          source={gif.url}
          // KLIPY asks apps not to keep copies of its GIFs.
          cachePolicy="memory"
          autoplay={!reduceMotion}
          contentFit="cover"
          accessible={false}
          onError={() => setFailed(true)}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  failed: { fontSize: 13 },
});
