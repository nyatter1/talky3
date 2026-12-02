import { safeMediaUrl, type UserProfile } from './storage';
import type { GlobalServerEntry, ServerProfile } from './servers';

export const MAX_GUILD_TAG_LENGTH = 5;

export interface ServerGuildTag {
  enabled: boolean;
  tag: string;
  iconUrl: string | null;
}

export interface ResolvedGuildTag {
  serverId: string;
  serverName: string;
  tag: string;
  iconUrl: string | null;
}

export interface DiscordGuildIconPreset {
  id: string;
  label: string;
  category: 'discord-guilds' | 'discord-badges';
  url: string;
}

const MEZOTV_BADGES_CDN =
  'https://cdn.jsdelivr.net/gh/mezotv/discord-badges@main/assets';

const GUILD_ICON_COUNT = 41;

export const DISCORD_GUILD_ICON_PRESETS: DiscordGuildIconPreset[] = [
  ...Array.from({ length: GUILD_ICON_COUNT }, (_, idx) => {
    const num = idx + 1;
    return {
      id: `discord_guild_${num}`,
      label: `Guild Crest #${num}`,
      category: 'discord-guilds' as const,
      url: `${MEZOTV_BADGES_CDN}/guilds/${num}.svg`,
    };
  }),
  {
    id: 'discord_badge_nitro',
    label: 'Nitro',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-nitro.svg`,
  },
  {
    id: 'discord_badge_active_dev',
    label: 'Active Dev',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/active-developer.svg`,
  },
  {
    id: 'discord_badge_partner',
    label: 'Partner',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-partner.svg`,
  },
  {
    id: 'discord_badge_staff',
    label: 'Staff',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-staff.svg`,
  },
  {
    id: 'discord_badge_mod',
    label: 'Moderator',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-mod.svg`,
  },
  {
    id: 'discord_badge_early',
    label: 'Early Supporter',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-early-supporter.svg`,
  },
  {
    id: 'discord_badge_bug_gold',
    label: 'Bug Hunter Gold',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-bug-hunter-gold.svg`,
  },
  {
    id: 'discord_badge_bug_green',
    label: 'Bug Hunter',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/discord-bug-hunter-green.svg`,
  },
  {
    id: 'discord_badge_boost_9',
    label: 'Server Boost',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/boosts/discord-boost-9.svg`,
  },
  {
    id: 'discord_badge_balance',
    label: 'HypeSquad Gold',
    category: 'discord-badges',
    url: `${MEZOTV_BADGES_CDN}/golden-hype-squad-balance.svg`,
  },
];

export const DEFAULT_SERVER_GUILD_TAG: ServerGuildTag = {
  enabled: false,
  tag: '',
  iconUrl: DISCORD_GUILD_ICON_PRESETS[0]?.url ?? null,
};

export function sanitizeGuildTagText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, '').slice(0, MAX_GUILD_TAG_LENGTH);
}

export function normalizeGuildTag(
  raw: Partial<ServerGuildTag> | null | undefined,
): ServerGuildTag | null {
  if (!raw || typeof raw !== 'object') return null;
  const tag = sanitizeGuildTagText(raw.tag);
  const iconUrl = safeMediaUrl(raw.iconUrl);
  const enabled = Boolean(raw.enabled) && tag.length > 0;
  if (!enabled && !tag && !iconUrl) {
    return null;
  }
  return {
    enabled,
    tag,
    iconUrl,
  };
}

export function resolveUserGuildTag(
  targetUser: Pick<UserProfile, 'id' | 'email' | 'equippedGuildTagServerId'> | null | undefined,
  userServers: ServerProfile[],
  globalEntries?: GlobalServerEntry[],
): ResolvedGuildTag | null {
  const serverId =
    typeof targetUser?.equippedGuildTagServerId === 'string'
      ? targetUser.equippedGuildTagServerId.trim()
      : '';
  if (!targetUser || !serverId) return null;

  if (globalEntries && globalEntries.length > 0) {
    const globalMatch = globalEntries.find((e) => e.server.id === serverId);
    if (globalMatch) {
      const gt = globalMatch.server.guildTag;
      if (!gt?.enabled || !gt.tag.trim()) return null;
      const isDefaultServer = globalMatch.server.id === 'talky_hq';
      const isMember =
        isDefaultServer ||
        globalMatch.memberIds.includes(targetUser.id) ||
        globalMatch.server.ownerId === targetUser.id ||
        Boolean(
          targetUser.email &&
            globalMatch.server.ownerEmail &&
            targetUser.email.trim().toLowerCase() ===
              globalMatch.server.ownerEmail.trim().toLowerCase(),
        );
      if (!isMember) return null;
      return {
        serverId: globalMatch.server.id,
        serverName: globalMatch.server.name,
        tag: gt.tag.slice(0, MAX_GUILD_TAG_LENGTH),
        iconUrl: safeMediaUrl(gt.iconUrl),
      };
    }
  }

  const localMatch = userServers.find((s) => s.id === serverId);
  if (!localMatch?.guildTag?.enabled || !localMatch.guildTag.tag.trim()) {
    return null;
  }
  return {
    serverId: localMatch.id,
    serverName: localMatch.name,
    tag: localMatch.guildTag.tag.slice(0, MAX_GUILD_TAG_LENGTH),
    iconUrl: safeMediaUrl(localMatch.guildTag.iconUrl),
  };
}
