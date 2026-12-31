import React, { useState } from 'react';
import { Image, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { BannerInk } from '../constants/colors';
import { photoUrl } from '../services/photos';
import { BannerPattern } from '../types';

const TILES = {
  doodles: require('../../assets/chat-doodles.png'),
  dots: require('../../assets/banner-dots.png'),
  stripes: require('../../assets/banner-stripes.png'),
};

interface Props {
  color: string;
  pattern?: BannerPattern;
  /** Path in the banners bucket. */
  photo?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * A pod banner or profile cover. The color and pattern are always underneath,
 * so there is something to see while a photo loads or if it can't.
 */
export default function BannerArt({ color, pattern = 'plain', photo, style, children }: Props) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={[styles.box, { backgroundColor: color }, style]}>
      <View style={styles.fill} pointerEvents="none">
        {pattern !== 'plain' ? (
          <Image
            testID={`pattern-${pattern}`}
            source={TILES[pattern]}
            resizeMode="repeat"
            tintColor={BannerInk.pattern}
            style={styles.image}
          />
        ) : null}
        {photo && failed !== photo ? (
          <Image
            testID="banner-photo"
            source={{ uri: photoUrl('banner', photo) }}
            resizeMode="cover"
            style={[styles.fill, styles.image]}
            onError={() => setFailed(photo)}
          />
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden' },
  fill: StyleSheet.absoluteFill,
  image: { width: '100%', height: '100%' },
});
