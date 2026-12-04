import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Crown, Lock, Sparkles, Users, X, Zap } from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import type { ServerProfile } from '../lib/servers';
import {
  boostServerWithStars,
  getNextBoostTier,
  getServerBoostCount,
  getServerBoostPerks,
  getSortedServerBoosters,
  MAX_SERVER_BOOSTS,
  SERVER_BOOST_TIERS,
} from '../lib/serverBoosts';
import { AvatarMedia } from './ProfileMedia';

interface ServerBoostContentProps {
  user: UserProfile;
  server: ServerProfile;
  onUserUpdated?: (updated: UserProfile) => void;
  onServerUpdated?: (updated: ServerProfile) => void;
  compactHeader?: boolean;
}

export function ServerBoostContent({
  user,
  server,
  onUserUpdated,
  onServerUpdated,
  compactHeader = false,
}: ServerBoostContentProps) {
  const [boosting, setBoosting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const boostCount = getServerBoostCount(server);
  const perks = getServerBoostPerks(boostCount);
  const nextTier = getNextBoostTier(boostCount);
  const boosters = getSortedServerBoosters(server.boosters);
  const userStars = Math.max(0, Math.floor(user.stars ?? 0));
  const canAffordNext = nextTier ? userStars >= nextTier.costStars : false;
  const currentTier = boostCount > 0 ? SERVER_BOOST_TIERS[boostCount - 1] : null;

  async function handleBoost() {
    if (boosting || !nextTier || !canAffordNext) return;
    setBoosting(true);
    setError('');
    setSuccessMsg('');

    try {
      const res = await boostServerWithStars({ user, serverId: server.id });
      if (!res.ok) {
        setError(res.error || 'Could not boost server right now.');
        return;
      }

      if (res.updatedUser) {
        onUserUpdated?.(res.updatedUser);
      }

      const nextServer: ServerProfile = {
        ...server,
        boostCount: res.newBoostCount ?? Math.min(MAX_SERVER_BOOSTS, boostCount + 1),
        boosters: res.boosters ?? server.boosters,
      };
      onServerUpdated?.(nextServer);

      const unlockedLevel = nextServer.boostCount ?? boostCount + 1;
      const unlockedTier = SERVER_BOOST_TIERS[unlockedLevel - 1];
      setSuccessMsg(
        unlockedTier
          ? `Boosted ${server.name || 'server'} to Level ${unlockedLevel} (${unlockedTier.name})!`
          : `Boosted ${server.name || 'server'}!`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to boost server.');
    } finally {
      setBoosting(false);
    }
  }

  const serverInitials =
    (server.name || 'S')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'S';

  return (
    <div className="space-y-5">
      {!compactHeader && (
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Server Boosts
          </h1>
          <p className="text-xs text-white/60 mt-1 max-w-xl leading-relaxed">
            Spend Stars to boost{' '}
            <span className="text-white font-medium">{server.name}</span> up to{' '}
            {MAX_SERVER_BOOSTS} times. Every boost permanently upgrades server-wide perks for all members.
          </p>
        </div>
      )}

      {/* Hero Progress & CTA Card */}
      <div className="mac-glass-subtle rounded-2xl p-4 sm:p-5 border border-white/12 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl bg-black/55 border overflow-hidden flex items-center justify-center shrink-0 ${
                perks.apexCrestUnlocked
                  ? 'border-amber-300/60 shadow-[0_0_20px_rgba(252,211,77,0.22)]'
                  : perks.railAuraUnlocked
                    ? 'border-white/50 shadow-[0_0_16px_rgba(255,255,255,0.16)]'
                    : 'border-white/15'
              }`}
            >
              {server.iconUrl ? (
                <img
                  src={server.iconUrl}
                  alt={server.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-sm font-bold text-white">{serverInitials}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm sm:text-base font-bold text-white truncate">
                  {server.name}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/75 tabular-nums">
                  {currentTier ? `Lvl ${boostCount} · ${currentTier.name}` : 'Level 0'}
                </span>
              </div>
              <p className="text-xs text-white/55 mt-0.5 tabular-nums">
                {boostCount} / {MAX_SERVER_BOOSTS} boosts active ·{' '}
                {perks.emojiLimit} emoji slots · {perks.maxAttachmentsPerMessage} files/msg ·{' '}
                {perks.maxPollOptions} poll options
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 px-3 rounded-xl discord-glass-input border border-white/12 flex items-center gap-1.5">
              <img src="/stars.png" alt="Stars" className="w-4 h-4 object-contain" />
              <span className="text-xs font-bold text-white tabular-nums">
                {userStars.toLocaleString()}
              </span>
              <span className="text-[11px] text-white/45">Stars</span>
            </div>

            {nextTier ? (
              <button
                type="button"
                disabled={boosting || !canAffordNext}
                onClick={() => void handleBoost()}
                className="h-9 px-4 rounded-xl bg-white hover:bg-white/90 disabled:bg-white/12 disabled:text-white/40 text-black text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed shadow-sm"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>
                  {boosting
                    ? 'Boosting...'
                    : `Boost Lvl ${nextTier.level} · ${nextTier.costStars}`}
                </span>
                {!boosting && (
                  <img src="/stars.png" alt="" className="w-3.5 h-3.5 object-contain" />
                )}
              </button>
            ) : (
              <div className="h-9 px-3.5 rounded-xl bg-white/[0.1] border border-white/25 text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <Crown className="w-3.5 h-3.5 text-amber-300" />
                <span>Max Level 5</span>
              </div>
            )}
          </div>
        </div>

        {/* 5-Segment Boost Meter */}
        <div className="space-y-1.5">
          <div className="grid grid-cols-5 gap-1.5">
            {SERVER_BOOST_TIERS.map((tier) => {
              const active = boostCount >= tier.level;
              const isNext = nextTier?.level === tier.level;
              return (
                <div key={tier.level} className="space-y-1">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      active
                        ? 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.35)]'
                        : isNext
                          ? 'bg-white/25'
                          : 'bg-white/[0.08]'
                    }`}
                  />
                  <div className="flex items-center justify-between text-[10px] tabular-nums">
                    <span className={active ? 'text-white font-semibold' : 'text-white/45'}>
                      L{tier.level}
                    </span>
                    <span className={active ? 'text-white/75' : 'text-white/35'}>
                      {tier.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {nextTier && !canAffordNext && !error && (
          <p className="text-xs text-amber-200/85 tabular-nums">
            You need {(nextTier.costStars - userStars).toLocaleString()} more Stars for Boost Level {nextTier.level}.
          </p>
        )}

        {error && (
          <div className="rounded-xl border border-rose-400/30 bg-rose-500/12 px-3.5 py-2 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}

        {successMsg && (
          <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-3.5 py-2 text-xs font-medium text-emerald-200">
            {successMsg}
          </div>
        )}
      </div>

      {/* All 5 Boost Tiers & Perks */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-white/55">
            Boost Tiers &amp; Server Perks
          </h2>
          <span className="text-[11px] text-white/45 tabular-nums">
            {boostCount} of {MAX_SERVER_BOOSTS} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {SERVER_BOOST_TIERS.map((tier) => {
            const unlocked = boostCount >= tier.level;
            const isNext = nextTier?.level === tier.level;
            return (
              <div
                key={tier.level}
                className={`rounded-xl border p-3.5 transition-colors ${
                  unlocked
                    ? 'border-white/25 bg-white/[0.06]'
                    : isNext
                      ? 'border-white/20 bg-white/[0.035]'
                      : 'border-white/[0.08] bg-white/[0.015]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-bold tabular-nums border ${
                        unlocked
                          ? 'bg-white text-black border-white'
                          : isNext
                            ? 'bg-white/15 text-white border-white/30'
                            : 'bg-white/[0.04] text-white/45 border-white/10'
                      }`}
                    >
                      {tier.level}
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                        <span>Level {tier.level} · {tier.name}</span>
                        {tier.level === 5 && (
                          <Crown className="w-3.5 h-3.5 text-amber-300" />
                        )}
                      </p>
                      <p className="text-[11px] text-white/55">{tier.headline}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <Check className="w-3.5 h-3.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/70 tabular-nums">
                        {!isNext && <Lock className="w-3 h-3 text-white/40" />}
                        <img src="/stars.png" alt="Stars" className="w-3.5 h-3.5 object-contain" />
                        {tier.costStars}
                      </span>
                    )}
                  </div>
                </div>

                <ul className="space-y-1 pl-1">
                  {tier.perks.map((perk) => (
                    <li
                      key={perk}
                      className={`text-xs flex items-start gap-2 ${
                        unlocked ? 'text-white/85' : 'text-white/55'
                      }`}
                    >
                      <Sparkles
                        className={`w-3 h-3 mt-0.5 shrink-0 ${
                          unlocked ? 'text-white' : 'text-white/35'
                        }`}
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Server Boosters Contributors */}
      <div className="mac-glass-subtle rounded-xl border border-white/10 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/55 inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            Server Boosters
          </span>
          <span className="text-[11px] text-white/45 tabular-nums">
            {boosters.length} {boosters.length === 1 ? 'contributor' : 'contributors'}
          </span>
        </div>

        {boosters.length === 0 ? (
          <p className="px-4 py-5 text-xs text-white/45 text-center">
            No one has boosted this server yet. Be the first to unlock Level 1 perks!
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {boosters.map((booster) => (
              <div
                key={booster.userId}
                className="px-4 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarMedia
                    avatarUrl={booster.avatarUrl}
                    avatarColor="#3f3f46"
                    avatarCrop={DEFAULT_CROP}
                    sizeClass="w-7 h-7"
                    logoClass="w-4 h-4"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {booster.displayName}
                    </p>
                    <p className="text-[10.5px] text-white/45 truncate">
                      @{booster.username}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 tabular-nums">
                  <p className="text-xs font-bold text-white">
                    {booster.boosts} {booster.boosts === 1 ? 'boost' : 'boosts'}
                  </p>
                  <p className="text-[10.5px] text-white/45 inline-flex items-center justify-end gap-1">
                    <img src="/stars.png" alt="Stars" className="w-3 h-3 object-contain" />
                    {booster.starsSpent.toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface ServerBoostModalProps {
  open: boolean;
  user: UserProfile;
  server: ServerProfile | null;
  onUserUpdated: (updated: UserProfile) => void;
  onServerUpdated: (updated: ServerProfile) => void;
  onClose: () => void;
}

export function ServerBoostModal({
  open,
  user,
  server,
  onUserUpdated,
  onServerUpdated,
  onClose,
}: ServerBoostModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && server && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.1 }}
          onClick={onClose}
          className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.12, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="discord-glass-popover w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/[0.1] border border-white/25 text-white flex items-center justify-center shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white leading-tight truncate">
                    Boost {server.name}
                  </h2>
                  <p className="text-[11px] text-white/50 tabular-nums">
                    Level {getServerBoostCount(server)}/{MAX_SERVER_BOOSTS} · Spend Stars to unlock perks
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Server Boosts"
                className="w-8 h-8 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto">
              <ServerBoostContent
                user={user}
                server={server}
                onUserUpdated={onUserUpdated}
                onServerUpdated={onServerUpdated}
                compactHeader
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
