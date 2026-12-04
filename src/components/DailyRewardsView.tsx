import { useEffect, useState } from 'react';
import { CalendarCheck, Check, Clock, Flame, Gift, Sparkles } from 'lucide-react';
import { DEFAULT_STARTING_STARS, type UserProfile } from '../lib/storage';
import {
  DAILY_REWARD_TIERS,
  claimDailyReward,
  computeDailyRewardStatus,
  formatDailyCountdown,
  playDailyRewardChime,
} from '../lib/dailyRewards';
import { subscribeToServerTimeOffset } from '../lib/adventCalendar';
import { computeLevelProgress } from '../lib/xp';

interface DailyRewardsViewProps {
  user: UserProfile;
  onUserUpdated: (updated: UserProfile) => void;
  onOpenStore?: () => void;
}

export function DailyRewardsView({
  user,
  onUserUpdated,
  onOpenStore,
}: DailyRewardsViewProps) {
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [feedback, setFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);

  useEffect(() => {
    return subscribeToServerTimeOffset((offset) => {
      setServerOffsetMs(offset);
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const serverNow = nowMs + serverOffsetMs;
  const status = computeDailyRewardStatus(user, serverNow);
  const levelProg = computeLevelProgress(user.xp ?? 0);
  const userStars =
    typeof user.stars === 'number' && Number.isFinite(user.stars)
      ? Math.max(0, Math.floor(user.stars))
      : DEFAULT_STARTING_STARS;

  async function handleClaim() {
    if (claiming || !status.canClaim) return;
    setClaiming(true);
    setFeedback(null);
    const res = await claimDailyReward(user, serverNow);
    setClaiming(false);

    if (!res.ok) {
      setFeedback({ text: res.error || 'Could not claim daily reward.', isError: true });
      return;
    }

    if (res.alreadyClaimed) {
      setFeedback({ text: 'Already claimed today. Come back after UTC reset!' });
      return;
    }

    if (res.user) {
      onUserUpdated(res.user);
    }

    playDailyRewardChime(res.cycleDay === 7);

    const totalStars = (res.starsAwarded ?? 0) + (res.levelUpBonusStars ?? 0);
    const parts = [
      `Claimed Day ${res.cycleDay ?? status.cycleDay}! +${(res.starsAwarded ?? 0).toLocaleString()} Stars`,
      `+${(res.xpAwarded ?? 0).toLocaleString()} XP`,
    ];
    if (res.leveledUp && res.newLevel) {
      parts.push(
        `Level Up -> Lv ${res.newLevel} (+${res.levelUpBonusStars ?? 0} bonus Stars = ${totalStars.toLocaleString()} Stars total)`,
      );
    }
    setFeedback({ text: parts.join(' · ') });
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header Summary */}
      <div className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center shrink-0">
              <CalendarCheck className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h1
                className="text-xl sm:text-2xl font-bold tracking-tight text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Daily Rewards
              </h1>
              <p className="text-xs sm:text-sm text-white/60">
                Check in every day to earn escalating Stars &amp; XP. Missing a day resets your streak.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="h-9 px-3 rounded-xl bg-white/[0.05] border border-white/12 inline-flex items-center gap-2 text-xs font-semibold text-white tabular-nums">
            <Flame className="w-4 h-4 text-orange-400 shrink-0" />
            <span>
              {status.effectiveStreak} day{status.effectiveStreak === 1 ? '' : 's'} streak
            </span>
          </div>

          <div className="h-9 px-3 rounded-xl bg-white/[0.05] border border-white/12 inline-flex items-center gap-2 text-xs font-semibold text-amber-200 tabular-nums">
            <img src="/stars.png" alt="" className="w-4 h-4 object-contain shrink-0" />
            <span>{userStars.toLocaleString()}</span>
          </div>

          {onOpenStore && (
            <button
              type="button"
              onClick={onOpenStore}
              className="h-9 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Vitro Store
            </button>
          )}
        </div>
      </div>

      {/* Level & Streak Progress Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>
                Level {levelProg.level} · {levelProg.tierTitle}
              </span>
            </span>
            <span className="text-white/60 tabular-nums font-mono">
              {levelProg.currentLevelXp.toLocaleString()} / {levelProg.nextLevelXp.toLocaleString()} XP
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${levelProg.progressPct}%`,
                backgroundColor: levelProg.tierColor,
              }}
            />
          </div>
          <p className="text-[11px] text-white/45 tabular-nums">
            {levelProg.remainingXp.toLocaleString()} XP until Level {levelProg.level + 1} (+
            {levelProg.level % 10 === 9 ? 175 : levelProg.level % 5 === 4 ? 75 : 25} Star level-up bonus)
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 flex items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-white">
              {status.canClaim
                ? `Day ${status.cycleDay} Reward Ready`
                : 'Today’s Reward Claimed'}
            </p>
            <p className="text-xs text-white/55 tabular-nums flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-white/45 shrink-0" />
              <span>
                {status.canClaim
                  ? `Reward: +${status.nextStars} Stars · +${status.nextXp} XP`
                  : `Next reset in ${formatDailyCountdown(status.msUntilReset)} (UTC)`}
              </span>
            </p>
            {status.hasWeekBonus && (
              <p className="text-[11px] font-medium text-amber-200/90">
                Week {status.cycleIndex + 1} Streak Bonus active (+25% Stars &amp; +25 XP)
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={!status.canClaim || claiming}
            onClick={() => void handleClaim()}
            className={`h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              status.canClaim
                ? 'bg-white text-black hover:bg-neutral-200 cursor-pointer'
                : 'bg-white/[0.07] border border-white/10 text-white/45 cursor-not-allowed'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span>
              {claiming
                ? 'Claiming...'
                : status.canClaim
                  ? `Claim Day ${status.cycleDay}`
                  : 'Claimed'}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            feedback.isError
              ? 'bg-rose-500/15 border-rose-400/30 text-rose-100'
              : 'bg-emerald-500/12 border-emerald-400/30 text-emerald-100'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* 7-Day Reward Ladder */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {DAILY_REWARD_TIERS.map((tier) => {
          const isClaimedInCycle = status.claimedToday
            ? tier.day <= status.cycleDay
            : tier.day < status.cycleDay;
          const isCurrentClaimable = status.canClaim && tier.day === status.cycleDay;
          const tierStars =
            tier.stars + (status.hasWeekBonus ? Math.floor(tier.stars * 0.25) : 0);
          const tierXp = tier.xp + (status.hasWeekBonus ? 25 : 0);

          return (
            <div
              key={tier.day}
              className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-3 transition-all ${
                tier.isGrand ? 'col-span-2 sm:col-span-2 lg:col-span-1' : ''
              } ${
                isCurrentClaimable
                  ? 'border-amber-300/70 bg-gradient-to-b from-amber-400/20 to-white/[0.04] shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                  : isClaimedInCycle
                    ? 'border-emerald-400/35 bg-emerald-500/[0.08]'
                    : 'border-white/10 bg-white/[0.025]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    isCurrentClaimable
                      ? 'text-amber-200'
                      : isClaimedInCycle
                        ? 'text-emerald-300'
                        : 'text-white/55'
                  }`}
                >
                  {tier.label}
                </span>
                {isClaimedInCycle && (
                  <span className="w-5 h-5 rounded-full bg-emerald-400/20 text-emerald-300 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3 stroke-[2.5]" />
                  </span>
                )}
              </div>

              <div className="space-y-1.5 py-1">
                <div className="flex items-center gap-1.5">
                  <img
                    src="/stars.png"
                    alt=""
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  <span className="text-base font-extrabold text-white tabular-nums">
                    +{tierStars}
                  </span>
                </div>
                <p className="text-xs font-semibold text-sky-300 tabular-nums">
                  +{tierXp} XP
                </p>
              </div>

              {isCurrentClaimable ? (
                <button
                  type="button"
                  disabled={claiming}
                  onClick={() => void handleClaim()}
                  className="w-full h-8 rounded-lg bg-white text-black hover:bg-neutral-200 text-[11px] font-bold cursor-pointer transition-colors"
                >
                  {claiming ? 'Claiming...' : 'Claim Now'}
                </button>
              ) : (
                <div className="h-8 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-[11px] font-medium text-white/50">
                  {isClaimedInCycle ? 'Collected' : 'Locked'}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
