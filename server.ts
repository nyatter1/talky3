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
  'VITE_KLIPY_API_KEY',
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
      Cookie: 'CONSENT=YES+cb; SOCS=CAISHAgBEhJnd3NfMjAyMzA4MTAtMF9SQzEaAmVuIAEaBgiA_LyaBg',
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

async function fetchOpenverseImagesServer(query: string): Promise<ImageSearchResult[]> {
  try {
    const res = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=24`,
      {
        headers: {
          'User-Agent': 'TalkyV3-ImageSearch/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        url?: string;
        thumbnail?: string;
        width?: number;
        height?: number;
        source?: string;
      }>;
    };
    const out: ImageSearchResult[] = [];
    for (const item of data.results || []) {
      const fullUrl = item.url || item.thumbnail || '';
      if (!fullUrl || !isUsefulImageCandidate(fullUrl)) continue;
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

async function fetchWikimediaImagesServer(query: string): Promise<ImageSearchResult[]> {
  try {
    const res = await fetch(
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        query,
      )}&gsrlimit=18&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=600&format=json`,
      {
        headers: {
          'User-Agent': 'TalkyV3-ImageSearch/1.0',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8_000),
      },
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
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
    };
    const out: ImageSearchResult[] = [];
    for (const page of Object.values(data.query?.pages || {})) {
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

interface KlipyMediaRendition {
  url?: string;
  width?: number;
  height?: number;
  size?: number;
}

interface KlipyMediaBucket {
  gif?: KlipyMediaRendition;
  webp?: KlipyMediaRendition;
  jpg?: KlipyMediaRendition;
  mp4?: KlipyMediaRendition;
  webm?: KlipyMediaRendition;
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

function normalizeKlipyApiItems(items: KlipyApiGif[]): GifSearchResult[] {
  const out: GifSearchResult[] = [];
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

  const configuredRtdbBaseUrl = (
    process.env.VITE_FIREBASE_DATABASE_URL ||
    process.env.FIREBASE_DATABASE_URL ||
    (process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID
      ? `https://${(process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || '').trim()}-default-rtdb.firebaseio.com`
      : 'https://yapperv3-default-rtdb.firebaseio.com')
  )
    .trim()
    .replace(/\/+$/, '');

  function buildServerRtdbUrl(
    rawPath: string,
    opts?: { limitToLast?: number; orderBy?: string },
  ): string {
    if (!configuredRtdbBaseUrl) {
      throw new Error('Firebase database URL is not configured.');
    }
    const cleanSegs = String(rawPath || '')
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const seg of cleanSegs) {
      if (seg === '.' || seg === '..' || seg.includes('://')) {
        throw new Error('Invalid database path.');
      }
    }
    const encodedPath =
      cleanSegs.length > 0
        ? `/${cleanSegs.map((seg) => encodeURIComponent(seg)).join('/')}.json`
        : '/.json';
    const url = new URL(`${configuredRtdbBaseUrl}${encodedPath}`);
    if (
      typeof opts?.limitToLast === 'number' &&
      Number.isFinite(opts.limitToLast) &&
      opts.limitToLast > 0
    ) {
      const orderField = (opts.orderBy || '$key').trim();
      url.searchParams.set('orderBy', JSON.stringify(orderField));
      url.searchParams.set('limitToLast', String(Math.floor(opts.limitToLast)));
    }
    return url.toString();
  }

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    const firebaseConfigured = Boolean(configuredRtdbBaseUrl);
    res.json({
      ok: true,
      firebaseConfigured,
      cloudinaryConfigured: true,
    });
  });

  app.get('/api/rtdb', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const rawPath = String(req.query.path || '');
      const limitRaw = Number(req.query.limitToLast || 0);
      const orderByRaw = typeof req.query.orderBy === 'string' ? req.query.orderBy : undefined;
      const targetUrl = buildServerRtdbUrl(rawPath, {
        limitToLast: Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : undefined,
        orderBy: orderByRaw,
      });
      const upstream = await fetch(targetUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(7000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream DB error (${upstream.status})` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Database proxy read failed.',
      });
    }
  });

  app.post('/api/rtdb', express.json({ limit: '512kb' }), async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const body = (req.body || {}) as {
        method?: string;
        path?: string;
        payload?: unknown;
      };
      const method = String(body.method || 'PATCH').toUpperCase();
      if (method !== 'PUT' && method !== 'PATCH' && method !== 'DELETE') {
        res.status(400).json({ error: 'Unsupported database method.' });
        return;
      }
      const targetUrl = buildServerRtdbUrl(String(body.path || ''));
      const upstream = await fetch(targetUrl, {
        method,
        headers: {
          Accept: 'application/json',
          ...(method !== 'DELETE' ? { 'Content-Type': 'application/json' } : {}),
        },
        ...(method !== 'DELETE'
          ? { body: JSON.stringify(body.payload === undefined ? null : body.payload) }
          : {}),
        signal: AbortSignal.timeout(7000),
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Upstream DB error (${upstream.status})` });
        return;
      }
      const data = await upstream.json();
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Database proxy write failed.',
      });
    }
  });

  app.get('/api/time', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.json({ nowMs: Date.now() });
  });

  app.get('/api/live-event', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    try {
      const targetUrl = buildServerRtdbUrl('liveEvent/config');
      const upstream = await fetch(targetUrl, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
      });
      const dateHeader = upstream.headers.get('date');
      const parsedHeaderMs = dateHeader ? Date.parse(dateHeader) : NaN;
      const serverNowMs =
        Number.isFinite(parsedHeaderMs) && parsedHeaderMs > 0
          ? parsedHeaderMs
          : Date.now();
      if (!upstream.ok) {
        res.status(upstream.status).json({
          config: null,
          serverNowMs,
          error: `Upstream DB error (${upstream.status})`,
        });
        return;
      }
      const config = await upstream.json();
      res.json({ config, serverNowMs });
    } catch (err) {
      res.json({
        config: null,
        serverNowMs: Date.now(),
        error: err instanceof Error ? err.message : 'Failed to load live event.',
      });
    }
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
      const seen = new Set(results.map((r) => r.url));
      if (results.length < 6) {
        const fallback = await fetchWebImagesFallback(q).catch(() => []);
        for (const item of fallback) {
          if (!seen.has(item.url)) {
            seen.add(item.url);
            results.push(item);
          }
        }
      }
      if (results.length < 6) {
        const [ov, wm] = await Promise.all([
          fetchOpenverseImagesServer(q),
          fetchWikimediaImagesServer(q),
        ]);
        for (const item of [...ov, ...wm]) {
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
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buffer);
    } catch (err) {
      if (fallbackUrl && fallbackUrl !== rawUrl) {
        try {
          const { buffer, contentType } = await fetchProxyImageBuffer(fallbackUrl);
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=86400');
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

  app.get('/api/klipy/trending', async (req, res) => {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 24)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const page = Math.max(1, Number(req.query.page || Math.floor(offset / limit) + 1));
    const apiKey = (
      process.env.KLIPY_API_KEY ||
      process.env.VITE_KLIPY_API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      res.status(503).json({
        error: 'KLIPY_API_KEY is not configured on the server.',
        results: [],
      });
      return;
    }

    try {
      const kRes = await fetch(
        `https://api.klipy.com/api/v1/${encodeURIComponent(
          apiKey,
        )}/gifs/trending?page=${page}&per_page=${limit}&locale=en_US`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!kRes.ok) {
        res.status(502).json({
          error: `KLIPY returned status ${kRes.status}.`,
          results: [],
        });
        return;
      }
      const json = (await kRes.json()) as unknown;
      res.json({ results: normalizeKlipyApiItems(extractKlipyItems(json)).slice(0, limit) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to load trending GIFs from KLIPY.',
        results: [],
      });
    }
  });

  app.get('/api/klipy/search', async (req, res) => {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 24)));
    const offset = Math.max(0, Number(req.query.offset || 0));
    const page = Math.max(1, Number(req.query.page || Math.floor(offset / limit) + 1));
    if (!q) {
      res.status(400).json({ error: 'Search query is required.', results: [] });
      return;
    }

    const apiKey = (
      process.env.KLIPY_API_KEY ||
      process.env.VITE_KLIPY_API_KEY ||
      ''
    ).trim();
    if (!apiKey) {
      res.status(503).json({
        error: 'KLIPY_API_KEY is not configured on the server.',
        results: [],
      });
      return;
    }

    try {
      const kRes = await fetch(
        `https://api.klipy.com/api/v1/${encodeURIComponent(
          apiKey,
        )}/gifs/search?q=${encodeURIComponent(q)}&page=${page}&per_page=${limit}&locale=en_US`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!kRes.ok) {
        res.status(502).json({
          error: `KLIPY returned status ${kRes.status}.`,
          results: [],
        });
        return;
      }
      const json = (await kRes.json()) as unknown;
      res.json({ results: normalizeKlipyApiItems(extractKlipyItems(json)).slice(0, limit) });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'KLIPY GIF search failed.',
        results: [],
      });
    }
  });

  interface McItemRaw {
    id: number;
    name: string;
    displayName: string;
    stackSize?: number;
  }

  interface McRecipeRaw {
    inShape?: Array<Array<number | null>>;
    ingredients?: number[];
    result?: { id: number; count?: number };
  }

  interface McCompactItem {
    id: number;
    name: string;
    displayName: string;
    iconUrl: string;
  }

  interface McCompactRecipe {
    resultId: number;
    count: number;
    inShape?: Array<Array<number | null>>;
    ingredients?: number[];
  }

  interface McDatasetCache {
    loadedAt: number;
    items: McCompactItem[];
    itemsById: Record<number, McCompactItem>;
    recipes: McCompactRecipe[];
    recipesByResult: Record<number, McCompactRecipe[]>;
    puzzleCandidates: number[];
  }

  const MC_DATA_TTL_MS = 2 * 60 * 60 * 1000;
  let mcDatasetCache: McDatasetCache | null = null;
  let mcDatasetPromise: Promise<McDatasetCache> | null = null;
  const mcIconCache = new Map<
    string,
    { status: number; contentType: string; buffer: Buffer }
  >();

  const REPETITIVE_DYE_PREFIXES = [
    'orange_',
    'magenta_',
    'light_blue_',
    'yellow_',
    'lime_',
    'pink_',
    'gray_',
    'light_gray_',
    'cyan_',
    'purple_',
    'blue_',
    'brown_',
    'green_',
    'black_',
  ];
  const REPETITIVE_WOOD_PREFIXES = [
    'spruce_',
    'birch_',
    'jungle_',
    'acacia_',
    'dark_oak_',
    'mangrove_',
    'cherry_',
    'bamboo_',
    'crimson_',
    'warped_',
    'pale_oak_',
  ];

  function isGoodPuzzleTargetItem(
    item: McCompactItem,
    shapedRecipes: McCompactRecipe[],
  ): boolean {
    if (!item || item.id <= 0 || item.name === 'air') return false;
    if (shapedRecipes.length === 0) return false;
    const first = shapedRecipes[0];
    const filledSlots = (first.inShape || []).flat().filter((v) => typeof v === 'number' && v > 0);
    if (filledSlots.length < 2) return false;
    const lower = item.name.toLowerCase();
    if (lower.startsWith('waxed_')) return false;
    if (lower.endsWith('_dye')) return false;
    if (lower.includes('carpet') || lower.includes('terracotta') || lower.includes('concrete_powder')) {
      return false;
    }
    if (REPETITIVE_DYE_PREFIXES.some((p) => lower.startsWith(p))) return false;
    if (
      REPETITIVE_WOOD_PREFIXES.some((p) => lower.startsWith(p)) &&
      (lower.endsWith('_button') ||
        lower.endsWith('_pressure_plate') ||
        lower.endsWith('_trapdoor') ||
        lower.endsWith('_fence') ||
        lower.endsWith('_fence_gate') ||
        lower.endsWith('_stairs') ||
        lower.endsWith('_slab') ||
        lower.endsWith('_door') ||
        lower.endsWith('_sign') ||
        lower.endsWith('_hanging_sign') ||
        lower.endsWith('_boat') ||
        lower.endsWith('_chest_boat'))
    ) {
      return false;
    }
    return true;
  }

  function makeMcIconUrl(item: { name: string; displayName: string }): string {
    return `/api/minecraft/icon?name=${encodeURIComponent(item.displayName)}&id=${encodeURIComponent(item.name)}`;
  }

  function expandShapeTo3x3Variants(shape: Array<Array<number | null>>): Array<Array<number | null>> {
    const rows = shape.length;
    const cols = Math.max(0, ...shape.map((r) => r.length));
    if (rows === 0 || cols === 0 || rows > 3 || cols > 3) return [];
    const out: Array<Array<number | null>> = [];
    for (let rowOff = 0; rowOff <= 3 - rows; rowOff += 1) {
      for (let colOff = 0; colOff <= 3 - cols; colOff += 1) {
        const grid: Array<number | null> = Array(9).fill(null);
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const val = shape[r]?.[c] ?? null;
            if (typeof val === 'number' && val > 0) {
              grid[(rowOff + r) * 3 + (colOff + c)] = val;
            }
          }
        }
        out.push(grid);
      }
    }
    return out;
  }

  async function loadMinecraftDataset(): Promise<McDatasetCache> {
    if (mcDatasetCache && Date.now() - mcDatasetCache.loadedAt < MC_DATA_TTL_MS) {
      return mcDatasetCache;
    }
    if (mcDatasetPromise) return mcDatasetPromise;

    mcDatasetPromise = (async () => {
      try {
        const mirrors = [
          {
            items:
              'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.21.4/items.json',
            recipes:
              'https://cdn.jsdelivr.net/gh/PrismarineJS/minecraft-data@master/data/pc/1.21.4/recipes.json',
          },
          {
            items:
              'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.21.4/items.json',
            recipes:
              'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.21.4/recipes.json',
          },
          {
            items:
              'https://unpkg.com/minecraft-data/minecraft-data/data/pc/1.21.4/items.json',
            recipes:
              'https://unpkg.com/minecraft-data/minecraft-data/data/pc/1.21.4/recipes.json',
          },
          {
            items:
              'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.20/items.json',
            recipes:
              'https://raw.githubusercontent.com/PrismarineJS/minecraft-data/master/data/pc/1.20/recipes.json',
          },
        ];

        let rawItems: McItemRaw[] | null = null;
        let rawRecipes: Record<string, McRecipeRaw[]> | null = null;
        for (const mirror of mirrors) {
          try {
            const [itemsRes, recipesRes] = await Promise.all([
              fetch(mirror.items, { signal: AbortSignal.timeout(12_000) }),
              fetch(mirror.recipes, { signal: AbortSignal.timeout(12_000) }),
            ]);
            if (itemsRes.ok && recipesRes.ok) {
              rawItems = (await itemsRes.json()) as McItemRaw[];
              rawRecipes = (await recipesRes.json()) as Record<string, McRecipeRaw[]>;
              break;
            }
          } catch {
            // Try next mirror
          }
        }

        if (!rawItems || !rawRecipes) {
          throw new Error('Failed to fetch online Minecraft dataset.');
        }

        const items: McCompactItem[] = [];
        const itemsById: Record<number, McCompactItem> = {};
        for (const it of rawItems) {
          if (!it || it.id === 0 || it.name === 'air') continue;
          const compact: McCompactItem = {
            id: it.id,
            name: it.name,
            displayName: it.displayName || it.name,
            iconUrl: makeMcIconUrl({
              name: it.name,
              displayName: it.displayName || it.name,
            }),
          };
          items.push(compact);
          itemsById[compact.id] = compact;
        }

        const recipes: McCompactRecipe[] = [];
        const recipesByResult: Record<number, McCompactRecipe[]> = {};
        for (const [resultKey, list] of Object.entries(rawRecipes)) {
          const resultId = Number(resultKey);
          if (!itemsById[resultId] || !Array.isArray(list)) continue;
          for (const rec of list) {
            if (!rec) continue;
            const count = Math.max(1, Number(rec.result?.count || 1));
            if (Array.isArray(rec.inShape) && rec.inShape.length > 0) {
              const compactRec: McCompactRecipe = {
                resultId,
                count,
                inShape: rec.inShape,
              };
              recipes.push(compactRec);
              if (!recipesByResult[resultId]) recipesByResult[resultId] = [];
              recipesByResult[resultId].push(compactRec);
            } else if (Array.isArray(rec.ingredients) && rec.ingredients.length > 0) {
              const compactRec: McCompactRecipe = {
                resultId,
                count,
                ingredients: rec.ingredients,
              };
              recipes.push(compactRec);
              if (!recipesByResult[resultId]) recipesByResult[resultId] = [];
              recipesByResult[resultId].push(compactRec);
            }
          }
        }

        const puzzleCandidates: number[] = [];
        for (const [idStr, recList] of Object.entries(recipesByResult)) {
          const item = itemsById[Number(idStr)];
          if (!item) continue;
          const shaped = recList.filter((r) => Array.isArray(r.inShape));
          if (isGoodPuzzleTargetItem(item, shaped)) {
            puzzleCandidates.push(item.id);
          }
        }

        mcDatasetCache = {
          loadedAt: Date.now(),
          items,
          itemsById,
          recipes,
          recipesByResult,
          puzzleCandidates,
        };
        return mcDatasetCache;
      } finally {
        mcDatasetPromise = null;
      }
    })();

    return mcDatasetPromise;
  }

  app.get('/api/minecraft/search', async (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const limit = Math.min(60, Math.max(1, Number(req.query.limit || 32)));
    if (!q) {
      res.json({ query: '', results: [] });
      return;
    }

    try {
      const data = await loadMinecraftDataset();
      const tokens = q.split(/\s+/).filter(Boolean);
      const scored: Array<{ item: McCompactItem; rank: number }> = [];

      for (const item of data.items) {
        const disp = item.displayName.toLowerCase();
        const slug = item.name.toLowerCase().replace(/_/g, ' ');
        if (
          !tokens.every((tok) => disp.includes(tok) || slug.includes(tok))
        ) {
          continue;
        }
        let rank = 2;
        if (disp === q || slug === q) rank = 0;
        else if (disp.startsWith(q) || slug.startsWith(q)) rank = 1;
        scored.push({ item, rank });
      }

      scored.sort((a, b) => {
        if (a.rank !== b.rank) return a.rank - b.rank;
        if (a.item.displayName.length !== b.item.displayName.length) {
          return a.item.displayName.length - b.item.displayName.length;
        }
        return a.item.displayName.localeCompare(b.item.displayName);
      });

      res.json({
        query: q,
        totalMatches: scored.length,
        results: scored.slice(0, limit).map((s) => s.item),
      });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Failed to search Minecraft items.',
        results: [],
      });
    }
  });

  app.get('/api/minecraft/puzzle', async (req, res) => {
    const excludeId = Number(req.query.excludeId || 0);
    const includeCatalogMeta = req.query.meta !== '0';
    try {
      const data = await loadMinecraftDataset();
      const pool = data.puzzleCandidates.filter((id) => id !== excludeId);
      const chosenPool = pool.length > 0 ? pool : data.puzzleCandidates;
      const targetId =
        chosenPool[Math.floor(Math.random() * chosenPool.length)];
      const targetItem = data.itemsById[targetId];
      const targetRecs = (data.recipesByResult[targetId] || []).filter(
        (r) => Array.isArray(r.inShape),
      );

      const seenPatterns = new Set<string>();
      const targetVariants: Array<Array<number | null>> = [];
      for (const rec of targetRecs) {
        if (!rec.inShape) continue;
        for (const grid of expandShapeTo3x3Variants(rec.inShape)) {
          const key = grid.map((v) => v ?? 0).join(',');
          if (seenPatterns.has(key)) continue;
          seenPatterns.add(key);
          targetVariants.push(grid);
        }
      }

      const primaryVariant = targetVariants[0] || Array(9).fill(null);
      const filledCount = primaryVariant.filter((v) => typeof v === 'number').length;
      const distinctCount = new Set(
        primaryVariant.filter((v): v is number => typeof v === 'number'),
      ).size;

      res.json({
        target: targetItem,
        targetVariants: targetVariants.slice(0, 48),
        filledCount,
        distinctCount,
        ...(includeCatalogMeta
          ? {
              itemsById: data.itemsById,
              recipes: data.recipes,
              totalItemsCount: data.items.length,
              totalRecipesCount: data.recipes.length,
            }
          : {}),
      });
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'Failed to load Minecraft crafting puzzle.',
      });
    }
  });

  app.get('/api/minecraft/icon', async (req, res) => {
    const displayName = String(req.query.name || '').trim();
    const itemId = String(req.query.id || '').trim().toLowerCase();
    if (!displayName && !itemId) {
      res.status(400).end();
      return;
    }

    const cacheKey = `${displayName}::${itemId}`;
    const cached = mcIconCache.get(cacheKey);
    if (cached) {
      if (cached.status !== 200) {
        res.status(cached.status).end();
        return;
      }
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(cached.buffer);
      return;
    }

    const wikiSlug = encodeURIComponent(
      (displayName || itemId).replace(/\s+/g, '_'),
    );
    const cleanId = encodeURIComponent(itemId || displayName.toLowerCase().replace(/\s+/g, '_'));
    const candidateUrls = [
      `https://minecraft.wiki/images/Invicon_${wikiSlug}.png`,
      `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/items/${cleanId}.png`,
      `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/blocks/${cleanId}.png`,
      `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/blocks/${cleanId}_front.png`,
      `https://raw.githubusercontent.com/PrismarineJS/minecraft-assets/master/data/1.21.4/blocks/${cleanId}_top.png`,
    ];

    for (const candidate of candidateUrls) {
      try {
        const upstream = await fetch(candidate, {
          headers: {
            'User-Agent': 'TalkyV3-MinecraftWordle/1.0',
            Accept: 'image/png,image/webp,image/*,*/*;q=0.8',
          },
          redirect: 'follow',
          signal: AbortSignal.timeout(6_000),
        });
        if (!upstream.ok) continue;
        const contentType = upstream.headers.get('content-type') || 'image/png';
        if (!contentType.toLowerCase().startsWith('image/')) continue;
        const arrBuf = await upstream.arrayBuffer();
        if (arrBuf.byteLength === 0) continue;
        const buffer = Buffer.from(arrBuf);
        if (mcIconCache.size > 1600) {
          const oldestKey = mcIconCache.keys().next().value;
          if (oldestKey) mcIconCache.delete(oldestKey);
        }
        mcIconCache.set(cacheKey, { status: 200, contentType, buffer });
        res.setHeader('Content-Type', contentType);
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(buffer);
        return;
      } catch {
        // Try next online asset source
      }
    }

    if (mcIconCache.size > 1600) {
      const oldestKey = mcIconCache.keys().next().value;
      if (oldestKey) mcIconCache.delete(oldestKey);
    }
    mcIconCache.set(cacheKey, {
      status: 404,
      contentType: 'text/plain',
      buffer: Buffer.alloc(0),
    });
    res.status(404).end();
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.get('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const envScript = buildRuntimeClientEnvScript();
        const html = envScript
          ? transformed.replace('</head>', `${envScript}</head>`)
          : transformed;
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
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
