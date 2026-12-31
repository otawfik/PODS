import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FONTS } from '../constants/typography';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { GifResult, searchGifs } from '../services/gifs';
import { Gif } from '../types';
import PressableScale from './PressableScale';
import { Text, TextInput } from './Typography';

interface Props {
  visible: boolean;
  onPick: (gif: Gif) => void;
  onClose: () => void;
}

/** Sheet to find a GIF. Tapping one sends it. */
export default function GifPicker({ visible, onPick, onClose }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? <Sheet onPick={onPick} onClose={onClose} /> : null}
    </Modal>
  );
}

interface Results {
  /** The search these belong to. */
  key: string;
  gifs: GifResult[];
  page: number;
  hasMore: boolean;
  failed?: boolean;
}

const TYPING_PAUSE_MS = 350;

function Sheet({ onPick, onClose }: Omit<Props, 'visible'>) {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  const [text, setText] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [results, setResults] = useState<Results | null>(null);
  const loadingMore = useRef(false);

  const query = text.trim();
  const key = `${attempt}:${query}`;
  const loading = results?.key !== key;

  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(
      () => {
        searchGifs(query, 1, abort.signal)
          .then((page) => {
            if (!abort.signal.aborted) setResults({ key, page: 1, ...page });
          })
          .catch((err: unknown) => {
            if (abort.signal.aborted) return;
            console.warn('GIF search failed', err);
            setResults({ key, page: 1, gifs: [], hasMore: false, failed: true });
          });
      },
      query ? TYPING_PAUSE_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, key]);

  const loadMore = () => {
    if (loading || !results?.hasMore || loadingMore.current) return;
    loadingMore.current = true;
    const page = results.page + 1;
    searchGifs(query, page)
      .then((more) =>
        setResults((cur) =>
          cur?.key === key
            ? { ...cur, page, gifs: [...cur.gifs, ...more.gifs], hasMore: more.hasMore }
            : cur,
        ),
      )
      .catch((err: unknown) => console.warn('More GIFs failed', err))
      .finally(() => {
        loadingMore.current = false;
      });
  };

  const gifs = results?.gifs ?? [];

  return (
    <SafeAreaView style={[s.sheet, { backgroundColor: colors.background }]} edges={['bottom']}>
      <View style={s.header}>
        <PressableScale onPress={onClose} style={s.headerBtn}>
          <Text style={[s.cancel, { color: colors.subtext }]}>Cancel</Text>
        </PressableScale>
        <Text style={[s.title, { color: colors.text }]}>GIFs</Text>
        <View style={s.headerBtn} />
      </View>
      <TextInput
        style={[
          s.search,
          {
            backgroundColor: colors.inputBackground,
            borderColor: colors.inputBorder,
            color: colors.text,
          },
        ]}
        // KLIPY's terms ask for these exact words.
        placeholder="Search KLIPY"
        placeholderTextColor={colors.subtext}
        value={text}
        onChangeText={setText}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        maxLength={60}
      />
      <FlatList
        data={gifs}
        numColumns={2}
        keyExtractor={(g, i) => `${g.slug}-${i}`}
        columnWrapperStyle={s.columns}
        contentContainerStyle={s.grid}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={1}
        renderItem={({ item }) => (
          <PressableScale
            haptic="tap"
            onPress={() => {
              const { url, width, height, slug } = item;
              onPick({ url, width, height, slug });
            }}
            accessibilityLabel={`Send GIF: ${item.title || 'untitled'}`}
            style={[s.cell, { backgroundColor: colors.mutedSurface }]}
          >
            <Image
              source={item.preview}
              // KLIPY asks apps not to keep copies of its GIFs.
              cachePolicy="memory"
              autoplay={!reduceMotion}
              contentFit="cover"
              accessible={false}
              style={s.image}
            />
          </PressableScale>
        )}
        ListEmptyComponent={
          <View style={s.empty}>
            {loading ? (
              <ActivityIndicator color={colors.primary} />
            ) : results?.failed ? (
              <>
                <Text style={[s.emptyText, { color: colors.subtext }]}>
                  Couldn’t load GIFs. Check your connection.
                </Text>
                <PressableScale
                  onPress={() => setAttempt((n) => n + 1)}
                  style={[s.retry, { borderColor: colors.primary }]}
                >
                  <Text style={[s.retryText, { color: colors.primary }]}>Try again</Text>
                </PressableScale>
              </>
            ) : (
              <Text style={[s.emptyText, { color: colors.subtext }]}>
                No GIFs found. Try another word.
              </Text>
            )}
          </View>
        }
      />
      <Text style={[s.credit, { color: colors.subtext }]}>Powered by KLIPY</Text>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  headerBtn: { minWidth: 72, minHeight: 44, justifyContent: 'center' },
  cancel: { fontSize: 16 },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: FONTS.display,
    fontSize: 18,
    fontWeight: '700',
  },
  search: {
    marginHorizontal: 16,
    marginBottom: 12,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  grid: { flexGrow: 1, paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  columns: { gap: 8 },
  cell: { width: '48.8%', height: 124, borderRadius: 12, overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
  empty: { alignItems: 'center', gap: 16, paddingTop: 48 },
  emptyText: { fontSize: 15, textAlign: 'center' },
  retry: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  retryText: { fontSize: 15, fontWeight: '700' },
  credit: { fontSize: 12, textAlign: 'center', paddingVertical: 8 },
});
