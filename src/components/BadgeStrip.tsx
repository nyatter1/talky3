import { BadgeCheck, Bot, Crown, Shield, Zap } from 'lucide-react';
import type { GlobalBadge } from '../lib/badges';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { PetProduct } from '../lib/pets';
import type { GlobalRank } from '../lib/ranks';
import { hexToRgba } from '../lib/serverStyles';
import { RoleIconGlyph } from './StatusIndicator';
import { Tooltip } from './Tooltip';

interface UserBadgesInlineProps {
  badges: GlobalBadge[];
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
};

const VERIFIED_SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-[18px] h-[18px]',
};

export function BotBadgeInline({
  isBot,
  compact = false,
  className = '',
}: {
  isBot?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (!isBot) return null;
  return (
    <Tooltip content="Talky Bot (Online 24/7)" side="top">
      <span
        tabIndex={0}
        aria-label="BOT"
        className={`inline-flex items-center gap-1 rounded-[5px] border border-indigo-400/50 bg-indigo-500/25 text-indigo-100 shrink-0 align-middle leading-none font-extrabold tracking-wider uppercase cursor-default select-none shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] ${
          compact ? 'px-1.5 py-[2px] text-[9px]' : 'px-1.5 py-[2.5px] text-[9.5px]'
        } ${className}`}
      >
        <Bot className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
        <span className="leading-none">BOT</span>
      </span>
    </Tooltip>
  );
}

export function VerifiedBadgeInline({
  verified,
  size = 'sm',
  className = '',
}: {
  verified?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}) {
  if (!verified) return null;
  const iconClass = VERIFIED_SIZE_CLASSES[size];
  return (
    <Tooltip content="Verified Account" side="top">
      <span
        tabIndex={0}
        aria-label="Verified"
        className={`inline-flex items-center justify-center shrink-0 align-middle leading-none cursor-default ${className}`}
      >
        <BadgeCheck
          className={`${iconClass} text-sky-300 fill-sky-400/20 drop-shadow-[0_0_6px_rgba(56,189,248,0.4)]`}
        />
      </span>
    </Tooltip>
  );
}

export function RankBadgeInline({
  rank,
  compact = false,
  className = '',
}: {
  rank: GlobalRank | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  if (!rank) return null;
  const primary = rank.color || '#38bdf8';
  const secondary = rank.colorEnd || '';
  const hasGradient = Boolean(secondary && secondary !== primary);

  return (
    <Tooltip content={`Global Staff Rank: ${rank.name}`} side="top">
      <span
        tabIndex={0}
        aria-label={`Staff Rank: ${rank.name}`}
        style={{
          background: hasGradient
            ? `linear-gradient(135deg, ${hexToRgba(primary, 0.24)} 0%, ${hexToRgba(secondary, 0.24)} 100%)`
            : hexToRgba(primary, 0.16),
          borderColor: hexToRgba(primary, 0.45),
          color: '#ffffff',
          boxShadow: rank.glowEnabled
            ? `0 0 10px ${hexToRgba(primary, 0.45)}`
            : undefined,
        }}
        className={`inline-flex items-center gap-1 rounded-[5px] border shrink-0 max-w-full overflow-hidden align-middle leading-none font-bold tracking-wide uppercase cursor-default select-none ${
          compact ? 'px-1.5 py-[2px] text-[9px]' : 'px-2 py-[3px] text-[10px]'
        } ${className}`}
      >
        {rank.icon && rank.icon !== 'none' && (
          <RoleIconGlyph
            icon={rank.icon}
            color={primary}
            className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} shrink-0`}
          />
        )}
        <span
          className="truncate"
          style={
            hasGradient
              ? {
                  backgroundImage: `linear-gradient(90deg, ${primary}, ${secondary})`,
                  WebkitBackgroundClip: 'text',
                  color: 'transparent',
                }
              : { color: primary }
          }
        >
          {rank.name}
        </span>
      </span>
    </Tooltip>
  );
}

export function UserBadgesInline({
  badges,
  size = 'sm',
  className = '',
}: UserBadgesInlineProps) {
  if (!badges.length) return null;

  const iconClass = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 align-middle leading-none ${className}`}
    >
      {badges.map((badge) => (
        <Tooltip key={badge.id} content={badge.name} side="top">
          <span
            tabIndex={0}
            aria-label={badge.name}
            className="inline-flex items-center justify-center rounded-[4px] shrink-0 p-[1px] hover:scale-110 transition-transform cursor-default"
          >
            <img
              src={badge.imageUrl}
              alt={badge.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className={`${iconClass} object-contain pointer-events-none select-none block`}
            />
          </span>
        </Tooltip>
      ))}
    </span>
  );
}

export function GuildTagInline({
  guildTag,
  compact = false,
  className = '',
}: {
  guildTag: ResolvedGuildTag | null | undefined;
  compact?: boolean;
  className?: string;
}) {
  if (!guildTag?.tag?.trim()) return null;
  const label = guildTag.tag.trim().slice(0, 5);
  const tooltipText = guildTag.serverName
    ? `Guild Tag from ${guildTag.serverName}`
    : `Guild Tag: ${label}`;

  return (
    <Tooltip content={tooltipText} side="top">
      <span
        tabIndex={0}
        aria-label={tooltipText}
        className={`inline-flex items-center gap-1 rounded-[5px] border border-white/18 bg-white/[0.08] text-white/90 shrink-0 align-middle leading-none font-bold tracking-wider uppercase cursor-default select-none shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] ${
          compact ? 'px-1.5 py-[2px] text-[9.5px]' : 'px-1.5 py-[2.5px] text-[10px]'
        } ${className}`}
      >
        {guildTag.iconUrl ? (
          <img
            src={guildTag.iconUrl}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} rounded-[3px] object-contain shrink-0 pointer-events-none select-none`}
          />
        ) : (
          <Shield
            className={`${compact ? 'w-2.5 h-2.5' : 'w-3 h-3'} text-white/75 shrink-0`}
          />
        )}
        <span className="leading-none">{label}</span>
      </span>
    </Tooltip>
  );
}

export function ServerBoosterBadgeInline({
  boosts = 1,
  compact = false,
  className = '',
}: {
  boosts?: number;
  compact?: boolean;
  className?: string;
}) {
  if (!boosts || boosts < 1) return null;
  const label = boosts === 1 ? 'Server Booster · 1 Boost' : `Server Booster · ${boosts} Boosts`;
  return (
    <Tooltip content={label} side="top">
      <span
        tabIndex={0}
        aria-label={label}
        className={`inline-flex items-center gap-0.5 rounded-[5px] border border-amber-300/35 bg-amber-400/12 text-amber-200 shrink-0 align-middle leading-none font-bold tracking-wide uppercase cursor-default select-none tabular-nums ${
          compact ? 'px-1 py-[2px] text-[9px]' : 'px-1.5 py-[2.5px] text-[9.5px]'
        } ${className}`}
      >
        <Zap className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
        {boosts > 1 && <span className="leading-none">{boosts}x</span>}
      </span>
    </Tooltip>
  );
}

export function ServerBoostBadgeInline({
  boostLevel,
  compact = false,
  className = '',
}: {
  boostLevel: number;
  compact?: boolean;
  className?: string;
}) {
  if (!boostLevel || boostLevel < 1) return null;
  const isApex = boostLevel >= 5;
  return (
    <Tooltip content={`Server Boost Level ${boostLevel}/5`} side="top">
      <span
        tabIndex={0}
        aria-label={`Server Boost Level ${boostLevel} of 5`}
        className={`inline-flex items-center gap-1 rounded-[5px] border shrink-0 align-middle leading-none font-bold tracking-wide uppercase cursor-default select-none tabular-nums ${
          isApex
            ? 'border-amber-300/45 bg-amber-400/15 text-amber-200'
            : 'border-white/25 bg-white/[0.1] text-white/90'
        } ${
          compact ? 'px-1.5 py-[2px] text-[9px]' : 'px-1.5 py-[2.5px] text-[9.5px]'
        } ${className}`}
      >
        {isApex ? (
          <Crown className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
        ) : (
          <Zap className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3 h-3 shrink-0'} />
        )}
        <span className="leading-none">L{boostLevel}</span>
      </span>
    </Tooltip>
  );
}

export function LevelBadgeInline({
  xp,
  compact = false,
  className = '',
}: {
  xp?: number;
  compact?: boolean;
  className?: string;
}) {
  const cleanXp =
    typeof xp === 'number' && Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  let level = 1;
  let rem = cleanXp;
  let stepNeed = 100;
  while (rem >= stepNeed && level < 500) {
    rem -= stepNeed;
    level += 1;
    stepNeed = 100 + (level - 1) * 60 + Math.floor((level - 1) ** 1.45 * 20);
  }
  const color =
    level >= 50
      ? '#fbbf24'
      : level >= 35
        ? '#f472b6'
        : level >= 20
          ? '#a78bfa'
          : level >= 10
            ? '#34d399'
            : level >= 5
              ? '#38bdf8'
              : '#d4d4d8';
  const tier =
    level >= 50
      ? 'Legend'
      : level >= 35
        ? 'Elite'
        : level >= 20
          ? 'Veteran'
          : level >= 10
            ? 'Active'
            : level >= 5
              ? 'Regular'
              : 'Newcomer';

  return (
    <Tooltip
      content={`Level ${level} (${tier}) · ${cleanXp.toLocaleString()} XP · ${rem}/${stepNeed} to Lv ${level + 1}`}
      side="top"
    >
      <span
        tabIndex={0}
        aria-label={`Level ${level}`}
        style={{
          borderColor: hexToRgba(color, 0.38),
          backgroundColor: hexToRgba(color, 0.14),
          color,
        }}
        className={`inline-flex items-center gap-0.5 rounded-[5px] border shrink-0 align-middle leading-none font-bold tracking-wide uppercase cursor-default select-none tabular-nums ${
          compact ? 'px-1.5 py-[2px] text-[9px]' : 'px-1.5 py-[2.5px] text-[9.5px]'
        } ${className}`}
      >
        <span className="leading-none">LV {level}</span>
      </span>
    </Tooltip>
  );
}

export function PetInline({
  pet,
  size = 'sm',
  className = '',
}: {
  pet: PetProduct | null | undefined;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}) {
  if (!pet?.assetUrl) return null;
  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'md'
        ? 'w-7 h-7'
        : 'w-6 h-6';
  const label = pet.creatorUsername
    ? `Pet: ${pet.name} (by @${pet.creatorUsername})`
    : `Pet: ${pet.name}`;

  return (
    <Tooltip content={label} side="top">
      <span
        tabIndex={0}
        aria-label={label}
        className={`inline-flex items-center justify-center shrink-0 align-middle leading-none cursor-default select-none ${className}`}
      >
        <img
          src={pet.assetUrl}
          alt={pet.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          style={{ imageRendering: 'pixelated' }}
          className={`${sizeClass} object-contain pointer-events-none select-none block drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]`}
        />
      </span>
    </Tooltip>
  );
}

