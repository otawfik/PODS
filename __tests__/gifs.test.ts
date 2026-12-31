const file = (name: string, w: number, h: number) => ({
  webp: { url: `https://static.klipy.com/ii/${name}.webp?t=1`, width: w, height: h, size: 1 },
});
const item = (slug: string) => ({
  id: 1,
  slug,
  title: `Title ${slug}`,
  type: 'gif',
  file: { hd: file('hd', 498, 280), md: file('md', 498, 280), sm: file('sm', 220, 124) },
});
const reply = (body: unknown, ok = true, status = 200) =>
  jest.fn(() => Promise.resolve({ ok, status, json: () => Promise.resolve(body) }));

const load = (key?: string) => {
  jest.resetModules();
  if (key) process.env.EXPO_PUBLIC_KLIPY_KEY = key;
  else delete process.env.EXPO_PUBLIC_KLIPY_KEY;
  return jest.requireActual<typeof import('../src/services/gifs')>('../src/services/gifs');
};
const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  delete process.env.EXPO_PUBLIC_KLIPY_KEY;
});

describe('GIF search', () => {
  it('is off without a key', () => {
    expect(load().gifsAvailable()).toBe(false);
    expect(load('k').gifsAvailable()).toBe(true);
  });

  it('asks KLIPY for family-friendly results and keeps their links untouched', async () => {
    const fetchMock = reply({ result: true, data: { data: [item('hi-1')], has_next: true } });
    global.fetch = fetchMock as unknown as typeof fetch;
    const page = await load('key').searchGifs(' hello there ', 2);
    const url = new URL((fetchMock.mock.calls as unknown as [string][])[0][0]);
    expect(url.origin + url.pathname).toBe('https://api.klipy.com/api/v1/key/gifs/search');
    expect(url.searchParams.get('q')).toBe('hello there');
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('content_filter')).toBe('high');
    // Nothing about who is searching.
    expect(url.searchParams.has('customer_id')).toBe(false);
    expect(page).toEqual({
      hasMore: true,
      gifs: [
        {
          url: 'https://static.klipy.com/ii/md.webp?t=1',
          width: 498,
          height: 280,
          slug: 'hi-1',
          title: 'Title hi-1',
          preview: 'https://static.klipy.com/ii/sm.webp?t=1',
        },
      ],
    });
  });

  it('shows what is trending before anything is typed', async () => {
    const fetchMock = reply({ result: true, data: { data: [], has_next: false } });
    global.fetch = fetchMock as unknown as typeof fetch;
    expect(await load('key').searchGifs('  ', 1)).toEqual({ gifs: [], hasMore: false });
    const url = new URL((fetchMock.mock.calls as unknown as [string][])[0][0]);
    expect(url.pathname).toBe('/api/v1/key/gifs/trending');
  });

  it('skips items without a usable file (such as ads) instead of breaking', async () => {
    global.fetch = reply({
      result: true,
      data: {
        data: [{ type: 'ad' }, { ...item('x'), file: {} }, null, item('ok')],
        has_next: false,
      },
    }) as unknown as typeof fetch;
    const page = await load('key').searchGifs('a', 1);
    expect(page.gifs.map((g) => g.slug)).toEqual(['ok']);
  });

  it('fails without repeating the key', async () => {
    global.fetch = reply({}, false, 429) as unknown as typeof fetch;
    const err = await load('sekret')
      .searchGifs('a', 1)
      .catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).not.toContain('sekret');
  });
});
