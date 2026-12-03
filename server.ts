import 'dotenv/config';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (process.env.npm_lifecycle_event === 'start' &&
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));

export interface ImageSearchResult {
  id: string;
  url: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  title: string;
  source: string;
}

export interface GifSearchResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.slice(7));
    }
    return false;
  }
  return true;
}

async function validateExternalHttpUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid image URL.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS image URLs are allowed.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Blocked internal hostname.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Blocked private IP address.');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Blocked restricted host address.');
  }
  return parsed;
}

function unescapeGoogleUrl(raw: string): string {
  return raw
    .replace(/\\u003d/gi, '=')
    .replace(/\\u0026/gi, '&')
    .replace(/\\u003c/gi, '<')
    .replace(/\\u003e/gi, '>')
    .replace(/\\x3d/gi, '=')
    .replace(/\\x26/gi, '&')
    .replace(/\\\//g, '/');
}

function isUsefulImageCandidate(url: string): boolean {
  if (!url.startsWith('http://') && !url.startsWith('https://')) return false;
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (
      host === 'www.google.com' ||
      host === 'google.com' ||
      host.endsWith('.gstatic.com') ||
      host === 'gstatic.com' ||
      host === 'accounts.google.com'
    ) {
      return false;
    }
    if (/\.(svg|ico)(\?|$)/i.test(u.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function fetchGoogleImageSearch(query: string): Promise<ImageSearchResult[]> {
  const searchUrl = `https://www.google.com/search?tbm=isch&igu=1&safe=active&hl=en&q=${encodeURIComponent(
    query,
  )}`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(4_500),
  });
  if (!res.ok) {
    return [];
  }
  const html = await res.text();
  const results: ImageSearchResult[] = [];
  const seen = new Set<string>();

  // Pattern 1: classic Google Images inline tuple ["https://full-url", height, width]
  const tupleRegex =
    /\[\s*"(https?:\/\/[^"\\]+)"\s*,\s*(\d{2,5})\s*,\s*(\d{2,5})\s*\]/g;
  let match: RegExpExecArray | null;
  while ((match = tupleRegex.exec(html)) !== null && results.length < 36) {
    const rawUrl = unescapeGoogleUrl(match[1]);
    const h = Number(match[2]);
    const w = Number(match[3]);
    if (!isUsefulImageCandidate(rawUrl)) continue;
    if (w < 80 || h < 80) continue;
    if (seen.has(rawUrl)) continue;
    seen.add(rawUrl);

    let sourceHost = 'Google Images';
    try {
      sourceHost = new URL(rawUrl).hostname.replace(/^www\./, '');
    } catch {
      // ignore
    }

    results.push({
      id: `gimg_${results.length}_${Date.now()}`,
      url: rawUrl,
      thumbnailUrl: rawUrl,
      width: w,
      height: h,
      title: `${query} · ${sourceHost}`,
      source: sourceHost,
    });
  }

  // Pattern 2: fallback direct image extension matches
  if (results.length < 6) {
    const extRegex =
      /"(https?:\/\/[^"\\]+\.(?:png|jpe?g|webp|gif)(?:\\u0026[^"\\]*|\?[^"\\]*)?)"/gi;
    while ((match = extRegex.exec(html)) !== null && results.length < 30) {
      const candidate = unescapeGoogleUrl(match[1]);
      if (!isUsefulImageCandidate(candidate)) continue;
      if (seen.has(candidate)) continue;
      seen.add(candidate);
      let sourceHost = 'Google Images';
      try {
        sourceHost = new URL(candidate).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      results.push({
        id: `gimg_ext_${results.length}_${Date.now()}`,
        url: candidate,
        thumbnailUrl: candidate,
        title: `${query} · ${sourceHost}`,
        source: sourceHost,
      });
    }
  }

  return results;
}

async function fetchWebImagesFallback(query: string): Promise<ImageSearchResult[]> {
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(
    query,
  )}&form=HDRSC2&safeSearch=Strict`;
  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return [];
  const html = await res.text();
  const results: ImageSearchResult[] = [];
  const seen = new Set<string>();
  const mAttrRegex = /m="(\{[^"]*?murl[^"]*?\})"/g;
  let match: RegExpExecArray | null;
  while ((match = mAttrRegex.exec(html)) !== null && results.length < 32) {
    try {
      const decoded = match[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&#39;/g, "'");
      const meta = JSON.parse(decoded) as {
        murl?: string;
        turl?: string;
        t?: string;
        desc?: string;
      };
      const fullUrl = meta.murl;
      if (!fullUrl || !isUsefulImageCandidate(fullUrl) || seen.has(fullUrl)) {
        continue;
      }
      seen.add(fullUrl);
      let sourceHost = 'Web Image';
      try {
        sourceHost = new URL(fullUrl).hostname.replace(/^www\./, '');
      } catch {
        // ignore
      }
      results.push({
        id: `wimg_${results.length}_${Date.now()}`,
        url: fullUrl,
        thumbnailUrl: meta.turl || fullUrl,
        title: (meta.t || meta.desc || `${query} · ${sourceHost}`).slice(0, 100),
        source: sourceHost,
      });
    } catch {
      // skip malformed metadata attribute
    }
  }
  return results;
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

function normalizeGiphyApiItems(items: GiphyApiGif[]): GifSearchResult[] {
  const out: GifSearchResult[] = [];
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

async function fetchGiphyFallbackIds(query: string): Promise<GifSearchResult[]> {
  const target = query.trim()
    ? `https://giphy.com/search/${encodeURIComponent(query.trim().replace(/\s+/g, '-'))}`
    : 'https://giphy.com/trending-gifs';

  const res = await fetch(target, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (res.ok) {
    const html = await res.text();
    const results: GifSearchResult[] = [];
    const seen = new Set<string>();
    const mediaRegex = /https:\/\/media\d*\.giphy\.com\/media\/(?:v1\.[^/"\\]+\/)?([a-zA-Z0-9]+)\//g;
    let m: RegExpExecArray | null;
    while ((m = mediaRegex.exec(html)) !== null && results.length < 28) {
      const id = m[1];
      if (!id || id.length < 5 || seen.has(id)) continue;
      seen.add(id);
      results.push({
        id,
        title: query.trim() ? `${query.trim()} GIF` : 'Trending GIF',
        url: `https://media.giphy.com/media/${id}/giphy.gif`,
        previewUrl: `https://media.giphy.com/media/${id}/200w.gif`,
      });
    }
    if (results.length > 0) return results;
  }

  const gifQuery = query.trim() ? `${query.trim()} gif giphy` : 'reaction gif giphy';
  const webImgs = await fetchWebImagesFallback(gifQuery);
  return webImgs
    .filter((img) => /\.gif(\?|$)/i.test(img.url) || img.url.includes('giphy.com'))
    .slice(0, 24)
    .map((img, i) => ({
      id: `giphy_fb_${i}_${Date.now()}`,
      title: img.title,
      url: img.url,
      previewUrl: img.thumbnailUrl || img.url,
      width: img.width,
      height: img.height,
    }));
}

async function fetchProxyImageBuffer(
  rawUrl: string,
): Promise<{ buffer: Buffer; contentType: string }> {
  const targetUrl = await validateExternalHttpUrl(rawUrl);
  const upstream = await fetch(targetUrl.toString(), {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      Referer: `${targetUrl.origin}/`,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(10_000),
  });

  if (!upstream.ok) {
    throw new Error(`Upstream returned ${upstream.status}`);
  }

  const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
  if (!contentType.toLowerCase().startsWith('image/')) {
    throw new Error('URL did not resolve to a supported image.');
  }

  const contentLength = Number(upstream.headers.get('content-length') || '0');
  if (contentLength > 15 * 1024 * 1024) {
    throw new Error('Image exceeds 15 MB limit.');
  }

  const arrayBuf = await upstream.arrayBuffer();
  if (arrayBuf.byteLength > 15 * 1024 * 1024) {
    throw new Error('Image exceeds 15 MB limit.');
  }

  return {
    buffer: Buffer.from(arrayBuf),
    contentType,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/image-search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    if (!q) {
      res.status(400).json({ error: 'Search query is required.', results: [] });
      return;
    }

    try {
      const results: ImageSearchResult[] = await fetchGoogleImageSearch(q).catch(() => []);
      if (results.length < 6) {
        const fallback = await fetchWebImagesFallback(q);
        const seen = new Set(results.map((r) => r.url));
        for (const item of fallback) {
          if (!seen.has(item.url)) {
            seen.add(item.url);
            results.push(item);
          }
        }
      }
      res.json({ query: q, results: results.slice(0, 30) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Image search failed.',
        results: [],
      });
    }
  });

  app.get('/api/proxy-image', async (req, res) => {
    const rawUrl = String(req.query.url || '').trim();
    const fallbackUrl = String(req.query.fallback || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing image url.' });
      return;
    }

    try {
      const { buffer, contentType } = await fetchProxyImageBuffer(rawUrl);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buffer);
    } catch (err) {
      if (fallbackUrl && fallbackUrl !== rawUrl) {
        try {
          const { buffer, contentType } = await fetchProxyImageBuffer(fallbackUrl);
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.send(buffer);
          return;
        } catch {
          // fall through to error
        }
      }
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not proxy image.',
      });
    }
  });

  app.get('/api/giphy/trending', async (req, res) => {
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 24)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const apiKey = process.env.GIPHY_API_KEY?.trim();

    if (apiKey) {
      try {
        const gRes = await fetch(
          `https://api.giphy.com/v1/gifs/trending?api_key=${encodeURIComponent(
            apiKey,
          )}&limit=${limit}&offset=${offset}&rating=pg-13`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (gRes.ok) {
          const json = (await gRes.json()) as { data?: GiphyApiGif[] };
          res.json({ results: normalizeGiphyApiItems(json.data || []) });
          return;
        }
      } catch {
        // Fall through to fallback
      }
    }

    try {
      const results = await fetchGiphyFallbackIds('');
      res.json({ results: results.slice(0, limit) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to load trending GIFs.',
        results: [],
      });
    }
  });

  app.get('/api/giphy/search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(30, Math.max(1, Number(req.query.limit || 24)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    if (!q) {
      res.status(400).json({ error: 'Search query is required.', results: [] });
      return;
    }

    const apiKey = process.env.GIPHY_API_KEY?.trim();
    if (apiKey) {
      try {
        const gRes = await fetch(
          `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(
            apiKey,
          )}&q=${encodeURIComponent(q)}&limit=${limit}&offset=${offset}&rating=pg-13&lang=en`,
          { signal: AbortSignal.timeout(8000) },
        );
        if (gRes.ok) {
          const json = (await gRes.json()) as { data?: GiphyApiGif[] };
          res.json({ results: normalizeGiphyApiItems(json.data || []) });
          return;
        }
      } catch {
        // Fall through to fallback
      }
    }

    try {
      const results = await fetchGiphyFallbackIds(q);
      res.json({ results: results.slice(0, limit) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'GIF search failed.',
        results: [],
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Talky v3 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
