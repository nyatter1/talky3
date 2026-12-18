import { DEFAULT_SERVER_THEME, type ServerThemeConfig } from './serverStyles';

export interface SiteThemeBase {
  bg: string;
  sidebar: string;
  chat: string;
  card: string;
  accent: string;
}

export interface SiteThemeTokens {
  bg: string;
  rail: string;
  sidebar: string;
  chat: string;
  memberList: string;
  header: string;
  dock: string;
  input: string;
  card: string;
  popoverTop: string;
  popoverBottom: string;
  border: string;
  accent: string;
  accentSoft: string;
}

export interface SiteTheme {
  id: string;
  name: string;
  description: string;
  isCustom?: boolean;
  base: SiteThemeBase;
  tokens: SiteThemeTokens;
}

export interface SiteThemeStoreState {
  activeThemeId: string;
  customThemes: SiteTheme[];
}

const STORAGE_KEY = 'talky_site_themes_v1';
const THEME_EVENT = 'talky-site-theme-change';

function normalizeHex(input: string | undefined, fallback: string): string {
  const raw = (input ?? '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    const r = raw[1];
    const g = raw[2];
    const b = raw[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return fallback.toLowerCase();
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const safe = normalizeHex(hex, '#09090b').slice(1);
  return {
    r: parseInt(safe.slice(0, 2), 16),
    g: parseInt(safe.slice(2, 4), 16),
    b: parseInt(safe.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    clamp(r).toString(16).padStart(2, '0') +
    clamp(g).toString(16).padStart(2, '0') +
    clamp(b).toString(16).padStart(2, '0')
  );
}

function mixHex(a: string, b: string, weightB: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    ca.r + (cb.r - ca.r) * w,
    ca.g + (cb.g - ca.g) * w,
    ca.b + (cb.b - ca.b) * w,
  );
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function buildCustomThemeTokens(rawBase: Partial<SiteThemeBase>): SiteThemeTokens {
  const bg = normalizeHex(rawBase.bg, '#050505');
  const sidebar = normalizeHex(rawBase.sidebar, '#0b0b0e');
  const chat = normalizeHex(rawBase.chat, '#09090b');
  const card = normalizeHex(rawBase.card, '#141418');
  const accent = normalizeHex(rawBase.accent, '#f43f5e');

  const rail = mixHex(bg, sidebar, 0.45);
  const memberList = mixHex(sidebar, chat, 0.2);
  const popoverTopHex = mixHex(card, '#ffffff', 0.04);
  const popoverBottomHex = mixHex(bg, sidebar, 0.55);
  const borderBase = mixHex('#ffffff', accent, 0.12);

  return {
    bg,
    rail,
    sidebar,
    chat,
    memberList,
    header: rgba(chat, 0.94),
    dock: rail,
    input: rgba(mixHex(card, '#ffffff', 0.03), 0.9),
    card: rgba(card, 0.86),
    popoverTop: rgba(popoverTopHex, 0.98),
    popoverBottom: rgba(popoverBottomHex, 0.99),
    border: rgba(borderBase, 0.085),
    accent,
    accentSoft: rgba(accent, 0.16),
  };
}

function makePreset(
  id: string,
  name: string,
  description: string,
  base: SiteThemeBase,
  tokenOverrides?: Partial<SiteThemeTokens>,
): SiteTheme {
  return {
    id,
    name,
    description,
    isCustom: false,
    base,
    tokens: {
      ...buildCustomThemeTokens(base),
      ...tokenOverrides,
    },
  };
}

export const DEFAULT_SITE_THEME_ID = 'obsidian';

export const PRESET_SITE_THEMES: SiteTheme[] = [
  makePreset(
    'obsidian',
    'Obsidian',
    'Pure dark frosted glass with crisp neutral contrast.',
    {
      bg: '#050505',
      sidebar: '#0b0b0e',
      chat: '#09090b',
      card: '#121215',
      accent: '#f43f5e',
    },
    {
      rail: '#08080a',
      memberList: '#0b0b0e',
      header: 'rgba(9, 9, 11, 0.94)',
      dock: '#08080a',
      input: 'rgba(22, 22, 26, 0.9)',
      card: 'rgba(18, 18, 21, 0.84)',
      popoverTop: 'rgba(18, 18, 22, 0.98)',
      popoverBottom: 'rgba(11, 11, 14, 0.99)',
      border: 'rgba(255, 255, 255, 0.055)',
    },
  ),
  makePreset(
    'christmas',
    'Christmas Pine',
    'Deep evergreen pine with cozy holiday crimson highlights.',
    {
      bg: '#06110d',
      sidebar: '#091913',
      chat: '#07140f',
      card: '#0f241c',
      accent: '#ef4444',
    },
  ),
  makePreset(
    'midnight',
    'Midnight Blue',
    'Calm deep sapphire slate with clear sky accents.',
    {
      bg: '#060a14',
      sidebar: '#0b1222',
      chat: '#080e1b',
      card: '#121c33',
      accent: '#38bdf8',
    },
  ),
  makePreset(
    'cherry',
    'Cherry Velvet',
    'Rich dark wine charcoal with soft rose accents.',
    {
      bg: '#11060b',
      sidebar: '#1b0b12',
      chat: '#14080e',
      card: '#26111b',
      accent: '#fb7185',
    },
  ),
  makePreset(
    'forest',
    'Emerald Forest',
    'Grounded dark moss with fresh emerald highlights.',
    {
      bg: '#06100b',
      sidebar: '#0b1a12',
      chat: '#08140e',
      card: '#11261b',
      accent: '#34d399',
    },
  ),
  makePreset(
    'amethyst',
    'Amethyst',
    'Twilight plum surfaces paired with soft violet glow.',
    {
      bg: '#0b0714',
      sidebar: '#140d22',
      chat: '#0f0a1b',
      card: '#1e1432',
      accent: '#a78bfa',
    },
  ),
  makePreset(
    'mocha',
    'Warm Mocha',
    'Espresso cocoa tones warmed with soft amber accents.',
    {
      bg: '#100b08',
      sidebar: '#1a120d',
      chat: '#140e0a',
      card: '#251a13',
      accent: '#f59e0b',
    },
  ),
  makePreset(
    'arctic',
    'Arctic Frost',
    'Cool dark steel-slate with clean glacier cyan accents.',
    {
      bg: '#080d11',
      sidebar: '#0f1820',
      chat: '#0b131a',
      card: '#17242f',
      accent: '#22d3ee',
    },
  ),
];

function sanitizeCustomTheme(raw: unknown): SiteTheme | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Partial<SiteTheme>;
  if (typeof item.id !== 'string' || !item.id.trim()) return null;
  const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 32) : 'Custom Theme';
  const baseSource = (item.base && typeof item.base === 'object' ? item.base : {}) as Partial<SiteThemeBase>;
  const base: SiteThemeBase = {
    bg: normalizeHex(baseSource.bg, '#07090f'),
    sidebar: normalizeHex(baseSource.sidebar, '#0e1320'),
    chat: normalizeHex(baseSource.chat, '#0a0f1a'),
    card: normalizeHex(baseSource.card, '#151c2e'),
    accent: normalizeHex(baseSource.accent, '#38bdf8'),
  };
  return {
    id: item.id,
    name,
    description: typeof item.description === 'string' && item.description.trim()
      ? item.description.trim().slice(0, 80)
      : 'Custom site theme.',
    isCustom: true,
    base,
    tokens: buildCustomThemeTokens(base),
  };
}

export function loadSiteThemeState(): SiteThemeStoreState {
  if (typeof window === 'undefined') {
    return { activeThemeId: DEFAULT_SITE_THEME_ID, customThemes: [] };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { activeThemeId: DEFAULT_SITE_THEME_ID, customThemes: [] };
    const parsed = JSON.parse(raw) as Partial<SiteThemeStoreState>;
    const customThemes = Array.isArray(parsed.customThemes)
      ? parsed.customThemes.map(sanitizeCustomTheme).filter((t): t is SiteTheme => Boolean(t))
      : [];
    const activeThemeId =
      typeof parsed.activeThemeId === 'string' && parsed.activeThemeId.trim()
        ? parsed.activeThemeId
        : DEFAULT_SITE_THEME_ID;
    const exists =
      PRESET_SITE_THEMES.some((t) => t.id === activeThemeId) ||
      customThemes.some((t) => t.id === activeThemeId);
    return {
      activeThemeId: exists ? activeThemeId : DEFAULT_SITE_THEME_ID,
      customThemes,
    };
  } catch {
    return { activeThemeId: DEFAULT_SITE_THEME_ID, customThemes: [] };
  }
}

export function saveSiteThemeState(state: SiteThemeStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function findSiteThemeById(
  id: string,
  customThemes: SiteTheme[],
): SiteTheme {
  return (
    PRESET_SITE_THEMES.find((t) => t.id === id) ??
    customThemes.find((t) => t.id === id) ??
    PRESET_SITE_THEMES[0]
  );
}

export function getActiveSiteTheme(): SiteTheme {
  const state = loadSiteThemeState();
  return findSiteThemeById(state.activeThemeId, state.customThemes);
}

export function applySiteTheme(theme: SiteTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { tokens } = theme;
  root.style.setProperty('--talky-bg', tokens.bg);
  root.style.setProperty('--talky-rail', tokens.rail);
  root.style.setProperty('--talky-sidebar', tokens.sidebar);
  root.style.setProperty('--talky-chat', tokens.chat);
  root.style.setProperty('--talky-memberlist', tokens.memberList);
  root.style.setProperty('--talky-header', tokens.header);
  root.style.setProperty('--talky-dock', tokens.dock);
  root.style.setProperty('--talky-input', tokens.input);
  root.style.setProperty('--talky-card', tokens.card);
  root.style.setProperty('--talky-popover-top', tokens.popoverTop);
  root.style.setProperty('--talky-popover-bottom', tokens.popoverBottom);
  root.style.setProperty('--talky-border', tokens.border);
  root.style.setProperty('--talky-accent', tokens.accent);
  root.style.setProperty('--talky-accent-soft', tokens.accentSoft);
  root.setAttribute('data-site-theme', theme.id);
}

function emitThemeChange(theme: SiteTheme, state: SiteThemeStoreState): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(THEME_EVENT, { detail: { theme, state } }),
  );
}

export function initSiteTheme(): SiteTheme {
  const state = loadSiteThemeState();
  const theme = findSiteThemeById(state.activeThemeId, state.customThemes);
  applySiteTheme(theme);
  return theme;
}

export function setActiveSiteThemeId(id: string): SiteThemeStoreState {
  const current = loadSiteThemeState();
  const theme = findSiteThemeById(id, current.customThemes);
  const next: SiteThemeStoreState = {
    ...current,
    activeThemeId: theme.id,
  };
  saveSiteThemeState(next);
  applySiteTheme(theme);
  emitThemeChange(theme, next);
  return next;
}

export function saveCustomSiteTheme(
  input: { id?: string; name: string; base: SiteThemeBase },
  activate = true,
): { state: SiteThemeStoreState; theme: SiteTheme } {
  const current = loadSiteThemeState();
  const cleanName = input.name.trim().slice(0, 32) || 'My Custom Theme';
  const base: SiteThemeBase = {
    bg: normalizeHex(input.base.bg, '#07090f'),
    sidebar: normalizeHex(input.base.sidebar, '#0e1320'),
    chat: normalizeHex(input.base.chat, '#0a0f1a'),
    card: normalizeHex(input.base.card, '#151c2e'),
    accent: normalizeHex(input.base.accent, '#38bdf8'),
  };
  const existingIdx = input.id
    ? current.customThemes.findIndex((t) => t.id === input.id)
    : -1;
  const theme: SiteTheme = {
    id: existingIdx >= 0 ? current.customThemes[existingIdx].id : `custom-${Date.now().toString(36)}`,
    name: cleanName,
    description: 'Custom site theme.',
    isCustom: true,
    base,
    tokens: buildCustomThemeTokens(base),
  };
  const customThemes =
    existingIdx >= 0
      ? current.customThemes.map((t, i) => (i === existingIdx ? theme : t))
      : [...current.customThemes, theme];
  const activeThemeId = activate ? theme.id : current.activeThemeId;
  const next: SiteThemeStoreState = { activeThemeId, customThemes };
  saveSiteThemeState(next);
  if (activate) {
    applySiteTheme(theme);
    emitThemeChange(theme, next);
  } else {
    emitThemeChange(findSiteThemeById(activeThemeId, customThemes), next);
  }
  return { state: next, theme };
}

export function deleteCustomSiteTheme(id: string): SiteThemeStoreState {
  const current = loadSiteThemeState();
  const customThemes = current.customThemes.filter((t) => t.id !== id);
  const activeThemeId =
    current.activeThemeId === id ? DEFAULT_SITE_THEME_ID : current.activeThemeId;
  const next: SiteThemeStoreState = { activeThemeId, customThemes };
  saveSiteThemeState(next);
  const active = findSiteThemeById(activeThemeId, customThemes);
  applySiteTheme(active);
  emitThemeChange(active, next);
  return next;
}

export function subscribeToSiteTheme(
  callback: (theme: SiteTheme, state: SiteThemeStoreState) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<{ theme: SiteTheme; state: SiteThemeStoreState }>;
    if (custom.detail?.theme && custom.detail?.state) {
      callback(custom.detail.theme, custom.detail.state);
    } else {
      const state = loadSiteThemeState();
      callback(findSiteThemeById(state.activeThemeId, state.customThemes), state);
    }
  };
  const storageHandler = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    const state = loadSiteThemeState();
    const theme = findSiteThemeById(state.activeThemeId, state.customThemes);
    applySiteTheme(theme);
    callback(theme, state);
  };
  window.addEventListener(THEME_EVENT, handler);
  window.addEventListener('storage', storageHandler);
  return () => {
    window.removeEventListener(THEME_EVENT, handler);
    window.removeEventListener('storage', storageHandler);
  };
}

const DEFAULT_SIDEBAR_COLORS = new Set([
  DEFAULT_SERVER_THEME.sidebarColor.toLowerCase(),
  '#121318',
]);
const DEFAULT_CHAT_COLORS = new Set([
  DEFAULT_SERVER_THEME.chatColor.toLowerCase(),
  '#16171d',
]);
const DEFAULT_MEMBER_COLORS = new Set([
  DEFAULT_SERVER_THEME.memberListColor.toLowerCase(),
  '#121318',
]);

export function isCustomServerSidebarColor(color?: string | null): boolean {
  if (!color) return false;
  return !DEFAULT_SIDEBAR_COLORS.has(color.trim().toLowerCase());
}

export function isCustomServerChatColor(color?: string | null): boolean {
  if (!color) return false;
  return !DEFAULT_CHAT_COLORS.has(color.trim().toLowerCase());
}

export function isCustomServerMemberColor(color?: string | null): boolean {
  if (!color) return false;
  return !DEFAULT_MEMBER_COLORS.has(color.trim().toLowerCase());
}

/**
 * Returns true when a server has explicitly customized its own theme.
 * Servers returning false will inherit the user's chosen site theme.
 */
export function hasCustomServerTheme(theme?: Partial<ServerThemeConfig> | null): boolean {
  if (!theme) return false;
  if (theme.backgroundUrl && theme.backgroundUrl.trim()) return true;
  if (theme.backgroundEffect && theme.backgroundEffect !== 'none') return true;
  if (isCustomServerSidebarColor(theme.sidebarColor)) return true;
  if (isCustomServerChatColor(theme.chatColor)) return true;
  if (isCustomServerMemberColor(theme.memberListColor)) return true;
  if (
    theme.accentColor &&
    theme.accentColor.trim().toLowerCase() !== DEFAULT_SERVER_THEME.accentColor.toLowerCase()
  ) {
    return true;
  }
  return false;
}

const SHARE_PREFIX = 'TALKY-THEME:';

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes a theme's name and 5 base hex colors into a compact shareable code.
 */
export function exportThemeCode(theme: { name: string; base: SiteThemeBase }): string {
  const payload = {
    v: 1,
    n: theme.name.trim().slice(0, 32) || 'Shared Theme',
    b: {
      bg: normalizeHex(theme.base.bg, '#07090f'),
      sb: normalizeHex(theme.base.sidebar, '#0e1320'),
      ch: normalizeHex(theme.base.chat, '#0a0f1a'),
      cd: normalizeHex(theme.base.card, '#151c2e'),
      ac: normalizeHex(theme.base.accent, '#38bdf8'),
    },
  };
  return `${SHARE_PREFIX}${toBase64Url(JSON.stringify(payload))}`;
}

/**
 * Decodes and validates a shareable TALKY-THEME code safely.
 */
export function importThemeCode(
  raw: string,
): { ok: true; name: string; base: SiteThemeBase } | { ok: false; error: string } {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a theme code first.' };
  }
  if (!trimmed.startsWith(SHARE_PREFIX)) {
    return { ok: false, error: 'Theme codes start with TALKY-THEME:.' };
  }
  const encoded = trimmed.slice(SHARE_PREFIX.length).trim();
  if (!encoded || encoded.length > 512) {
    return { ok: false, error: 'That theme code looks invalid or incomplete.' };
  }
  try {
    const parsed = JSON.parse(fromBase64Url(encoded)) as {
      v?: unknown;
      n?: unknown;
      b?: Record<string, unknown>;
    };
    if (!parsed || typeof parsed !== 'object' || !parsed.b || typeof parsed.b !== 'object') {
      return { ok: false, error: 'Could not read theme colors from that code.' };
    }
    const isHex = (v: unknown): v is string =>
      typeof v === 'string' && /^#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?$/.test(v.trim());
    const bg = parsed.b.bg;
    const sb = parsed.b.sb;
    const ch = parsed.b.ch;
    const cd = parsed.b.cd;
    const ac = parsed.b.ac;
    if (!isHex(bg) || !isHex(sb) || !isHex(ch) || !isHex(cd) || !isHex(ac)) {
      return { ok: false, error: 'Theme code contains invalid color values.' };
    }
    const name =
      typeof parsed.n === 'string' && parsed.n.trim()
        ? parsed.n.trim().slice(0, 32)
        : 'Shared Theme';
    return {
      ok: true,
      name,
      base: {
        bg: normalizeHex(bg, '#07090f'),
        sidebar: normalizeHex(sb, '#0e1320'),
        chat: normalizeHex(ch, '#0a0f1a'),
        card: normalizeHex(cd, '#151c2e'),
        accent: normalizeHex(ac, '#38bdf8'),
      },
    };
  } catch {
    return { ok: false, error: 'Invalid theme code. Make sure you copied the entire string.' };
  }
}
