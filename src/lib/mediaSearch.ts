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

interface GiphyApiGif {
  id: string;
  title?: string;
  images?: {
    original?: { url?: string; width?: string; height?: string };
    downsized?: { url?: string; width?: string; height?: string };
    fixed_width?: { url?: string; width?: string; height?: string };
    fixed_width_small?: { url?: string; width?: string; height?: string };
  };
}

function normalizeGiphyApiItems(items: GiphyApiGif[]): GifSearchItem[] {
  const out: GifSearchItem[] = [];
  for (const item of items) {
    const imgs = item.images;
    const url = imgs?.downsized?.url || imgs?.original?.url || imgs?.fixed_width?.url;
    const previewUrl = imgs?.fixed_width?.url || imgs?.fixed_width_small?.url || url;
    if (!url || !previewUrl) continue;
    const w = Number(imgs?.fixed_width?.width || imgs?.original?.width || 0) || undefined;
    const h = Number(imgs?.fixed_width?.height || imgs?.original?.height || 0) || undefined;
    out.push({
      id: item.id,
      title: (item.title || 'GIF').trim(),
      url,
      previewUrl,
      width: w,
      height: h,
    });
  }
  return out;
}

export async function searchWebImages(query: string): Promise<WebImageSearchResult[]> {
  const clean = query.trim();
  if (!clean) return [];

  // 1. Call the app's Express Google Images endpoint
  const apiRes = await safeJsonFetch<{
    results?: WebImageSearchResult[];
    error?: string;
  }>(`/api/image-search?q=${encodeURIComponent(clean)}`, 15_000);

  if (apiRes.isJson && apiRes.data) {
    if (!apiRes.ok) {
      throw new Error(apiRes.data.error || 'Could not search Google Images.');
    }
    return apiRes.data.results || [];
  }

  // 2. If running on a static host without /api/image-search, support Google Custom Search if configured
  const cseKey = (import.meta.env.VITE_GOOGLE_CSE_KEY || '').trim();
  const cseCx = (import.meta.env.VITE_GOOGLE_CSE_CX || '').trim();
  if (cseKey && cseCx) {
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
      error?: { message?: string };
    }>(
      `https://www.googleapis.com/customsearch/v1?searchType=image&safe=active&num=10&key=${encodeURIComponent(
        cseKey,
      )}&cx=${encodeURIComponent(cseCx)}&q=${encodeURIComponent(clean)}`,
      10_000,
    );
    if (cseRes.ok && cseRes.data?.items) {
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
  }

  throw new Error(
    'Google Image search server (/api/image-search) is unavailable on this static host. Open the full-stack app URL or redeploy with node server.ts.',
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

export async function searchGifs(
  query: string,
  limit = 24,
): Promise<GifSearchItem[]> {
  const clean = query.trim();
  const isTrending = !clean || clean.toLowerCase() === 'trending';
  const endpoint = isTrending
    ? `/api/giphy/trending?limit=${limit}`
    : `/api/giphy/search?q=${encodeURIComponent(clean)}&limit=${limit}`;

  // 1. Call the app's Express GIPHY endpoint
  const apiRes = await safeJsonFetch<{
    results?: GifSearchItem[];
    error?: string;
  }>(endpoint, 15_000);

  if (apiRes.isJson && apiRes.data) {
    if (!apiRes.ok) {
      throw new Error(apiRes.data.error || 'Could not load GIFs from GIPHY.');
    }
    return apiRes.data.results || [];
  }

  // 2. Static host fallback: call official GIPHY API directly if VITE_GIPHY_API_KEY is configured
  const clientGiphyKey = (import.meta.env.VITE_GIPHY_API_KEY || '').trim();
  if (clientGiphyKey) {
    const giphyUrl = isTrending
      ? `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(
          clientGiphyKey,
        )}&limit=${limit}&rating=pg-13`
      : `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(
          clientGiphyKey,
        )}&q=${encodeURIComponent(clean)}&limit=${limit}&rating=pg-13&lang=en`;
    const gRes = await safeJsonFetch<{ data?: GiphyApiGif[] }>(giphyUrl, 10_000);
    if (gRes.ok && gRes.data?.data) {
      return normalizeGiphyApiItems(gRes.data.data);
    }
  }

  throw new Error(
    'GIPHY search (/api/giphy) is unavailable on this static host. Open the full-stack app URL, redeploy with node server.ts, or set VITE_GIPHY_API_KEY.',
  );
}
