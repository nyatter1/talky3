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

async function safeJsonFetch<T>(url: string, timeoutMs = 10_000): Promise<SafeJsonResult<T>> {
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

interface WikimediaImageInfo {
  url?: string;
  thumburl?: string;
  width?: number;
  height?: number;
  mime?: string;
}

interface WikimediaPage {
  pageid?: number;
  title?: string;
  imageinfo?: WikimediaImageInfo[];
}

interface WikimediaQueryResponse {
  query?: {
    pages?: Record<string, WikimediaPage>;
  };
}

interface OpenverseImage {
  id: string;
  title?: string;
  url?: string;
  width?: number;
  height?: number;
  source?: string;
  filetype?: string;
}

interface OpenverseResponse {
  results?: OpenverseImage[];
}

async function searchWikimediaImages(
  query: string,
  limit = 20,
  gifOnly = false,
): Promise<WebImageSearchResult[]> {
  const cleanSearch = gifOnly
    ? `${query.trim() || 'reaction'} gif`
    : query.trim();
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: gifOnly ? cleanSearch : `filetype:bitmap ${cleanSearch}`,
    gsrlimit: String(Math.min(30, Math.max(5, limit))),
    prop: 'imageinfo',
    iiprop: 'url|size|mime',
    format: 'json',
    origin: '*',
  });
  if (!gifOnly) {
    params.set('iiurlwidth', '500');
  }

  const res = await safeJsonFetch<WikimediaQueryResponse>(
    `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
    9_000,
  );
  if (!res.ok || !res.data?.query?.pages) return [];

  const out: WebImageSearchResult[] = [];
  for (const page of Object.values(res.data.query.pages)) {
    const info = page.imageinfo?.[0];
    if (!info?.url) continue;
    const mime = (info.mime || '').toLowerCase();
    if (gifOnly && mime !== 'image/gif' && !/\.gif(\?|$)/i.test(info.url)) continue;
    if (!gifOnly && mime.includes('svg')) continue;
    const cleanTitle = (page.title || query)
      .replace(/^File:/i, '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/_/g, ' ');
    out.push({
      id: `wiki_${page.pageid ?? out.length}_${Date.now()}`,
      url: info.url,
      thumbnailUrl: info.thumburl || info.url,
      width: info.width,
      height: info.height,
      title: cleanTitle || query,
      source: 'commons.wikimedia.org',
    });
  }
  return out;
}

async function searchOpenverseImages(
  query: string,
  limit = 20,
  gifOnly = false,
): Promise<WebImageSearchResult[]> {
  const params = new URLSearchParams({
    q: query.trim() || (gifOnly ? 'happy' : 'abstract'),
    page_size: String(Math.min(30, Math.max(5, limit))),
  });
  if (gifOnly) {
    params.set('extension', 'gif');
  }

  const res = await safeJsonFetch<OpenverseResponse>(
    `https://api.openverse.org/v1/images/?${params.toString()}`,
    9_000,
  );
  if (!res.ok || !res.data?.results) return [];

  const out: WebImageSearchResult[] = [];
  for (const item of res.data.results) {
    if (!item.url) continue;
    if (gifOnly && item.filetype && item.filetype.toLowerCase() !== 'gif') continue;
    out.push({
      id: `ov_${item.id}`,
      url: item.url,
      thumbnailUrl: item.url,
      width: item.width,
      height: item.height,
      title: item.title || query,
      source: item.source || 'openverse.org',
    });
  }
  return out;
}

export async function searchWebImages(query: string): Promise<WebImageSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];

  // 1. Prefer the app's Express backend when running full-stack
  try {
    const apiRes = await safeJsonFetch<{
      results?: WebImageSearchResult[];
      error?: string;
    }>(`/api/image-search?q=${encodeURIComponent(clean)}`, 8_000);
    if (apiRes.ok && apiRes.isJson && apiRes.data) {
      return apiRes.data.results || [];
    }
    if (apiRes.isJson && apiRes.data?.error && apiRes.status >= 400 && apiRes.status < 500) {
      throw new Error(apiRes.data.error);
    }
  } catch (err) {
    if (err instanceof Error && err.message === 'Search query is required.') {
      throw err;
    }
    // Otherwise fall through to direct browser CORS fallback
  }

  // 2. Direct browser fallback (e.g. static/shared preview without /api backend)
  const [wikiRes, openverseRes] = await Promise.all([
    searchWikimediaImages(clean, 18, false).catch(() => []),
    searchOpenverseImages(clean, 18, false).catch(() => []),
  ]);

  const merged: WebImageSearchResult[] = [];
  const seen = new Set<string>();
  for (const item of [...wikiRes, ...openverseRes]) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);
    merged.push(item);
  }

  if (merged.length === 0) {
    throw new Error('Could not find images for that search. Try another keyword.');
  }
  return merged.slice(0, 30);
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
  } catch {
    // Fall through to direct CORS fetch
  }

  // 2. Direct CORS fetch fallback (works for Wikimedia, Openverse, GIPHY, Imgur, etc.)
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
    'This image host blocks direct browser downloads. Try another result.',
  );
}

export async function searchGifs(
  query: string,
  limit = 24,
): Promise<GifSearchItem[]> {
  const clean = query.trim();
  const isTrending = !clean || clean.toLowerCase() === 'trending';
  const endpoint = isTrending
    ? `/api/giphy/trending?limit=${limit}`
    : `/api/giphy/search?q=${encodeURIComponent(clean)}&limit=${limit}`;

  // 1. Prefer Express backend GIPHY route when available
  try {
    const apiRes = await safeJsonFetch<{
      results?: GifSearchItem[];
      error?: string;
    }>(endpoint, 8_000);
    if (apiRes.ok && apiRes.isJson && apiRes.data && (apiRes.data.results?.length ?? 0) > 0) {
      return apiRes.data.results || [];
    }
  } catch {
    // Fall through to direct browser CORS GIF fallback
  }

  // 2. Direct browser fallback when /api/* is unavailable (static/shared hosting)
  const searchTerm = isTrending ? 'animation funny' : clean;
  const [wikiGifs, openverseGifs] = await Promise.all([
    searchWikimediaImages(searchTerm, limit, true).catch(() => []),
    searchOpenverseImages(searchTerm, limit, true).catch(() => []),
  ]);

  const merged: GifSearchItem[] = [];
  const seen = new Set<string>();
  for (const item of [...openverseGifs, ...wikiGifs]) {
    if (!item.url || seen.has(item.url)) continue;
    seen.add(item.url);
    merged.push({
      id: item.id,
      title: item.title,
      url: item.url,
      previewUrl: item.thumbnailUrl || item.url,
      width: item.width,
      height: item.height,
    });
  }

  return merged.slice(0, limit);
}
