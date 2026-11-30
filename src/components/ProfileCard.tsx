import { Camera, Plus } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import type { PresenceRecord } from '../lib/servers';
import {
  buildRoleNamePresentation,
  type ServerRole,
} from '../lib/roles';
import { hexToRgba } from '../lib/serverStyles';
import { getProfileEffectById } from '../lib/profileEffects';
import { getAvatarDecorationById, getProfileFrameById } from '../lib/vitroCatalog';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { ProfileEffectOverlay } from './ProfileEffectOverlay';
import { ProfileFrameOverlay } from './ProfileFrameOverlay';
import {
  getEffectiveStatus,
  RoleIconGlyph,
  StatusDot,
} from './StatusIndicator';

interface ProfileCardProps {
  profile: UserProfile;
  effectIdOverride?: string | null;
  decorationIdOverride?: string | null;
  frameIdOverride?: string | null;
  interactiveMedia?: boolean;
  onClickBanner?: () => void;
  onClickAvatar?: () => void;
  presence?: PresenceRecord;
  serverRoles?: ServerRole[];
  memberRoleIds?: string[];
  canManageRoles?: boolean;
  onToggleRole?: (roleId: string) => void;
}

export function ProfileCard({
  profile,
  effectIdOverride,
  decorationIdOverride,
  frameIdOverride,
  interactiveMedia = false,
  onClickBanner,
  onClickAvatar,
  presence,
  serverRoles,
  memberRoleIds,
  canManageRoles = false,
  onToggleRole,
}: ProfileCardProps) {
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

  const isOnline = presence ? presence.online : true;
  const effectiveStatus = getEffectiveStatus(
    presence?.status || profile.status,
    isOnline,
  );
  const customStatusText =
    (presence?.customStatus !== undefined
      ? presence.customStatus
      : profile.customStatus) || '';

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

        <div className="px-4 pb-4 relative z-10 flex-1 flex flex-col">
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
            className={`-mt-11 mb-3.5 w-[88px] h-[88px] rounded-full ring-[6px] ring-[#141414] relative overflow-visible shrink-0 ${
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
            <StatusDot
              status={effectiveStatus}
              size="lg"
              ringColor="#141414"
              className="absolute bottom-0.5 right-0.5 z-30"
            />
            {interactiveMedia && (
              <div className="absolute inset-0 rounded-full bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[9px] font-bold uppercase tracking-wider text-white text-center px-1 z-30">
                <Camera className="w-4 h-4 mb-0.5" />
                <span>Change</span>
              </div>
            )}
          </div>

          {/* Full-Size Inner Profile Details Card */}
          <div className="rounded-lg bg-black/35 border border-white/[0.08] p-4 flex-1 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <p className="text-xl font-bold text-white leading-tight break-words">
                  {profile.displayName.trim() || profile.username.trim() || 'user'}
                </p>
                <p className="text-xs text-white/65 mt-0.5 break-words">
                  @{profile.username.trim().replace(/^@+/, '') || 'user'}
                  {profile.pronouns.trim() ? ` · ${profile.pronouns.trim()}` : ''}
                </p>
                {customStatusText.trim() && (
                  <p className="mt-2 text-xs text-white/85 bg-white/[0.05] border border-white/[0.08] rounded-md px-2.5 py-1.5 break-words">
                    {customStatusText}
                  </p>
                )}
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
                          const pres = buildRoleNamePresentation(role);
                          return (
                            <button
                              key={role.id}
                              type="button"
                              onClick={() => onToggleRole(role.id)}
                              title={has ? `Remove ${role.name}` : `Assign ${role.name}`}
                              className={`px-2 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 border transition-colors cursor-pointer ${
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
                              {!has && <Plus className="w-2.5 h-2.5 text-white/60" />}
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

