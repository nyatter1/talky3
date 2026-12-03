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
  Ban,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Disc3,
  ExternalLink,
  Eye,
  Gamepad2,
  Github,
  Globe,
  Headphones,
  Images,
  Instagram,
  Link2,
  Lock,
  MessageSquare,
  Music2,
  Pause,
  Play,
  Plus,
  Tv,
  UserCheck,
  UserMinus,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import {
  extractSpotifyEmbedsFromBio,
  type ProfileLinkPlatform,
} from '../lib/profileExtras';
import type { UserProfile } from '../lib/storage';
import {
  buildRoleNamePresentation,
  type ServerRole,
} from '../lib/roles';
import { hexToRgba } from '../lib/serverStyles';
import { buildUserNamePresentation } from '../lib/userStyles';
import { getProfileEffectById } from '../lib/profileEffects';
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
  RankBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';
import type { ResolvedGuildTag } from '../lib/guildTags';
import type { EffectiveStatus } from '../lib/servers';
import { TwemojiText } from './Twemoji';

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
  globalBadges?: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  effectiveStatus?: EffectiveStatus;
  customStatusText?: string;
  customStatusEmoji?: string | null;
  onClose?: () => void;
  closeLabel?: string;
  effectIdOverride?: string | null;
  decorationIdOverride?: string | null;
  frameIdOverride?: string | null;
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
}

function formatMusicTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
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
  globalBadges = [],
  globalRanks,
  guildTag,
  effectiveStatus,
  customStatusText,
  customStatusEmoji,
  onClose,
  closeLabel = 'Close profile',
  effectIdOverride,
  decorationIdOverride,
  frameIdOverride,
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
  const cardRef = useRef<HTMLDivElement>(null);
  const musicAudioRef = useRef<HTMLAudioElement>(null);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [musicTime, setMusicTime] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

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
  }, [profile.id]);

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

  return (
    <div
      className={
        isFull
          ? 'w-full flex flex-col md:flex-row items-center md:items-start justify-center gap-3.5 overflow-visible'
          : 'w-full overflow-visible'
      }
    >
      {/* Left Links Section (Full Profile) */}
      {hasLeftLinks && (
        <aside
          aria-label="Profile links"
          className="order-2 md:order-1 w-full max-w-[308px] md:w-[228px] shrink-0"
          style={isFull && extraTop > 0 ? { marginTop: `${extraTop}px` } : undefined}
        >
          <div
            className="mac-glass rounded-xl overflow-hidden border border-white/15 relative shadow-2xl"
            style={themedOuterStyle}
          >
            {profile.profileBgUrl && (
              <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                <img
                  src={profile.profileBgUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none opacity-45"
                  style={{
                    transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                    transformOrigin: 'center center',
                  }}
                />
              </div>
            )}
            <div className="relative z-10 p-3">
              <div
                style={themedInnerStyle}
                className={`rounded-lg border p-2.5 space-y-2 ${
                  profileTheme
                    ? ''
                    : profile.profileBgUrl
                      ? 'bg-black/65 border-white/15'
                      : 'bg-black/40 border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">
                    Links
                  </p>
                  <span className="text-[10px] font-semibold text-white/45 tabular-nums">
                    {profileLinks.length}
                  </span>
                </div>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-0.5">
                  {profileLinks.map((lnk) => (
                    <a
                      key={lnk.id}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={lnk.url}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/10 hover:border-white/28 transition-colors group"
                    >
                      <span className="w-7 h-7 rounded-md bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                        {renderPlatformIcon(lnk.platform)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-white/95 group-hover:text-white truncate leading-tight">
                          {lnk.label}
                        </p>
                        <p className="text-[10px] text-white/45 truncate mt-0.5">
                          {getCleanLinkHost(lnk.url)}
                        </p>
                      </div>
                      <ExternalLink className="w-3 h-3 text-white/40 group-hover:text-white/80 shrink-0 transition-colors" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Center Main Profile Card */}
      <div
        className={
          isFull
            ? 'order-1 md:order-2 w-full max-w-[308px] shrink-0 overflow-visible'
            : 'w-full overflow-visible'
        }
      >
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
                        ((resolvedCustomText || resolvedCustomEmoji) ? (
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

      {/* Right Widgets Section (Full Profile) */}
      {hasRightWidgets && (
        <aside
          aria-label="Profile widgets"
          className="order-3 w-full max-w-[308px] md:w-[258px] shrink-0"
          style={isFull && extraTop > 0 ? { marginTop: `${extraTop}px` } : undefined}
        >
          <div
            className="mac-glass rounded-xl overflow-hidden border border-white/15 relative shadow-2xl"
            style={themedOuterStyle}
          >
            {profile.profileBgUrl && (
              <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-transparent">
                <img
                  src={profile.profileBgUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="w-full h-full object-cover pointer-events-none opacity-45"
                  style={{
                    transform: `translate(${profile.profileBgCrop.x}%, ${profile.profileBgCrop.y}%) scale(${profile.profileBgCrop.scale})`,
                    transformOrigin: 'center center',
                  }}
                />
              </div>
            )}
            <div className="relative z-10 p-3">
              <div
                style={themedInnerStyle}
                className={`rounded-lg border p-2.5 space-y-2 ${
                  profileTheme
                    ? ''
                    : profile.profileBgUrl
                      ? 'bg-black/65 border-white/15'
                      : 'bg-black/40 border-white/[0.08]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-white/65">
                    Widgets
                  </p>
                  <span className="text-[10px] font-semibold text-white/45 tabular-nums">
                    {visibleWidgets.length}
                  </span>
                </div>
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-0.5">
                  {visibleWidgets.map((widget) => renderWidgetItem(widget))}
                </div>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Fullscreen Profile Gallery Lightbox */}
      {lightboxIndex !== null &&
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
                  {String(profile.displayName ?? '').trim() || profile.username} · Gallery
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
        )}
    </div>
  );
}
