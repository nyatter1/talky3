import 'dotenv/config';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  process.env.RENDER === 'true' ||
  (process.env.npm_lifecycle_event === 'start' &&
    fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));

const PUBLIC_CLIENT_ENV_KEYS = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_DATABASE_URL',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_FIREBASE_MEASUREMENT_ID',
  'VITE_CLOUDINARY_CLOUD_NAME',
  'VITE_CLOUDINARY_UPLOAD_PRESET',
] as const;

function buildRuntimeClientEnvScript(): string {
  const payload: Record<string, string> = {};
  for (const key of PUBLIC_CLIENT_ENV_KEYS) {
    const unprefixed = key.replace(/^VITE_/, '');
    const value = (process.env[key] || process.env[unprefixed] || '').trim();
    if (value) {
      payload[key] = value;
    }
  }
  if (Object.keys(payload).length === 0) return '';
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<script>window.__TALKY_RUNTIME_ENV__=${safeJson};</script>`;
}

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

interface GoogleIschjMetadataItem {
  original_image?: {
    url?: string;
    width?: number;
    height?: number;
  };
  thumbnail?: {
    url?: string;
    width?: number;
    height?: number;
  };
  result?: {
    image_source_url?: string;
    page_title?: string;
    site_title?: string;
    proxy_url?: string;
  };
  text_in_grid?: {
    snippet?: string;
  };
}

async function fetchGoogleImagePage(
  query: string,
  pageIndex: number,
): Promise<ImageSearchResult[]> {
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    query,
  )}&tbm=isch&asearch=isch&safe=active&hl=en&async=_fmt:json,p:1,ijn:${pageIndex}`;
  const res = await fetch(searchUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      Accept: 'application/json,text/plain,*/*',
      'Accept-Language': 'en-US,en;q=0.9',
    },
    signal: AbortSignal.timeout(5_500),
  });
  if (!res.ok) return [];
  const rawText = await res.text();
  const cleanedJson = rawText.replace(/^\)\]\}'\s*/, '');
  const parsed = JSON.parse(cleanedJson) as {
    ischj?: { metadata?: GoogleIschjMetadataItem[] };
  };
  const items = parsed?.ischj?.metadata;
  if (!Array.isArray(items)) return [];

  const out: ImageSearchResult[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const fullUrl = item.original_image?.url || '';
    const thumbUrl =
      item.thumbnail?.url || item.result?.proxy_url || fullUrl;
    if (!fullUrl || !isUsefulImageCandidate(fullUrl)) continue;

    let sourceHost = item.result?.image_source_url || 'Google Images';
    if (!sourceHost) {
      try {
        sourceHost = new URL(fullUrl).hostname.replace(/^www\./, '');
      } catch {
        sourceHost = 'Google Images';
      }
    }
    const rawTitle =
      item.text_in_grid?.snippet ||
      item.result?.site_title ||
      item.result?.page_title ||
      `${query} · ${sourceHost}`;

    out.push({
      id: `gimg_${pageIndex}_${i}_${Date.now()}`,
      url: fullUrl,
      thumbnailUrl: thumbUrl || fullUrl,
      width: item.original_image?.width,
      height: item.original_image?.height,
      title: rawTitle.slice(0, 120),
      source: sourceHost.replace(/^www\./, ''),
    });
  }
  return out;
}

async function fetchGoogleImageSearch(query: string): Promise<ImageSearchResult[]> {
  const pages = await Promise.all([
    fetchGoogleImagePage(query, 0).catch(() => []),
    fetchGoogleImagePage(query, 1).catch(() => []),
    fetchGoogleImagePage(query, 2).catch(() => []),
  ]);

  const results: ImageSearchResult[] = [];
  const seen = new Set<string>();
  for (const page of pages) {
    for (const item of page) {
      if (seen.has(item.url)) continue;
      seen.add(item.url);
      results.push(item);
      if (results.length >= 30) return results;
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

async function scrapeGiphyPageIds(
  targetUrl: string,
  label: string,
  seen: Set<string>,
  limit = 28,
): Promise<GifSearchResult[]> {
  try {
    const res = await fetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const out: GifSearchResult[] = [];
    const mediaRegex =
      /https:\/\/media\d*\.giphy\.com\/media\/(?:v1\.[^/"\\]+\/)?([a-zA-Z0-9]+)\//g;
    let m: RegExpExecArray | null;
    while ((m = mediaRegex.exec(html)) !== null && out.length < limit) {
      const id = m[1];
      if (!id || id.length < 5 || seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        title: label,
        url: `https://media.giphy.com/media/${id}/giphy.gif`,
        previewUrl: `https://media.giphy.com/media/${id}/200w.gif`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchGiphyFallbackIds(query: string): Promise<GifSearchResult[]> {
  const clean = query.trim();
  const seen = new Set<string>();

  if (clean) {
    const slug = encodeURIComponent(clean.replace(/\s+/g, '-'));
    const direct = await scrapeGiphyPageIds(
      `https://giphy.com/search/${slug}`,
      `${clean} GIF`,
      seen,
      28,
    );
    if (direct.length > 0) return direct;
  } else {
    const [trending, reaction] = await Promise.all([
      scrapeGiphyPageIds('https://giphy.com/trending-gifs', 'Trending GIF', seen, 28),
      scrapeGiphyPageIds('https://giphy.com/search/reaction', 'Trending Reaction GIF', seen, 24),
    ]);
    const combined = [...trending, ...reaction];
    if (combined.length > 0) return combined.slice(0, 28);
  }

  const gifQuery = clean ? `${clean} gif giphy` : 'reaction gif giphy';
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

function normalizeClientIp(raw: string): string {
  let ip = raw.trim();
  if (!ip) return '';
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
    ip = ip.replace(/:\d+$/, '');
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  if (ip === '::1') {
    ip = '127.0.0.1';
  }
  return ip;
}

function extractClientIp(req: express.Request): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
    const first = normalizeClientIp(forwardedFor.split(',')[0] || '');
    if (first) return first;
  } else if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    const first = normalizeClientIp(String(forwardedFor[0] || '').split(',')[0] || '');
    if (first) return first;
  }

  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    const normalized = normalizeClientIp(cfIp);
    if (normalized) return normalized;
  }

  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    const normalized = normalizeClientIp(realIp);
    if (normalized) return normalized;
  }

  return normalizeClientIp(req.ip || req.socket.remoteAddress || '') || 'unknown';
}

function hashClientIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT?.trim() || 'talky-v3-ip-limit-salt-v1';
  return crypto
    .createHash('sha256')
    .update(`${salt}:${ip}`)
    .digest('hex')
    .slice(0, 32);
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/time', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ nowMs: Date.now() });
  });

  app.get('/api/client-ip', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const ip = extractClientIp(req);
    const ipHash = hashClientIp(ip);
    res.json({ ipHash });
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

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          const baseName = path.basename(filePath);
          if (
            baseName === 'sw.js' ||
            baseName === 'index.html' ||
            baseName === 'manifest.webmanifest'
          ) {
            res.setHeader(
              'Cache-Control',
              'no-store, no-cache, must-revalidate, proxy-revalidate',
            );
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
      if (!fs.existsSync(distIndexPath)) {
        res.status(503).send('Application build not found.');
        return;
      }
      const rawHtml = fs.readFileSync(distIndexPath, 'utf-8');
      const envScript = buildRuntimeClientEnvScript();
      const html = envScript
        ? rawHtml.replace('</head>', `${envScript}</head>`)
        : rawHtml;
      res.type('html').send(html);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Talky v3 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
