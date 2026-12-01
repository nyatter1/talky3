import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Flame,
  Gift,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import {
  DAILY_QUESTS,
  DAILY_REWARD_SCHEDULE,
  DAILY_SWEEP_BONUS_STARS,
  DAILY_SWEEP_BONUS_TICKETS,
  STAR_VAULT_ITEMS,
  claimDailyQuestReward,
  claimDailyReward,
  claimDailySweepBonus,
  equipStarVaultItem,
  formatCountdownHms,
  getEffectiveSpinTickets,
  getEffectiveStars,
  getEffectiveTotalStarsEarned,
  getMsUntilNextUtcDay,
  getNextDailyClaimPreview,
  getNormalizedDailyRewards,
  getNormalizedQuestProgress,
  getStreakShields,
  getUserStarFlair,
  hasDoubleDailyBuff,
  isQuestCompleted,
  playStarClaimSound,
  purchaseStarVaultItem,
  subscribeToStarActivity,
  subscribeToStarLeaderboard,
  type StarActivityEntry,
  type StarLeaderboardEntry,
  type StarVaultCategory,
  type StarVaultItem,
} from '../lib/stars';
import { buildUserNamePresentation } from '../lib/userStyles';
import { StarSpinWheel } from './StarSpinWheel';
import { AvatarMedia } from './ProfileMedia';

export type StarsHubTab = 'daily' | 'wheel' | 'vault' | 'quests';

interface StarsHubModalProps {
  user: UserProfile;
  initialTab?: StarsHubTab;
  onClose: () => void;
}

export function StarsHubModal({
  user,
  initialTab = 'daily',
  onClose,
}: StarsHubModalProps) {
  const [activeTab, setActiveTab] = useState<StarsHubTab>(initialTab);
  const [vaultFilter, setVaultFilter] = useState<'all' | StarVaultCategory>('all');
  const [countdownMs, setCountdownMs] = useState(() => getMsUntilNextUtcDay());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [leaderboard, setLeaderboard] = useState<StarLeaderboardEntry[]>([]);
  const [activityFeed, setActivityFeed] = useState<StarActivityEntry[]>([]);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdownMs(getMsUntilNextUtcDay());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    const unsubLb = subscribeToStarLeaderboard(setLeaderboard);
    const unsubAct = subscribeToStarActivity(setActivityFeed);
    return () => {
      unsubLb();
      unsubAct();
    };
  }, []);

  const stars = getEffectiveStars(user);
  const totalEarned = getEffectiveTotalStarsEarned(user);
  const tickets = getEffectiveSpinTickets(user);
  const shields = getStreakShields(user);
  const doubleDaily = hasDoubleDailyBuff(user);
  const activeFlair = getUserStarFlair(user);
  const dailyState = getNormalizedDailyRewards(user);
  const dailyPreview = useMemo(() => getNextDailyClaimPreview(user), [user]);
  const questProgress = useMemo(() => getNormalizedQuestProgress(user), [user]);
  const unlockedIds = useMemo(
    () => new Set(user.unlockedStarItemIds ?? []),
    [user.unlockedStarItemIds],
  );

  const claimableQuestsCount = useMemo(
    () =>
      DAILY_QUESTS.filter(
        (q) =>
          isQuestCompleted(q.id, questProgress) &&
          !questProgress.claimedIds.includes(q.id),
      ).length,
    [questProgress],
  );

  const allQuestsClaimed = DAILY_QUESTS.every((q) =>
    questProgress.claimedIds.includes(q.id),
  );

  const visibleVaultItems = useMemo(
    () =>
      vaultFilter === 'all'
        ? STAR_VAULT_ITEMS
        : STAR_VAULT_ITEMS.filter((item) => item.category === vaultFilter),
    [vaultFilter],
  );

  function showToast(tone: 'success' | 'error', text: string) {
    setFeedback({ tone, text });
  }

  async function handleClaimDaily() {
    if (busyAction) return;
    setBusyAction('daily');
    setFeedback(null);
    const res = await claimDailyReward(user);
    setBusyAction(null);
    if (!res.ok) {
      showToast('error', res.error || 'Could not claim daily reward.');
      return;
    }
    playStarClaimSound();
    const parts = [`+${res.starsAwarded} Stars`];
    if (res.ticketsAwarded) {
      parts.push(`+${res.ticketsAwarded} Spin Ticket${res.ticketsAwarded > 1 ? 's' : ''}`);
    }
    if (res.doubled) parts.push('2x Boost Applied');
    if (res.usedShield) parts.push('Streak Shield Saved Your Streak');
    showToast('success', `Day ${res.dayIndex} claimed: ${parts.join(' · ')}`);
  }

  async function handleClaimQuest(questId: (typeof DAILY_QUESTS)[number]['id']) {
    if (busyAction) return;
    setBusyAction(`quest:${questId}`);
    setFeedback(null);
    const res = await claimDailyQuestReward(user, questId);
    setBusyAction(null);
    if (!res.ok) {
      showToast('error', res.error || 'Could not claim quest.');
      return;
    }
    playStarClaimSound();
    showToast('success', `Quest complete! Collected +${res.starsAwarded} Stars.`);
  }

  async function handleClaimSweep() {
    if (busyAction) return;
    setBusyAction('sweep');
    setFeedback(null);
    const res = await claimDailySweepBonus(user);
    setBusyAction(null);
    if (!res.ok) {
      showToast('error', res.error || 'Could not claim sweep bonus.');
      return;
    }
    playStarClaimSound();
    showToast(
      'success',
      `Full Daily Sweep! +${res.starsAwarded} Stars and +${res.ticketsAwarded} Spin Ticket.`,
    );
  }

  async function handleBuyVaultItem(item: StarVaultItem) {
    if (busyAction) return;
    setBusyAction(`buy:${item.id}`);
    setFeedback(null);
    const res = await purchaseStarVaultItem(user, item.id);
    setBusyAction(null);
    if (!res.ok) {
      showToast('error', res.error || 'Purchase failed.');
      return;
    }
    playStarClaimSound();
    showToast(
      'success',
      item.consumable
        ? `Purchased ${item.name}!`
        : `Unlocked & equipped ${item.name}!`,
    );
  }

  async function handleToggleEquip(item: StarVaultItem, equipped: boolean) {
    if (busyAction) return;
    setBusyAction(`equip:${item.id}`);
    setFeedback(null);
    const res = await equipStarVaultItem(user, item.id, equipped);
    setBusyAction(null);
    if (!res.ok) {
      showToast('error', res.error || 'Could not update cosmetic.');
      return;
    }
    showToast(
      'success',
      equipped ? `Unequipped ${item.name}.` : `Equipped ${item.name}!`,
    );
  }

  function isVaultItemEquipped(item: StarVaultItem): boolean {
    if (item.category === 'theme' && item.themeValue) {
      return user.profileTheme?.presetId === item.themeValue.presetId;
    }
    if (item.category === 'name-style' && item.nameStyleValue) {
      return (
        user.nameStyle?.font === item.nameStyleValue.font &&
        user.nameStyle?.effect === item.nameStyleValue.effect &&
        user.nameStyle?.colorStart.toLowerCase() ===
          item.nameStyleValue.colorStart.toLowerCase()
      );
    }
    if (item.category === 'flair' && item.flairValue) {
      return user.equippedStarFlairId === item.flairValue.id;
    }
    return false;
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Talky Stars & Rewards Hub"
      className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.97 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="mac-glass w-full max-w-[1040px] max-h-[92dvh] rounded-2xl border border-white/18 flex flex-col overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
      >
        {/* Hub Header */}
        <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-white/10 bg-black/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 text-amber-300 fill-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  className="text-base sm:text-lg font-bold text-white tracking-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Talky Stars Hub
                </h2>
                {activeFlair && (
                  <span
                    className="text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: activeFlair.accentColor }}
                  >
                    · {activeFlair.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/55 truncate">
                Earn Stars daily, spin the wheel, unlock Star Vault collectibles & tip friends.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 ml-auto">
            {/* Live Wallet Readout */}
            <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-black/45 border border-amber-400/25">
              <div className="flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
                <span className="text-sm font-extrabold text-white tabular-nums">
                  {stars.toLocaleString()}
                </span>
              </div>
              <span className="w-px h-4 bg-white/15" />
              <div
                className="flex items-center gap-1 text-xs font-semibold text-emerald-300 tabular-nums"
                title="Free Spin Tickets"
              >
                <Ticket className="w-3.5 h-3.5 shrink-0" />
                <span>{tickets}</span>
              </div>
              <span className="w-px h-4 bg-white/15 hidden sm:block" />
              <div
                className="hidden sm:flex items-center gap-1 text-xs font-semibold text-orange-300 tabular-nums"
                title="Current Daily Streak"
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>{dailyState.streak}d</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Stars Hub"
              className="w-10 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2 border-b border-white/[0.08] flex items-center gap-2 overflow-x-auto no-scrollbar bg-black/20">
          {(
            [
              {
                id: 'daily' as StarsHubTab,
                label: 'Daily Rewards',
                icon: CalendarDays,
                badge: dailyPreview.canClaim ? 'Ready' : null,
              },
              {
                id: 'wheel' as StarsHubTab,
                label: 'Spin Wheel',
                icon: Sparkles,
                badge: tickets > 0 ? `${tickets}` : null,
              },
              {
                id: 'vault' as StarsHubTab,
                label: 'Star Vault',
                icon: ShoppingBag,
                badge: null,
              },
              {
                id: 'quests' as StarsHubTab,
                label: 'Quests & Leaderboard',
                icon: Trophy,
                badge: claimableQuestsCount > 0 ? `${claimableQuestsCount}` : null,
              },
            ]
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setFeedback(null);
                }}
                className={`h-10 px-3.5 rounded-xl text-xs sm:text-[13px] font-semibold inline-flex items-center gap-2 shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/20 border-amber-400/45 text-white'
                    : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-white/70 hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${active ? 'text-amber-300' : 'text-white/60'}`}
                />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                    ({tab.badge})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {feedback && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
                feedback.tone === 'success'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-100'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{feedback.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Dismiss message"
                className="text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB 1: DAILY REWARDS */}
          {activeTab === 'daily' && (
            <div className="space-y-5">
              {/* Daily Hero Banner */}
              <div className="mac-glass-subtle rounded-2xl p-5 border border-white/14 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/65">
                    <span className="inline-flex items-center gap-1.5 font-bold text-orange-300 tabular-nums">
                      <Flame className="w-4 h-4" />
                      {dailyState.streak} Day Streak
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="tabular-nums">
                      Best: {dailyState.longestStreak}d
                    </span>
                    <span className="text-white/25">·</span>
                    <span className="tabular-nums">
                      Next Reset: {formatCountdownHms(countdownMs)} UTC
                    </span>
                  </div>

                  <h3
                    className="text-lg sm:text-xl font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {dailyPreview.canClaim
                      ? `Day ${dailyPreview.dayIndex} Reward Ready to Claim`
                      : 'Today’s Daily Reward Claimed'}
                  </h3>

                  <p className="text-xs text-white/60 max-w-xl">
                    Claim once every UTC day to climb the 7-day cycle. Reach Day 7 for the{' '}
                    <strong className="text-amber-300">500 ⭐ Supernova Chest + 2 Spin Tickets</strong>.
                    {dailyPreview.willUseShield &&
                      ' Your Streak Shield will automatically protect your streak right now!'}
                  </p>

                  {(doubleDaily || shields > 0) && (
                    <div className="pt-1 flex flex-wrap items-center gap-3 text-xs font-semibold">
                      {doubleDaily && (
                        <span className="inline-flex items-center gap-1 text-pink-300">
                          <Zap className="w-3.5 h-3.5" />
                          2x Daily Boost Active
                        </span>
                      )}
                      {shields > 0 && (
                        <span className="inline-flex items-center gap-1 text-cyan-300 tabular-nums">
                          <Shield className="w-3.5 h-3.5" />
                          {shields} Streak Shield{shields === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!dailyPreview.canClaim || busyAction === 'daily'}
                  onClick={handleClaimDaily}
                  className={`h-12 px-6 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 transition-all shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                    dailyPreview.canClaim
                      ? 'bg-amber-400 hover:bg-amber-300 text-[#1a1103] shadow-[0_8px_28px_rgba(251,191,36,0.35)]'
                      : 'bg-white/[0.06] border border-white/12 text-white/45'
                  }`}
                >
                  <Gift className="w-4 h-4" />
                  <span>
                    {busyAction === 'daily'
                      ? 'Claiming...'
                      : dailyPreview.canClaim
                        ? `Claim Day ${dailyPreview.dayIndex} (+${
                            (DAILY_REWARD_SCHEDULE[dailyPreview.dayIndex - 1]?.stars ?? 50) *
                            (doubleDaily ? 2 : 1)
                          } ⭐)`
                        : `Claimed · ${formatCountdownHms(countdownMs)}`}
                  </span>
                </button>
              </div>

              {/* 7-Day Escalating Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {DAILY_REWARD_SCHEDULE.map((slot) => {
                  const isClaimedTodayOrPast = dailyPreview.canClaim
                    ? slot.day < dailyPreview.dayIndex
                    : slot.day <= dailyPreview.dayIndex;
                  const isTodayReady =
                    dailyPreview.canClaim && slot.day === dailyPreview.dayIndex;
                  const effectiveStars = slot.stars * (isTodayReady && doubleDaily ? 2 : 1);

                  return (
                    <div
                      key={slot.day}
                      className={`rounded-xl p-3.5 border flex flex-col justify-between gap-3 transition-all ${
                        isTodayReady
                          ? 'bg-amber-500/15 border-amber-300/70 shadow-[0_0_24px_rgba(251,191,36,0.16)]'
                          : isClaimedTodayOrPast
                            ? 'bg-emerald-500/10 border-emerald-400/35 opacity-85'
                            : slot.day === 7
                              ? 'bg-amber-500/[0.06] border-amber-400/30'
                              : 'bg-white/[0.03] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 tabular-nums">
                          Day {slot.day}
                        </span>
                        {isClaimedTodayOrPast && (
                          <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                        )}
                      </div>

                      <div className="py-1 flex flex-col items-center text-center gap-1">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center border ${
                            slot.day === 7
                              ? 'bg-amber-400/20 border-amber-300/50 text-amber-300'
                              : isTodayReady
                                ? 'bg-amber-400/20 border-amber-300/45 text-amber-300'
                                : 'bg-white/[0.06] border-white/12 text-amber-200'
                          }`}
                        >
                          {slot.day === 7 ? (
                            <Trophy className="w-5 h-5" />
                          ) : (
                            <Star className="w-5 h-5 fill-current" />
                          )}
                        </div>
                        <p className="text-base font-extrabold text-white tabular-nums mt-1">
                          +{effectiveStars} ⭐
                        </p>
                        {slot.tickets > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-300 tabular-nums">
                            +{slot.tickets} Ticket{slot.tickets > 1 ? 's' : ''}
                          </p>
                        )}
                      </div>

                      <p className="text-[11px] text-center font-medium text-white/55 leading-tight">
                        {isClaimedTodayOrPast
                          ? 'Claimed'
                          : isTodayReady
                            ? 'Ready Now'
                            : slot.title}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: SPIN WHEEL */}
          {activeTab === 'wheel' && <StarSpinWheel user={user} />}

          {/* TAB 3: STAR VAULT SHOP */}
          {activeTab === 'vault' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3
                    className="text-base font-bold text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Star Vault Exchange
                  </h3>
                  <p className="text-xs text-white/55">
                    Spend Stars on exclusive Profile Themes, Display Name Styles, Flairs, and Spin Boosters.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'theme', label: 'Themes' },
                      { id: 'name-style', label: 'Name Styles' },
                      { id: 'flair', label: 'Flairs' },
                      { id: 'booster', label: 'Boosters' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setVaultFilter(cat.id)}
                      className={`h-9 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        vaultFilter === cat.id
                          ? 'bg-white/[0.15] border-white/40 text-white'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-white/65 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {visibleVaultItems.map((item) => {
                  const owned = !item.consumable && unlockedIds.has(item.id);
                  const equipped = owned && isVaultItemEquipped(item);
                  const canAfford = stars >= item.cost;
                  const namePreview =
                    item.nameStyleValue
                      ? buildUserNamePresentation(item.nameStyleValue)
                      : null;

                  return (
                    <div
                      key={item.id}
                      className={`mac-glass-subtle rounded-xl p-4 border flex flex-col justify-between gap-3.5 transition-colors ${
                        equipped
                          ? 'border-emerald-400/50 bg-emerald-500/[0.07]'
                          : owned
                            ? 'border-white/25'
                            : 'border-white/12'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Visual Item Preview */}
                        <div
                          className="h-20 rounded-lg border border-white/12 flex items-center justify-center px-3 overflow-hidden relative"
                          style={{
                            background: `linear-gradient(135deg, ${item.previewPrimary} 0%, ${item.previewAccent}33 100%)`,
                          }}
                        >
                          {item.category === 'theme' && (
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-7 h-7 rounded-full border border-white/35 shadow-md"
                                style={{ backgroundColor: item.previewPrimary }}
                              />
                              <span
                                className="w-7 h-7 rounded-full border border-white/35 shadow-md -ml-3.5"
                                style={{ backgroundColor: item.previewAccent }}
                              />
                              <span className="text-xs font-bold text-white/90">
                                Two-Tone Card
                              </span>
                            </div>
                          )}

                          {item.category === 'name-style' && namePreview && (
                            <span
                              className={`text-lg font-extrabold truncate ${namePreview.className}`}
                              style={namePreview.style}
                            >
                              {user.displayName || user.username}
                            </span>
                          )}

                          {item.category === 'flair' && item.flairValue && (
                            <div className="flex items-center gap-2 text-sm font-bold">
                              <Award
                                className="w-4 h-4"
                                style={{ color: item.flairValue.accentColor }}
                              />
                              <span style={{ color: item.flairValue.accentColor }}>
                                {item.flairValue.label}
                              </span>
                            </div>
                          )}

                          {item.category === 'booster' && (
                            <div className="flex items-center gap-2 text-sm font-bold text-white">
                              {item.id.includes('ticket') ? (
                                <Ticket className="w-6 h-6 text-emerald-300" />
                              ) : item.id.includes('shield') ? (
                                <Shield className="w-6 h-6 text-cyan-300" />
                              ) : (
                                <Zap className="w-6 h-6 text-pink-300" />
                              )}
                              <span>
                                {item.id.includes('ticket')
                                  ? `Owned: ${tickets}`
                                  : item.id.includes('shield')
                                    ? `Owned: ${shields}`
                                    : doubleDaily
                                      ? 'Active Now'
                                      : 'Ready to Activate'}
                              </span>
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-bold text-white truncate">
                              {item.name}
                            </h4>
                            <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0">
                              {item.cost} ⭐
                            </span>
                          </div>
                          <p className="text-xs text-white/60 mt-1 leading-relaxed">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      {owned ? (
                        <button
                          type="button"
                          disabled={busyAction === `equip:${item.id}`}
                          onClick={() => handleToggleEquip(item, equipped)}
                          className={`h-10 w-full rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            equipped
                              ? 'bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400/50 text-emerald-100'
                              : 'bg-white/[0.08] hover:bg-white/[0.15] border-white/15 text-white'
                          }`}
                        >
                          {equipped ? 'Equipped (Click to Remove)' : 'Equip Cosmetic'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford || busyAction === `buy:${item.id}`}
                          onClick={() => handleBuyVaultItem(item)}
                          className={`h-10 w-full rounded-lg text-xs font-bold border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                            canAfford
                              ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/45 text-amber-100'
                              : 'bg-white/[0.04] border-white/10 text-white/40'
                          }`}
                        >
                          {busyAction === `buy:${item.id}`
                            ? 'Unlocking...'
                            : canAfford
                              ? `Unlock for ${item.cost} ⭐`
                              : `Need ${item.cost - stars} more ⭐`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: QUESTS & LEADERBOARD */}
          {activeTab === 'quests' && (
            <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 items-start">
              {/* Left: Daily Quests */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3
                      className="text-base font-bold text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Daily Star Quests
                    </h3>
                    <p className="text-xs text-white/55">
                      Resets daily at 00:00 UTC · {formatCountdownHms(countdownMs)} left
                    </p>
                  </div>
                  <span className="text-xs font-bold text-amber-300 tabular-nums">
                    {questProgress.claimedIds.length} / {DAILY_QUESTS.length} Claimed
                  </span>
                </div>

                <div className="space-y-2.5">
                  {DAILY_QUESTS.map((q) => {
                    const completed = isQuestCompleted(q.id, questProgress);
                    const claimed = questProgress.claimedIds.includes(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`mac-glass-subtle rounded-xl p-3.5 border flex items-center justify-between gap-3 ${
                          claimed
                            ? 'border-emerald-400/30 bg-emerald-500/[0.06]'
                            : completed
                              ? 'border-amber-400/45 bg-amber-500/[0.08]'
                              : 'border-white/10'
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-bold text-white truncate">
                              {q.title}
                            </p>
                            <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0">
                              +{q.rewardStars} ⭐
                            </span>
                          </div>
                          <p className="text-xs text-white/55">{q.description}</p>
                        </div>

                        {claimed ? (
                          <span className="h-9 px-3 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-200 inline-flex items-center gap-1 shrink-0">
                            <Check className="w-3.5 h-3.5" />
                            Done
                          </span>
                        ) : completed ? (
                          <button
                            type="button"
                            disabled={busyAction === `quest:${q.id}`}
                            onClick={() => handleClaimQuest(q.id)}
                            className="h-9 px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#1a1103] text-xs font-extrabold transition-colors shrink-0 cursor-pointer"
                          >
                            {busyAction === `quest:${q.id}` ? '...' : 'Claim'}
                          </button>
                        ) : (
                          <span className="h-9 px-3 rounded-lg bg-white/[0.04] border border-white/10 text-xs font-semibold text-white/45 inline-flex items-center shrink-0">
                            In Progress
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Full Daily Sweep Bonus */}
                <div className="rounded-xl p-4 border border-amber-400/35 bg-amber-500/[0.09] flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-bold text-white">
                      Full Daily Sweep Bonus
                    </p>
                    <p className="text-xs text-white/65">
                      Claim all 5 quests today for +{DAILY_SWEEP_BONUS_STARS} ⭐ & +{DAILY_SWEEP_BONUS_TICKETS} Spin Ticket.
                    </p>
                  </div>
                  {questProgress.sweepClaimed ? (
                    <span className="h-10 px-3.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 inline-flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" />
                      Claimed
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!allQuestsClaimed || busyAction === 'sweep'}
                      onClick={handleClaimSweep}
                      className="h-10 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/[0.06] disabled:text-white/40 text-[#1a1103] text-xs font-extrabold transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {busyAction === 'sweep' ? 'Claiming...' : 'Claim Bonus'}
                    </button>
                  )}
                </div>
              </div>

              {/* Right: Live Leaderboard + Community Star Feed */}
              <div className="space-y-4">
                <div className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/70 inline-flex items-center gap-1.5">
                      <Trophy className="w-3.5 h-3.5 text-amber-300" />
                      Community Star Leaders
                    </h3>
                    <span className="text-[11px] text-white/50 tabular-nums">
                      Your Total: {totalEarned.toLocaleString()} ⭐
                    </span>
                  </div>

                  {leaderboard.length === 0 ? (
                    <p className="text-xs text-white/45 py-4 text-center">
                      No Star earners yet — claim Day 1 to take #1!
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                      {leaderboard.slice(0, 10).map((entry, idx) => {
                        const isMe = entry.userId === user.id;
                        return (
                          <div
                            key={entry.userId}
                            className={`px-2.5 py-2 rounded-lg flex items-center justify-between gap-2.5 ${
                              isMe
                                ? 'bg-amber-500/15 border border-amber-400/35'
                                : 'bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-5 text-xs font-extrabold text-center tabular-nums shrink-0 ${
                                  idx === 0
                                    ? 'text-amber-300'
                                    : idx === 1
                                      ? 'text-slate-200'
                                      : idx === 2
                                        ? 'text-orange-300'
                                        : 'text-white/45'
                                }`}
                              >
                                #{idx + 1}
                              </span>
                              <AvatarMedia
                                avatarUrl={entry.avatarUrl}
                                avatarColor={entry.avatarColor}
                                avatarCrop={DEFAULT_CROP}
                                sizeClass="w-7 h-7 shrink-0"
                                logoClass="w-4 h-4"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">
                                  {entry.displayName}
                                </p>
                                <p className="text-[10px] text-white/50 truncate">
                                  {entry.flair ? `${entry.flair.label} · ` : ''}
                                  {entry.streak}d streak
                                </p>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0">
                              {entry.totalStarsEarned.toLocaleString()} ⭐
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live Star Feed */}
                <div className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white/70">
                    Recent Community Star Moments
                  </h3>
                  {activityFeed.length === 0 ? (
                    <p className="text-xs text-white/45 py-3 text-center">
                      Tips, jackpots, and Day 7 chests appear here live.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-[190px] overflow-y-auto pr-1">
                      {activityFeed.slice(0, 8).map((act) => (
                        <div
                          key={act.id}
                          className="text-xs text-white/75 py-1.5 border-b border-white/[0.06] last:border-0"
                        >
                          <strong className="text-white">{act.actorName}</strong>{' '}
                          {act.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
