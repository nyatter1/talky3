import { Camera, Lock, Plus } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  buildRoleNamePresentation,
  type ServerRole,
} from '../lib/roles';
import { hexToRgba } from '../lib/serverStyles';
import { getProfileEffectById } from '../lib/profileEffects';
import { getAvatarDecorationById, getProfileFrameById } from '../lib/vitroCatalog';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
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
}: ProfileCardProps) {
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

      <div className="mac-glass rounded-xl overflow-hidden border border-white/15 relative z-10 min-h-[490px] flex flex-col">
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

          {/* Overlapping Avatar + Avatar Decoration + Status */}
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
            className={`-mt-11 mb-3.5 w-[88px] h-[88px] rounded-full ring-[6px] ring-[#141414] relative z-20 overflow-visible shrink-0 ${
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
            className={`relative z-10 rounded-lg border p-4 flex-1 flex flex-col justify-between gap-4 ${
              profile.profileBgUrl
                ? 'bg-black/55 border-white/15'
                : 'bg-black/35 border-white/[0.08]'
            }`}
          >
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xl font-bold text-white leading-tight break-words">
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
              </div>

              {(assignedRoles.length > 0 || (canManageRoles && (serverRoles?.length ?? 0) > 0)) && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Roles
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {serverRoles && canManageRoles && onToggleRole
                      ? serverRoles.map((role) => {
                          const has = memberRoleIds?.includes(role.id) ?? false;
                          const allowed = canToggleRole ? canToggleRole(role) : true;
                          const pres = buildRoleNamePresentation(role);
                          if (!allowed && !has) {
                            return (
                              <span
                                key={role.id}
                                title={`Locked: "${role.name}" is ranked equal to or above your highest role`}
                                className="px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 border bg-black/25 border-white/[0.08] opacity-35 cursor-not-allowed"
                              >
                                <Lock className="w-2.5 h-2.5 text-white/55" />
                                <RoleIconGlyph
                                  icon={role.icon}
                                  color={role.colorStart}
                                  className="w-3 h-3"
                                />
                                <span className={pres.className} style={pres.style}>
                                  {role.name}
                                </span>
                              </span>
                            );
                          }
                          return (
                            <button
                              key={role.id}
                              type="button"
                              disabled={!allowed}
                              onClick={() => {
                                if (allowed) onToggleRole(role.id);
                              }}
                              title={
                                !allowed
                                  ? `Locked: "${role.name}" is ranked equal to or above your highest role`
                                  : has
                                    ? `Remove ${role.name}`
                                    : `Assign ${role.name}`
                              }
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 border transition-colors ${
                                !allowed
                                  ? 'cursor-not-allowed'
                                  : 'cursor-pointer'
                              } ${
                                has
                                  ? 'bg-white/[0.09] border-white/25'
                                  : 'bg-black/30 border-white/10 opacity-45 hover:opacity-100'
                              }`}
                              style={
                                has
                                  ? {
                                      borderColor: hexToRgba(role.colorStart, 0.5),
                                      backgroundColor: hexToRgba(role.colorStart, 0.14),
                                    }
                                  : undefined
                              }
                            >
                              {!allowed ? (
                                <Lock className="w-2.5 h-2.5 text-white/55" />
                              ) : !has ? (
                                <Plus className="w-2.5 h-2.5 text-white/60" />
                              ) : null}
                              <RoleIconGlyph
                                icon={role.icon}
                                color={role.colorStart}
                                className="w-3 h-3"
                              />
                              <span className={pres.className} style={pres.style}>
                                {role.name}
                              </span>
                            </button>
                          );
                        })
                      : assignedRoles.map((role) => {
                          const pres = buildRoleNamePresentation(role);
                          return (
                            <span
                              key={role.id}
                              className="px-2 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border"
                              style={{
                                borderColor: hexToRgba(role.colorStart, 0.45),
                                backgroundColor: hexToRgba(role.colorStart, 0.14),
                              }}
                            >
                              <RoleIconGlyph
                                icon={role.icon}
                                color={role.colorStart}
                                className="w-3 h-3"
                              />
                              <span className={pres.className} style={pres.style}>
                                {role.name}
                              </span>
                            </span>
                          );
                        })}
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

