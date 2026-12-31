import React, { useRef, useState } from 'react';
import {
  Image,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FONTS } from '../constants/typography';
import { useTheme } from '../context/ThemeContext';
import { BANNER_RATIO, type PickedPhoto } from '../services/photos';
import { coverSize, type Crop, visibleCrop } from '../utils/crop';
import PressableScale from './PressableScale';
import { Text } from './Typography';

interface Props {
  photo: PickedPhoto | null;
  onCancel: () => void;
  onDone: (crop: Crop) => void;
}

/** Drag and pinch a photo into the banner's shape. (iPhone's own cropper only does squares.) */
export default function BannerCropper({ photo, onCancel, onDone }: Props) {
  return (
    <Modal
      visible={!!photo}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCancel}
    >
      {photo ? <Cropper photo={photo} onCancel={onCancel} onDone={onDone} /> : null}
    </Modal>
  );
}

function Cropper({ photo, onCancel, onDone }: Props & { photo: PickedPhoto }) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const [frame] = useState(() => {
    const width = Math.min(window.width - 32, 520);
    return { width, height: width / BANNER_RATIO };
  });
  const drawn = coverSize(photo, frame);
  const start = { x: (drawn.width - frame.width) / 2, y: (drawn.height - frame.height) / 2 };
  const view = useRef({ ...start, zoom: 1 });

  const moved = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    view.current = { x: e.contentOffset.x, y: e.contentOffset.y, zoom: e.zoomScale || 1 };
  };

  return (
    <SafeAreaView style={[s.sheet, { backgroundColor: colors.background }]} edges={['bottom']}>
      <View style={s.header}>
        <PressableScale onPress={onCancel} style={s.headerBtn}>
          <Text style={[s.headerText, { color: colors.subtext }]}>Cancel</Text>
        </PressableScale>
        <Text style={[s.title, { color: colors.text }]}>Position photo</Text>
        <PressableScale
          onPress={() => onDone(visibleCrop(photo, frame, view.current))}
          style={[s.headerBtn, s.right]}
        >
          <Text style={[s.headerText, s.done, { color: colors.primary }]}>Use Photo</Text>
        </PressableScale>
      </View>
      <View style={s.body}>
        <View style={[s.frame, frame, { borderColor: colors.border }]}>
          <ScrollView
            testID="crop-view"
            contentOffset={start}
            contentContainerStyle={drawn}
            maximumZoomScale={4}
            minimumZoomScale={1}
            onScroll={moved}
            scrollEventThrottle={16}
            showsHorizontalScrollIndicator={false}
            showsVerticalScrollIndicator={false}
            horizontal={drawn.width > drawn.height * BANNER_RATIO}
            directionalLockEnabled={false}
          >
            <Image source={{ uri: photo.uri }} style={drawn} accessibilityLabel="Your photo" />
          </ScrollView>
        </View>
        <Text style={[s.hint, { color: colors.subtext }]}>Drag to move. Pinch to zoom.</Text>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  headerBtn: { minWidth: 88, minHeight: 44, justifyContent: 'center' },
  right: { alignItems: 'flex-end' },
  headerText: { fontSize: 16 },
  done: { fontWeight: '700' },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingBottom: 60 },
  frame: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  hint: { fontSize: 14 },
});
