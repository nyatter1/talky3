export interface WebImageSearchResult {
  id: string;
  url: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  title: string;
  source: string;
}

export interface GifSearchItem {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
}

interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  isJson: boolean;
  data: T | null;
  errorText?: string;
}

async function safeJsonFetch<T>(url: string, timeoutMs = 15_000): Promise<SafeJsonResult<T>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const looksJson =
      contentType.includes('application/json') ||
      rawText.trimStart().startsWith('{') ||
      rawText.trimStart().startsWith('[');

    if (!looksJson) {
      return {
        ok: false,
        status: res.status,
        isJson: false,
        data: null,
        errorText: rawText.trim().slice(0, 140) || `HTTP ${res.status}`,
      };
    }

    try {
      const parsed = JSON.parse(rawText) as T;
      return {
        ok: res.ok,
        status: res.status,
        isJson: true,
        data: parsed,
      };
    } catch {
      return {
        ok: false,
        status: res.status,
        isJson: false,
        data: null,
        errorText: rawText.trim().slice(0, 140) || `HTTP ${res.status}`,
      };
    }
  } finally {
    window.clearTimeout(timer);
  }
}

async function searchOpenverseImagesClient(query: string): Promise<WebImageSearchResult[]> {
  try {
    const res = await safeJsonFetch<{
      results?: Array<{
        id?: string;
        title?: string;
        url?: string;
        thumbnail?: string;
        width?: number;
        height?: number;
        source?: string;
      }>;
    }>(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=24`,
      10_000,
    );
    if (!res.ok || !res.data?.results) return [];
    const out: WebImageSearchResult[] = [];
    for (const item of res.data.results) {
      const fullUrl = item.url || item.thumbnail || '';
      if (!fullUrl || /\.(svg|ico)(\?|$)/i.test(fullUrl)) continue;
      out.push({
        id: `ov_${item.id || out.length}_${Date.now()}`,
        url: fullUrl,
        thumbnailUrl: item.thumbnail || fullUrl,
        width: item.width,
        height: item.height,
        title: (item.title || query).slice(0, 120),
        source: (item.source || 'openverse.org').replace(/^www\./, ''),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchWikimediaImagesClient(query: string): Promise<WebImageSearchResult[]> {
  try {
    const res = await safeJsonFetch<{
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              width?: number;
              height?: number;
              mime?: string;
            }>;
          }
        >;
      };
    }>(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        query,
      )}&gsrlimit=18&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=600&format=json&origin=*`,
      10_000,
    );
    if (!res.ok || !res.data?.query?.pages) return [];
    const out: WebImageSearchResult[] = [];
    for (const page of Object.values(res.data.query.pages)) {
      const info = page.imageinfo?.[0];
      if (!info?.url) continue;
      if (info.mime && !info.mime.startsWith('image/')) continue;
      if (/\.svg$/i.test(info.url)) continue;
      out.push({
        id: `wm_${page.pageid || out.length}_${Date.now()}`,
        url: info.url,
        thumbnailUrl: info.thumburl || info.url,
        width: info.width,
        height: info.height,
        title: (page.title || query).replace(/^File:/i, '').slice(0, 120),
        source: 'commons.wikimedia.org',
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchKlipyStillImagesClient(query: string): Promise<WebImageSearchResult[]> {
  const key = readClientKlipyKey();
  if (!key) return [];
  try {
    const res = await safeJsonFetch<unknown>(
      `https://api.klipy.com/api/v1/${encodeURIComponent(
        key,
      )}/gifs/search?q=${encodeURIComponent(query)}&page=1&per_page=18&locale=en_US`,
      10_000,
    );
    if (!res.ok || !res.data) return [];
    const items = extractKlipyItems(res.data);
    const out: WebImageSearchResult[] = [];
    for (const item of items) {
      if (!item || item.type === 'ad') continue;
      const jpgFull =
        item.file?.hd?.jpg?.url ||
        item.file?.md?.jpg?.url ||
        item.file?.md?.gif?.url;
      const jpgThumb =
        item.file?.sm?.jpg?.url ||
        item.file?.md?.jpg?.url ||
        item.file?.sm?.gif?.url ||
        jpgFull;
      if (!jpgFull || !jpgThumb) continue;
      out.push({
        id: `klipy_img_${item.id}_${Date.now()}`,
        url: jpgFull,
        thumbnailUrl: jpgThumb,
        width: item.file?.md?.jpg?.width || item.file?.md?.gif?.width,
        height: item.file?.md?.jpg?.height || item.file?.md?.gif?.height,
        title: (item.title || item.slug || query).slice(0, 120),
        source: 'klipy.com',
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function searchWebImages(query: string): Promise<WebImageSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];

  // 1. Call the app's Express Google Images endpoint when available
  try {
    const apiRes = await safeJsonFetch<{
      results?: WebImageSearchResult[];
      error?: string;
    }>(`/api/image-search?q=${encodeURIComponent(clean)}`, 12_000);

    if (apiRes.isJson && apiRes.data && apiRes.ok && (apiRes.data.results?.length ?? 0) > 0) {
      return apiRes.data.results || [];
    }
  } catch {
    // Fall through to client-side web image search fallbacks
  }

  // 2. Support Google Custom Search if configured
  const cseKey = (import.meta.env.VITE_GOOGLE_CSE_KEY || '').trim();
  const cseCx = (import.meta.env.VITE_GOOGLE_CSE_CX || '').trim();
  if (cseKey && cseCx) {
    try {
      const cseRes = await safeJsonFetch<{
        items?: Array<{
          title?: string;
          link?: string;
          displayLink?: string;
          image?: {
            thumbnailLink?: string;
            width?: number;
            height?: number;
          };
        }>;
      }>(
        `https://www.googleapis.com/customsearch/v1?searchType=image&safe=active&num=10&key=${encodeURIComponent(
          cseKey,
        )}&cx=${encodeURIComponent(cseCx)}&q=${encodeURIComponent(clean)}`,
        10_000,
      );
      if (cseRes.ok && cseRes.data?.items && cseRes.data.items.length > 0) {
        return cseRes.data.items
          .filter((it) => Boolean(it.link))
          .map((it, idx) => ({
            id: `gcse_${idx}_${Date.now()}`,
            url: it.link!,
            thumbnailUrl: it.image?.thumbnailLink || it.link!,
            width: it.image?.width,
            height: it.image?.height,
            title: it.title || clean,
            source: (it.displayLink || 'google.com').replace(/^www\./, ''),
          }));
      }
    } catch {
      // Fall through to public CORS image search
    }
  }

  // 3. Static/shared host fallback: CORS-friendly Openverse + Wikimedia Commons (+ KLIPY stills if sparse)
  const [openverseResults, wikimediaResults] = await Promise.all([
    searchOpenverseImagesClient(clean),
    searchWikimediaImagesClient(clean),
  ]);

  const combined: WebImageSearchResult[] = [];
  const seen = new Set<string>();
  for (const item of [...openverseResults, ...wikimediaResults]) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      combined.push(item);
    }
  }

  if (combined.length < 8) {
    const klipyStills = await searchKlipyStillImagesClient(clean);
    for (const item of klipyStills) {
      if (!seen.has(item.url)) {
        seen.add(item.url);
        combined.push(item);
      }
    }
  }

  if (combined.length > 0) {
    return combined.slice(0, 30);
  }

  throw new Error(
    'No web image results could be loaded right now. Try another search term.',
  );
}

export async function fetchImageBlobWithFallback(
  url: string,
  fallbackUrl?: string,
): Promise<Blob> {
  // 1. Try backend image proxy first when available
  try {
    const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(url)}${
      fallbackUrl ? `&fallback=${encodeURIComponent(fallbackUrl)}` : ''
    }`;
    const res = await fetch(proxyUrl);
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.startsWith('image/')) {
      return await res.blob();
    }
    if (ct.includes('application/json')) {
      const errData = (await res.json().catch(() => null)) as { error?: string } | null;
      if (errData?.error && res.status === 400 && !errData.error.startsWith('Upstream')) {
        throw new Error(errData.error);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('limit')) {
      throw err;
    }
    // Fall through to direct CORS fetch
  }

  // 2. Direct CORS fetch fallback if backend proxy isn't reachable
  const candidates = [url, fallbackUrl].filter(
    (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx,
  );
  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, { mode: 'cors' });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (blob.size > 0 && (!blob.type || blob.type.startsWith('image/'))) {
        return blob;
      }
    } catch {
      // Try next candidate
    }
  }

  throw new Error(
    'Could not download that image directly in the browser. Try another result or use the full-stack server.',
  );
}

interface KlipyMediaRendition {
  url?: string;
  width?: number;
  height?: number;
}

interface KlipyMediaBucket {
  gif?: KlipyMediaRendition;
  webp?: KlipyMediaRendition;
  jpg?: KlipyMediaRendition;
}

interface KlipyApiGif {
  id: string | number;
  slug?: string;
  title?: string;
  type?: string;
  file?: {
    hd?: KlipyMediaBucket;
    md?: KlipyMediaBucket;
    sm?: KlipyMediaBucket;
    xs?: KlipyMediaBucket;
  };
  media?: {
    gif?: KlipyMediaRendition;
    tinygif?: KlipyMediaRendition;
  };
}

function extractKlipyItems(payload: unknown): KlipyApiGif[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = payload as { data?: unknown };
  if (Array.isArray(root.data)) {
    return root.data as KlipyApiGif[];
  }
  if (root.data && typeof root.data === 'object') {
    const nested = (root.data as { data?: unknown }).data;
    if (Array.isArray(nested)) {
      return nested as KlipyApiGif[];
    }
  }
  return [];
}

function normalizeKlipyItems(items: KlipyApiGif[]): GifSearchItem[] {
  const out: GifSearchItem[] = [];
  for (const item of items) {
    if (!item || item.type === 'ad') continue;
    const url =
      item.file?.md?.gif?.url ||
      item.file?.hd?.gif?.url ||
      item.file?.sm?.gif?.url ||
      item.file?.md?.webp?.url ||
      item.media?.gif?.url;
    const previewUrl =
      item.file?.sm?.gif?.url ||
      item.file?.sm?.webp?.url ||
      item.file?.xs?.gif?.url ||
      item.file?.md?.gif?.url ||
      item.media?.tinygif?.url ||
      url;
    if (!url || !previewUrl) continue;
    const w =
      Number(
        item.file?.md?.gif?.width ||
          item.file?.sm?.gif?.width ||
          item.file?.hd?.gif?.width ||
          item.media?.gif?.width ||
          0,
      ) || undefined;
    const h =
      Number(
        item.file?.md?.gif?.height ||
          item.file?.sm?.gif?.height ||
          item.file?.hd?.gif?.height ||
          item.media?.gif?.height ||
          0,
      ) || undefined;
    out.push({
      id: String(item.id),
      title: (item.title || item.slug || 'GIF').trim(),
      url,
      previewUrl,
      width: w,
      height: h,
    });
  }
  return out;
}

const DEFAULT_PUBLIC_KLIPY_KEY =
  '72tAOVTNmdalf8wTDPnAkevGIKYDJnGGxY5jmqXHWRnNo6aMNbEYb9ep86fWf62R';

function readClientKlipyKey(): string {
  const viteVal = (import.meta.env.VITE_KLIPY_API_KEY || '').trim();
  if (viteVal) return viteVal;
  if (typeof window !== 'undefined') {
    const runtimeVal = (
      window as { __TALKY_RUNTIME_ENV__?: Record<string, string | undefined> }
    ).__TALKY_RUNTIME_ENV__?.VITE_KLIPY_API_KEY;
    if (runtimeVal) return runtimeVal.trim();
  }
  return DEFAULT_PUBLIC_KLIPY_KEY;
}

export async function searchGifs(
  query: string,
  limit = 24,
): Promise<GifSearchItem[]> {
  const clean = query.trim();
  const isTrending = !clean || clean.toLowerCase() === 'trending';
  const endpoint = isTrending
    ? `/api/klipy/trending?limit=${limit}`
    : `/api/klipy/search?q=${encodeURIComponent(clean)}&limit=${limit}`;

  const clientKlipyKey = readClientKlipyKey();

  try {
    const apiRes = await safeJsonFetch<{
      results?: GifSearchItem[];
      error?: string;
    }>(endpoint, 10_000);

    if (apiRes.isJson && apiRes.data) {
      if (apiRes.ok) {
        return apiRes.data.results || [];
      }
      if (!clientKlipyKey) {
        throw new Error(apiRes.data.error || 'Could not load GIFs from KLIPY.');
      }
    }
  } catch (err) {
    if (!clientKlipyKey) {
      throw err;
    }
  }

  if (clientKlipyKey) {
    const klipyUrl = isTrending
      ? `https://api.klipy.com/api/v1/${encodeURIComponent(
          clientKlipyKey,
        )}/gifs/trending?page=1&per_page=${limit}&locale=en_US`
      : `https://api.klipy.com/api/v1/${encodeURIComponent(
          clientKlipyKey,
        )}/gifs/search?q=${encodeURIComponent(clean)}&page=1&per_page=${limit}&locale=en_US`;
    const kRes = await safeJsonFetch<unknown>(klipyUrl, 12_000);
    if (kRes.ok && kRes.data) {
      return normalizeKlipyItems(extractKlipyItems(kRes.data)).slice(0, limit);
    }
    if (kRes.isJson && kRes.data && typeof kRes.data === 'object') {
      const msg =
        (kRes.data as { message?: string; error?: string }).message ||
        (kRes.data as { error?: string }).error;
      if (msg) {
        throw new Error(msg);
      }
    }
    throw new Error(
      `KLIPY request failed (${kRes.status || 'network error'}).`,
    );
  }

  throw new Error(
    'KLIPY GIF search (/api/klipy) is unavailable on this host. Open the full-stack app URL, run with node server.ts, or set VITE_KLIPY_API_KEY.',
  );
}
