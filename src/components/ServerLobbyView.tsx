import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Crown,
  Gamepad2,
  Hash,
  Headphones,
  HelpCircle,
  Home,
  LayoutGrid,
  Megaphone,
  Radio,
  Settings,
  Shield,
  Sparkles,
  Users,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_SERVER_LOBBY,
  LOBBY_CANVAS_COLS,
  normalizeServerLobby,
  tokenizeLobbyRichText,
  type LobbyActionButton,
  type LobbyBlock,
  type LobbyLookConfig,
  type ServerLobbyConfig,
} from '../lib/lobby';
import {
  buildRoleNamePresentation,
  canManageServer,
  getMemberHighestRolePosition,
  getMemberRoles,
  isPrivilegedStaffRole,
  type ServerRole,
} from '../lib/roles';
import {
  STATUS_SORT_RANK,
  isServerOwner,
  resolveMemberPresence,
  type EffectiveStatus,
  type PresenceActivity,
  type PresenceRecord,
  type ServerProfile,
} from '../lib/servers';
import {
  buildChannelTextPresentation,
  buildServerNameTextPresentation,
  hexToRgba,
  type ServerChannelItem,
} from '../lib/serverStyles';
import { getServerBoostCount, MAX_SERVER_BOOSTS } from '../lib/serverBoosts';
import { resolveUserGuildTag } from '../lib/guildTags';
import { getPetById } from '../lib/pets';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { buildUserNamePresentation } from '../lib/userStyles';
import { computeLevelProgress } from '../lib/xp';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { UserProfile } from '../lib/storage';
import type { VoiceParticipantState } from '../lib/voice';
import type { ServerCustomEmoji } from '../lib/emojis';
import { AvatarMedia } from './ProfileMedia';
import { PresenceDot, RoleIconGlyph } from './StatusIndicator';
import { BotBadgeInline, GuildTagInline, PetInline, VerifiedBadgeInline } from './BadgeStrip';
import { TwemojiText } from './Twemoji';

interface ResolvedMemberEntry {
  member: UserProfile;
  status: EffectiveStatus;
  customStatusText: string;
  activity: PresenceActivity | null;
  roles: ServerRole[];
  highestRole: ServerRole | null;
  isOwner: boolean;
  isStaff: boolean;
}

export interface ServerLobbyViewProps {
  user: UserProfile;
  server: ServerProfile;
  customEmojis?: ServerCustomEmoji[];
  lobbyOverride?: ServerLobbyConfig;
  members: UserProfile[];
  visibleChannels: ServerChannelItem[];
  presenceMap: Record<string, PresenceRecord | undefined>;
  friendIds?: Set<string>;
  serverVoiceMap?: Record<string, VoiceParticipantState[]>;
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  onSelectChannel: (channelId: string) => void;
  onSelectMember: (memberId: string) => void;
  onOpenLobbySettings?: () => void;
  onOpenMobileNav?: () => void;
  isPreview?: boolean;
}

function getChannelGlyph(channel: ServerChannelItem) {
  if (channel.kind === 'voice') return <Volume2 className="w-4 h-4 shrink-0" />;
  if (channel.kind === 'announcement') return <Megaphone className="w-4 h-4 shrink-0" />;
  if (channel.iconStyle === 'sparkles') return <Sparkles className="w-4 h-4 shrink-0" />;
  if (channel.iconStyle === 'shield') return <Shield className="w-4 h-4 shrink-0" />;
  if (channel.iconStyle === 'bolt') return <Zap className="w-4 h-4 shrink-0" />;
  return <Hash className="w-4 h-4 shrink-0" />;
}

function getCardRadiusClass(radius: LobbyLookConfig['cardRadius']): string {
  if (radius === 'sharp') return 'rounded-lg';
  if (radius === 'rounded') return 'rounded-2xl';
  return 'rounded-xl';
}

function getMaxWidthClass(maxWidth: LobbyLookConfig['maxWidth']): string {
  if (maxWidth === 'compact') return 'max-w-[960px]';
  if (maxWidth === 'full') return 'max-w-[1400px]';
  return 'max-w-[1180px]';
}

function getCardSurfaceClass(
  style: LobbyLookConfig['cardStyle'],
  override: LobbyBlock['surfaceOverride'],
): string {
  const effective = override && override !== 'inherit' ? override : style;
  switch (effective) {
    case 'elevated':
      return 'bg-[#101216]/90 border border-white/[0.11] shadow-[0_14px_38px_rgba(0,0,0,0.45)]';
    case 'hairline':
      return 'bg-white/[0.025] border border-white/[0.09]';
    case 'minimal':
    case 'transparent':
      return 'bg-transparent border border-white/[0.06]';
    case 'accent':
      return 'bg-white/[0.06] border border-white/20 backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.35)]';
    case 'glass':
    default:
      return 'mac-glass-subtle border border-white/[0.11]';
  }
}

function LobbyMemberRow({
  entry,
  onSelect,
  compact = false,
  highlightRole,
  showActivity = true,
  isOwnerLabel = false,
}: {
  entry: ResolvedMemberEntry;
  onSelect: (id: string) => void;
  compact?: boolean;
  highlightRole?: ServerRole | null;
  showActivity?: boolean;
  isOwnerLabel?: boolean;
}) {
  const { member, status, activity, customStatusText, highestRole, isOwner } = entry;
  const displayName = member.displayName || member.username;
  const deco = getAvatarDecorationById(member.avatarDecorationId);
  const decoAsset = deco?.items?.[0]?.asset ?? null;
  const pet = getPetById(member.petId);
  const namePres = buildUserNamePresentation(member.nameStyle, { compact: true });
  const roleToShow = highlightRole ?? highestRole;
  const rolePres = roleToShow ? buildRoleNamePresentation(roleToShow) : null;

  return (
    <button
      type="button"
      onClick={() => onSelect(member.id)}
      className={`group w-full text-left flex items-center justify-between gap-2.5 ${
        compact ? 'px-2.5 py-1.5 rounded-lg' : 'px-3 py-2 rounded-xl'
      } bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] hover:border-white/20 transition-colors cursor-pointer`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="relative shrink-0">
          <AvatarMedia
            avatarUrl={member.avatarUrl}
            avatarColor={member.avatarColor}
            avatarCrop={member.avatarCrop}
            sizeClass={compact ? 'w-7 h-7' : 'w-8 h-8'}
            logoClass={compact ? 'w-4 h-4' : 'w-5 h-5'}
            decorationAsset={decoAsset}
            decorationAnimate={false}
          />
          <PresenceDot
            status={status}
            size={compact ? 'xs' : 'sm'}
            ringColor="#101216"
            className="absolute -bottom-0.5 -right-0.5 z-30"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`text-[13px] font-semibold text-white truncate ${namePres.className}`}
              style={namePres.style}
            >
              {displayName}
            </span>
            <PetInline pet={pet} size="xs" />
            <VerifiedBadgeInline verified={member.verified} size="xs" />
            <BotBadgeInline isBot={member.isBot} compact />
          </div>

          {showActivity && (activity || customStatusText) && !compact && (
            <p className="text-[11px] text-white/50 truncate flex items-center gap-1 mt-0.5">
              {activity ? (
                <>
                  <Gamepad2 className="w-3 h-3 text-emerald-300/80 shrink-0" />
                  <span className="truncate">Playing {activity.gameName}</span>
                </>
              ) : (
                <span className="truncate">{customStatusText}</span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isOwner && isOwnerLabel && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300">
            <Crown className="w-3 h-3 shrink-0" />
            <span>Owner</span>
          </span>
        )}
        {roleToShow && rolePres && (!isOwner || !isOwnerLabel || highlightRole) && (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border"
            style={{
              backgroundColor: hexToRgba(roleToShow.colorStart || '#ffffff', 0.12),
              borderColor: hexToRgba(roleToShow.colorStart || '#ffffff', 0.28),
            }}
          >
            {roleToShow.icon && roleToShow.icon !== 'none' && (
              <RoleIconGlyph
                icon={roleToShow.icon}
                color={roleToShow.colorStart || '#ffffff'}
                className="w-3 h-3 shrink-0"
              />
            )}
            <span className={rolePres.className} style={rolePres.style}>
              {roleToShow.name}
            </span>
          </span>
        )}
      </div>
    </button>
  );
}

function CountdownWidgetBody({
  targetIso,
  eventTitle,
  ctaLabel,
  ctaChannelId,
  onSelectChannel,
}: {
  targetIso: string;
  eventTitle: string;
  ctaLabel?: string;
  ctaChannelId?: string;
  onSelectChannel: (id: string) => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const targetMs = useMemo(() => {
    const parsed = Date.parse(targetIso);
    return Number.isFinite(parsed) ? parsed : now;
  }, [targetIso, now]);

  const diff = Math.max(0, targetMs - now);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const ended = diff <= 0;

  return (
    <div className="space-y-3">
      {eventTitle && (
        <p className="text-sm font-semibold text-white">{eventTitle}</p>
      )}
      {ended ? (
        <div className="px-3 py-2.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-xs font-semibold text-emerald-200 inline-flex items-center gap-2">
          <Clock className="w-3.5 h-3.5" />
          <span>Event is live now</span>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: 'Days', val: days },
            { label: 'Hours', val: hours },
            { label: 'Mins', val: mins },
            { label: 'Secs', val: secs },
          ].map((unit) => (
            <div
              key={unit.label}
              className="rounded-lg bg-black/35 border border-white/10 py-2 px-1.5 text-center"
            >
              <div className="text-lg sm:text-xl font-bold font-mono text-white tabular-nums leading-none">
                {String(unit.val).padStart(2, '0')}
              </div>
              <div className="text-[10px] text-white/45 mt-1 uppercase tracking-wider">
                {unit.label}
              </div>
            </div>
          ))}
        </div>
      )}
      {ctaLabel && ctaChannelId && (
        <button
          type="button"
          onClick={() => onSelectChannel(ctaChannelId)}
          className="h-8 px-3.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>{ctaLabel}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function ServerLobbyView({
  user,
  server,
  customEmojis,
  lobbyOverride,
  members,
  visibleChannels,
  presenceMap,
  friendIds,
  serverVoiceMap = {},
  onSelectChannel,
  onSelectMember,
  onOpenLobbySettings,
  onOpenMobileNav,
  isPreview = false,
}: ServerLobbyViewProps) {
  const lobby = useMemo(
    () => normalizeServerLobby(lobbyOverride ?? server.lobby ?? DEFAULT_SERVER_LOBBY),
    [lobbyOverride, server.lobby],
  );
  const { look, blocks } = lobby;
  const canCustomize = canManageServer(user, server);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [rulesAcked, setRulesAcked] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(`talky_lobby_rules_${server.id}`) === '1';
    } catch {
      return false;
    }
  });
  const [isDesktopGrid, setIsDesktopGrid] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsDesktopGrid(window.innerWidth >= 900);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const resolvedMembers = useMemo<ResolvedMemberEntry[]>(() => {
    return members.map((member) => {
      const pres = resolveMemberPresence(member, presenceMap, user.id, { friendIds });
      const roles = getMemberRoles(server, member.id);
      const highestRole = roles[0] ?? null;
      const owner = isServerOwner(member, server);
      const staff = owner || roles.some((r) => isPrivilegedStaffRole(r));
      return {
        member,
        status: pres.status,
        customStatusText: pres.customStatusText,
        activity: pres.activity,
        roles,
        highestRole,
        isOwner: owner,
        isStaff: staff,
      };
    });
  }, [members, presenceMap, user.id, friendIds, server]);

  const memberEntryById = useMemo(() => {
    const map = new Map<string, ResolvedMemberEntry>();
    for (const e of resolvedMembers) map.set(e.member.id, e);
    return map;
  }, [resolvedMembers]);

  const onlineMembers = useMemo(
    () =>
      resolvedMembers
        .filter((e) => e.status !== 'offline')
        .sort((a, b) => {
          const sa = STATUS_SORT_RANK[a.status];
          const sb = STATUS_SORT_RANK[b.status];
          if (sa !== sb) return sa - sb;
          return (a.member.displayName || a.member.username).localeCompare(
            b.member.displayName || b.member.username,
          );
        }),
    [resolvedMembers],
  );

  const staffMembers = useMemo(
    () =>
      resolvedMembers
        .filter((e) => e.isStaff)
        .sort((a, b) => {
          if (a.isOwner !== b.isOwner) return a.isOwner ? -1 : 1;
          const pa = getMemberHighestRolePosition(server, a.member.id);
          const pb = getMemberHighestRolePosition(server, b.member.id);
          if (pa !== pb) return pa - pb;
          return STATUS_SORT_RANK[a.status] - STATUS_SORT_RANK[b.status];
        }),
    [resolvedMembers, server],
  );

  const rolesByNameOrId = useMemo(() => {
    const map = new Map<string, ServerRole>();
    for (const r of server.roles || []) {
      map.set(r.id.toLowerCase(), r);
      map.set(r.name.trim().toLowerCase(), r);
    }
    return map;
  }, [server.roles]);

  function findRoleByQuery(query: string): ServerRole | null {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const exact = rolesByNameOrId.get(q);
    if (exact) return exact;
    return (
      (server.roles || []).find((r) => r.name.trim().toLowerCase().includes(q)) ??
      null
    );
  }

  function getEntriesForRole(role: ServerRole): ResolvedMemberEntry[] {
    return resolvedMembers
      .filter((e) => e.roles.some((r) => r.id === role.id))
      .sort((a, b) => {
        const sa = STATUS_SORT_RANK[a.status];
        const sb = STATUS_SORT_RANK[b.status];
        if (sa !== sb) return sa - sb;
        return (a.member.displayName || a.member.username).localeCompare(
          b.member.displayName || b.member.username,
        );
      });
  }

  const boostCount = getServerBoostCount(server);
  const namePres = buildServerNameTextPresentation(server.nameStyle);
  const serverGuildTag = resolveUserGuildTag(user, [server]);
  const radiusClass = getCardRadiusClass(look.cardRadius);
  const maxWidthClass = getMaxWidthClass(look.maxWidth);

  const handleCopyInvite = () => {
    if (typeof window === 'undefined') return;
    const inviteUrl = `${window.location.origin}/?server=${encodeURIComponent(server.id)}`;
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setInviteCopied(true);
    window.setTimeout(() => setInviteCopied(false), 1800);
  };

  function handleActionButton(btn: LobbyActionButton) {
    if (btn.kind === 'invite') {
      handleCopyInvite();
      return;
    }
    if (btn.kind === 'channel' && btn.target) {
      onSelectChannel(btn.target);
      return;
    }
    if (btn.kind === 'url' && btn.target) {
      const safe =
        btn.target.startsWith('https://') || btn.target.startsWith('http://')
          ? btn.target
          : `https://${btn.target}`;
      window.open(safe, '_blank', 'noopener,noreferrer');
    }
  }

  function renderInlineFormattedText(text: string): ReactNode {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-white">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={idx}
            className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/10 font-mono text-[11px] text-white/90"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return <TwemojiText key={idx} text={part} customEmojis={customEmojis ?? server.customEmojis} />;
    });
  }

  function resolveScalarVar(varName: string): string {
    const now = new Date();
    switch (varName) {
      case 'users':
      case 'members':
      case 'member_count':
      case 'total':
        return String(resolvedMembers.length);
      case 'online':
      case 'online_count':
        return String(onlineMembers.length);
      case 'offline':
      case 'offline_count':
        return String(Math.max(0, resolvedMembers.length - onlineMembers.length));
      case 'staff':
      case 'staff_count':
        return String(staffMembers.length);
      case 'boosts':
      case 'boost_level':
        return String(boostCount);
      case 'channels':
      case 'channel_count':
        return String(visibleChannels.length);
      case 'server':
      case 'server.name':
        return server.name;
      case 'server.description':
        return server.description || 'Welcome to the server.';
      case 'date':
        return now.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
      case 'time':
        return now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      default:
        return `{${varName}}`;
    }
  }

  function renderRichBody(
    template: string,
    fontSize: 'sm' | 'md' | 'lg' | 'xl' = 'md',
    align: 'left' | 'center' | 'right' = 'left',
  ) {
    const tokens = tokenizeLobbyRichText(template);
    const baseTextClass =
      fontSize === 'xl'
        ? 'text-base sm:text-lg leading-relaxed'
        : fontSize === 'lg'
          ? 'text-sm sm:text-[15px] leading-relaxed'
          : fontSize === 'sm'
            ? 'text-xs leading-relaxed'
            : 'text-[13px] leading-relaxed';

    const alignClass =
      align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

    // Group inline text/var/role-count runs into paragraphs separated from block rosters ({show.roles}, {show.staff}, {show.online})
    const segments: Array<
      | { kind: 'inline'; nodes: ReactNode[] }
      | { kind: 'show-role'; roleQuery: string }
      | { kind: 'show-staff' }
      | { kind: 'show-online' }
    > = [];

    let currentNodes: ReactNode[] = [];
    let keySeed = 0;

    const flushInline = () => {
      if (currentNodes.length > 0) {
        segments.push({ kind: 'inline', nodes: currentNodes });
        currentNodes = [];
      }
    };

    for (const tok of tokens) {
      if (tok.kind === 'show-role') {
        flushInline();
        segments.push({ kind: 'show-role', roleQuery: tok.roleQuery });
        continue;
      }
      if (tok.kind === 'show-staff') {
        flushInline();
        segments.push({ kind: 'show-staff' });
        continue;
      }
      if (tok.kind === 'show-online') {
        flushInline();
        segments.push({ kind: 'show-online' });
        continue;
      }

      if (tok.kind === 'text') {
        const lines = tok.value.split('\n');
        lines.forEach((line, idx) => {
          if (idx > 0) {
            currentNodes.push(<br key={`br_${keySeed++}`} />);
          }
          if (line.startsWith('# ')) {
            currentNodes.push(
              <span
                key={`h1_${keySeed++}`}
                className="block text-base sm:text-lg font-bold text-white tracking-tight mb-0.5"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {renderInlineFormattedText(line.slice(2))}
              </span>,
            );
          } else if (line.startsWith('## ')) {
            currentNodes.push(
              <span
                key={`h2_${keySeed++}`}
                className="block text-sm font-semibold text-white/95 mb-0.5"
              >
                {renderInlineFormattedText(line.slice(3))}
              </span>,
            );
          } else if (line.startsWith('- ')) {
            currentNodes.push(
              <span key={`li_${keySeed++}`} className="block pl-3 relative">
                <span className="absolute left-0 text-white/45">•</span>
                {renderInlineFormattedText(line.slice(2))}
              </span>,
            );
          } else if (line.length > 0) {
            currentNodes.push(
              <span key={`txt_${keySeed++}`}>{renderInlineFormattedText(line)}</span>,
            );
          }
        });
      } else if (tok.kind === 'var') {
        const resolved = resolveScalarVar(tok.name);
        const isNumericVar =
          tok.name === 'users' ||
          tok.name === 'members' ||
          tok.name === 'member_count' ||
          tok.name === 'total' ||
          tok.name === 'online' ||
          tok.name === 'online_count' ||
          tok.name === 'offline' ||
          tok.name === 'offline_count' ||
          tok.name === 'staff' ||
          tok.name === 'staff_count' ||
          tok.name === 'boosts' ||
          tok.name === 'boost_level' ||
          tok.name === 'channels' ||
          tok.name === 'channel_count';
        currentNodes.push(
          <span
            key={`var_${keySeed++}`}
            className={
              isNumericVar
                ? 'font-semibold text-white tabular-nums'
                : 'font-semibold text-white'
            }
          >
            {resolved}
          </span>,
        );
      } else if (tok.kind === 'role-count') {
        const role = findRoleByQuery(tok.roleQuery);
        const count = role ? getEntriesForRole(role).length : 0;
        currentNodes.push(
          <span
            key={`rc_${keySeed++}`}
            className="font-semibold tabular-nums"
            style={{ color: role?.colorStart || '#ffffff' }}
            title={role ? `${role.name} count` : `Role "${tok.roleQuery}" not found`}
          >
            {count}
          </span>,
        );
      }
    }
    flushInline();

    return (
      <div className={`space-y-3 ${alignClass}`}>
        {segments.map((seg, i) => {
          if (seg.kind === 'inline') {
            return (
              <div
                key={`seg_${i}`}
                className={`${baseTextClass} text-white/80 break-words`}
              >
                {seg.nodes}
              </div>
            );
          }

          if (seg.kind === 'show-staff') {
            return (
              <div key={`seg_${i}`} className="pt-1 space-y-2 text-left">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  <span>Staff Roster</span>
                  <span className="tabular-nums">{staffMembers.length}</span>
                </div>
                {staffMembers.length === 0 ? (
                  <p className="text-xs text-white/45">No staff members found.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {staffMembers.map((entry) => (
                      <LobbyMemberRow
                        key={entry.member.id}
                        entry={entry}
                        onSelect={onSelectMember}
                        compact
                        isOwnerLabel
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          }

          if (seg.kind === 'show-online') {
            return (
              <div key={`seg_${i}`} className="pt-1 space-y-2 text-left">
                <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  <span>Online Players</span>
                  <span className="tabular-nums">{onlineMembers.length}</span>
                </div>
                {onlineMembers.length === 0 ? (
                  <p className="text-xs text-white/45">No members online right now.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {onlineMembers.slice(0, 12).map((entry) => (
                      <LobbyMemberRow
                        key={entry.member.id}
                        entry={entry}
                        onSelect={onSelectMember}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          }

          // show-role
          const role = findRoleByQuery(seg.roleQuery);
          const roleEntries = role ? getEntriesForRole(role) : [];
          const rolePres = role ? buildRoleNamePresentation(role) : null;
          return (
            <div
              key={`seg_${i}`}
              className="pt-1 space-y-2 rounded-xl bg-black/25 border border-white/[0.08] p-2.5 text-left"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {role ? (
                    <>
                      {role.icon && role.icon !== 'none' && (
                        <RoleIconGlyph
                          icon={role.icon}
                          color={role.colorStart || '#ffffff'}
                          className="w-3.5 h-3.5 shrink-0"
                        />
                      )}
                      <span
                        className={`text-xs font-bold uppercase tracking-wider truncate ${rolePres?.className ?? ''}`}
                        style={rolePres?.style}
                      >
                        {role.name}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-white/60">
                      Role: {seg.roleQuery}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-mono text-white/50 tabular-nums">
                  {roleEntries.length} {roleEntries.length === 1 ? 'member' : 'members'}
                </span>
              </div>

              {!role ? (
                <p className="text-xs text-white/45">
                  No role matching &ldquo;{seg.roleQuery}&rdquo; exists yet in Server Settings → Roles.
                </p>
              ) : roleEntries.length === 0 ? (
                <p className="text-xs text-white/45">No members have this role yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {roleEntries.map((entry) => (
                    <LobbyMemberRow
                      key={entry.member.id}
                      entry={entry}
                      highlightRole={role}
                      onSelect={onSelectMember}
                      compact
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  function renderBlockContent(block: LobbyBlock) {
    const d = block.data || {};
    const align = block.align ?? 'left';

    switch (block.type) {
      case 'hero': {
        const showBanner = d.showBanner !== false;
        const showIcon = d.showIcon !== false;
        const showStats = d.showMemberStats !== false;
        const showBoostBadge = d.showBoostBadge !== false;
        const showInvite = d.showInviteButton !== false;
        const tagline =
          typeof d.tagline === 'string' && d.tagline.trim()
            ? d.tagline.trim()
            : server.description || 'Welcome to the server.';
        const buttons = Array.isArray(d.buttons) ? d.buttons.slice(0, 4) : [];

        if (look.heroVariant === 'split') {
          return (
            <div className="relative overflow-hidden h-full flex flex-col justify-between">
              {showBanner && server.bannerUrl && (
                <div className="relative h-28 sm:h-36 w-full overflow-hidden rounded-lg mb-4 border border-white/10">
                  <img
                    src={server.bannerUrl}
                    alt={`${server.name} banner`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={{
                      transform: `translate(${server.bannerCrop.x}%, ${server.bannerCrop.y}%) scale(${server.bannerCrop.scale})`,
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                </div>
              )}

              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  {showIcon && (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-black/60 border border-white/15 shrink-0 flex items-center justify-center shadow-lg">
                      {server.iconUrl ? (
                        <img
                          src={server.iconUrl}
                          alt={server.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                          style={{
                            transform: `translate(${server.iconCrop.x}%, ${server.iconCrop.y}%) scale(${server.iconCrop.scale})`,
                          }}
                        />
                      ) : (
                        <span className="text-2xl font-bold text-white">
                          {server.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1
                        className={`text-xl sm:text-2xl font-bold tracking-tight text-white truncate ${namePres.className}`}
                        style={{ fontFamily: 'var(--font-display)', ...namePres.style }}
                      >
                        {server.name}
                      </h1>
                      {serverGuildTag && <GuildTagInline guildTag={serverGuildTag} compact />}
                      {showBoostBadge && boostCount > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200 tabular-nums">
                          <Zap className="w-3 h-3" />
                          <span>Lv {boostCount}</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-[13px] text-white/65 line-clamp-2">
                      {tagline}
                    </p>
                    {showStats && (
                      <div className="flex items-center gap-3 text-xs text-white/55 tabular-nums pt-0.5">
                        <span>{resolvedMembers.length} members</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          {onlineMembers.length} online
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{staffMembers.length} staff</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {buttons.map((btn, idx) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => handleActionButton(btn)}
                      className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        idx === 0 || btn.style === 'primary'
                          ? 'bg-white text-black hover:bg-neutral-200'
                          : 'bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white'
                      }`}
                    >
                      <span>{btn.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  ))}
                  {showInvite && (
                    <button
                      type="button"
                      onClick={handleCopyInvite}
                      className="h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {inviteCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Copied Invite</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Invite</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        }

        // Centered Showcase (Yapper-inspired but ultra crisp) or Minimal
        return (
          <div className="flex flex-col items-center text-center">
            {showBanner && look.heroVariant !== 'minimal' && (
              <div className="w-full h-32 sm:h-44 rounded-xl overflow-hidden relative border border-white/10 bg-black/50">
                {server.bannerUrl ? (
                  <img
                    src={server.bannerUrl}
                    alt={`${server.name} banner`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={{
                      transform: `translate(${server.bannerCrop.x}%, ${server.bannerCrop.y}%) scale(${server.bannerCrop.scale})`,
                    }}
                  />
                ) : (
                  <div
                    className="w-full h-full"
                    style={{
                      background: `radial-gradient(circle at 50% 25%, ${hexToRgba(
                        look.accentColor || '#ffffff',
                        0.22,
                      )}, rgba(10,12,16,0.95) 75%)`,
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              </div>
            )}

            {showIcon && (
              <div
                className={`${
                  showBanner && look.heroVariant !== 'minimal' ? '-mt-10' : 'mt-1'
                } relative z-10 w-20 h-20 rounded-2xl overflow-hidden bg-[#101216] border-2 border-white/20 shadow-2xl flex items-center justify-center`}
              >
                {server.iconUrl ? (
                  <img
                    src={server.iconUrl}
                    alt={server.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    style={{
                      transform: `translate(${server.iconCrop.x}%, ${server.iconCrop.y}%) scale(${server.iconCrop.scale})`,
                    }}
                  />
                ) : (
                  <span className="text-2xl font-bold text-white">
                    {server.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
            )}

            <div className="mt-3 space-y-1 max-w-xl">
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <h1
                  className={`text-2xl sm:text-3xl font-bold tracking-tight text-white ${namePres.className}`}
                  style={{ fontFamily: 'var(--font-display)', ...namePres.style }}
                >
                  {server.name}
                </h1>
                {serverGuildTag && <GuildTagInline guildTag={serverGuildTag} compact />}
              </div>
              <p className="text-xs sm:text-sm text-white/65">{tagline}</p>

              {showStats && (
                <div className="flex items-center justify-center gap-3 text-xs text-white/55 tabular-nums pt-1 flex-wrap">
                  <span>{resolvedMembers.length} members</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {onlineMembers.length} online
                  </span>
                  {showBoostBadge && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-white/75">
                        <Zap className="w-3 h-3 text-amber-300" />
                        Boost {boostCount}/{MAX_SERVER_BOOSTS}
                      </span>
                    </>
                  )}
                </div>
              )}
            </div>

            {(buttons.length > 0 || showInvite) && (
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {buttons.map((btn, idx) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => handleActionButton(btn)}
                    className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      idx === 0 || btn.style === 'primary'
                        ? 'bg-white text-black hover:bg-neutral-200'
                        : 'bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white'
                    }`}
                  >
                    <span>{btn.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ))}
                {showInvite && (
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="h-9 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {inviteCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Copied Invite</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Invite People</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      }

      case 'custom-text':
        return renderRichBody(d.body || '', d.fontSize || 'md', align);

      case 'about':
        return (
          <div className="space-y-3">
            {renderRichBody(
              d.body && d.body.trim() ? d.body : server.description || 'Welcome to our community!',
              'md',
              align,
            )}
            {d.showCreatedInfo !== false && (
              <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-3 text-[11px] text-white/45 tabular-nums">
                <span>{visibleChannels.length} channels</span>
                <span aria-hidden="true">·</span>
                <span>{(server.roles || []).length} roles</span>
                <span aria-hidden="true">·</span>
                <span>{server.isPrivate ? 'Private server' : 'Public server'}</span>
              </div>
            )}
          </div>
        );

      case 'online-players': {
        const list = onlineMembers
          .filter((e) => (d.showBots === false ? !e.member.isBot : true))
          .filter((e) => (d.showIdleAndDnd === false ? e.status === 'online' : true))
          .slice(0, d.maxItems || 18);

        if (list.length === 0) {
          return (
            <p className="text-xs text-white/45">
              No players online right now. Be the first to say hello in chat!
            </p>
          );
        }

        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {list.map((entry) => (
              <LobbyMemberRow
                key={entry.member.id}
                entry={entry}
                onSelect={onSelectMember}
                compact={d.rosterLayout === 'compact'}
                showActivity={d.showActivity !== false}
              />
            ))}
          </div>
        );
      }

      case 'staff': {
        const list = staffMembers
          .filter((e) => (d.showOwner === false ? !e.isOwner : true))
          .slice(0, d.maxItems || 12);
        if (list.length === 0) {
          return <p className="text-xs text-white/45">No staff listed yet.</p>;
        }
        return (
          <div className="space-y-2">
            {list.map((entry) => (
              <LobbyMemberRow
                key={entry.member.id}
                entry={entry}
                onSelect={onSelectMember}
                isOwnerLabel
                compact={d.rosterLayout === 'compact'}
              />
            ))}
          </div>
        );
      }

      case 'role-roster': {
        const targetIds = Array.isArray(d.roleIds) ? d.roleIds : [];
        const targetRoles =
          targetIds.length > 0
            ? (server.roles || []).filter((r) => targetIds.includes(r.id))
            : (server.roles || []).slice(0, 3);

        if (targetRoles.length === 0) {
          return (
            <p className="text-xs text-white/45">
              No roles configured yet. Pick roles inside Lobby Studio.
            </p>
          );
        }

        return (
          <div className="space-y-3">
            {targetRoles.map((role) => {
              const entries = getEntriesForRole(role).filter((e) =>
                d.showOffline === false ? e.status !== 'offline' : true,
              );
              const rolePres = buildRoleNamePresentation(role);
              return (
                <div key={role.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {role.icon && role.icon !== 'none' && (
                        <RoleIconGlyph
                          icon={role.icon}
                          color={role.colorStart || '#ffffff'}
                          className="w-3.5 h-3.5 shrink-0"
                        />
                      )}
                      <span
                        className={`text-xs font-bold uppercase tracking-wider truncate ${rolePres.className}`}
                        style={rolePres.style}
                      >
                        {role.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-white/45 tabular-nums">
                      {entries.length}
                    </span>
                  </div>

                  {entries.length === 0 ? (
                    <p className="text-xs text-white/40">No members in this role.</p>
                  ) : d.rosterLayout === 'chips' ? (
                    <div className="flex flex-wrap gap-1.5">
                      {entries.map((entry) => {
                        const pet = getPetById(entry.member.petId);
                        return (
                          <button
                            key={entry.member.id}
                            type="button"
                            onClick={() => onSelectMember(entry.member.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white cursor-pointer transition-colors"
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                entry.status === 'online'
                                  ? 'bg-emerald-400'
                                  : entry.status === 'idle'
                                    ? 'bg-amber-400'
                                    : entry.status === 'dnd'
                                      ? 'bg-rose-400'
                                      : 'bg-zinc-500'
                              }`}
                            />
                            <span>{entry.member.displayName || entry.member.username}</span>
                            <PetInline pet={pet} size="xs" />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {entries.map((entry) => (
                        <LobbyMemberRow
                          key={entry.member.id}
                          entry={entry}
                          highlightRole={role}
                          onSelect={onSelectMember}
                          compact={d.rosterLayout === 'compact'}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'jump-in': {
        const pickedIds = Array.isArray(d.channelIds) ? d.channelIds : [];
        const channelsToShow =
          pickedIds.length > 0
            ? pickedIds
                .map((cid) => visibleChannels.find((c) => c.id === cid))
                .filter((c): c is ServerChannelItem => Boolean(c))
            : visibleChannels.slice(0, 6);

        if (channelsToShow.length === 0) {
          return <p className="text-xs text-white/45">No accessible channels yet.</p>;
        }

        const cols = d.columns || 2;
        const gridClass =
          cols === 3
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : cols === 1
              ? 'grid-cols-1'
              : 'grid-cols-1 sm:grid-cols-2';

        return (
          <div className={`grid ${gridClass} gap-2`}>
            {channelsToShow.map((ch) => {
              const titlePres = buildChannelTextPresentation(ch);
              const voiceCount =
                ch.kind === 'voice' ? (serverVoiceMap[ch.id] || []).length : 0;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChannel(ch.id)}
                  className="group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl bg-white/[0.035] hover:bg-white/[0.09] border border-white/[0.08] hover:border-white/25 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center text-white/75 group-hover:text-white shrink-0">
                      {getChannelGlyph(ch)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 min-w-0">
                        {ch.prefixSymbol && (
                          <span className="text-xs text-white/60 shrink-0">
                            {ch.prefixSymbol}
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold text-white truncate ${titlePres.className}`}
                          style={titlePres.style}
                        >
                          {ch.name}
                        </span>
                      </div>
                      {ch.kind === 'voice' ? (
                        <p className="text-[11px] text-white/45 tabular-nums">
                          {voiceCount > 0 ? `${voiceCount} in voice` : 'Voice room'}
                        </p>
                      ) : ch.topic ? (
                        <p className="text-[11px] text-white/45 truncate">{ch.topic}</p>
                      ) : null}
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-white/35 group-hover:text-white shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        );
      }

      case 'live-voice': {
        const voiceChannels = visibleChannels.filter((c) => c.kind === 'voice');
        const activeRooms = voiceChannels
          .map((ch) => ({ channel: ch, participants: serverVoiceMap[ch.id] || [] }))
          .filter((r) => r.participants.length > 0);

        if (activeRooms.length === 0) {
          return (
            <div className="space-y-2.5">
              <p className="text-xs text-white/50">
                Nobody is in voice right now. Jump into a voice room to start one.
              </p>
              {voiceChannels.slice(0, 3).map((vc) => (
                <button
                  key={vc.id}
                  type="button"
                  onClick={() => onSelectChannel(vc.id)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Volume2 className="w-3.5 h-3.5 text-white/60 shrink-0" />
                    <span className="truncate">{vc.name}</span>
                  </span>
                  <span className="text-[11px] text-white/45">Join</span>
                </button>
              ))}
            </div>
          );
        }

        return (
          <div className="space-y-2.5">
            {activeRooms.map(({ channel, participants }) => (
              <div
                key={channel.id}
                className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Radio className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="text-xs font-semibold text-white truncate">
                      {channel.name}
                    </span>
                    <span className="text-[11px] font-mono text-white/45 tabular-nums">
                      ({participants.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectChannel(channel.id)}
                    className="h-7 px-2.5 rounded-md bg-white text-black hover:bg-neutral-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Join
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {participants.map((p) => {
                    const entry = memberEntryById.get(p.userId);
                    const label =
                      entry?.member.displayName ||
                      entry?.member.username ||
                      'User';
                    return (
                      <button
                        key={p.userId}
                        type="button"
                        onClick={() => onSelectMember(p.userId)}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-black/35 border border-white/10 text-[11px] text-white/85 hover:text-white cursor-pointer"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        <span className="truncate max-w-[120px]">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'faq': {
        const faqItems = Array.isArray(d.faqItems) ? d.faqItems : [];
        if (faqItems.length === 0) {
          return <p className="text-xs text-white/45">No FAQ items added yet.</p>;
        }
        return (
          <div className="divide-y divide-white/[0.08] rounded-xl border border-white/[0.08] bg-black/20 overflow-hidden">
            {faqItems.map((item, idx) => {
              const isOpen = openFaqIds[item.id] ?? idx === 0;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenFaqIds((prev) => ({ ...prev, [item.id]: !isOpen }))
                    }
                    className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <span className="text-xs sm:text-[13px] font-semibold text-white">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-white/50 shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-3.5 pb-3 text-xs text-white/65 leading-relaxed">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'leaderboard': {
        const metric = d.metric === 'stars' ? 'stars' : 'xp';
        const limit = Math.max(3, Math.min(15, d.limit || 8));
        const ranked = resolvedMembers
          .filter((e) => (d.hideBots !== false ? !e.member.isBot : true))
          .sort((a, b) => {
            const va =
              metric === 'stars' ? a.member.stars ?? 0 : a.member.xp ?? 0;
            const vb =
              metric === 'stars' ? b.member.stars ?? 0 : b.member.xp ?? 0;
            return vb - va;
          })
          .slice(0, limit);

        if (ranked.length === 0) {
          return <p className="text-xs text-white/45">No leaderboard data yet.</p>;
        }

        return (
          <div className="space-y-1.5">
            {ranked.map((entry, idx) => {
              const val =
                metric === 'stars'
                  ? `${(entry.member.stars ?? 0).toLocaleString()} Stars`
                  : `LV ${computeLevelProgress(entry.member.xp).level}`;
              const pet = getPetById(entry.member.petId);
              return (
                <button
                  key={entry.member.id}
                  type="button"
                  onClick={() => onSelectMember(entry.member.id)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.07] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-5 text-center text-xs font-mono font-bold tabular-nums ${
                        idx === 0
                          ? 'text-amber-300'
                          : idx === 1
                            ? 'text-zinc-300'
                            : idx === 2
                              ? 'text-amber-600'
                              : 'text-white/45'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <AvatarMedia
                      avatarUrl={entry.member.avatarUrl}
                      avatarColor={entry.member.avatarColor}
                      avatarCrop={entry.member.avatarCrop}
                      sizeClass="w-6 h-6"
                      logoClass="w-3.5 h-3.5"
                    />
                    <span className="text-xs font-semibold text-white truncate">
                      {entry.member.displayName || entry.member.username}
                    </span>
                    <PetInline pet={pet} size="xs" />
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-white/75 tabular-nums shrink-0">
                    {val}
                  </span>
                </button>
              );
            })}
          </div>
        );
      }

      case 'countdown':
        return (
          <CountdownWidgetBody
            eventTitle={d.eventTitle || 'Upcoming Event'}
            targetIso={d.targetIso || ''}
            ctaLabel={d.ctaLabel}
            ctaChannelId={d.ctaChannelId}
            onSelectChannel={onSelectChannel}
          />
        );

      case 'media': {
        const mediaUrl = d.mediaUrl;
        if (!mediaUrl) {
          return (
            <div className="h-32 rounded-lg border border-dashed border-white/15 bg-black/30 flex items-center justify-center text-xs text-white/40">
              Add an image or GIF URL in Lobby Studio
            </div>
          );
        }
        const content = (
          <div className="space-y-2">
            <div className="w-full overflow-hidden rounded-lg border border-white/10 bg-black/40 max-h-72 flex items-center justify-center">
              <img
                src={mediaUrl}
                alt={d.caption || block.title || 'Lobby showcase'}
                referrerPolicy="no-referrer"
                className={`w-full h-full max-h-72 ${
                  d.fit === 'contain' ? 'object-contain' : 'object-cover'
                }`}
              />
            </div>
            {d.caption && (
              <p className="text-xs text-white/65">{d.caption}</p>
            )}
          </div>
        );
        if (d.linkChannelId) {
          return (
            <button
              type="button"
              onClick={() => onSelectChannel(d.linkChannelId!)}
              className="w-full text-left cursor-pointer hover:opacity-95 transition-opacity"
            >
              {content}
            </button>
          );
        }
        return content;
      }

      case 'rules': {
        const rules = Array.isArray(d.ruleItems) ? d.ruleItems : [];
        if (rules.length === 0) {
          return <p className="text-xs text-white/45">No rules added yet.</p>;
        }
        return (
          <div className="space-y-2.5">
            <ol className="space-y-2">
              {rules.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-xs sm:text-[13px] text-white/80 leading-relaxed"
                >
                  <span className="w-5 h-5 rounded-md bg-white/[0.08] border border-white/12 text-[11px] font-mono font-semibold text-white/85 flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                    {idx + 1}
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            {d.requireAck && (
              <button
                type="button"
                onClick={() => {
                  const next = !rulesAcked;
                  setRulesAcked(next);
                  try {
                    window.localStorage.setItem(
                      `talky_lobby_rules_${server.id}`,
                      next ? '1' : '0',
                    );
                  } catch {
                    // ignore
                  }
                }}
                className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  rulesAcked
                    ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-200'
                    : 'bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white'
                }`}
              >
                <Check className="w-3.5 h-3.5" />
                <span>{rulesAcked ? 'Rules Acknowledged' : 'I agree to these rules'}</span>
              </button>
            )}
          </div>
        );
      }

      case 'quick-links': {
        const buttons = Array.isArray(d.buttons) ? d.buttons : [];
        if (buttons.length === 0) {
          return <p className="text-xs text-white/45">Add quick links in Lobby Studio.</p>;
        }
        return (
          <div className="flex flex-wrap gap-2">
            {buttons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => handleActionButton(btn)}
                className={`h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  btn.style === 'primary'
                    ? 'bg-white text-black hover:bg-neutral-200'
                    : 'bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-white'
                }`}
              >
                <span>{btn.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        );
      }

      default:
        return null;
    }
  }

  const backdropStyle = useMemo<CSSProperties>(() => {
    if (look.backdropMode === 'custom') {
      return { backgroundColor: look.customBgColor || '#07080b' };
    }
    if (look.backdropMode === 'obsidian') {
      return { backgroundColor: '#050608' };
    }
    if (look.backdropMode === 'mesh') {
      return {
        background: `radial-gradient(circle at 18% 12%, ${hexToRgba(
          look.accentColor || '#ffffff',
          0.16,
        )}, transparent 45%), radial-gradient(circle at 85% 24%, rgba(56,189,248,0.09), transparent 45%), #07080b`,
      };
    }
    if (look.backdropMode === 'theme') {
      return { backgroundColor: server.theme?.chatColor || '#08090c' };
    }
    // banner-blur
    return { backgroundColor: '#07080b' };
  }, [look, server.theme?.chatColor]);

  const orderedBlocks = useMemo(
    () =>
      [...blocks]
        .filter((b) => {
          if (b.type === 'live-voice' && b.data?.hideWhenEmpty) {
            const hasActive = visibleChannels.some(
              (c) => c.kind === 'voice' && (serverVoiceMap[c.id] || []).length > 0,
            );
            if (!hasActive) return false;
          }
          return true;
        })
        .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x)),
    [blocks, visibleChannels, serverVoiceMap],
  );

  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden" style={backdropStyle}>
      {/* Banner atmospheric blur or custom background image */}
      {look.backdropMode === 'banner-blur' && server.bannerUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden opacity-25"
        >
          <img
            src={server.bannerUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover blur-3xl scale-125"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-[#07080b]/75 to-[#07080b]" />
        </div>
      )}

      {look.backdropMode === 'custom' && look.customBgUrl && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src={look.customBgUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            style={{ opacity: look.customBgOpacity ?? 0.35 }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/55 to-black/80" />
        </div>
      )}

      {look.showGridPattern && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.4) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.4) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
      )}

      {/* Top Lobby Header Bar */}
      <header className="relative z-10 h-12 px-4 discord-glass-header border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          {onOpenMobileNav && !isPreview && (
            <button
              type="button"
              onClick={onOpenMobileNav}
              aria-label="Open server channels"
              className="md:hidden w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          )}
          <Home className="w-4 h-4 text-white/70 shrink-0" />
          <span className="text-sm font-semibold text-white truncate">
            {lobby.buttonLabel || 'Lobby'}
          </span>
          <span className="hidden sm:inline text-xs text-white/40 truncate">
            {server.name} · {onlineMembers.length} online
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!isPreview && canCustomize && onOpenLobbySettings && (
            <button
              type="button"
              onClick={onOpenLobbySettings}
              className="h-8 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Customize Lobby</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Scrollable Bento Grid */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className={`mx-auto ${maxWidthClass} pb-12`}>
          {orderedBlocks.length === 0 ? (
            <div className="rounded-2xl border border-white/12 bg-white/[0.03] py-16 px-6 text-center space-y-3">
              <Home className="w-7 h-7 text-white/40 mx-auto" />
              <p className="text-sm font-semibold text-white">This Lobby has no widgets yet</p>
              <p className="text-xs text-white/50 max-w-sm mx-auto">
                Open Server Settings → Lobby to drag and drop hero banners, live rosters, custom variable blocks, and channel links.
              </p>
            </div>
          ) : (
            <div
              className="grid gap-3.5 sm:gap-4"
              style={{
                gridTemplateColumns: isDesktopGrid
                  ? `repeat(${LOBBY_CANVAS_COLS}, minmax(0, 1fr))`
                  : 'minmax(0, 1fr)',
                gridAutoRows: isDesktopGrid ? 'minmax(44px, auto)' : 'auto',
              }}
            >
              {orderedBlocks.map((block) => {
                const surfaceClass = getCardSurfaceClass(look.cardStyle, block.surfaceOverride);
                const gridStyle: CSSProperties | undefined = isDesktopGrid
                  ? {
                      gridColumn: `${block.x + 1} / span ${block.w}`,
                      gridRow: `${block.y + 1} / span ${block.h}`,
                      ...(block.accentOverride
                        ? { borderColor: hexToRgba(block.accentOverride, 0.4) }
                        : {}),
                    }
                  : block.accentOverride
                    ? { borderColor: hexToRgba(block.accentOverride, 0.4) }
                    : undefined;

                const showCardHeader =
                  block.type !== 'hero' && Boolean(block.title?.trim());

                return (
                  <section
                    key={block.id}
                    style={gridStyle}
                    className={`${surfaceClass} ${radiusClass} p-4 sm:p-5 flex flex-col min-w-0`}
                  >
                    {showCardHeader && (
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          {block.type === 'staff' && (
                            <Shield className="w-3.5 h-3.5 text-white/60 shrink-0" />
                          )}
                          {block.type === 'online-players' && (
                            <Users className="w-3.5 h-3.5 text-emerald-300/80 shrink-0" />
                          )}
                          {block.type === 'faq' && (
                            <HelpCircle className="w-3.5 h-3.5 text-white/60 shrink-0" />
                          )}
                          {block.type === 'leaderboard' && (
                            <Award className="w-3.5 h-3.5 text-amber-300/85 shrink-0" />
                          )}
                          <h2 className="text-[11px] font-bold uppercase tracking-wider text-white/75 truncate">
                            {block.title}
                          </h2>
                        </div>
                        {block.subtitle && (
                          <span className="text-[11px] text-white/45 truncate">
                            {block.subtitle}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex-1 min-h-0">{renderBlockContent(block)}</div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
