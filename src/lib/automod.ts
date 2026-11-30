import type { UserProfile } from './storage';
import type { ServerProfile } from './servers';
import type { ServerChannelItem } from './serverStyles';
import { getMemberRoles, getUserServerPermissions, checkIsOwner } from './roles';

interface SpamTrackingState {
  timestamps: number[];
  mutedUntil: number;
  lastText: string;
  lastTextAt: number;
}

function getCooldownKey(serverId: string, userId: string): string {
  return `talky_automod_cooldown_${serverId}_${userId}`;
}

function getSpamKey(serverId: string, userId: string): string {
  return `talky_automod_spam_${serverId}_${userId}`;
}

function readCooldownTimestamp(serverId: string, userId: string): number {
  try {
    const raw = localStorage.getItem(getCooldownKey(serverId, userId));
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeCooldownTimestamp(serverId: string, userId: string, ts: number): void {
  try {
    localStorage.setItem(getCooldownKey(serverId, userId), String(ts));
  } catch {
    // Ignore storage quota issues
  }
}

function readSpamState(serverId: string, userId: string): SpamTrackingState {
  try {
    const raw = localStorage.getItem(getSpamKey(serverId, userId));
    if (!raw) {
      return { timestamps: [], mutedUntil: 0, lastText: '', lastTextAt: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<SpamTrackingState>;
    return {
      timestamps: Array.isArray(parsed.timestamps)
        ? parsed.timestamps.filter((n): n is number => typeof n === 'number')
        : [],
      mutedUntil: typeof parsed.mutedUntil === 'number' ? parsed.mutedUntil : 0,
      lastText: typeof parsed.lastText === 'string' ? parsed.lastText : '',
      lastTextAt: typeof parsed.lastTextAt === 'number' ? parsed.lastTextAt : 0,
    };
  } catch {
    return { timestamps: [], mutedUntil: 0, lastText: '', lastTextAt: 0 };
  }
}

function writeSpamState(serverId: string, userId: string, state: SpamTrackingState): void {
  try {
    localStorage.setItem(getSpamKey(serverId, userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildBannedWordRegex(word: string): RegExp {
  const escaped = escapeRegExp(word.trim());
  const isWordToken = /^[a-z0-9_]+$/i.test(word.trim());
  if (isWordToken) {
    return new RegExp(`(?<![a-z0-9_])${escaped}(?![a-z0-9_])`, 'gi');
  }
  return new RegExp(escaped, 'gi');
}

export function getAutoModExemptions(
  user: UserProfile,
  server: ServerProfile,
): { exemptAutoMod: boolean; exemptCooldown: boolean } {
  const autoMod = server.autoMod;
  const memberRoles = getMemberRoles(server, user.id);
  const roleBypassAutoMod = memberRoles.some((r) => r.permissions.bypassAutoMod);
  const roleBypassSlowmode = memberRoles.some((r) => r.permissions.bypassSlowmode);
  const isOwnerOrAdmin =
    checkIsOwner(user, server) || getUserServerPermissions(user, server).administrator;

  return {
    exemptAutoMod: roleBypassAutoMod || (Boolean(autoMod?.exemptStaff) && isOwnerOrAdmin),
    exemptCooldown:
      roleBypassSlowmode ||
      roleBypassAutoMod ||
      (Boolean(autoMod?.exemptStaff) && isOwnerOrAdmin),
  };
}

export function getEffectiveCooldownSeconds(
  server: ServerProfile,
  channel?: ServerChannelItem | null,
): number {
  if (channel?.slowmodeSeconds && channel.slowmodeSeconds > 0) {
    return channel.slowmodeSeconds;
  }
  return server.autoMod?.enabled ? server.autoMod.cooldownSeconds || 0 : 0;
}

export function getRemainingCooldownMs(
  user: UserProfile,
  server: ServerProfile,
  channel: ServerChannelItem | null | undefined,
  lastOwnChannelMessageAt = 0,
): number {
  const cooldownSec = getEffectiveCooldownSeconds(server, channel);
  if (cooldownSec <= 0) return 0;

  const { exemptCooldown } = getAutoModExemptions(user, server);
  if (exemptCooldown) return 0;

  const storedLast = readCooldownTimestamp(server.id, user.id);
  const latestSent = Math.max(storedLast, lastOwnChannelMessageAt);
  if (!latestSent) return 0;

  const elapsed = Date.now() - latestSent;
  const remaining = cooldownSec * 1000 - elapsed;
  return remaining > 0 ? remaining : 0;
}

export function getRemainingSpamMuteMs(user: UserProfile, server: ServerProfile): number {
  const autoMod = server.autoMod;
  if (!autoMod?.enabled || !autoMod.antiSpamEnabled) return 0;

  const { exemptAutoMod } = getAutoModExemptions(user, server);
  if (exemptAutoMod) return 0;

  const state = readSpamState(server.id, user.id);
  const remaining = state.mutedUntil - Date.now();
  return remaining > 0 ? remaining : 0;
}

export function evaluateBannedWords(
  text: string,
  user: UserProfile,
  server: ServerProfile,
): { ok: boolean; content: string; error?: string } {
  const autoMod = server.autoMod;
  if (!autoMod?.enabled || !autoMod.bannedWordsEnabled || autoMod.bannedWords.length === 0) {
    return { ok: true, content: text };
  }

  const { exemptAutoMod } = getAutoModExemptions(user, server);
  if (exemptAutoMod) {
    return { ok: true, content: text };
  }

  let nextText = text;
  const matched: string[] = [];

  for (const rawWord of autoMod.bannedWords) {
    const word = rawWord.trim();
    if (!word) continue;
    const regex = buildBannedWordRegex(word);
    if (regex.test(nextText)) {
      matched.push(word);
      if (autoMod.bannedWordsAction === 'censor') {
        nextText = nextText.replace(buildBannedWordRegex(word), (hit) =>
          '*'.repeat(Math.max(3, hit.length)),
        );
      }
    }
  }

  if (matched.length > 0 && autoMod.bannedWordsAction !== 'censor') {
    return {
      ok: false,
      content: text,
      error: `AutoMod blocked this message — contains a word banned in ${server.name}.`,
    };
  }

  return { ok: true, content: nextText };
}

export function evaluateOutgoingMessageAutoMod(
  rawText: string,
  user: UserProfile,
  server: ServerProfile,
  channel: ServerChannelItem,
  lastOwnChannelMessageAt = 0,
): { ok: boolean; content: string; error?: string } {
  const now = Date.now();
  const autoMod = server.autoMod;
  const { exemptAutoMod, exemptCooldown } = getAutoModExemptions(user, server);

  // 1. Active Anti-Spam Timeout check
  if (autoMod?.enabled && autoMod.antiSpamEnabled && !exemptAutoMod) {
    const muteMs = getRemainingSpamMuteMs(user, server);
    if (muteMs > 0) {
      const secs = Math.ceil(muteMs / 1000);
      return {
        ok: false,
        content: rawText,
        error: `AutoMod Anti-Spam: Slow down! You can message again in ${secs}s.`,
      };
    }
  }

  // 2. Per-Message Cooldown (Slowmode) check
  const cooldownMs = getRemainingCooldownMs(user, server, channel, lastOwnChannelMessageAt);
  if (cooldownMs > 0 && !exemptCooldown) {
    const secs = Math.ceil(cooldownMs / 1000);
    return {
      ok: false,
      content: rawText,
      error: `Message cooldown active — please wait ${secs}s before sending another message.`,
    };
  }

  // 3. Server-Specific Banned Words check
  const wordsRes = evaluateBannedWords(rawText, user, server);
  if (!wordsRes.ok) {
    return wordsRes;
  }

  // 4. Anti-Spam burst & duplicate message check
  if (autoMod?.enabled && !exemptAutoMod) {
    const state = readSpamState(server.id, user.id);
    const normalizedText = rawText.trim().toLowerCase();

    if (
      autoMod.antiSpamEnabled &&
      autoMod.blockDuplicateMessages &&
      state.lastText &&
      state.lastText === normalizedText &&
      now - state.lastTextAt < 30_000
    ) {
      return {
        ok: false,
        content: rawText,
        error: 'AutoMod Anti-Spam: Please avoid repeating the exact same message.',
      };
    }

    if (autoMod.antiSpamEnabled) {
      const windowMs = (autoMod.antiSpamWindowSeconds || 5) * 1000;
      const recent = state.timestamps.filter((t) => now - t < windowMs);
      if (recent.length >= (autoMod.antiSpamMaxMessages || 5)) {
        const timeoutSec = autoMod.antiSpamTimeoutSeconds || 15;
        writeSpamState(server.id, user.id, {
          timestamps: [],
          mutedUntil: now + timeoutSec * 1000,
          lastText: state.lastText,
          lastTextAt: state.lastTextAt,
        });
        return {
          ok: false,
          content: rawText,
          error: `AutoMod Anti-Spam triggered — too many messages! Timed out for ${timeoutSec}s.`,
        };
      }
    }
  }

  return { ok: true, content: wordsRes.content };
}

export function recordMessageSentForAutoMod(
  rawText: string,
  user: UserProfile,
  server: ServerProfile,
): void {
  const now = Date.now();
  writeCooldownTimestamp(server.id, user.id, now);

  const autoMod = server.autoMod;
  if (!autoMod?.enabled) return;

  const state = readSpamState(server.id, user.id);
  const windowMs = Math.max(10_000, (autoMod.antiSpamWindowSeconds || 5) * 1000);
  const nextTimestamps = [...state.timestamps.filter((t) => now - t < windowMs), now];
  writeSpamState(server.id, user.id, {
    timestamps: nextTimestamps,
    mutedUntil: state.mutedUntil > now ? state.mutedUntil : 0,
    lastText: rawText.trim().toLowerCase(),
    lastTextAt: now,
  });
}
