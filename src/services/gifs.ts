import { Gif } from '../types';

// GIF search by KLIPY (docs.klipy.com). Their terms require searches and
// pictures to go straight from the phone to them, never through our server,
// and their links to be used as given. So this key ships inside the app, like
// the Supabase publishable key; it can only search. No key, no GIF button.
const KEY = process.env.EXPO_PUBLIC_KLIPY_KEY;
const PAGE_SIZE = 24;

export interface GifResult extends Gif {
  title: string;
  /** A smaller copy for the search grid. */
  preview: string;
}

export const gifsAvailable = (): boolean => Boolean(KEY);

type KlipyFile = { url: string; width: number; height: number };
type KlipyItem = {
  slug?: string;
  title?: string;
  file?: Partial<Record<'hd' | 'md' | 'sm' | 'xs', { webp?: KlipyFile; gif?: KlipyFile }>>;
} | null;

function toGif(item: KlipyItem): GifResult[] {
  const full = item?.file?.md?.webp ?? item?.file?.hd?.webp ?? item?.file?.md?.gif;
  if (!item?.slug || !full?.url || !full.width || !full.height) return [];
  return [
    {
      url: full.url,
      width: full.width,
      height: full.height,
      slug: item.slug,
      title: item.title ?? '',
      preview: item.file?.sm?.webp?.url ?? full.url,
    },
  ];
}

/** One page of results; what's trending while the search is empty. */
export async function searchGifs(
  query: string,
  page: number,
  signal?: AbortSignal,
): Promise<{ gifs: GifResult[]; hasMore: boolean }> {
  const q = query.trim();
  const params = [
    ...(q ? [`q=${encodeURIComponent(q)}`] : []),
    `page=${page}`,
    `per_page=${PAGE_SIZE}`,
    'content_filter=high', // their strictest
    'format_filter=webp,gif',
  ];
  const response = await fetch(
    `https://api.klipy.com/api/v1/${KEY}/gifs/${q ? 'search' : 'trending'}?${params.join('&')}`,
    { signal },
  );
  if (!response.ok) throw new Error(`GIF search failed (${response.status})`);
  const body = (await response.json()) as { data?: { data?: KlipyItem[]; has_next?: boolean } };
  return {
    gifs: (body.data?.data ?? []).flatMap(toGif),
    hasMore: Boolean(body.data?.has_next),
  };
}
