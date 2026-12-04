import { useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import type { GlobalBadge } from '../lib/badges';
import type { GlobalRank } from '../lib/ranks';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import {
  DEFAULT_USER_NAME_STYLE,
  USER_NAME_EFFECTS,
  USER_NAME_FONTS,
  USER_NAME_STYLE_PRESETS,
  buildUserNamePresentation,
  type UserNameStyle,
} from '../lib/userStyles';
import { AvatarMedia } from './ProfileMedia';
import { GuildTagInline, VerifiedBadgeInline } from './BadgeStrip';
import { ProfileCard } from './ProfileCard';
import { CustomColorPicker } from './CustomControls';

interface NameStyleSettingsTabProps {
  draft: UserProfile;
  globalBadges: GlobalBadge[];
  globalRanks: GlobalRank[];
  guildTag: ResolvedGuildTag | null;
  effectiveStatus: 'online' | 'idle' | 'dnd' | 'offline';
  onChangeNameStyle: (next: UserNameStyle | null) => void;
}

function isSameNameStyle(a: UserNameStyle | null | undefined, b: UserNameStyle): boolean {
  if (!a) return false;
  return (
    a.font === b.font &&
    a.effect === b.effect &&
    a.colorStart.toLowerCase() === b.colorStart.toLowerCase() &&
    a.colorEnd.toLowerCase() === b.colorEnd.toLowerCase() &&
    Boolean(a.animated) === Boolean(b.animated)
  );
}

export function NameStyleSettingsTab({
  draft,
  globalBadges,
  globalRanks,
  guildTag,
  effectiveStatus,
  onChangeNameStyle,
}: NameStyleSettingsTabProps) {
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);

  const activeStyle: UserNameStyle = draft.nameStyle ?? DEFAULT_USER_NAME_STYLE;
  const namePresentation = buildUserNamePresentation(draft.nameStyle);
  const displayName = String(draft.displayName ?? '').trim() || String(draft.username ?? '').trim() || 'Display Name';
  const deco = getAvatarDecorationById(draft.avatarDecorationId);
  const decoAsset = deco?.items?.[0]?.asset ?? null;

  function updatePatch(patch: Partial<UserNameStyle>) {
    onChangeNameStyle({
      ...(draft.nameStyle ?? DEFAULT_USER_NAME_STYLE),
      ...patch,
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <h1
          className="text-[20px] font-bold tracking-tight text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Name Styles
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMobilePreviewOpen((v) => !v)}
            className="lg:hidden h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            {mobilePreviewOpen ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{mobilePreviewOpen ? 'Hide Preview' : 'Preview'}</span>
          </button>

          {draft.nameStyle && (
            <button
              type="button"
              onClick={() => onChangeNameStyle(null)}
              className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Inline Chat Bar on Mobile */}
      <div className="lg:hidden rounded-xl border border-white/10 bg-white/[0.02] p-3">
        <div className="flex items-center gap-2.5">
          <AvatarMedia
            avatarUrl={draft.avatarUrl}
            avatarColor={draft.avatarColor}
            avatarCrop={draft.avatarCrop}
            sizeClass="w-8 h-8 shrink-0"
            logoClass="w-4 h-4"
            decorationAsset={decoAsset}
          />
          <div className="min-w-0 flex-1 flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-sm font-semibold text-white truncate ${namePresentation.className}`}
              style={namePresentation.style}
            >
              {displayName}
            </span>
            <VerifiedBadgeInline verified={draft.verified} size="xs" />
            <GuildTagInline guildTag={guildTag} compact />
          </div>
        </div>
        {mobilePreviewOpen && (
          <div className="mt-3 pt-3 border-t border-white/[0.08] flex justify-center">
            <div className="w-full max-w-[300px]">
              <ProfileCard
                profile={draft}
                globalBadges={globalBadges}
                globalRanks={globalRanks}
                guildTag={guildTag}
                effectiveStatus={effectiveStatus}
                customStatusText={draft.customStatusText}
                customStatusEmoji={draft.customStatusEmoji}
              />
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px] gap-8 items-start">
        <div className="space-y-6">
          {/* Presets */}
          <section className="space-y-3">
            <h2 className="text-xs font-medium text-white/60">Presets</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-2">
              {USER_NAME_STYLE_PRESETS.map((preset) => {
                const selected = isSameNameStyle(draft.nameStyle, preset.style);
                const pres = buildUserNamePresentation(preset.style, { compact: true });
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeNameStyle({ ...preset.style })}
                    className={`min-h-[48px] px-3.5 py-3 sm:py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-white/55 text-white'
                        : 'bg-white/[0.02] border-white/10 hover:border-white/30 hover:bg-white/[0.05]'
                    }`}
                  >
                    <span
                      className={`text-sm font-bold truncate ${pres.className}`}
                      style={pres.style}
                    >
                      {preset.name}
                    </span>
                    {selected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font */}
          <section className="border-t border-white/[0.08] pt-6 space-y-3">
            <h2 className="text-xs font-medium text-white/60">Font</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-2">
              {USER_NAME_FONTS.map((fontOpt) => {
                const selected = activeStyle.font === fontOpt.id;
                return (
                  <button
                    key={fontOpt.id}
                    type="button"
                    onClick={() => updatePatch({ font: fontOpt.id })}
                    className={`min-h-[56px] px-3 py-3 sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-white/55 text-white'
                        : 'bg-white/[0.02] border-white/10 text-white/70 hover:text-white hover:border-white/30'
                    }`}
                  >
                    <span
                      className="text-base font-bold leading-none"
                      style={{ fontFamily: fontOpt.fontFamily }}
                    >
                      Aa
                    </span>
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {fontOpt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Effect */}
          <section className="border-t border-white/[0.08] pt-6 space-y-3">
            <h2 className="text-xs font-medium text-white/60">Effect</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-2">
              {USER_NAME_EFFECTS.map((eff) => {
                const selected = activeStyle.effect === eff.id;
                const samplePres = buildUserNamePresentation(
                  {
                    ...activeStyle,
                    effect: eff.id,
                    animated: eff.id === 'gradient' ? activeStyle.animated : false,
                  },
                  { compact: true },
                );

                return (
                  <button
                    key={eff.id}
                    type="button"
                    title={eff.description}
                    onClick={() =>
                      updatePatch({
                        effect: eff.id,
                        animated: eff.id === 'gradient' ? activeStyle.animated : false,
                      })
                    }
                    className={`min-h-[56px] px-3 py-3 sm:py-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white/[0.12] border-white/55 text-white'
                        : 'bg-white/[0.02] border-white/10 text-white/70 hover:text-white hover:border-white/30'
                    }`}
                  >
                    <span
                      className={`text-base font-bold leading-none ${samplePres.className}`}
                      style={samplePres.style}
                    >
                      Aa
                    </span>
                    <span className="text-[11px] font-medium">{eff.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Colors & Motion */}
          <section className="border-t border-white/[0.08] pt-5 space-y-4">
            <h2 className="text-xs font-medium text-white/60">Colors</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <CustomColorPicker
                label={
                  activeStyle.effect === 'solid'
                    ? 'Color'
                    : activeStyle.effect === 'gradient'
                      ? 'Start'
                      : 'Primary'
                }
                value={activeStyle.colorStart}
                onChange={(hex) => updatePatch({ colorStart: hex })}
              />

              {activeStyle.effect !== 'solid' && (
                <CustomColorPicker
                  label={
                    activeStyle.effect === 'gradient'
                      ? 'End'
                      : activeStyle.effect === 'neon'
                        ? 'Glow'
                        : 'Shadow'
                  }
                  align="right"
                  value={activeStyle.colorEnd}
                  onChange={(hex) => updatePatch({ colorEnd: hex })}
                />
              )}
            </div>

            {activeStyle.effect === 'gradient' && (
              <div className="flex items-center justify-between gap-4 pt-1">
                <div>
                  <p className="text-xs font-medium text-white">Animated Shimmer</p>
                  <p className="text-[11px] text-white/45">
                    Subtle moving gradient highlight
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(activeStyle.animated)}
                  aria-label="Toggle animated shimmer"
                  onClick={() => updatePatch({ animated: !activeStyle.animated })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    activeStyle.animated
                      ? 'bg-white border-white'
                      : 'bg-white/10 border-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full transition-transform ${
                      activeStyle.animated
                        ? 'translate-x-5.5 bg-black'
                        : 'translate-x-1 bg-white/80'
                    }`}
                  />
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Desktop Sticky Preview */}
        <div className="hidden lg:block space-y-4 lg:sticky lg:top-8 w-full max-w-[300px]">
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="flex items-start gap-2.5">
              <AvatarMedia
                avatarUrl={draft.avatarUrl}
                avatarColor={draft.avatarColor}
                avatarCrop={draft.avatarCrop}
                sizeClass="w-9 h-9 shrink-0"
                logoClass="w-5 h-5"
                decorationAsset={decoAsset}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap leading-tight">
                  <span
                    className={`text-[14px] font-semibold text-white truncate ${namePresentation.className}`}
                    style={namePresentation.style}
                  >
                    {displayName}
                  </span>
                  <VerifiedBadgeInline verified={draft.verified} size="xs" />
                  <GuildTagInline guildTag={guildTag} compact />
                  <span className="text-[10px] text-white/40 tabular-nums">12:00 PM</span>
                </div>
                <p className="text-[13px] text-white/75 mt-0.5 leading-snug">
                  Preview in chat
                </p>
              </div>
            </div>
          </div>

          <ProfileCard
            profile={draft}
            globalBadges={globalBadges}
            globalRanks={globalRanks}
            guildTag={guildTag}
            effectiveStatus={effectiveStatus}
            customStatusText={draft.customStatusText}
            customStatusEmoji={draft.customStatusEmoji}
          />
        </div>
      </div>
    </div>
  );
}
