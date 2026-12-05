import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  Ban,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Disc3,
  ExternalLink,
  Eye,
  FileText,
  Gamepad2,
  Github,
  Globe,
  Headphones,
  Images,
  Instagram,
  Link2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  Shield,
  ShieldOff,
  Trash2,
  Tv,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import {
  extractSpotifyEmbedsFromBio,
  type ProfileLinkPlatform,
} from '../lib/profileExtras';
import {
  createDefaultCustomLayout,
  normalizeCustomProfileLayout,
  normalizeProfileLayoutMode,
  sortBlocksReadingOrder,
  type CustomProfileBlock,
  type CustomProfileLayout,
  type ProfileLayoutMode,
} from '../lib/profileLayout';
import type { UserProfile } from '../lib/storage';
import { computeLevelProgress } from '../lib/xp';
import { LevelBadgeInline } from './BadgeStrip';
import {
  buildRoleNamePresentation,
  type ServerRole,
} from '../lib/roles';
import { hexToRgba } from '../lib/serverStyles';
import { buildUserNamePresentation } from '../lib/userStyles';
import { getProfileEffectById } from '../lib/profileEffects';
import { getPetById } from '../lib/pets';
import { getAvatarDecorationById, getProfileFrameById } from '../lib/vitroCatalog';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import {
  getCachedGlobalRanks,
  getUserGlobalRank,
  type GlobalRank,
} from '../lib/ranks';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { PresenceDot, RoleIconGlyph, STATUS_LABELS } from './StatusIndicator';
import {
  BotBadgeInline,
  GuildTagInline,
  PetInline,
  RankBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { EffectiveStatus, PresenceActivity } from '../lib/servers';
import { TwemojiText } from './Twemoji';
import { Tooltip } from './Tooltip';

export interface ProfileSocialActions {
  areFriends: boolean;
  incomingRequest: boolean;
  outgoingRequest: boolean;
  isBlocked: boolean;
  isBlockedByTarget: boolean;
  dmAllowed: boolean;
  dmReason?: string;
  friendAllowed: boolean;
  friendReason?: string;
  mutualServerNames?: string[];
  busyAction?: string | null;
  actionError?: string;
  onMessage?: () => void;
  onAddFriend?: () => void;
  onAcceptFriend?: () => void;
  onDeclineFriend?: () => void;
  onCancelFriend?: () => void;
  onRemoveFriend?: () => void;
  onBlock?: () => void;
  onUnblock?: () => void;
}

interface ProfileCardProps {
  profile: UserProfile;
  layout?: 'compact' | 'full';
  layoutModeOverride?: ProfileLayoutMode;
  customLayoutOverride?: CustomProfileLayout | null;
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  effectiveStatus?: EffectiveStatus;
  customStatusText?: string;
  customStatusEmoji?: string | null;
  activity?: PresenceActivity | null;
  onClose?: () => void;
  closeLabel?: string;
  effectIdOverride?: string | null;
  decorationIdOverride?: string | null;
  frameIdOverride?: string | null;
  petIdOverride?: string | null;
  interactiveMedia?: boolean;
  onClickBanner?: () => void;
  onClickAvatar?: () => void;
  onClickProfileBg?: () => void;
  serverRoles?: ServerRole[];
  memberRoleIds?: string[];
  canManageRoles?: boolean;
  canToggleRole?: (role: ServerRole) => boolean;
  onToggleRole?: (roleId: string) => void;
  socialActions?: ProfileSocialActions;
  footerContent?: ReactNode;
  belowCenterContent?: ReactNode;
  disableMusicAutoplay?: boolean;
  profileViewsCount?: number;
  isOwnProfile?: boolean;
  onEditProfile?: (
    subTab?:
      | 'identity'
      | 'appearance'
      | 'links-widgets'
      | 'gallery'
      | 'status-badges'
      | 'layout',
  ) => void;
  onSwitchAccount?: () => void;
  adminDeleteAction?: {
    label?: string;
    busy?: boolean;
    onDelete: () => void;
  };
}

function formatMusicTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count < 0) return '0';
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return count.toLocaleString();
}

function getCleanLinkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\//, '').split('/')[0] || url;
  }
}

function renderPlatformIcon(platform: ProfileLinkPlatform) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (platform) {
    case 'spotify':
      return <Music2 className={`${cls} text-[#1DB954]`} />;
    case 'youtube':
      return <Youtube className={`${cls} text-rose-400`} />;
    case 'twitch':
      return <Tv className={`${cls} text-violet-400`} />;
    case 'github':
      return <Github className={`${cls} text-white/90`} />;
    case 'instagram':
      return <Instagram className={`${cls} text-pink-400`} />;
    case 'soundcloud':
      return <Headphones className={`${cls} text-orange-400`} />;
    case 'steam':
      return <Gamepad2 className={`${cls} text-sky-400`} />;
    case 'discord':
      return <MessageSquare className={`${cls} text-indigo-400`} />;
    case 'tiktok':
      return <Disc3 className={`${cls} text-cyan-300`} />;
    case 'twitter':
      return <Link2 className={`${cls} text-sky-300`} />;
    case 'website':
      return <Globe className={`${cls} text-white/80`} />;
    default:
      return <Link2 className={`${cls} text-white/80`} />;
  }
}

export function ProfileCard({
  profile,
  layout = 'compact',
  layoutModeOverride,
  customLayoutOverride,
  globalBadges = [],
  globalRanks,
  guildTag,
  effectiveStatus,
  customStatusText,
  customStatusEmoji,
  activity,
  onClose,
  closeLabel = 'Close profile',
  effectIdOverride,
  decorationIdOverride,
  frameIdOverride,
  petIdOverride,
  interactiveMedia = false,
  onClickBanner,
  onClickAvatar,
  onClickProfileBg,
  serverRoles,
  memberRoleIds,
  canManageRoles = false,
  canToggleRole,
  onToggleRole,
  socialActions,
  footerContent,
  belowCenterContent,
  disableMusicAutoplay = false,
  profileViewsCount,
  isOwnProfile = false,
  onEditProfile,
  onSwitchAccount,
  adminDeleteAction,
}: ProfileCardProps) {
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [measuredWidth, setMeasuredWidth] = useState(292);
  const [roleMenuPosition, setRoleMenuPosition] = useState<{
    left: number;
    width: number;
    top?: number;
    bottom?: number;
    maxListHeight: number;
  } | null>(null);
  const roleDropdownRef = useRef<HTMLDivElement>(null);
  const roleTriggerRef = useRef<HTMLButtonElement>(null);
  const roleMenuRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const musicAudioRef = useRef<HTMLAudioElement>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicTime, setMusicTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [allLinksModalOpen, setAllLinksModalOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const profileGallery = profile.profileGallery ?? [];

  const { cleanText: bioText, embeds: bioSpotifyEmbeds } = useMemo(
    () => extractSpotifyEmbedsFromBio(profile.aboutMe, 2),
    [profile.aboutMe],
  );

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const syncWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setMeasuredWidth(w);
    };
    syncWidth();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setRoleDropdownOpen(false);
    setRoleSearch('');
    setLightboxIndex(null);
    setAllLinksModalOpen(false);
    setMoreMenuOpen(false);
    setCopiedHandle(false);
    setCopiedId(false);
  }, [profile.id]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [moreMenuOpen]);

  function handleCopyHandle() {
    const clean = String(profile.username ?? '').trim().replace(/^@+/, '') || 'user';
    navigator.clipboard?.writeText(`@${clean}`).catch(() => {});
    setCopiedHandle(true);
    window.setTimeout(() => setCopiedHandle(false), 1600);
  }

  function handleCopyUserId() {
    navigator.clipboard?.writeText(profile.id).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1600);
  }

  useEffect(() => {
    if (lightboxIndex === null || profileGallery.length === 0) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxIndex(null);
      } else if (e.key === 'ArrowLeft') {
        e.stopPropagation();
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + profileGallery.length) % profileGallery.length,
        );
      } else if (e.key === 'ArrowRight') {
        e.stopPropagation();
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % profileGallery.length,
        );
      }
    }
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [lightboxIndex, profileGallery.length]);

  useEffect(() => {
    const audio = musicAudioRef.current;
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, profile.profileMusicVolume ?? 0.6));
    audio.muted = musicMuted;
  }, [profile.profileMusicVolume, musicMuted, profile.profileMusicUrl]);

  useEffect(() => {
    const audio = musicAudioRef.current;
    setMusicPlaying(false);
    setMusicTime(0);
    setMusicDuration(0);
    if (!audio || !profile.profileMusicUrl) return;

    audio.currentTime = 0;
    audio.volume = Math.max(0, Math.min(1, profile.profileMusicVolume ?? 0.6));
    audio.muted = musicMuted;

    if (profile.profileMusicAutoplay && !disableMusicAutoplay) {
      audio
        .play()
        .then(() => setMusicPlaying(true))
        .catch(() => setMusicPlaying(false));
    }

    return () => {
      audio.pause();
    };
  }, [
    profile.id,
    profile.profileMusicUrl,
    profile.profileMusicAutoplay,
    disableMusicAutoplay,
  ]);

  function toggleProfileMusic() {
    const audio = musicAudioRef.current;
    if (!audio || !profile.profileMusicUrl) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setMusicPlaying(true))
        .catch(() => setMusicPlaying(false));
    } else {
      audio.pause();
      setMusicPlaying(false);
    }
  }

  const updateRoleMenuPosition = useCallback(() => {
    const btn = roleTriggerRef.current;
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const menuWidth = Math.min(240, Math.max(188, vw - 16));
    const left = Math.max(8, Math.min(rect.right - menuWidth, vw - menuWidth - 8));
    const spaceBelow = vh - rect.bottom - 10;
    const spaceAbove = rect.top - 10;
    const openBelow = spaceBelow >= 170 || spaceBelow >= spaceAbove;
    const availableHeight = openBelow ? spaceBelow : spaceAbove;
    const maxListHeight = Math.max(100, Math.min(208, availableHeight - 56));

    if (openBelow) {
      setRoleMenuPosition({
        left,
        width: menuWidth,
        top: Math.max(8, rect.bottom + 6),
        maxListHeight,
      });
    } else {
      setRoleMenuPosition({
        left,
        width: menuWidth,
        bottom: Math.max(8, vh - rect.top + 6),
        maxListHeight,
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!roleDropdownOpen) {
      setRoleMenuPosition(null);
      return;
    }
    updateRoleMenuPosition();
    const handleReposition = () => updateRoleMenuPosition();
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [roleDropdownOpen, updateRoleMenuPosition]);

  useEffect(() => {
    if (!roleDropdownOpen) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node | null;
      if (!target) return;
      const inTrigger = roleDropdownRef.current?.contains(target) ?? false;
      const inMenu = roleMenuRef.current?.contains(target) ?? false;
      if (!inTrigger && !inMenu) {
        setRoleDropdownOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setRoleDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc, true);
    };
  }, [roleDropdownOpen]);

  const equippedBadges = getUserEquippedBadges(globalBadges, profile);
  const resolvedRank = getUserGlobalRank(
    profile,
    globalRanks ?? getCachedGlobalRanks(),
  );
  const activeEffectId =
    effectIdOverride !== undefined ? effectIdOverride : profile.profileEffectId;
  const activeEffect = getProfileEffectById(activeEffectId);

  const activeDecorationId =
    decorationIdOverride !== undefined ? decorationIdOverride : profile.avatarDecorationId;
  const activeDecoration = getAvatarDecorationById(activeDecorationId);
  const decorationAsset = activeDecoration?.items?.[0]?.asset ?? null;

  const activeFrameId =
    frameIdOverride !== undefined ? frameIdOverride : profile.profileFrameId;
  const activeFrame = getProfileFrameById(activeFrameId);

  const activePetId =
    petIdOverride !== undefined ? petIdOverride : profile.petId;
  const activePet = getPetById(activePetId);

  const frameItem = activeFrame?.items?.[0];
  const isChristmasFrame = Boolean(activeFrame?.sku_id.startsWith('christmas_'));
  const targetWidth = measuredWidth;
  const frameScale = frameItem ? targetWidth / (frameItem.inner_width || 1200) : 1;
  const extraTop = isChristmasFrame
    ? 14
    : frameItem
      ? Math.ceil((frameItem.overflow_top ?? 0) * frameScale)
      : 0;
  const extraBottom = isChristmasFrame
    ? 10
    : frameItem
      ? Math.ceil((frameItem.overflow_bottom ?? 0) * frameScale)
      : 0;
  const extraHorizontal = isChristmasFrame
    ? 12
    : frameItem
      ? Math.ceil((frameItem.overflow_horizontal ?? 0) * frameScale)
      : 0;

  const assignedRoles =
    serverRoles && memberRoleIds
      ? serverRoles
          .filter((r) => memberRoleIds.includes(r.id))
          .sort((a, b) => a.position - b.position)
      : [];

  const assignableRoles =
    serverRoles && canManageRoles && onToggleRole
      ? serverRoles
          .filter((r) => (canToggleRole ? canToggleRole(r) : true))
          .sort((a, b) => a.position - b.position)
      : [];

  const filteredAssignableRoles = roleSearch.trim()
    ? assignableRoles.filter((r) =>
        r.name.toLowerCase().includes(roleSearch.trim().toLowerCase()),
      )
    : assignableRoles;

  const profileTheme = profile.profileTheme ?? null;
  const namePres = buildUserNamePresentation(profile.nameStyle);

  const themedOuterStyle = profileTheme
    ? {
        background: `linear-gradient(180deg, ${hexToRgba(profileTheme.primaryColor, 0.96)} 0%, ${hexToRgba(profileTheme.accentColor, 0.94)} 100%)`,
        borderColor: hexToRgba(profileTheme.accentColor, 0.55),
      }
    : undefined;

  const themedInnerStyle = profileTheme
    ? {
        background: profile.profileBgUrl
          ? 'rgba(8, 8, 8, 0.72)'
          : 'linear-gradient(180deg, rgba(10, 10, 10, 0.62) 0%, rgba(8, 8, 8, 0.76) 100%)',
        borderColor: hexToRgba(profileTheme.accentColor, 0.3),
      }
    : undefined;

  const resolvedStatus: EffectiveStatus =
    effectiveStatus ??
    (profile.status === 'invisible' ? 'offline' : profile.status ?? 'online');
  const resolvedCustomText = (
    customStatusText !== undefined ? customStatusText : profile.customStatusText ?? ''
  ).trim();
  const resolvedCustomEmoji =
    customStatusEmoji !== undefined
      ? customStatusEmoji
      : profile.customStatusEmoji ?? null;
  const avatarRingColor = profileTheme?.primaryColor || '#0d0d0d';

  const isFull = layout === 'full';
  const effectiveProfileLayout = normalizeProfileLayoutMode(
    layoutModeOverride !== undefined ? layoutModeOverride : profile.profileLayoutMode,
  );
  const effectiveCustomLayout = useMemo(() => {
    const raw =
      customLayoutOverride !== undefined
        ? customLayoutOverride
        : profile.customProfileLayout;
    return normalizeCustomProfileLayout(raw) ?? createDefaultCustomLayout();
  }, [customLayoutOverride, profile.customProfileLayout]);
  const profileLinks = profile.profileLinks ?? [];
  const visibleWidgets = useMemo(
    () => (profile.profileWidgets ?? []).filter((w) => w.visible !== false),
    [profile.profileWidgets],
  );
  const hasLeftLinks = isFull && profileLinks.length > 0;
  const hasRightWidgets = isFull && visibleWidgets.length > 0;

  const renderWidgetItem = (widget: NonNullable<UserProfile['profileWidgets']>[number]) => {
    const accent = widget.accentColor || '#ffffff';
    return (
      <div
        key={widget.id}
        className="rounded-lg bg-black/40 border border-white/10 px-2.5 py-2 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="text-[10px] font-bold uppercase tracking-wider truncate"
            style={{ color: accent }}
          >
            {widget.title}
          </span>
        </div>

        {widget.type === 'note' && (
          <p className="text-[11px] text-white/85 whitespace-pre-wrap break-words leading-snug">
            {widget.content?.trim() || 'Empty note widget'}
          </p>
        )}

        {widget.type === 'favorites' && (
          <div className="flex flex-wrap gap-1">
            {(widget.tags ?? []).length > 0 ? (
              widget.tags!.map((tag, idx) => (
                <span
                  key={`${widget.id}_t_${idx}`}
                  className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/12 text-[10px] font-medium text-white/90"
                >
                  {tag}
                </span>
              ))
            ) : (
              <span className="text-[11px] text-white/40 italic">
                No items added yet
              </span>
            )}
          </div>
        )}

        {widget.type === 'stats' && (
          <div className="space-y-1">
            {(widget.rows ?? []).length > 0 ? (
              widget.rows!.map((row, idx) => (
                <div
                  key={`${widget.id}_r_${idx}`}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="text-white/55 truncate">{row.label}</span>
                  <span className="font-semibold text-white/90 truncate">{row.value}</span>
                </div>
              ))
            ) : (
              <span className="text-[11px] text-white/40 italic">
                No rows configured
              </span>
            )}
          </div>
        )}

        {widget.type === 'progress' && (() => {
          const maxVal = Math.max(1, Number(widget.progressMax) || 100);
          const currVal = Math.max(
            0,
            Math.min(maxVal, Number(widget.progressCurrent) || 0),
          );
          const pct = Math.round((currVal / maxVal) * 100);
          return (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-white/80 truncate">
                  {widget.progressLabel || 'Progress'}
                </span>
                <span className="text-white/60 tabular-nums shrink-0">
                  {currVal}/{maxVal} ({pct}%)
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: accent,
                  }}
                />
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  const cleanUsername =
    String(profile.username ?? '').trim().replace(/^@+/, '') || 'user';
  const cleanDisplayName =
    String(profile.displayName ?? '').trim() || cleanUsername;
  const cleanPronouns = String(profile.pronouns ?? '').trim();
  const memberSinceLabel = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Talky v3';

  const bentoTileClass = `rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
    profileTheme
      ? 'bg-black/45 border-white/15'
      : profile.profileBgUrl
        ? 'bg-black/62 backdrop-blur-md border-white/15'
        : 'bg-[#1a1a22]/90 border-white/[0.08]'
  }`;

  const renderRolePickerPortal = () =>
    roleDropdownOpen &&
    roleMenuPosition &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        ref={roleMenuRef}
        role="menu"
        data-profile-role-menu="true"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${roleMenuPosition.left}px`,
          width: `${roleMenuPosition.width}px`,
          ...(roleMenuPosition.top !== undefined
            ? { top: `${roleMenuPosition.top}px` }
            : { bottom: `${roleMenuPosition.bottom ?? 8}px` }),
        }}
        className="fixed z-[130] discord-glass-popover rounded-xl p-1.5 space-y-1 shadow-2xl"
      >
        {assignableRoles.length > 5 && (
          <input
            type="text"
            value={roleSearch}
            onChange={(e) => setRoleSearch(e.target.value)}
            placeholder="Search roles..."
            autoFocus
            className="w-full h-7 px-2 rounded-md discord-glass-input border text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
          />
        )}
        <div
          style={{ maxHeight: `${roleMenuPosition.maxListHeight}px` }}
          className="overflow-y-auto space-y-0.5 pr-0.5"
        >
          {filteredAssignableRoles.length === 0 ? (
            <p className="px-2 py-2 text-[11px] text-white/45 text-center">
              No matching roles
            </p>
          ) : (
            filteredAssignableRoles.map((role) => {
              const has = memberRoleIds?.includes(role.id) ?? false;
              const pres = buildRoleNamePresentation(role);
              return (
                <button
                  key={role.id}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={has}
                  onClick={() => onToggleRole?.(role.id)}
                  className={`w-full px-2 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    has
                      ? 'bg-white/[0.11] hover:bg-white/[0.16]'
                      : 'hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                      style={{ backgroundColor: role.colorStart }}
                    />
                    <RoleIconGlyph
                      icon={role.icon}
                      color={role.colorStart}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span
                      className={`truncate ${pres.className}`}
                      style={pres.style}
                    >
                      {role.name}
                    </span>
                  </div>
                  <span
                    className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                      has
                        ? 'bg-white border-white text-black'
                        : 'border-white/25 bg-black/40 text-transparent'
                    }`}
                  >
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>,
      document.body,
    );

  const renderGalleryLightbox = () =>
    lightboxIndex !== null &&
    profileGallery[lightboxIndex] &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Profile gallery viewer"
        onClick={(e) => {
          e.stopPropagation();
          setLightboxIndex(null);
        }}
        className="fixed inset-0 z-[140] bg-black/90 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl flex items-center justify-between gap-3 text-white"
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">
              {cleanDisplayName} · Gallery
            </p>
            <p className="text-xs text-white/55 tabular-nums">
              {lightboxIndex + 1} / {profileGallery.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close gallery"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="relative flex-1 w-full max-w-4xl min-h-0 flex items-center justify-center my-3"
        >
          {profileGallery.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + profileGallery.length) % profileGallery.length,
                )
              }
              aria-label="Previous image"
              className="absolute left-1 sm:left-2 z-10 w-10 h-10 rounded-full bg-black/70 hover:bg-black border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          <img
            src={profileGallery[lightboxIndex].url}
            alt={
              profileGallery[lightboxIndex].caption ||
              `Gallery photo ${lightboxIndex + 1}`
            }
            referrerPolicy="no-referrer"
            className="max-w-full max-h-full rounded-xl object-contain border border-white/10 shadow-2xl"
          />

          {profileGallery.length > 1 && (
            <button
              type="button"
              onClick={() =>
                setLightboxIndex((lightboxIndex + 1) % profileGallery.length)
              }
              aria-label="Next image"
              className="absolute right-1 sm:right-2 z-10 w-10 h-10 rounded-full bg-black/70 hover:bg-black border border-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-4xl flex flex-col items-center gap-3"
        >
          {profileGallery[lightboxIndex].caption && (
            <p className="text-sm text-white/85 text-center max-w-xl">
              {profileGallery[lightboxIndex].caption}
            </p>
          )}
          {profileGallery.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-1">
              {profileGallery.map((thumb, tIdx) => (
                <button
                  key={thumb.id}
                  type="button"
                  onClick={() => setLightboxIndex(tIdx)}
                  aria-label={`View image ${tIdx + 1}`}
                  className={`w-12 h-12 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                    tIdx === lightboxIndex
                      ? 'border-white scale-105'
                      : 'border-white/20 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img
                    src={thumb.url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>,
      document.body,
    );

  const renderAllLinksModal = () =>
    allLinksModalOpen &&
    typeof document !== 'undefined' &&
    createPortal(
      <div
        onClick={() => setAllLinksModalOpen(false)}
        role="dialog"
        aria-modal="true"
        aria-label="Profile Links"
        className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="discord-glass-popover w-full max-w-[380px] rounded-2xl p-4 space-y-3 shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-white/70" />
              <h3 className="text-sm font-bold text-white">
                {cleanDisplayName}&apos;s Links
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setAllLinksModalOpen(false)}
              aria-label="Close links"
              className="w-7 h-7 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-0.5">
            {profileLinks.map((lnk) => (
              <a
                key={lnk.id}
                href={lnk.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 hover:border-white/25 transition-colors group"
              >
                <span className="w-8 h-8 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                  {renderPlatformIcon(lnk.platform)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {lnk.label}
                  </p>
                  <p className="text-[11px] text-white/45 truncate">
                    {getCleanLinkHost(lnk.url)}
                  </p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white/80 shrink-0" />
              </a>
            ))}
          </div>
        </div>
      </div>,
      document.body,
    );

  // Quick action cluster shared across Discord and Custom profile modes
  const renderQuickActionCluster = (compactSize = false) => (
    <div className="flex items-center gap-1.5 shrink-0 relative" ref={moreMenuRef}>
      {socialActions ? (
        <>
          {socialActions.onMessage && (
            <button
              type="button"
              disabled={Boolean(socialActions.busyAction)}
              onClick={socialActions.onMessage}
              title={
                socialActions.dmAllowed
                  ? 'Send Direct Message'
                  : socialActions.dmReason || 'Direct messages restricted'
              }
              aria-label="Send Direct Message"
              className={`${compactSize ? 'h-7 px-2.5 text-[11px]' : 'w-8 h-8'} rounded-lg border flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                socialActions.dmAllowed
                  ? 'bg-white/[0.1] hover:bg-white text-white hover:text-black border-white/15'
                  : 'bg-white/[0.04] text-white/45 border-white/10'
              }`}
            >
              {socialActions.dmAllowed ? (
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              )}
              {compactSize && <span className="font-semibold">Message</span>}
            </button>
          )}

          {socialActions.isBlocked ? (
            socialActions.onUnblock && (
              <button
                type="button"
                disabled={Boolean(socialActions.busyAction)}
                onClick={socialActions.onUnblock}
                title="Unblock User"
                aria-label="Unblock User"
                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-emerald-500/20 border border-white/15 hover:border-emerald-400/40 text-white hover:text-emerald-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <ShieldOff className="w-3.5 h-3.5" />
              </button>
            )
          ) : socialActions.areFriends ? (
            socialActions.onRemoveFriend && (
              <button
                type="button"
                disabled={Boolean(socialActions.busyAction)}
                onClick={socialActions.onRemoveFriend}
                title="Friends (click to remove)"
                aria-label="Remove Friend"
                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-emerald-300 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <UserCheck className="w-3.5 h-3.5" />
              </button>
            )
          ) : socialActions.incomingRequest ? (
            socialActions.onAcceptFriend && (
              <button
                type="button"
                disabled={Boolean(socialActions.busyAction)}
                onClick={socialActions.onAcceptFriend}
                title="Accept Friend Request"
                aria-label="Accept Friend Request"
                className="w-8 h-8 rounded-lg bg-white text-black hover:bg-neutral-200 border border-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            )
          ) : socialActions.outgoingRequest ? (
            socialActions.onCancelFriend && (
              <button
                type="button"
                disabled={Boolean(socialActions.busyAction)}
                onClick={socialActions.onCancelFriend}
                title="Pending Friend Request (click to cancel)"
                aria-label="Cancel Friend Request"
                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-amber-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              >
                <UserMinus className="w-3.5 h-3.5" />
              </button>
            )
          ) : (
            socialActions.onAddFriend && (
              <button
                type="button"
                disabled={!socialActions.friendAllowed || Boolean(socialActions.busyAction)}
                onClick={socialActions.onAddFriend}
                title={
                  socialActions.friendAllowed
                    ? 'Send Friend Request'
                    : socialActions.friendReason || 'Not accepting friend requests'
                }
                aria-label="Send Friend Request"
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                  socialActions.friendAllowed
                    ? 'bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-white/85 hover:text-white cursor-pointer'
                    : 'bg-white/[0.03] border-white/10 text-white/35 cursor-not-allowed'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </>
      ) : (
        onSwitchAccount && (
          <button
            type="button"
            onClick={onSwitchAccount}
            title="Switch Account"
            aria-label="Switch Account"
            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        )
      )}

      <button
        type="button"
        onClick={handleCopyHandle}
        title={copiedHandle ? 'Copied @username!' : 'Copy @username'}
        aria-label="Copy username"
        className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
      >
        {copiedHandle ? (
          <Check className="w-3.5 h-3.5 text-emerald-300" />
        ) : (
          <Link2 className="w-3.5 h-3.5" />
        )}
      </button>

      {adminDeleteAction && (
        <button
          type="button"
          disabled={Boolean(adminDeleteAction.busy)}
          onClick={adminDeleteAction.onDelete}
          title={adminDeleteAction.label || 'Delete Account & Data'}
          aria-label={adminDeleteAction.label || 'Delete Account & Data'}
          className={`${compactSize ? 'h-7 px-2 text-[11px]' : 'h-8 px-2.5 text-xs'} rounded-lg bg-rose-600/90 hover:bg-rose-500 border border-rose-300/40 text-white font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50`}
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>{adminDeleteAction.busy ? '...' : adminDeleteAction.label || 'Delete'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => setMoreMenuOpen((v) => !v)}
        title="More options"
        aria-label="More options"
        aria-expanded={moreMenuOpen}
        className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
      >
        <MoreHorizontal className="w-3.5 h-3.5" />
      </button>

      {moreMenuOpen && (
        <div className="absolute right-0 top-9 z-50 w-48 discord-glass-popover rounded-xl p-1.5 shadow-2xl space-y-0.5">
          <button
            type="button"
            onClick={() => {
              handleCopyUserId();
              setMoreMenuOpen(false);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5 text-white/60" />
            <span>{copiedId ? 'Copied ID!' : 'Copy User ID'}</span>
          </button>
          {isOwnProfile && onEditProfile && (
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onEditProfile('identity');
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-white/60" />
              <span>Edit Profile</span>
            </button>
          )}
          {onSwitchAccount && (
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                onSwitchAccount();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-white/60" />
              <span>Switch Account</span>
            </button>
          )}
          {socialActions && !socialActions.isBlocked && socialActions.onBlock && (
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                socialActions.onBlock?.();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Block User</span>
            </button>
          )}
          {socialActions && socialActions.isBlocked && socialActions.onUnblock && (
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                socialActions.onUnblock?.();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ShieldOff className="w-3.5 h-3.5" />
              <span>Unblock User</span>
            </button>
          )}
          {adminDeleteAction && (
            <button
              type="button"
              disabled={Boolean(adminDeleteAction.busy)}
              onClick={() => {
                setMoreMenuOpen(false);
                adminDeleteAction.onDelete();
              }}
              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold text-rose-200 hover:bg-rose-600/80 hover:text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {adminDeleteAction.busy
                  ? 'Deleting...'
                  : adminDeleteAction.label || 'Delete Account'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  // =========================================================================
  // LAYOUT MODE 2: MODERN DISCORD (Simple, classic, compact links & clean info)
  // =========================================================================
  if (effectiveProfileLayout === 'discord') {
    const discordGallerySlots = profileGallery.slice(0, 4);
    const hasBadgesOrRank =
      equippedBadges.length > 0 ||
      Boolean(profile.verified) ||
      Boolean(profile.isBot) ||
      Boolean(resolvedRank);

    return (
      <div className={isFull ? 'w-full max-w-[490px] mx-auto overflow-visible' : 'w-full overflow-visible'}>
        <div
          className="relative overflow-visible w-full"
          style={{
            paddingTop: extraTop > 0 ? `${extraTop}px` : undefined,
            paddingBottom: extraBottom > 0 ? `${extraBottom}px` : undefined,
            paddingLeft: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
            paddingRight: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
          }}
        >
          <div ref={cardRef} className="relative overflow-visible w-full">
            <ProfileFrameOverlay frame={activeFrame} order="back" targetWidth={targetWidth} />

            <div
              className={`mac-glass ${isFull ? 'rounded-2xl' : 'rounded-xl'} overflow-hidden border border-white/14 relative z-10 flex flex-col shadow-2xl bg-[#111216]`}
              style={themedOuterStyle}
            >
              <ProfileEffectOverlay effect={activeEffect} />

              {/* Classic Discord Top Banner */}
              <div
                onClick={interactiveMedia ? onClickBanner : undefined}
                role={interactiveMedia ? 'button' : undefined}
                tabIndex={interactiveMedia ? 0 : undefined}
                onKeyDown={
                  interactiveMedia
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickBanner?.();
                      }
                    : undefined
                }
                title={interactiveMedia ? 'Click to upload or change banner' : undefined}
                className={`relative shrink-0 ${interactiveMedia ? 'group cursor-pointer' : ''}`}
              >
                <BannerMedia
                  bannerUrl={profile.bannerUrl}
                  bannerColor={profile.bannerColor}
                  bannerCrop={profile.bannerCrop}
                  heightClass={isFull ? 'h-[108px] sm:h-[120px]' : 'h-[66px] sm:h-[72px]'}
                />
                {interactiveMedia && (
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white z-10">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Banner</span>
                  </div>
                )}

                {isFull && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-2.5 right-2.5 z-30 flex items-center gap-1.5 flex-wrap justify-end"
                  >
                    {adminDeleteAction && (
                      <button
                        type="button"
                        disabled={Boolean(adminDeleteAction.busy)}
                        onClick={adminDeleteAction.onDelete}
                        className="h-7 px-3 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-300/45 text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>
                          {adminDeleteAction.busy
                            ? 'Deleting...'
                            : adminDeleteAction.label || 'Delete'}
                        </span>
                      </button>
                    )}
                    {onSwitchAccount && (
                      <button
                        type="button"
                        onClick={onSwitchAccount}
                        title="Switch Account"
                        className="h-7 px-2.5 rounded-full bg-black/70 hover:bg-black/90 border border-white/18 text-[11px] font-semibold text-white/90 hover:text-white inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>Switch</span>
                      </button>
                    )}
                    {isOwnProfile && onEditProfile && (
                      <button
                        type="button"
                        onClick={() => onEditProfile('identity')}
                        className="h-7 px-3 rounded-full bg-black/70 hover:bg-white text-white hover:text-black border border-white/20 text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit Profile</span>
                      </button>
                    )}
                    {onClose && (
                      <button
                        type="button"
                        onClick={onClose}
                        aria-label={closeLabel}
                        className="w-7 h-7 rounded-full bg-black/75 hover:bg-white border border-white/25 text-white hover:text-black flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5 stroke-[2.25]" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Lower Body with Optional Backdrop */}
              <div
                className={`${isFull ? 'px-4 pb-4' : 'px-2.5 pb-2.5'} relative z-10 flex-1 flex flex-col gap-2.5 ${
                  interactiveMedia ? 'group/bg' : ''
                }`}
              >
                {profile.profileBgUrl && (
                  <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                    <img
                      src={profile.profileBgUrl}
                      alt="Profile backdrop"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none transition-opacity duration-150"
                      style={{
                        opacity: profile.profileBgOpacity ?? 1,
                        transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  </div>
                )}

                {interactiveMedia && onClickProfileBg && (
                  <button
                    type="button"
                    onClick={onClickProfileBg}
                    title="Click to upload or change lower profile backdrop"
                    className="absolute top-2 right-2 z-20 px-2 py-1 rounded-md bg-black/75 hover:bg-black/90 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-white flex items-center gap-1 opacity-85 md:opacity-0 md:group-hover/bg:opacity-100 transition-opacity cursor-pointer shadow-lg"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{profile.profileBgUrl ? 'Backdrop' : 'Add Backdrop'}</span>
                  </button>
                )}

                {/* Avatar + Floating Status Thought Bubble Row */}
                <div
                  className={`${
                    isFull ? '-mt-11' : '-mt-8'
                  } flex items-end justify-between gap-2.5 relative z-20 overflow-visible`}
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1 overflow-visible">
                    <div
                      onClick={interactiveMedia ? onClickAvatar : undefined}
                      role={interactiveMedia ? 'button' : undefined}
                      tabIndex={interactiveMedia ? 0 : undefined}
                      onKeyDown={
                        interactiveMedia
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') onClickAvatar?.();
                            }
                          : undefined
                      }
                      title={interactiveMedia ? 'Click to upload or change avatar' : undefined}
                      style={
                        profileTheme
                          ? { boxShadow: `0 0 0 ${isFull ? '5px' : '4px'} ${profileTheme.primaryColor}` }
                          : undefined
                      }
                      className={`${
                        isFull ? 'w-[84px] h-[84px]' : 'w-[62px] h-[62px]'
                      } rounded-full ${
                        profileTheme ? '' : isFull ? 'ring-[5px] ring-[#111216]' : 'ring-[4px] ring-[#111216]'
                      } relative z-20 overflow-visible shrink-0 ${
                        interactiveMedia ? 'group cursor-pointer' : ''
                      }`}
                    >
                      <AvatarMedia
                        avatarUrl={profile.avatarUrl}
                        avatarColor={profile.avatarColor}
                        avatarCrop={profile.avatarCrop}
                        sizeClass={isFull ? 'w-[84px] h-[84px]' : 'w-[62px] h-[62px]'}
                        logoClass={isFull ? 'w-11 h-11' : 'w-8 h-8'}
                        decorationAsset={decorationAsset}
                        decorationAnimate
                      />
                      <PresenceDot
                        status={resolvedStatus}
                        size={isFull ? 'lg' : 'md'}
                        ringColor={avatarRingColor}
                        className="absolute bottom-0 right-0 z-30"
                      />
                      {interactiveMedia && (
                        <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[9px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                          <Camera className="w-3.5 h-3.5 mb-0.5" />
                          <span>Change</span>
                        </div>
                      )}
                    </div>

                    {/* Modern Discord Thought-Bubble Status */}
                    {(resolvedCustomText || resolvedCustomEmoji) && (
                      <div className="relative flex-1 min-w-0 pt-2 mr-1 flex items-start">
                        <div className="relative max-w-full rounded-2xl px-2.5 py-1.5 bg-[#18191f]/95 backdrop-blur-md border border-white/15 shadow-lg">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute -left-1.5 bottom-1.5 w-2 h-2 rounded-full bg-[#18191f] border border-white/15"
                          />
                          <div className="flex items-start gap-1.5 text-[11px] font-medium text-white/95 leading-snug">
                            {resolvedCustomEmoji && (
                              <span className="shrink-0 leading-none mt-0.5">
                                <TwemojiText text={resolvedCustomEmoji} />
                              </span>
                            )}
                            {resolvedCustomText && (
                              <span className="break-words line-clamp-2">
                                <TwemojiText text={resolvedCustomText} />
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {isFull && (
                    <div className="pt-8 shrink-0">{renderQuickActionCluster(false)}</div>
                  )}
                </div>

                {/* Inner Classic Discord Details Surface */}
                <div
                  style={themedInnerStyle}
                  className={`relative z-10 rounded-xl border ${
                    isFull ? 'p-3.5 space-y-3' : 'p-2.5 space-y-2.5'
                  } ${
                    profileTheme
                      ? ''
                      : profile.profileBgUrl
                        ? 'bg-black/62 border-white/15'
                        : 'bg-[#18191f]/90 border-white/[0.08]'
                  }`}
                >
                  {/* Name, Handle, Pronouns & Compact Badges */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2
                        className={`${
                          isFull ? 'text-[18px]' : 'text-[15px]'
                        } font-bold text-white leading-tight break-words ${namePres.className}`}
                        style={namePres.style}
                      >
                        {cleanDisplayName}
                      </h2>
                      <PetInline pet={activePet} size={isFull ? 'md' : 'sm'} />
                      <BotBadgeInline isBot={profile.isBot} />
                      <VerifiedBadgeInline verified={profile.verified} size={isFull ? 'md' : 'sm'} />
                      <GuildTagInline guildTag={guildTag} />
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-white/65 flex-wrap">
                      <span className="font-medium">@{cleanUsername}</span>
                      {cleanPronouns && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-white/75">{cleanPronouns}</span>
                        </>
                      )}
                      {activity ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                            <Gamepad2 className="w-3 h-3 shrink-0" />
                            <span>Playing {activity.gameName}</span>
                          </span>
                        </>
                      ) : !(resolvedCustomText || resolvedCustomEmoji) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-white/60">
                            <PresenceDot status={resolvedStatus} size="xs" ringColor="#18191f" />
                            <span>{STATUS_LABELS[resolvedStatus]}</span>
                          </span>
                        </>
                      )}
                    </div>

                    {/* Inline Compact Discord Badge + Rank Strip */}
                    {(hasBadgesOrRank || !profile.isBot) && (
                      <div className="pt-1 flex items-center gap-1.5 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 flex-wrap px-2 py-1 rounded-lg bg-black/35 border border-white/10">
                          {!profile.isBot && (
                            <LevelBadgeInline xp={profile.xp} compact />
                          )}
                          {resolvedRank && <RankBadgeInline rank={resolvedRank} compact />}
                          {equippedBadges.length > 0 && (
                            <UserBadgesInline badges={equippedBadges} size="sm" />
                          )}
                        </div>
                      </div>
                    )}

                    {/* Level & XP Progress */}
                    {!profile.isBot && (() => {
                      const xpProg = computeLevelProgress(profile.xp ?? 0);
                      return (
                        <div className="pt-1.5 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-white/60 tabular-nums">
                            <span className="font-semibold text-white/80">
                              Lv {xpProg.level} · {xpProg.tierTitle}
                            </span>
                            <span>
                              {xpProg.currentLevelXp.toLocaleString()} /{' '}
                              {xpProg.nextLevelXp.toLocaleString()} XP
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${xpProg.progressPct}%`,
                                backgroundColor: xpProg.tierColor,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Compact Social Buttons when in compact/sidebar mode */}
                  {!isFull && socialActions && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {socialActions.onMessage && (
                        <button
                          type="button"
                          disabled={Boolean(socialActions.busyAction)}
                          onClick={socialActions.onMessage}
                          className={`flex-1 min-w-[90px] h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                            socialActions.dmAllowed
                              ? 'bg-white text-black hover:bg-neutral-200'
                              : 'bg-white/[0.08] text-white/70 border border-white/12'
                          }`}
                        >
                          <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                          <span>Message</span>
                        </button>
                      )}
                      {!socialActions.isBlocked &&
                        !socialActions.areFriends &&
                        !socialActions.incomingRequest &&
                        !socialActions.outgoingRequest &&
                        socialActions.onAddFriend && (
                          <button
                            type="button"
                            disabled={!socialActions.friendAllowed || Boolean(socialActions.busyAction)}
                            onClick={socialActions.onAddFriend}
                            className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                              socialActions.friendAllowed
                                ? 'bg-white/[0.1] hover:bg-white/[0.18] border-white/20 text-white cursor-pointer'
                                : 'bg-white/[0.04] border-white/10 text-white/40 cursor-not-allowed'
                            }`}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Add Friend</span>
                          </button>
                        )}
                      {socialActions.areFriends && socialActions.onRemoveFriend && (
                        <button
                          type="button"
                          onClick={socialActions.onRemoveFriend}
                          className="h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-rose-500/20 border border-white/15 text-xs font-semibold text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
                          <span>Friends</span>
                        </button>
                      )}
                      {socialActions.incomingRequest && socialActions.onAcceptFriend && (
                        <button
                          type="button"
                          onClick={socialActions.onAcceptFriend}
                          className="h-8 px-2.5 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer"
                        >
                          Accept
                        </button>
                      )}
                      {socialActions.outgoingRequest && socialActions.onCancelFriend && (
                        <button
                          type="button"
                          onClick={socialActions.onCancelFriend}
                          className="h-8 px-2.5 rounded-lg bg-white/[0.08] border border-white/15 text-xs font-semibold text-white/80 cursor-pointer"
                        >
                          Pending
                        </button>
                      )}
                    </div>
                  )}

                  {/* Inline Social Banners (Incoming Request / Blocked / Errors) */}
                  {isFull &&
                    socialActions &&
                    (socialActions.incomingRequest ||
                      socialActions.isBlocked ||
                      socialActions.actionError) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10">
                        {socialActions.incomingRequest && (
                          <>
                            <span className="text-xs text-white/80">
                              Sent you a friend request
                            </span>
                            <div className="flex items-center gap-1.5">
                              {socialActions.onAcceptFriend && (
                                <button
                                  type="button"
                                  onClick={socialActions.onAcceptFriend}
                                  className="h-6 px-2.5 rounded bg-white text-black text-[11px] font-semibold cursor-pointer"
                                >
                                  Accept
                                </button>
                              )}
                              {socialActions.onDeclineFriend && (
                                <button
                                  type="button"
                                  onClick={socialActions.onDeclineFriend}
                                  className="h-6 px-2.5 rounded bg-white/[0.08] text-[11px] font-semibold text-white/80 cursor-pointer"
                                >
                                  Ignore
                                </button>
                              )}
                            </div>
                          </>
                        )}
                        {socialActions.isBlocked && (
                          <span className="text-xs text-rose-200/90">
                            You have blocked this user
                          </span>
                        )}
                        {socialActions.actionError && (
                          <p className="text-xs font-medium text-rose-300 w-full">
                            {socialActions.actionError}
                          </p>
                        )}
                      </div>
                    )}

                  {/* About Me */}
                  <div className="pt-2 border-t border-white/[0.08] space-y-1">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                      About Me
                    </p>
                    {!profile.aboutMe.trim() ? (
                      <p className="text-xs text-white/35 italic">No bio set.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {bioText && (
                          <p className="text-xs text-white/85 whitespace-pre-wrap break-words leading-relaxed max-h-28 overflow-y-auto pr-0.5">
                            {bioText}
                          </p>
                        )}
                        {bioSpotifyEmbeds.length > 0 && (
                          <div className="space-y-1">
                            {bioSpotifyEmbeds.map((embed) => (
                              <div
                                key={`${embed.type}_${embed.id}`}
                                className="rounded-lg overflow-hidden border border-[#1DB954]/30 bg-black/70"
                              >
                                <iframe
                                  title={`Spotify ${embed.type}`}
                                  src={embed.embedUrl}
                                  width="100%"
                                  height={embed.height}
                                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                  loading="lazy"
                                  className="block w-full border-0 bg-[#121212]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Compact Classic Discord Links */}
                  {profileLinks.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                          Links
                        </p>
                        {profileLinks.length > 4 && (
                          <button
                            type="button"
                            onClick={() => setAllLinksModalOpen(true)}
                            className="text-[10px] font-semibold text-white/55 hover:text-white cursor-pointer"
                          >
                            +{profileLinks.length - 4} more
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {profileLinks.slice(0, isFull ? 6 : 4).map((lnk) => (
                          <a
                            key={lnk.id}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${lnk.label} (${getCleanLinkHost(lnk.url)})`}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 hover:border-white/25 text-[11px] font-medium text-white/90 transition-colors"
                          >
                            {renderPlatformIcon(lnk.platform)}
                            <span className="truncate max-w-[110px]">{lnk.label}</span>
                            <ExternalLink className="w-2.5 h-2.5 text-white/40 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Server Roles */}
                  {(assignedRoles.length > 0 || assignableRoles.length > 0) && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                        Roles
                      </p>
                      <div className="flex flex-wrap items-center gap-1">
                        {assignedRoles.map((role) => {
                          const allowed = Boolean(
                            canManageRoles &&
                              onToggleRole &&
                              (canToggleRole ? canToggleRole(role) : true),
                          );
                          const pres = buildRoleNamePresentation(role);
                          return (
                            <span
                              key={role.id}
                              style={{
                                borderColor: hexToRgba(role.colorStart, 0.38),
                                backgroundColor: hexToRgba(role.colorStart, 0.12),
                              }}
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border"
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: role.colorStart }}
                              />
                              <RoleIconGlyph
                                icon={role.icon}
                                color={role.colorStart}
                                className="w-3 h-3 shrink-0"
                              />
                              <span className={pres.className} style={pres.style}>
                                {role.name}
                              </span>
                              {allowed && (
                                <button
                                  type="button"
                                  onClick={() => onToggleRole?.(role.id)}
                                  aria-label={`Remove ${role.name}`}
                                  className="ml-0.5 text-white/60 hover:text-white cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              )}
                            </span>
                          );
                        })}

                        {assignableRoles.length > 0 && onToggleRole && (
                          <div ref={roleDropdownRef} className="relative shrink-0">
                            <button
                              ref={roleTriggerRef}
                              type="button"
                              aria-expanded={roleDropdownOpen}
                              aria-haspopup="menu"
                              aria-label="Add or manage roles"
                              onClick={() => setRoleDropdownOpen((v) => !v)}
                              className="w-6 h-6 rounded-md bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            {renderRolePickerPortal()}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Compact Profile Music Bar (only if set) */}
                  {profile.profileMusicUrl && (
                    <div className="pt-2 border-t border-white/[0.08]">
                      <div className="rounded-lg bg-black/35 border border-white/10 px-2.5 py-1.5 flex items-center gap-2">
                        <audio
                          ref={musicAudioRef}
                          src={profile.profileMusicUrl}
                          loop
                          preload="metadata"
                          onTimeUpdate={(e) => setMusicTime(e.currentTarget.currentTime)}
                          onLoadedMetadata={(e) => setMusicDuration(e.currentTarget.duration || 0)}
                          onPlay={() => setMusicPlaying(true)}
                          onPause={() => setMusicPlaying(false)}
                        />
                        <button
                          type="button"
                          onClick={toggleProfileMusic}
                          aria-label={musicPlaying ? 'Pause profile music' : 'Play profile music'}
                          className="w-7 h-7 rounded-full bg-white text-black hover:bg-neutral-200 flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {musicPlaying ? (
                            <Pause className="w-3 h-3 fill-current" />
                          ) : (
                            <Play className="w-3 h-3 fill-current ml-0.5" />
                          )}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-white truncate">
                            {profile.profileMusicTitle?.trim() || 'Profile Theme'}
                          </p>
                          <p className="text-[10px] text-white/50 truncate">
                            {profile.profileMusicArtist?.trim() || 'Profile Music'} ·{' '}
                            {formatMusicTime(musicTime)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setMusicMuted((m) => !m)}
                          aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                          className="w-6 h-6 rounded text-white/60 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {musicMuted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Gallery Strip (only if photos exist) */}
                  {profileGallery.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                        Gallery
                      </p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {discordGallerySlots.map((item, idx) => {
                          const extraCount =
                            idx === discordGallerySlots.length - 1 &&
                            profileGallery.length > discordGallerySlots.length
                              ? profileGallery.length - discordGallerySlots.length
                              : 0;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxIndex(idx);
                              }}
                              className="relative aspect-square rounded-md overflow-hidden border border-white/12 bg-black/50 group cursor-pointer"
                            >
                              <img
                                src={item.url}
                                alt={item.caption || `Gallery photo ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                              />
                              {extraCount > 0 && (
                                <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-[11px] font-bold text-white">
                                  +{extraCount}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Widgets (only if set) */}
                  {visibleWidgets.length > 0 && (
                    <div className="pt-2 border-t border-white/[0.08] space-y-1.5">
                      {visibleWidgets.map((widget) => renderWidgetItem(widget))}
                    </div>
                  )}

                  {/* Mutual Servers */}
                  {socialActions?.mutualServerNames &&
                    socialActions.mutualServerNames.length > 0 && (
                      <div className="pt-2 border-t border-white/[0.08] space-y-0.5">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                          Mutual Servers ({socialActions.mutualServerNames.length})
                        </p>
                        <p className="text-xs text-white/75 leading-snug break-words">
                          {socialActions.mutualServerNames.join(', ')}
                        </p>
                      </div>
                    )}

                  {/* Member Since & Views Footer Row */}
                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-white/70">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <img
                        src="/logo.png?v=5"
                        alt=""
                        className="w-3.5 h-3.5 object-contain opacity-90 shrink-0"
                        draggable={false}
                      />
                      <span className="truncate">Joined {memberSinceLabel}</span>
                    </div>
                    {typeof profileViewsCount === 'number' && (
                      <span className="inline-flex items-center gap-1 text-white/55 tabular-nums shrink-0">
                        <Eye className="w-3 h-3" />
                        <span>{formatCompactCount(profileViewsCount)}</span>
                      </span>
                    )}
                  </div>

                  {footerContent && (
                    <div className="pt-2 border-t border-white/[0.08]">{footerContent}</div>
                  )}
                </div>
              </div>
            </div>

            <ProfileFrameOverlay frame={activeFrame} order="front" targetWidth={targetWidth} />

            {!isFull && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                style={{
                  top: extraTop > 10 ? `-${Math.min(extraTop - 2, 10)}px` : '8px',
                  right: extraHorizontal >= 6 ? '-6px' : '8px',
                }}
                className="absolute z-[60] w-7 h-7 rounded-full bg-black/90 hover:bg-white border border-white/45 text-white hover:text-black flex items-center justify-center transition-colors shadow-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>

        {belowCenterContent}
        {renderAllLinksModal()}
        {renderGalleryLightbox()}
      </div>
    );
  }

  // =========================================================================
  // LAYOUT MODE 3: CUSTOM DRAG-AND-DROP SNAP CANVAS LAYOUT
  // =========================================================================
  if (effectiveProfileLayout === 'custom') {
    const orderedBlocks = sortBlocksReadingOrder(effectiveCustomLayout.blocks);
    const useGridLayout = isFull && measuredWidth >= 460;
    const hasIdentityBlock = orderedBlocks.some((b) => b.type === 'identity');
    const hasTopRightControls =
      isFull &&
      Boolean(
        adminDeleteAction ||
          onSwitchAccount ||
          (isOwnProfile && onEditProfile) ||
          onClose,
      );
    const hasTopRightBanner = orderedBlocks.some(
      (b) => b.type === 'banner' && b.y === 0 && b.x + b.w >= 10,
    );

    const renderCustomHeaderButtons = () => (
      <>
        {adminDeleteAction && (
          <button
            type="button"
            disabled={Boolean(adminDeleteAction.busy)}
            onClick={adminDeleteAction.onDelete}
            className="h-7 px-3 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-300/45 text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3 h-3" />
            <span>
              {adminDeleteAction.busy
                ? 'Deleting...'
                : adminDeleteAction.label || 'Delete'}
            </span>
          </button>
        )}
        {onSwitchAccount && (
          <button
            type="button"
            onClick={onSwitchAccount}
            title="Switch Account"
            className="h-7 px-2.5 rounded-full bg-black/75 hover:bg-black border border-white/18 text-[11px] font-semibold text-white/90 hover:text-white inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3 h-3" />
            <span>Switch</span>
          </button>
        )}
        {isOwnProfile && onEditProfile && (
          <button
            type="button"
            onClick={() => onEditProfile('layout')}
            className="h-7 px-3 rounded-full bg-black/75 hover:bg-white text-white hover:text-black border border-white/20 text-[11px] font-semibold inline-flex items-center gap-1 backdrop-blur-md transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit Layout</span>
          </button>
        )}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="w-7 h-7 rounded-full bg-black/80 hover:bg-white border border-white/25 text-white hover:text-black flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[2.25]" />
          </button>
        )}
      </>
    );

    const renderCustomBlock = (block: CustomProfileBlock) => {
      const gridStyle = useGridLayout
        ? {
            gridColumn: `${block.x + 1} / span ${block.w}`,
            gridRow: `${block.y + 1} / span ${block.h}`,
          }
        : undefined;

      const tileCls = `rounded-xl border overflow-hidden relative ${
        profileTheme
          ? 'bg-black/45 border-white/15'
          : profile.profileBgUrl
            ? 'bg-black/62 backdrop-blur-md border-white/15'
            : 'bg-[#1a1a22]/90 border-white/[0.09]'
      }`;

      switch (block.type) {
        case 'banner':
          return (
            <div
              key={block.id}
              style={gridStyle}
              onClick={interactiveMedia ? onClickBanner : undefined}
              role={interactiveMedia ? 'button' : undefined}
              tabIndex={interactiveMedia ? 0 : undefined}
              onKeyDown={
                interactiveMedia
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') onClickBanner?.();
                    }
                  : undefined
              }
              title={interactiveMedia ? 'Click to upload or change banner' : undefined}
              className={`rounded-xl overflow-hidden border border-white/12 relative min-h-[84px] h-full ${
                interactiveMedia ? 'group cursor-pointer' : ''
              }`}
            >
              <BannerMedia
                bannerUrl={profile.bannerUrl}
                bannerColor={profile.bannerColor}
                bannerCrop={profile.bannerCrop}
                heightClass="h-full min-h-[84px]"
              />
              {!profile.bannerUrl && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 660 136"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
                >
                  <path
                    d="M0 95 C 120 40, 240 130, 380 75 C 490 35, 580 105, 660 65 L 660 136 L 0 136 Z"
                    fill="rgba(255,255,255,0.14)"
                  />
                </svg>
              )}
              {interactiveMedia && (
                <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white z-10">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Change Banner</span>
                </div>
              )}
            </div>
          );

        case 'avatar':
          return (
            <div
              key={block.id}
              style={gridStyle}
              className={`${tileCls} p-2.5 flex items-center justify-center`}
            >
              <div
                onClick={interactiveMedia ? onClickAvatar : undefined}
                role={interactiveMedia ? 'button' : undefined}
                tabIndex={interactiveMedia ? 0 : undefined}
                onKeyDown={
                  interactiveMedia
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickAvatar?.();
                      }
                    : undefined
                }
                title={interactiveMedia ? 'Click to upload or change avatar' : undefined}
                className={`relative overflow-visible shrink-0 rounded-full ${
                  isFull ? 'w-[84px] h-[84px]' : 'w-[68px] h-[68px]'
                } ${interactiveMedia ? 'group cursor-pointer' : ''}`}
              >
                <AvatarMedia
                  avatarUrl={profile.avatarUrl}
                  avatarColor={profile.avatarColor}
                  avatarCrop={profile.avatarCrop}
                  sizeClass={isFull ? 'w-[84px] h-[84px]' : 'w-[68px] h-[68px]'}
                  logoClass="w-10 h-10"
                  decorationAsset={decorationAsset}
                  decorationAnimate
                />
                <PresenceDot
                  status={resolvedStatus}
                  size={isFull ? 'lg' : 'md'}
                  ringColor={avatarRingColor}
                  className="absolute bottom-0 right-0 z-30"
                />
                {interactiveMedia && (
                  <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[9px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                    <Camera className="w-3.5 h-3.5 mb-0.5" />
                    <span>Change</span>
                  </div>
                )}
              </div>
            </div>
          );

        case 'identity':
          return (
            <div
              key={block.id}
              style={gridStyle}
              className={`${tileCls} p-3 flex items-center justify-between gap-2.5 overflow-visible`}
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2
                    className={`${
                      isFull ? 'text-lg sm:text-[20px]' : 'text-[15px]'
                    } font-bold text-white leading-tight break-words ${namePres.className}`}
                    style={namePres.style}
                  >
                    {cleanDisplayName}
                  </h2>
                  <PetInline pet={activePet} size={isFull ? 'md' : 'sm'} />
                  <BotBadgeInline isBot={profile.isBot} />
                  <VerifiedBadgeInline verified={profile.verified} size={isFull ? 'md' : 'sm'} />
                  <GuildTagInline guildTag={guildTag} />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-white/60 flex-wrap">
                  <span className="font-medium">@{cleanUsername}</span>
                  {cleanPronouns && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-white/75">{cleanPronouns}</span>
                    </>
                  )}
                </div>
              </div>
              {isFull && renderQuickActionCluster(false)}
            </div>
          );

        case 'status':
          return (
            <div
              key={block.id}
              style={gridStyle}
              className={`${tileCls} px-3 py-2 flex items-center`}
            >
              <div className="inline-flex items-center gap-2 max-w-full text-xs text-white/85">
                {activity ? (
                  <>
                    <Gamepad2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span className="truncate font-medium text-emerald-200">
                      Playing {activity.gameName}
                    </span>
                  </>
                ) : (
                  <>
                    {resolvedCustomEmoji ? (
                      <span className="shrink-0 leading-none">
                        <TwemojiText text={resolvedCustomEmoji} />
                      </span>
                    ) : (
                      <PresenceDot status={resolvedStatus} size="xs" ringColor="#191921" />
                    )}
                    <span className="truncate font-medium">
                      {resolvedCustomText ? (
                        <TwemojiText text={resolvedCustomText} />
                      ) : (
                        STATUS_LABELS[resolvedStatus]
                      )}
                    </span>
                  </>
                )}
              </div>
            </div>
          );

        case 'bio':
          return (
            <section
              key={block.id}
              aria-label="About Me"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col gap-2`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                <FileText className="w-3.5 h-3.5 text-white/55" />
                <span>About Me</span>
              </div>
              {!profile.aboutMe.trim() ? (
                <p className="text-xs text-white/40">No bio added yet.</p>
              ) : (
                <div className="space-y-1.5 overflow-y-auto pr-0.5">
                  {bioText && (
                    <p className="text-xs text-white/82 whitespace-pre-wrap break-words leading-relaxed">
                      {bioText}
                    </p>
                  )}
                  {bioSpotifyEmbeds.map((embed) => (
                    <div
                      key={`${embed.type}_${embed.id}`}
                      className="rounded-lg overflow-hidden border border-[#1DB954]/30 bg-black/70"
                    >
                      <iframe
                        title={`Spotify ${embed.type}`}
                        src={embed.embedUrl}
                        width="100%"
                        height={embed.height}
                        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        loading="lazy"
                        className="block w-full border-0 bg-[#121212]"
                      />
                    </div>
                  ))}
                </div>
              )}
            </section>
          );

        case 'badges':
          return (
            <section
              key={block.id}
              aria-label="Badges"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                <Shield className="w-3.5 h-3.5 text-white/55" />
                <span>Badges</span>
              </div>
              {equippedBadges.length > 0 || profile.verified || profile.isBot ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {profile.verified && (
                    <span className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                      <VerifiedBadgeInline verified size="sm" />
                    </span>
                  )}
                  {profile.isBot && (
                    <span className="px-2 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                      <BotBadgeInline isBot compact />
                    </span>
                  )}
                  {equippedBadges.map((badge) => (
                    <Tooltip key={badge.id} content={badge.name} side="top">
                      <span className="w-8 h-8 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                        <img
                          src={badge.imageUrl}
                          alt={badge.name}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-4 h-4 object-contain"
                        />
                      </span>
                    </Tooltip>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40">No badges equipped</p>
              )}
            </section>
          );

        case 'ranks':
          return (
            <section
              key={block.id}
              aria-label="Ranks"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                <Shield className="w-3.5 h-3.5 text-white/55" />
                <span>Rank</span>
              </div>
              {resolvedRank ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <RankBadgeInline rank={resolvedRank} />
                </div>
              ) : (
                <p className="text-xs text-white/45">Community Member</p>
              )}
            </section>
          );

        case 'roles':
          return (
            <section
              key={block.id}
              aria-label="Roles"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2 overflow-visible`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                <Users className="w-3.5 h-3.5 text-white/55" />
                <span>Roles</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {assignedRoles.map((role) => {
                  const allowed = Boolean(
                    canManageRoles &&
                      onToggleRole &&
                      (canToggleRole ? canToggleRole(role) : true),
                  );
                  const pres = buildRoleNamePresentation(role);
                  return (
                    <span
                      key={role.id}
                      style={{
                        borderColor: hexToRgba(role.colorStart, 0.35),
                        backgroundColor: hexToRgba(role.colorStart, 0.12),
                      }}
                      className="px-2 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border"
                    >
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: role.colorStart }}
                      />
                      <RoleIconGlyph
                        icon={role.icon}
                        color={role.colorStart}
                        className="w-3 h-3 shrink-0"
                      />
                      <span className={pres.className} style={pres.style}>
                        {role.name}
                      </span>
                      {allowed && (
                        <button
                          type="button"
                          onClick={() => onToggleRole?.(role.id)}
                          aria-label={`Remove ${role.name}`}
                          className="ml-0.5 text-white/60 hover:text-white cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </span>
                  );
                })}
                {assignableRoles.length > 0 && onToggleRole && (
                  <div ref={roleDropdownRef} className="relative shrink-0">
                    <button
                      ref={roleTriggerRef}
                      type="button"
                      aria-expanded={roleDropdownOpen}
                      aria-haspopup="menu"
                      aria-label="Add or manage roles"
                      onClick={() => setRoleDropdownOpen((v) => !v)}
                      className="w-6 h-6 rounded-full bg-white/[0.07] hover:bg-white/[0.16] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                    {renderRolePickerPortal()}
                  </div>
                )}
                {assignedRoles.length === 0 && assignableRoles.length === 0 && (
                  <p className="text-xs text-white/40">No server roles</p>
                )}
              </div>
            </section>
          );

        case 'links':
          return (
            <section
              key={block.id}
              aria-label="Links"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                  <Link2 className="w-3.5 h-3.5 text-white/55" />
                  <span>Links</span>
                </div>
                {profileLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAllLinksModalOpen(true)}
                    className="text-[11px] font-medium text-white/55 hover:text-white cursor-pointer"
                  >
                    View all →
                  </button>
                )}
              </div>
              {profileLinks.length > 0 ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {profileLinks.slice(0, 6).map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${lnk.label} · ${getCleanLinkHost(lnk.url)}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 text-[11px] font-medium text-white/90 transition-colors"
                    >
                      {renderPlatformIcon(lnk.platform)}
                      <span className="truncate max-w-[96px]">{lnk.label}</span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40">No links added yet</p>
              )}
            </section>
          );

        case 'music':
          return (
            <section
              key={block.id}
              aria-label="Profile Music"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                  <Music2 className="w-3.5 h-3.5 text-white/55" />
                  <span>Profile Music</span>
                </div>
                {profile.profileMusicUrl && (
                  <button
                    type="button"
                    onClick={() => setMusicMuted((m) => !m)}
                    aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                    className="w-6 h-6 rounded-md text-white/55 hover:text-white flex items-center justify-center cursor-pointer"
                  >
                    {musicMuted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
              {profile.profileMusicUrl ? (
                <div className="flex items-center gap-2.5">
                  <audio
                    ref={musicAudioRef}
                    src={profile.profileMusicUrl}
                    loop
                    preload="metadata"
                    onTimeUpdate={(e) => setMusicTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => setMusicDuration(e.currentTarget.duration || 0)}
                    onPlay={() => setMusicPlaying(true)}
                    onPause={() => setMusicPlaying(false)}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-semibold text-white truncate leading-tight">
                      {profile.profileMusicTitle?.trim() || 'Profile Theme'}
                    </p>
                    <p className="text-[11px] text-white/50 truncate leading-tight">
                      {profile.profileMusicArtist?.trim() || 'Profile Music'}
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={0}
                        max={musicDuration > 0 ? musicDuration : 1}
                        step={0.1}
                        value={Math.min(musicTime, musicDuration || 0)}
                        aria-label="Seek profile music"
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          setMusicTime(next);
                          if (musicAudioRef.current) {
                            musicAudioRef.current.currentTime = next;
                          }
                        }}
                        className="flex-1 h-1 accent-white bg-white/15 rounded-full cursor-pointer"
                      />
                      <span className="text-[10px] text-white/45 tabular-nums shrink-0">
                        {formatMusicTime(musicTime)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={toggleProfileMusic}
                    aria-label={musicPlaying ? 'Pause profile music' : 'Play profile music'}
                    className="w-8 h-8 rounded-full bg-white/[0.12] hover:bg-white text-white hover:text-black flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    {musicPlaying ? (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                </div>
              ) : (
                <p className="text-xs text-white/40">No track selected</p>
              )}
            </section>
          );

        case 'gallery': {
          const customGallerySlots = profileGallery.slice(0, 4);
          return (
            <section
              key={block.id}
              aria-label="Gallery"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                  <Images className="w-3.5 h-3.5 text-white/55" />
                  <span>Gallery</span>
                </div>
                {profileGallery.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(0)}
                    className="text-[11px] font-medium text-white/55 hover:text-white cursor-pointer"
                  >
                    View all →
                  </button>
                )}
              </div>
              {profileGallery.length > 0 ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {customGallerySlots.map((item, idx) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxIndex(idx);
                      }}
                      className="relative aspect-square rounded-lg overflow-hidden border border-white/12 bg-black/50 group cursor-pointer"
                    >
                      <img
                        src={item.url}
                        alt={item.caption || `Gallery photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40">No gallery photos yet</p>
              )}
            </section>
          );
        }

        case 'widgets':
          return (
            <section
              key={block.id}
              aria-label="Widgets"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col gap-2`}
            >
              <span className="text-xs font-semibold text-white/80">Widgets</span>
              {visibleWidgets.length > 0 ? (
                <div className="space-y-1.5 overflow-y-auto pr-0.5">
                  {visibleWidgets.map((widget) => renderWidgetItem(widget))}
                </div>
              ) : (
                <p className="text-xs text-white/40">No custom widgets yet</p>
              )}
            </section>
          );

        case 'meta': {
          const xpProg = computeLevelProgress(profile.xp ?? 0);
          return (
            <section
              key={block.id}
              aria-label="Member Info"
              style={gridStyle}
              className={`${tileCls} p-3 flex flex-col justify-between gap-2.5`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/55">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>Member Since</span>
                  </div>
                  <p className="text-sm font-bold text-white truncate">{memberSinceLabel}</p>
                </div>
                {typeof profileViewsCount === 'number' && (
                  <div className="space-y-0.5 text-right shrink-0">
                    <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-white/55">
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Views</span>
                    </div>
                    <p className="text-sm font-bold text-white tabular-nums">
                      {formatCompactCount(profileViewsCount)}
                    </p>
                  </div>
                )}
              </div>
              {!profile.isBot && (
                <div className="pt-2 border-t border-white/[0.08] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] text-white/60 tabular-nums">
                    <span className="font-semibold text-white/85">
                      Lv {xpProg.level} · {xpProg.tierTitle}
                    </span>
                    <span>{xpProg.totalXp.toLocaleString()} XP</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${xpProg.progressPct}%`,
                        backgroundColor: xpProg.tierColor,
                      }}
                    />
                  </div>
                </div>
              )}
            </section>
          );
        }
      }
    };

    return (
      <div className={isFull ? 'w-full max-w-[660px] mx-auto overflow-visible' : 'w-full overflow-visible'}>
        <div
          className="relative overflow-visible w-full"
          style={{
            paddingTop: extraTop > 0 ? `${extraTop}px` : undefined,
            paddingBottom: extraBottom > 0 ? `${extraBottom}px` : undefined,
            paddingLeft: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
            paddingRight: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
          }}
        >
          <div ref={cardRef} className="relative overflow-visible w-full">
            <ProfileFrameOverlay frame={activeFrame} order="back" targetWidth={targetWidth} />

            <div
              className={`mac-glass ${isFull ? 'rounded-[20px]' : 'rounded-xl'} overflow-hidden border border-white/12 relative z-10 flex flex-col shadow-2xl bg-[#121217]`}
              style={themedOuterStyle}
            >
              <ProfileEffectOverlay effect={activeEffect} />

              {profile.profileBgUrl && (
                <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                  <img
                    src={profile.profileBgUrl}
                    alt="Profile backdrop"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none transition-opacity duration-150"
                    style={{
                      opacity: profile.profileBgOpacity ?? 1,
                      transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                      transformOrigin: 'center center',
                    }}
                  />
                </div>
              )}

              {/* Top-Right Controls: float over banner if present at top-right, else slim header row */}
              {hasTopRightControls && hasTopRightBanner && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-6 right-6 z-30 flex items-center gap-1.5 flex-wrap justify-end"
                >
                  {renderCustomHeaderButtons()}
                </div>
              )}

              <div className={`${isFull ? 'p-4 sm:p-5' : 'p-2.5'} relative z-10 space-y-2.5`}>
                {hasTopRightControls && !hasTopRightBanner && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center justify-end gap-1.5 flex-wrap"
                  >
                    {renderCustomHeaderButtons()}
                  </div>
                )}
                {/* Inline Social Banners */}
                {socialActions &&
                  (socialActions.incomingRequest ||
                    socialActions.isBlocked ||
                    socialActions.actionError) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/12">
                      {socialActions.incomingRequest && (
                        <>
                          <span className="text-xs text-white/80">
                            {cleanDisplayName} sent you a friend request
                          </span>
                          <div className="flex items-center gap-1.5">
                            {socialActions.onAcceptFriend && (
                              <button
                                type="button"
                                onClick={socialActions.onAcceptFriend}
                                className="h-7 px-3 rounded-lg bg-white text-black text-xs font-semibold cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
                            {socialActions.onDeclineFriend && (
                              <button
                                type="button"
                                onClick={socialActions.onDeclineFriend}
                                className="h-7 px-3 rounded-lg bg-white/[0.08] text-xs font-semibold text-white/80 cursor-pointer"
                              >
                                Ignore
                              </button>
                            )}
                          </div>
                        </>
                      )}
                      {socialActions.isBlocked && (
                        <span className="text-xs text-rose-200/90">
                          You have blocked this user
                        </span>
                      )}
                      {socialActions.actionError && (
                        <p className="text-xs font-medium text-rose-300 w-full">
                          {socialActions.actionError}
                        </p>
                      )}
                    </div>
                  )}

                {/* User's Snapped Custom Blocks */}
                <div
                  style={
                    useGridLayout
                      ? {
                          display: 'grid',
                          gridTemplateColumns: 'repeat(12, minmax(0, 1fr))',
                          gridAutoRows: 'minmax(42px, auto)',
                          gap: '10px',
                        }
                      : undefined
                  }
                  className={useGridLayout ? '' : 'flex flex-col gap-2'}
                >
                  {orderedBlocks.map((block) => renderCustomBlock(block))}
                </div>

                {/* Fallback Action Bar if user hid the Identity block or is in compact view */}
                {(!hasIdentityBlock || !isFull) && socialActions && (
                  <div className="pt-1 flex items-center justify-end">
                    {renderQuickActionCluster(true)}
                  </div>
                )}

                {socialActions?.mutualServerNames &&
                  socialActions.mutualServerNames.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 space-y-0.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                        Mutual Servers ({socialActions.mutualServerNames.length})
                      </p>
                      <p className="text-xs text-white/75 leading-snug break-words">
                        {socialActions.mutualServerNames.join(', ')}
                      </p>
                    </div>
                  )}

                {footerContent && (
                  <div className="pt-2 border-t border-white/10">{footerContent}</div>
                )}
              </div>
            </div>

            <ProfileFrameOverlay frame={activeFrame} order="front" targetWidth={targetWidth} />

            {!isFull && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                style={{
                  top: extraTop > 10 ? `-${Math.min(extraTop - 2, 10)}px` : '8px',
                  right: extraHorizontal >= 6 ? '-6px' : '8px',
                }}
                className="absolute z-[60] w-7 h-7 rounded-full bg-black/90 hover:bg-white border border-white/45 text-white hover:text-black flex items-center justify-center transition-colors shadow-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>

        {belowCenterContent}
        {renderAllLinksModal()}
        {renderGalleryLightbox()}
      </div>
    );
  }

  if (isFull) {
    const gallerySlots = profileGallery.slice(0, isOwnProfile && onEditProfile ? 3 : 4);
    return (
      <div className="w-full max-w-[660px] mx-auto overflow-visible">
        <div
          className="relative overflow-visible w-full"
          style={{
            paddingTop: extraTop > 0 ? `${extraTop}px` : undefined,
            paddingBottom: extraBottom > 0 ? `${extraBottom}px` : undefined,
            paddingLeft: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
            paddingRight: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
          }}
        >
          <div ref={cardRef} className="relative overflow-visible w-full">
            <ProfileFrameOverlay frame={activeFrame} order="back" targetWidth={targetWidth} />

            <div
              className="mac-glass rounded-[20px] overflow-hidden border border-white/12 relative z-10 flex flex-col shadow-2xl bg-[#121217]"
              style={themedOuterStyle}
            >
              <ProfileEffectOverlay effect={activeEffect} />

              {/* Top Banner */}
              <div
                onClick={interactiveMedia ? onClickBanner : undefined}
                role={interactiveMedia ? 'button' : undefined}
                tabIndex={interactiveMedia ? 0 : undefined}
                onKeyDown={
                  interactiveMedia
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickBanner?.();
                      }
                    : undefined
                }
                title={interactiveMedia ? 'Click to upload or change banner' : undefined}
                className={`relative shrink-0 ${interactiveMedia ? 'group cursor-pointer' : ''}`}
              >
                <BannerMedia
                  bannerUrl={profile.bannerUrl}
                  bannerColor={profile.bannerColor}
                  bannerCrop={profile.bannerCrop}
                  heightClass="h-[116px] sm:h-[136px]"
                />
                {!profile.bannerUrl && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 660 136"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
                  >
                    <path
                      d="M0 95 C 120 40, 240 130, 380 75 C 490 35, 580 105, 660 65 L 660 136 L 0 136 Z"
                      fill="rgba(255,255,255,0.14)"
                    />
                    <path
                      d="M0 60 C 160 110, 290 25, 440 85 C 540 120, 610 55, 660 80 L 660 136 L 0 136 Z"
                      fill="rgba(255,255,255,0.08)"
                    />
                  </svg>
                )}

                {interactiveMedia && (
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white z-10">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Banner</span>
                  </div>
                )}

                {/* Top-right Banner Controls: Delete, Switch Account, Edit Profile, Close */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute top-3 right-3 z-30 flex items-center gap-2 flex-wrap justify-end"
                >
                  {adminDeleteAction && (
                    <button
                      type="button"
                      disabled={Boolean(adminDeleteAction.busy)}
                      onClick={adminDeleteAction.onDelete}
                      className="h-8 px-3.5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white border border-rose-300/45 text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>
                        {adminDeleteAction.busy
                          ? 'Deleting...'
                          : adminDeleteAction.label || 'Delete'}
                      </span>
                    </button>
                  )}
                  {onSwitchAccount && (
                    <button
                      type="button"
                      onClick={onSwitchAccount}
                      title="Switch Account"
                      className="h-8 px-3 rounded-full bg-black/65 hover:bg-black/88 border border-white/18 text-xs font-semibold text-white/90 hover:text-white inline-flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Switch Account</span>
                    </button>
                  )}
                  {isOwnProfile && onEditProfile && (
                    <button
                      type="button"
                      onClick={() => onEditProfile('identity')}
                      className="h-8 px-3.5 rounded-full bg-[#1a1a22]/90 hover:bg-white text-white hover:text-black border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Profile</span>
                    </button>
                  )}
                  {onClose && (
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label={closeLabel}
                      className="w-8 h-8 rounded-full bg-black/75 hover:bg-white border border-white/25 text-white hover:text-black flex items-center justify-center backdrop-blur-md transition-colors cursor-pointer shrink-0 shadow-lg"
                    >
                      <X className="w-4 h-4 stroke-[2.25]" />
                    </button>
                  )}
                </div>
              </div>

              {/* Main Lower Profile Surface */}
              <div className="px-4 sm:px-5 pb-4 sm:pb-5 relative z-10 flex-1 flex flex-col gap-3.5">
                {profile.profileBgUrl && (
                  <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                    <img
                      src={profile.profileBgUrl}
                      alt="Profile backdrop"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none transition-opacity duration-150"
                      style={{
                        opacity: profile.profileBgOpacity ?? 1,
                        transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  </div>
                )}

                {/* Identity Header Row */}
                <div className="relative z-20 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-4">
                  {/* Avatar Overlapping Banner */}
                  <div
                    onClick={interactiveMedia ? onClickAvatar : undefined}
                    role={interactiveMedia ? 'button' : undefined}
                    tabIndex={interactiveMedia ? 0 : undefined}
                    onKeyDown={
                      interactiveMedia
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') onClickAvatar?.();
                          }
                        : undefined
                    }
                    title={interactiveMedia ? 'Click to upload or change avatar' : undefined}
                    style={
                      profileTheme
                        ? { boxShadow: `0 0 0 5px ${profileTheme.primaryColor}` }
                        : undefined
                    }
                    className={`-mt-11 sm:-mt-12 w-[88px] h-[88px] sm:w-[96px] sm:h-[96px] rounded-full ${
                      profileTheme ? '' : 'ring-[5px] ring-[#121217]'
                    } relative z-20 overflow-visible shrink-0 ${
                      interactiveMedia ? 'group cursor-pointer' : ''
                    }`}
                  >
                    <AvatarMedia
                      avatarUrl={profile.avatarUrl}
                      avatarColor={profile.avatarColor}
                      avatarCrop={profile.avatarCrop}
                      sizeClass="w-[88px] h-[88px] sm:w-[96px] sm:h-[96px]"
                      logoClass="w-12 h-12"
                      decorationAsset={decorationAsset}
                      decorationAnimate
                    />
                    <PresenceDot
                      status={resolvedStatus}
                      size="lg"
                      ringColor={avatarRingColor}
                      className="absolute bottom-0.5 right-0.5 z-30"
                    />
                    {interactiveMedia && (
                      <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                        <Camera className="w-4 h-4 mb-0.5" />
                        <span>Change</span>
                      </div>
                    )}
                  </div>

                  {/* Username, Tag, Pronouns, Status Pill & Right Quick Action Buttons */}
                  <div className="flex-1 min-w-0 pt-1 sm:pt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2
                          className={`text-lg sm:text-[21px] font-bold text-white leading-tight break-words ${namePres.className}`}
                          style={namePres.style}
                        >
                          {cleanDisplayName}
                        </h2>
                        <PetInline pet={activePet} size="md" />
                        <BotBadgeInline isBot={profile.isBot} />
                        <VerifiedBadgeInline verified={profile.verified} size="md" />
                        <GuildTagInline guildTag={guildTag} />
                        <RankBadgeInline rank={resolvedRank} />
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-white/60 flex-wrap">
                        <span className="font-medium">@{cleanUsername}</span>
                        {cleanPronouns && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-0.5 text-white/75">
                              <span>{cleanPronouns}</span>
                              {isOwnProfile && onEditProfile && (
                                <button
                                  type="button"
                                  onClick={() => onEditProfile('identity')}
                                  aria-label="Edit pronouns"
                                  className="text-white/45 hover:text-white transition-colors cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="pt-1">
                        <div className="inline-flex items-center gap-2 max-w-full px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/[0.09] text-xs text-white/80">
                          {activity ? (
                            <>
                              <Gamepad2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                              <span className="truncate text-emerald-200 font-medium">
                                Playing {activity.gameName}
                              </span>
                            </>
                          ) : (
                            <>
                              {resolvedCustomEmoji ? (
                                <span className="shrink-0 leading-none">
                                  <TwemojiText text={resolvedCustomEmoji} />
                                </span>
                              ) : resolvedCustomText ? (
                                <Headphones className="w-3.5 h-3.5 text-white/55 shrink-0" />
                              ) : (
                                <PresenceDot status={resolvedStatus} size="xs" ringColor="#191921" />
                              )}
                              <span className="truncate">
                                {resolvedCustomText ? (
                                  <TwemojiText text={resolvedCustomText} />
                                ) : (
                                  STATUS_LABELS[resolvedStatus]
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Quick Action Icon Cluster */}
                    <div className="flex items-center gap-1.5 shrink-0 relative" ref={moreMenuRef}>
                      {socialActions ? (
                        <>
                          {socialActions.onMessage && (
                            <button
                              type="button"
                              disabled={Boolean(socialActions.busyAction)}
                              onClick={socialActions.onMessage}
                              title={
                                socialActions.dmAllowed
                                  ? 'Send Direct Message'
                                  : socialActions.dmReason || 'Direct messages restricted'
                              }
                              aria-label="Send Direct Message"
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 ${
                                socialActions.dmAllowed
                                  ? 'bg-white/[0.08] hover:bg-white text-white hover:text-black border-white/15'
                                  : 'bg-white/[0.04] text-white/45 border-white/10'
                              }`}
                            >
                              {socialActions.dmAllowed ? (
                                <MessageSquare className="w-4 h-4" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}

                          {socialActions.isBlocked ? (
                            socialActions.onUnblock && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onUnblock}
                                title="Unblock User"
                                aria-label="Unblock User"
                                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-emerald-500/20 border border-white/15 hover:border-emerald-400/40 text-white hover:text-emerald-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <ShieldOff className="w-4 h-4" />
                              </button>
                            )
                          ) : socialActions.areFriends ? (
                            socialActions.onRemoveFriend && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onRemoveFriend}
                                title="Friends (click to remove)"
                                aria-label="Remove Friend"
                                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/40 text-emerald-300 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <UserCheck className="w-4 h-4" />
                              </button>
                            )
                          ) : socialActions.incomingRequest ? (
                            socialActions.onAcceptFriend && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onAcceptFriend}
                                title="Accept Friend Request"
                                aria-label="Accept Friend Request"
                                className="w-8 h-8 rounded-lg bg-white text-black hover:bg-neutral-200 border border-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            )
                          ) : socialActions.outgoingRequest ? (
                            socialActions.onCancelFriend && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onCancelFriend}
                                title="Pending Friend Request (click to cancel)"
                                aria-label="Cancel Friend Request"
                                className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-amber-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <UserMinus className="w-4 h-4" />
                              </button>
                            )
                          ) : (
                            socialActions.onAddFriend && (
                              <button
                                type="button"
                                disabled={!socialActions.friendAllowed || Boolean(socialActions.busyAction)}
                                onClick={socialActions.onAddFriend}
                                title={
                                  socialActions.friendAllowed
                                    ? 'Send Friend Request'
                                    : socialActions.friendReason || 'Not accepting friend requests'
                                }
                                aria-label="Send Friend Request"
                                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${
                                  socialActions.friendAllowed
                                    ? 'bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-white/85 hover:text-white cursor-pointer'
                                    : 'bg-white/[0.03] border-white/10 text-white/35 cursor-not-allowed'
                                }`}
                              >
                                <UserPlus className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </>
                      ) : (
                        onSwitchAccount && (
                          <button
                            type="button"
                            onClick={onSwitchAccount}
                            title="Switch Account"
                            aria-label="Switch Account"
                            className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="w-4 h-4" />
                          </button>
                        )
                      )}

                      <button
                        type="button"
                        onClick={handleCopyHandle}
                        title={copiedHandle ? 'Copied @username!' : 'Copy @username'}
                        aria-label="Copy username"
                        className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        {copiedHandle ? (
                          <Check className="w-4 h-4 text-emerald-300" />
                        ) : (
                          <Link2 className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setMoreMenuOpen((v) => !v)}
                        title="More options"
                        aria-label="More options"
                        aria-expanded={moreMenuOpen}
                        className="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      {moreMenuOpen && (
                        <div className="absolute right-0 top-10 z-50 w-48 discord-glass-popover rounded-xl p-1.5 shadow-2xl space-y-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleCopyUserId();
                              setMoreMenuOpen(false);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-white/60" />
                            <span>{copiedId ? 'Copied ID!' : 'Copy User ID'}</span>
                          </button>
                          {isOwnProfile && onEditProfile && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                onEditProfile('identity');
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-white/60" />
                              <span>Edit Profile</span>
                            </button>
                          )}
                          {onSwitchAccount && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                onSwitchAccount();
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-white/85 hover:text-white hover:bg-white/[0.1] flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5 text-white/60" />
                              <span>Switch Account</span>
                            </button>
                          )}
                          {socialActions && !socialActions.isBlocked && socialActions.onBlock && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                socialActions.onBlock?.();
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-rose-300 hover:bg-rose-500/15 flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              <span>Block User</span>
                            </button>
                          )}
                          {socialActions && socialActions.isBlocked && socialActions.onUnblock && (
                            <button
                              type="button"
                              onClick={() => {
                                setMoreMenuOpen(false);
                                socialActions.onUnblock?.();
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-medium text-emerald-300 hover:bg-emerald-500/15 flex items-center gap-2 transition-colors cursor-pointer"
                            >
                              <ShieldOff className="w-3.5 h-3.5" />
                              <span>Unblock User</span>
                            </button>
                          )}
                          {adminDeleteAction && (
                            <button
                              type="button"
                              disabled={Boolean(adminDeleteAction.busy)}
                              onClick={() => {
                                setMoreMenuOpen(false);
                                adminDeleteAction.onDelete();
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg text-left text-xs font-semibold text-rose-200 hover:bg-rose-600/80 hover:text-white flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {adminDeleteAction.busy
                                  ? 'Deleting...'
                                  : adminDeleteAction.label || 'Delete Account'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Inline Social Banners (Incoming Request / Blocked / Errors) */}
                {socialActions &&
                  (socialActions.incomingRequest ||
                    socialActions.isBlocked ||
                    socialActions.actionError) && (
                    <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/[0.05] border border-white/10">
                      {socialActions.incomingRequest && (
                        <>
                          <span className="text-xs text-white/80">
                            {cleanDisplayName} sent you a friend request
                          </span>
                          <div className="flex items-center gap-1.5">
                            {socialActions.onAcceptFriend && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onAcceptFriend}
                                className="h-7 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
                            {socialActions.onDeclineFriend && (
                              <button
                                type="button"
                                disabled={Boolean(socialActions.busyAction)}
                                onClick={socialActions.onDeclineFriend}
                                className="h-7 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-white/80 cursor-pointer"
                              >
                                Ignore
                              </button>
                            )}
                          </div>
                        </>
                      )}
                      {socialActions.isBlocked && (
                        <>
                          <span className="text-xs text-rose-200/90">
                            You have blocked this user
                          </span>
                          {socialActions.onUnblock && (
                            <button
                              type="button"
                              disabled={Boolean(socialActions.busyAction)}
                              onClick={socialActions.onUnblock}
                              className="h-7 px-3 rounded-lg bg-white/[0.1] hover:bg-white/[0.2] text-xs font-semibold text-white cursor-pointer"
                            >
                              Unblock
                            </button>
                          )}
                        </>
                      )}
                      {socialActions.actionError && (
                        <p className="text-xs font-medium text-rose-300 w-full">
                          {socialActions.actionError}
                        </p>
                      )}
                    </div>
                  )}

                {/* 2-Column Bento Grid */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* 1. Links */}
                  <section aria-label="Links" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <Link2 className="w-3.5 h-3.5 text-white/55" />
                        <span>Links</span>
                      </div>
                      {profileLinks.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setAllLinksModalOpen(true)}
                          className="text-[11px] font-medium text-white/55 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>View all</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      ) : isOwnProfile && onEditProfile ? (
                        <button
                          type="button"
                          onClick={() => onEditProfile('links-widgets')}
                          className="text-[11px] font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
                        >
                          + Add
                        </button>
                      ) : null}
                    </div>

                    {profileLinks.length > 0 ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        {profileLinks.slice(0, 4).map((lnk) => (
                          <Tooltip
                            key={lnk.id}
                            content={`${lnk.label} · ${getCleanLinkHost(lnk.url)}`}
                            side="top"
                          >
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={lnk.label}
                              className="w-11 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.15] border border-white/10 hover:border-white/25 flex items-center justify-center transition-colors"
                            >
                              {renderPlatformIcon(lnk.platform)}
                            </a>
                          </Tooltip>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-white/40 py-1">No links added yet</p>
                    )}
                  </section>

                  {/* 2. Badges */}
                  <section aria-label="Badges" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <Shield className="w-3.5 h-3.5 text-white/55" />
                        <span>Badges</span>
                      </div>
                    </div>

                    {equippedBadges.length > 0 || profile.verified || profile.isBot || resolvedRank ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        {profile.verified && (
                          <span className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                            <VerifiedBadgeInline verified size="sm" />
                          </span>
                        )}
                        {profile.isBot && (
                          <span className="px-2 h-9 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                            <BotBadgeInline isBot compact />
                          </span>
                        )}
                        {resolvedRank && (
                          <span className="px-2.5 h-9 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center">
                            <RankBadgeInline rank={resolvedRank} compact />
                          </span>
                        )}
                        {equippedBadges.map((badge) => (
                          <Tooltip key={badge.id} content={badge.name} side="top">
                            <span className="w-9 h-9 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center hover:border-white/25 transition-colors">
                              <img
                                src={badge.imageUrl}
                                alt={badge.name}
                                referrerPolicy="no-referrer"
                                draggable={false}
                                className="w-4 h-4 object-contain"
                              />
                            </span>
                          </Tooltip>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-white/40 py-1">No badges equipped</p>
                    )}
                  </section>

                  {/* 3. Profile Music */}
                  <section aria-label="Profile Music" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <Music2 className="w-3.5 h-3.5 text-white/55" />
                        <span>Profile Music</span>
                      </div>
                      {profile.profileMusicUrl ? (
                        <button
                          type="button"
                          onClick={() => setMusicMuted((m) => !m)}
                          aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                          className="w-6 h-6 rounded-md text-white/50 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          {musicMuted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      ) : isOwnProfile && onEditProfile ? (
                        <button
                          type="button"
                          onClick={() => onEditProfile('appearance')}
                          className="text-[11px] font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
                        >
                          + Add
                        </button>
                      ) : null}
                    </div>

                    {profile.profileMusicUrl ? (
                      <div className="flex items-center gap-3">
                        <audio
                          ref={musicAudioRef}
                          src={profile.profileMusicUrl}
                          loop
                          preload="metadata"
                          onTimeUpdate={(e) => setMusicTime(e.currentTarget.currentTime)}
                          onLoadedMetadata={(e) => setMusicDuration(e.currentTarget.duration || 0)}
                          onPlay={() => setMusicPlaying(true)}
                          onPause={() => setMusicPlaying(false)}
                        />
                        <div className="w-11 h-11 rounded-lg bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                          <Music2 className="w-5 h-5 text-white/55" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div>
                            <p className="text-xs font-semibold text-white truncate leading-tight">
                              {profile.profileMusicTitle?.trim() || 'Profile Theme'}
                            </p>
                            <p className="text-[11px] text-white/50 truncate leading-tight mt-0.5">
                              {profile.profileMusicArtist?.trim() || 'Profile Music'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={0}
                              max={musicDuration > 0 ? musicDuration : 1}
                              step={0.1}
                              value={Math.min(musicTime, musicDuration || 0)}
                              aria-label="Seek profile music"
                              onChange={(e) => {
                                const next = Number(e.target.value);
                                setMusicTime(next);
                                if (musicAudioRef.current) {
                                  musicAudioRef.current.currentTime = next;
                                }
                              }}
                              className="flex-1 h-1 accent-white bg-white/15 rounded-full cursor-pointer"
                            />
                            <span className="text-[10px] text-white/45 tabular-nums shrink-0">
                              {formatMusicTime(musicTime)}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={toggleProfileMusic}
                          aria-label={musicPlaying ? 'Pause profile music' : 'Play profile music'}
                          className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white text-white hover:text-black flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                        >
                          {musicPlaying ? (
                            <Pause className="w-3.5 h-3.5 fill-current" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 opacity-65">
                        <div className="w-11 h-11 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-center shrink-0">
                          <Music2 className="w-5 h-5 text-white/35" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white/60 truncate">
                            No track selected
                          </p>
                          <p className="text-[11px] text-white/35 truncate">
                            Profile Music
                          </p>
                        </div>
                      </div>
                    )}
                  </section>

                  {/* 4. Roles */}
                  <section aria-label="Roles" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <Users className="w-3.5 h-3.5 text-white/55" />
                        <span>Roles</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {assignedRoles.map((role) => {
                        const allowed = Boolean(
                          canManageRoles &&
                            onToggleRole &&
                            (canToggleRole ? canToggleRole(role) : true),
                        );
                        const pres = buildRoleNamePresentation(role);
                        return (
                          <span
                            key={role.id}
                            style={{
                              borderColor: hexToRgba(role.colorStart, 0.35),
                              backgroundColor: hexToRgba(role.colorStart, 0.12),
                            }}
                            className="px-2.5 py-1 rounded-full text-xs font-medium inline-flex items-center gap-1.5 border"
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: role.colorStart }}
                            />
                            <RoleIconGlyph
                              icon={role.icon}
                              color={role.colorStart}
                              className="w-3 h-3 shrink-0"
                            />
                            <span className={pres.className} style={pres.style}>
                              {role.name}
                            </span>
                            {allowed ? (
                              <button
                                type="button"
                                onClick={() => onToggleRole?.(role.id)}
                                title={`Remove ${role.name}`}
                                aria-label={`Remove ${role.name}`}
                                className="ml-0.5 w-3.5 h-3.5 rounded-full hover:bg-white/15 text-white/60 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            ) : canManageRoles ? (
                              <span
                                title={`Locked: "${role.name}" is ranked equal to or above your highest role`}
                                className="text-white/45 inline-flex items-center"
                              >
                                <Lock className="w-2.5 h-2.5" />
                              </span>
                            ) : null}
                          </span>
                        );
                      })}

                      {assignableRoles.length > 0 && onToggleRole && (
                        <div ref={roleDropdownRef} className="relative shrink-0">
                          <button
                            ref={roleTriggerRef}
                            type="button"
                            aria-expanded={roleDropdownOpen}
                            aria-haspopup="menu"
                            aria-label="Add or manage roles"
                            onClick={() => setRoleDropdownOpen((v) => !v)}
                            className="w-7 h-7 rounded-full bg-white/[0.07] hover:bg-white/[0.16] border border-white/12 text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          {renderRolePickerPortal()}
                        </div>
                      )}

                      {assignedRoles.length === 0 && assignableRoles.length === 0 && (
                        <p className="text-xs text-white/40 py-0.5">No server roles</p>
                      )}
                    </div>
                  </section>

                  {/* 5. Profile Gallery */}
                  <section aria-label="Profile Gallery" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <Images className="w-3.5 h-3.5 text-white/55" />
                        <span>Profile Gallery</span>
                      </div>
                      {profileGallery.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setLightboxIndex(0)}
                          className="text-[11px] font-medium text-white/55 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>View all</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      )}
                    </div>

                    {profileGallery.length > 0 || (isOwnProfile && onEditProfile) ? (
                      <div className="grid grid-cols-4 gap-2">
                        {gallerySlots.map((item, idx) => {
                          const extraCount =
                            idx === gallerySlots.length - 1 &&
                            profileGallery.length > gallerySlots.length
                              ? profileGallery.length - gallerySlots.length
                              : 0;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxIndex(idx);
                              }}
                              title={item.caption || `View gallery image ${idx + 1}`}
                              className="relative aspect-square rounded-lg overflow-hidden border border-white/12 bg-black/50 group cursor-pointer"
                            >
                              <img
                                src={item.url}
                                alt={item.caption || `Gallery photo ${idx + 1}`}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                              />
                              {extraCount > 0 && (
                                <div className="absolute inset-0 bg-black/65 flex items-center justify-center text-xs font-bold text-white tabular-nums">
                                  +{extraCount}
                                </div>
                              )}
                            </button>
                          );
                        })}
                        {isOwnProfile && onEditProfile && (
                          <button
                            type="button"
                            onClick={() => onEditProfile('gallery')}
                            title="Add gallery photo"
                            aria-label="Add gallery photo"
                            className="aspect-square rounded-lg border border-dashed border-white/22 hover:border-white/50 bg-white/[0.02] hover:bg-white/[0.07] flex items-center justify-center text-white/50 hover:text-white transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-white/40 py-1">No gallery photos yet</p>
                    )}
                  </section>

                  {/* 6. About Me */}
                  <section aria-label="About Me" className={bentoTileClass}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-white/80">
                        <FileText className="w-3.5 h-3.5 text-white/55" />
                        <span>About Me</span>
                      </div>
                    </div>

                    {!profile.aboutMe.trim() ? (
                      <p className="text-xs text-white/40">
                        No bio added yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {bioText && (
                          <p className="text-xs text-white/82 whitespace-pre-wrap break-words leading-relaxed max-h-24 overflow-y-auto pr-0.5">
                            {bioText}
                          </p>
                        )}
                        {bioSpotifyEmbeds.length > 0 && (
                          <div className="space-y-1.5">
                            {bioSpotifyEmbeds.map((embed) => (
                              <div
                                key={`${embed.type}_${embed.id}`}
                                className="rounded-lg overflow-hidden border border-[#1DB954]/30 bg-black/70"
                              >
                                <iframe
                                  title={`Spotify ${embed.type}`}
                                  src={embed.embedUrl}
                                  width="100%"
                                  height={embed.height}
                                  allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                                  loading="lazy"
                                  className="block w-full border-0 bg-[#121212]"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>

                  {/* 7. Profile Views */}
                  <section aria-label="Profile Views" className={bentoTileClass}>
                    <div className="flex items-center gap-2 text-xs font-semibold text-white/65">
                      <Eye className="w-3.5 h-3.5 text-white/50" />
                      <span>Profile Views</span>
                    </div>
                    <p
                      title={
                        typeof profileViewsCount === 'number'
                          ? `${profileViewsCount.toLocaleString()} profile views`
                          : undefined
                      }
                      className="text-base font-bold text-white tabular-nums"
                    >
                      {formatCompactCount(profileViewsCount ?? 0)}
                    </p>
                  </section>

                  {/* 8. Member Since */}
                  <section aria-label="Member Since" className={bentoTileClass}>
                    <div className="flex items-center gap-2 text-xs font-semibold text-white/65">
                      <Calendar className="w-3.5 h-3.5 text-white/50" />
                      <span>Member Since</span>
                    </div>
                    <p className="text-base font-bold text-white">
                      {memberSinceLabel}
                    </p>
                  </section>
                </div>

                {/* Custom Widgets (when configured) */}
                {visibleWidgets.length > 0 && (
                  <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {visibleWidgets.map((widget) => renderWidgetItem(widget))}
                  </div>
                )}

                {/* Mutual Servers (when viewing another user) */}
                {socialActions?.mutualServerNames && (
                  <div className={`relative z-10 ${bentoTileClass}`}>
                    <p className="text-xs font-semibold text-white/75 tabular-nums">
                      Mutual Servers ({socialActions.mutualServerNames.length})
                    </p>
                    {socialActions.mutualServerNames.length > 0 ? (
                      <p className="text-xs text-white/70 leading-snug break-words">
                        {socialActions.mutualServerNames.join(', ')}
                      </p>
                    ) : (
                      <p className="text-xs text-white/40">No mutual servers</p>
                    )}
                  </div>
                )}

                {footerContent && (
                  <div className="relative z-10 pt-2 border-t border-white/10">
                    {footerContent}
                  </div>
                )}
              </div>
            </div>

            <ProfileFrameOverlay frame={activeFrame} order="front" targetWidth={targetWidth} />
          </div>
        </div>

        {belowCenterContent}

        {/* View All Links Modal */}
        {allLinksModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setAllLinksModalOpen(false)}
              role="dialog"
              aria-modal="true"
              aria-label="Profile Links"
              className="fixed inset-0 z-[140] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="discord-glass-popover w-full max-w-[380px] rounded-2xl p-4 space-y-3 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-white/70" />
                    <h3 className="text-sm font-bold text-white">
                      {cleanDisplayName}&apos;s Links
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAllLinksModalOpen(false)}
                    aria-label="Close links"
                    className="w-7 h-7 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-0.5">
                  {profileLinks.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 hover:border-white/25 transition-colors group"
                    >
                      <span className="w-8 h-8 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                        {renderPlatformIcon(lnk.platform)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white truncate">
                          {lnk.label}
                        </p>
                        <p className="text-[11px] text-white/45 truncate">
                          {getCleanLinkHost(lnk.url)}
                        </p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-white/40 group-hover:text-white/80 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </div>,
            document.body,
          )}
      {renderGalleryLightbox()}
      </div>
    );
  }

  return (
    <div className="w-full overflow-visible">
      {/* Center Main Profile Card (Compact Sidebar / Settings Preview Layout) */}
      <div className="w-full overflow-visible">
        <div
          className="relative overflow-visible w-full"
          style={{
            paddingTop: extraTop > 0 ? `${extraTop}px` : undefined,
            paddingBottom: extraBottom > 0 ? `${extraBottom}px` : undefined,
            paddingLeft: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
            paddingRight: extraHorizontal > 0 ? `${extraHorizontal}px` : undefined,
          }}
        >
          <div ref={cardRef} className="relative overflow-visible w-full">
            {/* Back layers of Profile Frame */}
            <ProfileFrameOverlay frame={activeFrame} order="back" targetWidth={targetWidth} />

            <div
              className="mac-glass rounded-xl overflow-hidden border border-white/15 relative z-10 flex flex-col shadow-2xl"
              style={themedOuterStyle}
            >
              {/* Looping Profile Effect Overlay */}
              <ProfileEffectOverlay effect={activeEffect} />

              {/* Banner */}
              <div
                onClick={interactiveMedia ? onClickBanner : undefined}
                role={interactiveMedia ? 'button' : undefined}
                tabIndex={interactiveMedia ? 0 : undefined}
                onKeyDown={
                  interactiveMedia
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') onClickBanner?.();
                      }
                    : undefined
                }
                title={interactiveMedia ? 'Click to upload or change banner' : undefined}
                className={`relative shrink-0 ${interactiveMedia ? 'group cursor-pointer' : ''}`}
              >
                <BannerMedia
                  bannerUrl={profile.bannerUrl}
                  bannerColor={profile.bannerColor}
                  bannerCrop={profile.bannerCrop}
                  heightClass={isFull ? 'h-[78px] sm:h-[84px]' : 'h-[64px] sm:h-[72px]'}
                />
                {interactiveMedia && (
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white z-10">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Change Banner</span>
                  </div>
                )}
              </div>

              <div
                className={`px-2.5 pb-2.5 relative z-10 flex-1 flex flex-col ${
                  interactiveMedia ? 'group/bg' : ''
                }`}
              >
                {/* 2nd Banner / Lower Profile Backdrop (from bottom of top banner to end of profile) */}
                {profile.profileBgUrl && (
                  <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                    <img
                      src={profile.profileBgUrl}
                      alt="Profile backdrop"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none transition-opacity duration-150"
                      style={{
                        opacity: profile.profileBgOpacity ?? 1,
                        transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                        transformOrigin: 'center center',
                      }}
                    />
                  </div>
                )}

                {interactiveMedia && onClickProfileBg && (
                  <button
                    type="button"
                    onClick={onClickProfileBg}
                    title="Click to upload or change lower profile backdrop"
                    className="absolute top-2 right-2 z-20 px-2 py-1 rounded-md bg-black/75 hover:bg-black/90 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-white flex items-center gap-1 opacity-85 md:opacity-0 md:group-hover/bg:opacity-100 transition-opacity cursor-pointer shadow-lg"
                  >
                    <Camera className="w-3 h-3" />
                    <span>{profile.profileBgUrl ? 'Backdrop' : 'Add Backdrop'}</span>
                  </button>
                )}

                {/* Overlapping Avatar + Avatar Decoration (+ Status Bubble in Full Profile) */}
                <div
                  className={
                    isFull
                      ? '-mt-9 mb-2 flex items-start gap-2.5 relative z-20 overflow-visible'
                      : 'relative z-20 overflow-visible'
                  }
                >
                  <div
                    onClick={interactiveMedia ? onClickAvatar : undefined}
                    role={interactiveMedia ? 'button' : undefined}
                    tabIndex={interactiveMedia ? 0 : undefined}
                    onKeyDown={
                      interactiveMedia
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') onClickAvatar?.();
                          }
                        : undefined
                    }
                    title={interactiveMedia ? 'Click to upload or change avatar' : undefined}
                    style={
                      profileTheme
                        ? {
                            boxShadow: `0 0 0 4px ${profileTheme.primaryColor}`,
                          }
                        : undefined
                    }
                    className={`${isFull ? '' : '-mt-8 mb-2'} w-[64px] h-[64px] rounded-full ${
                      profileTheme ? '' : 'ring-[4px] ring-[#0d0d0d]'
                    } relative z-20 overflow-visible shrink-0 ${
                      interactiveMedia ? 'group cursor-pointer' : ''
                    }`}
                  >
                    <AvatarMedia
                      avatarUrl={profile.avatarUrl}
                      avatarColor={profile.avatarColor}
                      avatarCrop={profile.avatarCrop}
                      sizeClass="w-[64px] h-[64px]"
                      logoClass="w-9 h-9"
                      decorationAsset={decorationAsset}
                      decorationAnimate
                    />
                    <PresenceDot
                      status={resolvedStatus}
                      size="md"
                      ringColor={avatarRingColor}
                      className="absolute -bottom-0.5 -right-0.5 z-30"
                    />
                    {interactiveMedia && (
                      <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[9px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                        <Camera className="w-3.5 h-3.5 mb-0.5" />
                        <span>Change</span>
                      </div>
                    )}
                  </div>

                  {isFull && (
                    <div className="relative flex-1 min-w-0 -mt-3.5 mr-6 flex items-start">
                      <div className="relative max-w-full rounded-2xl px-2.5 py-1.5 bg-[#0a0a0a]/90 backdrop-blur-md border border-white/22 shadow-[0_8px_22px_rgba(0,0,0,0.82)]">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-2 bottom-1.5 w-2.5 h-2.5 rounded-full bg-[#0a0a0a]/92 border border-white/22"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute -left-3.5 -bottom-0.5 w-1.5 h-1.5 rounded-full bg-[#0a0a0a]/92 border border-white/22"
                        />
                        {(resolvedCustomText || resolvedCustomEmoji) ? (
                          <div className="flex items-start gap-1.5 text-[11px] font-medium text-white/95 leading-snug">
                            {resolvedCustomEmoji && (
                              <span className="shrink-0 leading-none mt-0.5">
                                <TwemojiText text={resolvedCustomEmoji} />
                              </span>
                            )}
                            {resolvedCustomText && (
                              <span className="break-words line-clamp-2">
                                <TwemojiText text={resolvedCustomText} />
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/85">
                            <PresenceDot
                              status={resolvedStatus}
                              size="xs"
                              ringColor="#141414"
                            />
                            <span className="truncate">{STATUS_LABELS[resolvedStatus]}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Inner Profile Details Card */}
                <div
                  style={themedInnerStyle}
                  className={`relative z-10 rounded-lg border p-2.5 flex-1 flex flex-col gap-2 ${
                    profileTheme
                      ? ''
                      : profile.profileBgUrl
                        ? 'bg-black/60 border-white/15'
                        : 'bg-black/40 border-white/[0.08]'
                  }`}
                >
                  <div className="space-y-2">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p
                          className={`text-[15px] font-bold text-white leading-tight break-words ${namePres.className}`}
                          style={namePres.style}
                        >
                          {String(profile.displayName ?? '').trim() || String(profile.username ?? '').trim() || 'user'}
                        </p>
                        <PetInline pet={activePet} size="sm" />
                        <BotBadgeInline isBot={profile.isBot} />
                        <VerifiedBadgeInline verified={profile.verified} size="sm" />
                        <GuildTagInline guildTag={guildTag} />
                        <RankBadgeInline rank={resolvedRank} />
                        {equippedBadges.length > 0 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.07] border border-white/12 shadow-sm">
                            <UserBadgesInline badges={equippedBadges} size="sm" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-white/65 mt-0.5 break-words">
                        @{String(profile.username ?? '').trim().replace(/^@+/, '') || 'user'}
                        {String(profile.pronouns ?? '').trim() ? ` · ${String(profile.pronouns ?? '').trim()}` : ''}
                      </p>
                      {!isFull &&
                        (activity ? (
                          <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                            <Gamepad2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">Playing {activity.gameName}</span>
                          </div>
                        ) : (resolvedCustomText || resolvedCustomEmoji) ? (
                          <div className="mt-1.5 inline-flex items-center gap-1.5 max-w-full px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/12 text-[11px] text-white/90">
                            <PresenceDot status={resolvedStatus} size="xs" ringColor="#141414" />
                            {resolvedCustomEmoji && (
                              <span className="shrink-0 leading-none">
                                <TwemojiText text={resolvedCustomEmoji} />
                              </span>
                            )}
                            {resolvedCustomText && (
                              <span className="truncate">
                                <TwemojiText text={resolvedCustomText} />
                              </span>
                            )}
                          </div>
                        ) : (
                          <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-white/55">
                            <PresenceDot status={resolvedStatus} size="xs" ringColor="#141414" />
                            <span>{STATUS_LABELS[resolvedStatus]}</span>
                          </div>
                        ))}
                    </div>

              {profile.profileMusicUrl && (
                <div className="rounded-lg bg-black/45 border border-white/12 px-2.5 py-2 space-y-1.5">
                  <audio
                    ref={musicAudioRef}
                    src={profile.profileMusicUrl}
                    loop
                    preload="metadata"
                    onTimeUpdate={(e) => setMusicTime(e.currentTarget.currentTime)}
                    onLoadedMetadata={(e) => setMusicDuration(e.currentTarget.duration || 0)}
                    onPlay={() => setMusicPlaying(true)}
                    onPause={() => setMusicPlaying(false)}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleProfileMusic}
                      aria-label={musicPlaying ? 'Pause profile music' : 'Play profile music'}
                      className="w-7 h-7 rounded-full bg-white text-black hover:bg-neutral-200 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      {musicPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-white truncate leading-tight">
                        {profile.profileMusicTitle?.trim() || 'Profile Theme'}
                      </p>
                      <p className="text-[10px] text-white/50 truncate leading-tight mt-0.5">
                        {profile.profileMusicArtist?.trim() || 'Profile Music'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMusicMuted((m) => !m)}
                      aria-label={musicMuted ? 'Unmute music' : 'Mute music'}
                      className="w-6 h-6 rounded-md text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      {musicMuted ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={musicDuration > 0 ? musicDuration : 1}
                      step={0.1}
                      value={Math.min(musicTime, musicDuration || 0)}
                      aria-label="Seek profile music"
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setMusicTime(next);
                        if (musicAudioRef.current) {
                          musicAudioRef.current.currentTime = next;
                        }
                      }}
                      className="flex-1 h-1 accent-white bg-white/15 rounded-full cursor-pointer"
                    />
                    <span className="text-[9.5px] text-white/45 tabular-nums shrink-0">
                      {formatMusicTime(musicTime)} / {formatMusicTime(musicDuration)}
                    </span>
                  </div>
                </div>
              )}

              {socialActions && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {socialActions.onMessage && (
                      <button
                        type="button"
                        disabled={Boolean(socialActions.busyAction)}
                        onClick={socialActions.onMessage}
                        title={
                          socialActions.dmAllowed
                            ? 'Send Direct Message'
                            : socialActions.dmReason || 'Direct messages restricted'
                        }
                        className={`flex-1 min-w-[100px] h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                          socialActions.dmAllowed
                            ? 'bg-white text-black hover:bg-neutral-200'
                            : 'bg-white/[0.08] text-white/75 hover:bg-white/[0.14] border border-white/15'
                        }`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                        <span>Message</span>
                        {!socialActions.dmAllowed && (
                          <Lock className="w-3 h-3 opacity-70 shrink-0" />
                        )}
                      </button>
                    )}

                    {socialActions.isBlocked ? (
                      socialActions.onUnblock && (
                        <button
                          type="button"
                          disabled={Boolean(socialActions.busyAction)}
                          onClick={socialActions.onUnblock}
                          className="h-8 px-3 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {socialActions.busyAction === 'unblock' ? 'Unblocking...' : 'Unblock'}
                          </span>
                        </button>
                      )
                    ) : socialActions.areFriends ? (
                      <>
                        {socialActions.onRemoveFriend && (
                          <button
                            type="button"
                            disabled={Boolean(socialActions.busyAction)}
                            onClick={socialActions.onRemoveFriend}
                            title="Remove Friend"
                            className="h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-rose-500/20 border border-white/15 hover:border-rose-400/35 text-xs font-semibold text-white/90 hover:text-rose-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>
                              {socialActions.busyAction === 'remove' ? 'Removing...' : 'Friends'}
                            </span>
                          </button>
                        )}
                      </>
                    ) : socialActions.incomingRequest ? (
                      <>
                        {socialActions.onAcceptFriend && (
                          <button
                            type="button"
                            disabled={Boolean(socialActions.busyAction)}
                            onClick={socialActions.onAcceptFriend}
                            className="h-8 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {socialActions.busyAction === 'accept' ? 'Accepting...' : 'Accept'}
                            </span>
                          </button>
                        )}
                        {socialActions.onDeclineFriend && (
                          <button
                            type="button"
                            disabled={Boolean(socialActions.busyAction)}
                            onClick={socialActions.onDeclineFriend}
                            title="Ignore Request"
                            aria-label="Ignore Friend Request"
                            className="w-8 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    ) : socialActions.outgoingRequest ? (
                      socialActions.onCancelFriend && (
                        <button
                          type="button"
                          disabled={Boolean(socialActions.busyAction)}
                          onClick={socialActions.onCancelFriend}
                          title="Click to cancel friend request"
                          className="h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>
                            {socialActions.busyAction === 'cancel' ? 'Canceling...' : 'Pending'}
                          </span>
                        </button>
                      )
                    ) : (
                      socialActions.onAddFriend && (
                        <button
                          type="button"
                          disabled={!socialActions.friendAllowed || Boolean(socialActions.busyAction)}
                          onClick={socialActions.onAddFriend}
                          title={
                            socialActions.friendAllowed
                              ? 'Send Friend Request'
                              : socialActions.friendReason || 'Not accepting friend requests'
                          }
                          className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                            socialActions.friendAllowed
                              ? 'bg-white/[0.1] hover:bg-white/[0.18] border-white/20 text-white cursor-pointer'
                              : 'bg-white/[0.04] border-white/10 text-white/40 cursor-not-allowed'
                          }`}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>
                            {socialActions.busyAction === 'add' ? 'Sending...' : 'Add Friend'}
                          </span>
                        </button>
                      )
                    )}

                    {!socialActions.isBlocked && socialActions.onBlock && (
                      <button
                        type="button"
                        disabled={Boolean(socialActions.busyAction)}
                        onClick={socialActions.onBlock}
                        title="Block User"
                        aria-label="Block User"
                        className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/12 hover:border-rose-400/35 text-white/60 hover:text-rose-200 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Ban className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {!socialActions.friendAllowed &&
                    !socialActions.areFriends &&
                    !socialActions.isBlocked &&
                    !socialActions.incomingRequest &&
                    !socialActions.outgoingRequest &&
                    socialActions.friendReason && (
                      <p className="text-[11px] text-white/45 leading-snug">
                        {socialActions.friendReason}
                      </p>
                    )}

                  {socialActions.actionError && (
                    <p className="text-[11px] font-medium text-rose-300 leading-snug">
                      {socialActions.actionError}
                    </p>
                  )}
                </div>
              )}

              {(assignedRoles.length > 0 || assignableRoles.length > 0) && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                      Roles
                    </p>
                    {assignableRoles.length > 0 && onToggleRole && (
                      <div ref={roleDropdownRef} className="relative shrink-0">
                        <button
                          ref={roleTriggerRef}
                          type="button"
                          aria-expanded={roleDropdownOpen}
                          aria-haspopup="menu"
                          onClick={() => setRoleDropdownOpen((v) => !v)}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border border-white/18 bg-white/[0.07] hover:bg-white/[0.15] text-white/85 hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Role</span>
                          <ChevronDown
                            className={`w-3 h-3 text-white/60 transition-transform ${
                              roleDropdownOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {roleDropdownOpen &&
                          roleMenuPosition &&
                          typeof document !== 'undefined' &&
                          createPortal(
                            <div
                              ref={roleMenuRef}
                              role="menu"
                              data-profile-role-menu="true"
                              onMouseDown={(e) => e.stopPropagation()}
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                left: `${roleMenuPosition.left}px`,
                                width: `${roleMenuPosition.width}px`,
                                ...(roleMenuPosition.top !== undefined
                                  ? { top: `${roleMenuPosition.top}px` }
                                  : { bottom: `${roleMenuPosition.bottom ?? 8}px` }),
                              }}
                              className="fixed z-[130] discord-glass-popover rounded-xl p-1.5 space-y-1 shadow-2xl"
                            >
                              {assignableRoles.length > 5 && (
                                <input
                                  type="text"
                                  value={roleSearch}
                                  onChange={(e) => setRoleSearch(e.target.value)}
                                  placeholder="Search roles..."
                                  autoFocus
                                  className="w-full h-7 px-2 rounded-md discord-glass-input border text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                                />
                              )}
                              <div
                                style={{ maxHeight: `${roleMenuPosition.maxListHeight}px` }}
                                className="overflow-y-auto space-y-0.5 pr-0.5"
                              >
                                {filteredAssignableRoles.length === 0 ? (
                                  <p className="px-2 py-2 text-[11px] text-white/45 text-center">
                                    No matching roles
                                  </p>
                                ) : (
                                  filteredAssignableRoles.map((role) => {
                                    const has = memberRoleIds?.includes(role.id) ?? false;
                                    const pres = buildRoleNamePresentation(role);
                                    return (
                                      <button
                                        key={role.id}
                                        type="button"
                                        role="menuitemcheckbox"
                                        aria-checked={has}
                                        onClick={() => onToggleRole(role.id)}
                                        className={`w-full px-2 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                          has
                                            ? 'bg-white/[0.11] hover:bg-white/[0.16]'
                                            : 'hover:bg-white/[0.08]'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0">
                                          <span
                                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/20"
                                            style={{ backgroundColor: role.colorStart }}
                                          />
                                          <RoleIconGlyph
                                            icon={role.icon}
                                            color={role.colorStart}
                                            className="w-3.5 h-3.5 shrink-0"
                                          />
                                          <span
                                            className={`truncate ${pres.className}`}
                                            style={pres.style}
                                          >
                                            {role.name}
                                          </span>
                                        </div>
                                        <span
                                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                            has
                                              ? 'bg-white border-white text-black'
                                              : 'border-white/25 bg-black/40 text-transparent'
                                          }`}
                                        >
                                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                                        </span>
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            </div>,
                            document.body,
                          )}
                      </div>
                    )}
                  </div>

                  {assignedRoles.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1 max-h-24 overflow-y-auto pr-0.5">
                      {assignedRoles.map((role) => {
                        const allowed = Boolean(
                          canManageRoles &&
                            onToggleRole &&
                            (canToggleRole ? canToggleRole(role) : true),
                        );
                        const pres = buildRoleNamePresentation(role);
                        return (
                          <span
                            key={role.id}
                            style={{
                              borderColor: hexToRgba(role.colorStart, 0.45),
                              backgroundColor: hexToRgba(role.colorStart, 0.14),
                            }}
                            className="px-2 py-0.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border"
                          >
                            <RoleIconGlyph
                              icon={role.icon}
                              color={role.colorStart}
                              className="w-3 h-3"
                            />
                            <span className={pres.className} style={pres.style}>
                              {role.name}
                            </span>
                            {allowed ? (
                              <button
                                type="button"
                                onClick={() => onToggleRole?.(role.id)}
                                title={`Remove ${role.name}`}
                                aria-label={`Remove ${role.name}`}
                                className="ml-0.5 w-3.5 h-3.5 rounded hover:bg-white/15 text-white/60 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            ) : canManageRoles ? (
                              <span
                                title={`Locked: "${role.name}" is ranked equal to or above your highest role`}
                                className="text-white/45 inline-flex items-center"
                              >
                                <Lock className="w-2.5 h-2.5" />
                              </span>
                            ) : null}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-white/40 italic">
                      No roles assigned yet
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                  About Me
                </p>
                {!profile.aboutMe.trim() ? (
                  <p className="text-xs text-white/35 italic">
                    You can use this space to share a little about yourself.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {bioText && (
                      <p className="text-xs text-white/85 whitespace-pre-wrap break-words leading-snug max-h-24 overflow-y-auto pr-0.5">
                        {bioText}
                      </p>
                    )}
                    {bioSpotifyEmbeds.length > 0 && (
                      <div className="space-y-1.5">
                        {bioSpotifyEmbeds.map((embed) => (
                          <div
                            key={`${embed.type}_${embed.id}`}
                            className="rounded-xl overflow-hidden border border-[#1DB954]/30 bg-black/70 shadow-sm"
                          >
                            <div className="px-2.5 py-1 bg-[#1DB954]/10 border-b border-[#1DB954]/20 flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1DB954]">
                                <Music2 className="w-3 h-3 shrink-0" />
                                <span>Spotify {embed.type}</span>
                              </span>
                              <a
                                href={embed.openUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open in Spotify"
                                className="text-white/55 hover:text-[#1DB954] transition-colors inline-flex items-center gap-1 text-[10px] font-semibold"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                            <iframe
                              title={`Spotify ${embed.type}`}
                              src={embed.embedUrl}
                              width="100%"
                              height={embed.height}
                              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                              loading="lazy"
                              className="block w-full border-0 bg-[#121212]"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {!isFull && profileLinks.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                    Links
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {profileLinks.map((lnk) => (
                      <a
                        key={lnk.id}
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={lnk.url}
                        className="inline-flex items-center gap-1.5 max-w-full px-2 py-1 rounded-md bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 hover:border-white/30 text-[11px] font-medium text-white/90 hover:text-white transition-colors"
                      >
                        {renderPlatformIcon(lnk.platform)}
                        <span className="truncate max-w-[140px]">{lnk.label}</span>
                        <ExternalLink className="w-2.5 h-2.5 text-white/45 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {!isFull && visibleWidgets.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                    Widgets
                  </p>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                    {visibleWidgets.map((widget) => renderWidgetItem(widget))}
                  </div>
                </div>
              )}

              {socialActions?.mutualServerNames && (
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/60 tabular-nums">
                    Mutual Servers ({socialActions.mutualServerNames.length})
                  </p>
                  {socialActions.mutualServerNames.length > 0 ? (
                    <p className="text-xs text-white/80 leading-snug break-words">
                      {socialActions.mutualServerNames.join(', ')}
                    </p>
                  ) : (
                    <p className="text-xs text-white/40">No mutual servers</p>
                  )}
                </div>
              )}

              {profileGallery.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/60 inline-flex items-center gap-1">
                      <Images className="w-3 h-3 text-white/55" />
                      <span>Gallery</span>
                    </p>
                    <span className="text-[10px] font-medium text-white/45 tabular-nums">
                      {profileGallery.length} photo{profileGallery.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {profileGallery.slice(0, 6).map((item, idx) => {
                      const extraCount = idx === 5 ? profileGallery.length - 6 : 0;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxIndex(idx);
                          }}
                          title={item.caption || `View gallery image ${idx + 1}`}
                          className="relative aspect-square rounded-md overflow-hidden border border-white/15 bg-black/50 group cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
                        >
                          <img
                            src={item.url}
                            alt={item.caption || `Gallery photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                          {extraCount > 0 && (
                            <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-xs font-bold text-white tabular-nums">
                              +{extraCount}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                    Member Since
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/80">
                    <img
                      src="/logo.png?v=5"
                      alt=""
                      className="w-3.5 h-3.5 object-contain opacity-90"
                      draggable={false}
                    />
                    <span>
                      {profile.createdAt
                        ? new Date(profile.createdAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })
                        : 'Talky v3'}
                    </span>
                  </div>
                </div>

                {typeof profileViewsCount === 'number' && (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white/55">
                      Profile Views
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-white/80 tabular-nums">
                      <Eye className="w-3 h-3 text-white/55" />
                      <span>{profileViewsCount.toLocaleString()}</span>
                    </div>
                  </div>
                )}
              </div>

              {footerContent && (
                <div className="pt-2 border-t border-white/10">{footerContent}</div>
              )}
              </div>
            </div>
          </div>
        </div>

        {/* Front layers of Profile Frame */}
        <ProfileFrameOverlay frame={activeFrame} order="front" targetWidth={targetWidth} />

        {/* Always-on-top Close Button (rendered above decorative frame artwork & borders) */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            style={{
              top: extraTop > 10 ? `-${Math.min(extraTop - 2, 10)}px` : '8px',
              right: extraHorizontal >= 6 ? '-6px' : '8px',
            }}
            className="absolute z-[60] w-7 h-7 rounded-full bg-black/90 hover:bg-white border border-white/45 text-white hover:text-black flex items-center justify-center transition-colors shadow-[0_6px_22px_rgba(0,0,0,0.9)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5 stroke-[2.25]" />
          </button>
        )}
          </div>
        </div>

        {belowCenterContent}
      </div>

      {renderGalleryLightbox()}
    </div>
  );
}
