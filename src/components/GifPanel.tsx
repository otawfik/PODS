import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { GifResult, searchGifs } from '../services/gifs';
import { Gif } from '../types';
import PressableScale from './PressableScale';
import { Text, TextInput } from './Typography';

interface Props {
  onPick: (gif: Gif) => void;
  onSearchFocus: () => void;
  onSearchBlur: () => void;
  /** How much of the panel's lower end the keyboard covers right now. */
  hidden: number;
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
const COLUMNS = 3;

/** Find a GIF, in the keyboard's place (see useKeyboardPanel). Tapping one sends it. */
export default function GifPanel({ onPick, onSearchFocus, onSearchBlur, hidden }: Props) {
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
    <View style={s.panel}>
      <View style={s.top}>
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
          onFocus={onSearchFocus}
          onBlur={onSearchBlur}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          maxLength={60}
        />
        <Text style={[s.credit, { color: colors.subtext }]} maxFontSizeMultiplier={1.3}>
          Powered by KLIPY
        </Text>
      </View>
      <FlatList
        data={gifs}
        numColumns={COLUMNS}
        keyExtractor={(g, i) => `${g.slug}-${i}`}
        columnWrapperStyle={s.columns}
        contentContainerStyle={[s.grid, { paddingBottom: hidden + 8 }]}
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
    </View>
  );
}

const s = StyleSheet.create({
  panel: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  search: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  grid: { flexGrow: 1, paddingHorizontal: 10, gap: 6 },
  columns: { gap: 6 },
  // A third each, and no wider in a last row that isn't full.
  cell: {
    flexGrow: 1,
    flexBasis: 0,
    maxWidth: '32.5%',
    height: 96,
    borderRadius: 10,
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  empty: { alignItems: 'center', gap: 16, paddingTop: 24, paddingHorizontal: 24 },
  emptyText: { fontSize: 15, textAlign: 'center' },
  retry: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 24, paddingVertical: 12 },
  retryText: { fontSize: 15, fontWeight: '700' },
  credit: { fontSize: 11, width: 62, textAlign: 'center' },
});
