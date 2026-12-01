import { useEffect, useRef, useState } from 'react';
import { Award, Camera, Check, ChevronDown, Lock, Plus, Star, X } from 'lucide-react';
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
import { getEffectiveStars, getUserStarFlair } from '../lib/stars';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import { RoleIconGlyph } from './StatusIndicator';
import { UserBadgesInline } from './BadgeStrip';

interface ProfileCardProps {
  profile: UserProfile;
  globalBadges?: GlobalBadge[];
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
  onTipStars?: (amount: number) => Promise<{ ok: boolean; error?: string }>;
}

export function ProfileCard({
  profile,
  globalBadges = [],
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
  onTipStars,
}: ProfileCardProps) {
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [tippingAmount, setTippingAmount] = useState<number | null>(null);
  const [tipStatus, setTipStatus] = useState<{ tone: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const roleDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRoleDropdownOpen(false);
    setRoleSearch('');
    setTipStatus(null);
    setTippingAmount(null);
  }, [profile.id]);

  useEffect(() => {
    if (!roleDropdownOpen) return;
    function handleOutside(e: MouseEvent) {
      if (
        roleDropdownRef.current &&
        !roleDropdownRef.current.contains(e.target as Node)
      ) {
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
  const targetWidth = 340;
  const frameScale = frameItem ? targetWidth / (frameItem.inner_width || 1200) : 1;
  const extraTop = frameItem ? Math.ceil((frameItem.overflow_top ?? 0) * frameScale) : 0;
  const extraBottom = frameItem ? Math.ceil((frameItem.overflow_bottom ?? 0) * frameScale) : 0;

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
  const profileStars = getEffectiveStars(profile);
  const starFlair = getUserStarFlair(profile);

  const themedOuterStyle = profileTheme
    ? {
        background: `linear-gradient(180deg, ${hexToRgba(profileTheme.primaryColor, 0.96)} 0%, ${hexToRgba(profileTheme.accentColor, 0.94)} 100%)`,
        borderColor: hexToRgba(profileTheme.accentColor, 0.55),
      }
    : undefined;

  const themedInnerStyle = profileTheme
    ? {
        background: profile.profileBgUrl
          ? 'rgba(10, 12, 18, 0.68)'
          : 'linear-gradient(180deg, rgba(10, 12, 18, 0.6) 0%, rgba(10, 12, 18, 0.72) 100%)',
        borderColor: hexToRgba(profileTheme.accentColor, 0.3),
      }
    : undefined;

  return (
    <div
      className="relative overflow-visible w-full"
      style={{
        marginTop: extraTop > 0 ? `${extraTop}px` : undefined,
        marginBottom: extraBottom > 0 ? `${extraBottom}px` : undefined,
      }}
    >
      {/* Back layers of Profile Frame */}
      <ProfileFrameOverlay frame={activeFrame} order="back" targetWidth={targetWidth} />

      <div
        className="mac-glass rounded-xl overflow-hidden border border-white/15 relative z-10 min-h-[490px] flex flex-col"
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
            heightClass="h-[120px]"
          />
          {interactiveMedia && (
            <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white z-10">
              <Camera className="w-3.5 h-3.5" />
              <span>Change Banner</span>
            </div>
          )}
        </div>

        <div
          className={`px-4 pb-4 relative z-10 flex-1 flex flex-col ${
            interactiveMedia ? 'group/bg' : ''
          }`}
        >
          {/* Opaque 2nd Banner / Lower Profile Backdrop (from bottom of top banner to end of profile) */}
          {profile.profileBgUrl && (
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#101012]">
              <img
                src={profile.profileBgUrl}
                alt="Profile backdrop"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
                style={{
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
              className="absolute top-2.5 right-3 z-20 px-2.5 py-1 rounded-md bg-black/75 hover:bg-black/90 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-white flex items-center gap-1 opacity-85 md:opacity-0 md:group-hover/bg:opacity-100 transition-opacity cursor-pointer shadow-lg"
            >
              <Camera className="w-3 h-3" />
              <span>{profile.profileBgUrl ? 'Backdrop' : 'Add Backdrop'}</span>
            </button>
          )}

          {/* Overlapping Avatar + Avatar Decoration */}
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
                    boxShadow: `0 0 0 6px ${profileTheme.primaryColor}`,
                  }
                : undefined
            }
            className={`-mt-11 mb-3.5 w-[88px] h-[88px] rounded-full ${
              profileTheme ? '' : 'ring-[6px] ring-[#141414]'
            } relative z-20 overflow-visible shrink-0 ${
              interactiveMedia ? 'group cursor-pointer' : ''
            }`}
          >
            <AvatarMedia
              avatarUrl={profile.avatarUrl}
              avatarColor={profile.avatarColor}
              avatarCrop={profile.avatarCrop}
              sizeClass="w-[88px] h-[88px]"
              logoClass="w-12 h-12"
              decorationAsset={decorationAsset}
              decorationAnimate
            />
            {interactiveMedia && (
              <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[9px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                <Camera className="w-4 h-4 mb-0.5" />
                <span>Change</span>
              </div>
            )}
          </div>

          {/* Full-Size Inner Profile Details Card */}
          <div
            style={themedInnerStyle}
            className={`relative z-10 rounded-lg border p-4 flex-1 flex flex-col justify-between gap-4 ${
              profileTheme
                ? ''
                : profile.profileBgUrl
                  ? 'bg-black/55 border-white/15'
                  : 'bg-black/35 border-white/[0.08]'
            }`}
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p
                    className={`text-xl font-bold text-white leading-tight break-words ${namePres.className}`}
                    style={namePres.style}
                  >
                    {profile.displayName.trim() || profile.username.trim() || 'user'}
                  </p>
                  {equippedBadges.length > 0 && (
                    <span className="inline-flex items-center px-1.5 py-1 rounded-md bg-white/[0.06] border border-white/10">
                      <UserBadgesInline badges={equippedBadges} size="sm" />
                    </span>
                  )}
                </div>
                <p className="text-xs text-white/65 mt-0.5 break-words">
                  @{profile.username.trim().replace(/^@+/, '') || 'user'}
                  {profile.pronouns.trim() ? ` · ${profile.pronouns.trim()}` : ''}
                </p>
                <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-amber-300 tabular-nums">
                    <Star className="w-3 h-3 fill-amber-300 shrink-0" />
                    {profileStars.toLocaleString()} Stars
                  </span>
                  {starFlair && (
                    <span
                      className="inline-flex items-center gap-1"
                      style={{ color: starFlair.accentColor }}
                    >
                      · <Award className="w-3 h-3 shrink-0" />
                      {starFlair.label}
                    </span>
                  )}
                </div>
              </div>

              {(assignedRoles.length > 0 || assignableRoles.length > 0) && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Roles
                  </p>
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
                            borderColor: hexToRgba(role.colorStart, 0.45),
                            backgroundColor: hexToRgba(role.colorStart, 0.14),
                          }}
                          className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border"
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
                              className="ml-0.5 w-4 h-4 rounded hover:bg-white/15 text-white/60 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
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
                      <div ref={roleDropdownRef} className="relative">
                        <button
                          type="button"
                          aria-expanded={roleDropdownOpen}
                          aria-haspopup="menu"
                          onClick={() => setRoleDropdownOpen((v) => !v)}
                          className="px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 border border-white/18 bg-white/[0.06] hover:bg-white/[0.14] text-white/85 hover:text-white transition-colors cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Role</span>
                          <ChevronDown
                            className={`w-3 h-3 text-white/60 transition-transform ${
                              roleDropdownOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {roleDropdownOpen && (
                          <div
                            role="menu"
                            className="absolute left-0 top-full mt-1.5 z-40 w-60 rounded-xl bg-[#101218]/98 backdrop-blur-xl border border-white/15 shadow-[0_18px_48px_rgba(0,0,0,0.85)] p-1.5 space-y-1"
                          >
                            {assignableRoles.length > 5 && (
                              <input
                                type="text"
                                value={roleSearch}
                                onChange={(e) => setRoleSearch(e.target.value)}
                                placeholder="Search roles..."
                                autoFocus
                                className="w-full h-7 px-2 rounded-md bg-black/50 border border-white/12 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/35"
                              />
                            )}
                            <div className="max-h-52 overflow-y-auto space-y-0.5 pr-0.5">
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
                                          ? 'bg-white/[0.1] hover:bg-white/[0.14]'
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
                                            ? 'bg-emerald-500 border-emerald-400 text-black'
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
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="pt-3.5 border-t border-white/10 space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                  About Me
                </p>
                {profile.aboutMe.trim() ? (
                  <p className="text-xs text-white/85 whitespace-pre-wrap break-words leading-relaxed">
                    {profile.aboutMe}
                  </p>
                ) : (
                  <p className="text-xs text-white/35 italic">
                    You can use this space to share a little about yourself.
                  </p>
                )}
              </div>
              {onTipStars && (
                <div className="pt-3.5 border-t border-white/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Gift Stars
                  </p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 25, 50, 100].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        disabled={tippingAmount !== null}
                        onClick={async () => {
                          setTippingAmount(amt);
                          setTipStatus(null);
                          const res = await onTipStars(amt);
                          setTippingAmount(null);
                          setTipStatus(
                            res.ok
                              ? { tone: 'ok', text: `Gifted +${amt} Stars!` }
                              : { tone: 'err', text: res.error || 'Could not gift Stars.' },
                          );
                        }}
                        className="h-8 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-bold text-amber-200 tabular-nums inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Star className="w-3 h-3 text-amber-300 fill-amber-300 shrink-0" />
                        <span>{amt}</span>
                      </button>
                    ))}
                  </div>
                  {tipStatus && (
                    <p
                      className={`text-[11px] font-medium ${
                        tipStatus.tone === 'ok' ? 'text-emerald-300' : 'text-rose-300'
                      }`}
                    >
                      {tipStatus.text}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3.5 border-t border-white/10 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                Member Since
              </p>
              <div className="flex items-center gap-2 text-xs text-white/80">
                <img
                  src="/logo.png"
                  alt=""
                  className="w-4 h-4 object-contain opacity-90"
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
          </div>
        </div>
      </div>

      {/* Front layers of Profile Frame */}
      <ProfileFrameOverlay frame={activeFrame} order="front" targetWidth={targetWidth} />
    </div>
  );
}
