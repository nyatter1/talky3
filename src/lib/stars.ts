import {
  dbGet,
  dbLimitToLast,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbSet,
  dbUpdate,
} from './rtdb';
import type { UserProfile } from './storage';
import type { UserNameStyle, UserProfileTheme } from './userStyles';

export interface DailyRewardsState {
  streak: number;
  longestStreak: number;
  lastClaimDayKey: string | null;
  lastClaimAt: number | null;
  totalClaims: number;
}

export interface StarWheelSpinRecord {
  id: string;
  sliceId: string;
  label: string;
  starsWon: number;
  ticketsWon: number;
  bonusType: 'stars' | 'ticket' | 'double_daily' | 'shield' | 'jackpot';
  spunAt: number;
}

export interface StarWheelSpinState {
  totalSpins: number;
  lastSpinAt: number | null;
  history: StarWheelSpinRecord[];
}

export interface DailyQuestProgress {
  dayKey: string;
  checkedIn: boolean;
  sentMessage: boolean;
  reacted: boolean;
  spunWheel: boolean;
  tippedMember: boolean;
  claimedIds: string[];
  sweepClaimed: boolean;
}

export interface DailyRewardDay {
  day: number;
  stars: number;
  tickets: number;
  title: string;
  highlight?: boolean;
}

export const DAILY_REWARD_SCHEDULE: DailyRewardDay[] = [
  { day: 1, stars: 50, tickets: 0, title: 'Day 1 Kickoff' },
  { day: 2, stars: 75, tickets: 0, title: 'Day 2 Spark' },
  { day: 3, stars: 100, tickets: 1, title: 'Day 3 + Spin Ticket', highlight: true },
  { day: 4, stars: 140, tickets: 0, title: 'Day 4 Momentum' },
  { day: 5, stars: 180, tickets: 1, title: 'Day 5 + Spin Ticket', highlight: true },
  { day: 6, stars: 240, tickets: 0, title: 'Day 6 Surge' },
  { day: 7, stars: 500, tickets: 2, title: 'Day 7 Supernova Chest', highlight: true },
];

export const STAR_SPIN_COST = 75;

export interface StarWheelSlice {
  id: string;
  label: string;
  shortLabel: string;
  subLabel: string;
  stars: number;
  tickets: number;
  bonus: 'stars' | 'ticket' | 'double_daily' | 'shield' | 'jackpot';
  weight: number;
  color: string;
  accent: string;
  textColor: string;
}

export const STAR_WHEEL_SLICES: StarWheelSlice[] = [
  {
    id: 'slice_40',
    label: '40 Stars',
    shortLabel: '+40',
    subLabel: 'STARS',
    stars: 40,
    tickets: 0,
    bonus: 'stars',
    weight: 22,
    color: '#141c2c',
    accent: '#38bdf8',
    textColor: '#e0f2fe',
  },
  {
    id: 'slice_100',
    label: '100 Stars',
    shortLabel: '+100',
    subLabel: 'STARS',
    stars: 100,
    tickets: 0,
    bonus: 'stars',
    weight: 16,
    color: '#172338',
    accent: '#60a5fa',
    textColor: '#ffffff',
  },
  {
    id: 'slice_ticket',
    label: 'Free Spin Ticket + 35 Stars',
    shortLabel: '+1 TKT',
    subLabel: '+35 ★',
    stars: 35,
    tickets: 1,
    bonus: 'ticket',
    weight: 12,
    color: '#112a27',
    accent: '#34d399',
    textColor: '#d1fae5',
  },
  {
    id: 'slice_150',
    label: '150 Stars',
    shortLabel: '+150',
    subLabel: 'STARS',
    stars: 150,
    tickets: 0,
    bonus: 'stars',
    weight: 11,
    color: '#211938',
    accent: '#a78bfa',
    textColor: '#ede9fe',
  },
  {
    id: 'slice_60',
    label: '60 Stars',
    shortLabel: '+60',
    subLabel: 'STARS',
    stars: 60,
    tickets: 0,
    bonus: 'stars',
    weight: 18,
    color: '#141b29',
    accent: '#94a3b8',
    textColor: '#f1f5f9',
  },
  {
    id: 'slice_jackpot',
    label: 'Supernova Jackpot: 750 Stars!',
    shortLabel: '750',
    subLabel: 'JACKPOT',
    stars: 750,
    tickets: 0,
    bonus: 'jackpot',
    weight: 3,
    color: '#3a2607',
    accent: '#fbbf24',
    textColor: '#fef3c7',
  },
  {
    id: 'slice_double_daily',
    label: '2x Next Daily + 50 Stars',
    shortLabel: '2x DAY',
    subLabel: '+50 ★',
    stars: 50,
    tickets: 0,
    bonus: 'double_daily',
    weight: 7,
    color: '#2c142a',
    accent: '#f472b6',
    textColor: '#fce7f3',
  },
  {
    id: 'slice_250',
    label: '250 Stars',
    shortLabel: '+250',
    subLabel: 'STARS',
    stars: 250,
    tickets: 0,
    bonus: 'stars',
    weight: 6,
    color: '#18243a',
    accent: '#38bdf8',
    textColor: '#bae6fd',
  },
  {
    id: 'slice_shield',
    label: 'Streak Shield + 45 Stars',
    shortLabel: 'SHIELD',
    subLabel: '+45 ★',
    stars: 45,
    tickets: 0,
    bonus: 'shield',
    weight: 3,
    color: '#112633',
    accent: '#22d3ee',
    textColor: '#cffafe',
  },
  {
    id: 'slice_350',
    label: '350 Stars',
    shortLabel: '+350',
    subLabel: 'NOVA',
    stars: 350,
    tickets: 0,
    bonus: 'stars',
    weight: 2,
    color: '#2a1c3f',
    accent: '#c084fc',
    textColor: '#f3e8ff',
  },
];

export type StarVaultCategory = 'theme' | 'name-style' | 'flair' | 'booster';

export interface StarFlairDef {
  id: string;
  label: string;
  accentColor: string;
  secondaryColor: string;
}

export interface StarVaultItem {
  id: string;
  name: string;
  description: string;
  category: StarVaultCategory;
  cost: number;
  consumable?: boolean;
  previewPrimary: string;
  previewAccent: string;
  themeValue?: UserProfileTheme;
  nameStyleValue?: UserNameStyle;
  flairValue?: StarFlairDef;
}

export const STAR_FLAIRS: StarFlairDef[] = [
  {
    id: 'flair_stargazer',
    label: 'Stargazer',
    accentColor: '#38bdf8',
    secondaryColor: '#0ea5e9',
  },
  {
    id: 'flair_orb_collector',
    label: 'Star Collector',
    accentColor: '#fbbf24',
    secondaryColor: '#f59e0b',
  },
  {
    id: 'flair_supernova_vip',
    label: 'Supernova VIP',
    accentColor: '#c084fc',
    secondaryColor: '#ec4899',
  },
  {
    id: 'flair_galaxy_legend',
    label: 'Galaxy Legend',
    accentColor: '#fde047',
    secondaryColor: '#fb7185',
  },
];

export const STAR_VAULT_ITEMS: StarVaultItem[] = [
  {
    id: 'vault_theme_astral_gold',
    name: 'Astral Gold Theme',
    description: 'Deep obsidian profile backdrop trimmed in molten starlight gold.',
    category: 'theme',
    cost: 220,
    previewPrimary: '#1f1607',
    previewAccent: '#f59e0b',
    themeValue: {
      primaryColor: '#1f1607',
      accentColor: '#f59e0b',
      presetId: 'star-astral-gold',
    },
  },
  {
    id: 'vault_theme_supernova',
    name: 'Supernova Violet Theme',
    description: 'Rich cosmic indigo paired with glowing ultraviolet highlights.',
    category: 'theme',
    cost: 280,
    previewPrimary: '#1f1038',
    previewAccent: '#c084fc',
    themeValue: {
      primaryColor: '#1f1038',
      accentColor: '#c084fc',
      presetId: 'star-supernova',
    },
  },
  {
    id: 'vault_theme_celestial_rose',
    name: 'Celestial Rose Theme',
    description: 'Velvet nebula plum accented with radiant rose starlight.',
    category: 'theme',
    cost: 320,
    previewPrimary: '#2c0f22',
    previewAccent: '#fb7185',
    themeValue: {
      primaryColor: '#2c0f22',
      accentColor: '#fb7185',
      presetId: 'star-celestial-rose',
    },
  },
  {
    id: 'vault_theme_winter_starlight',
    name: 'Winter Starlight Theme',
    description: 'Glacier midnight slate lit by polar sky-blue aura.',
    category: 'theme',
    cost: 350,
    previewPrimary: '#0b2236',
    previewAccent: '#38bdf8',
    themeValue: {
      primaryColor: '#0b2236',
      accentColor: '#38bdf8',
      presetId: 'star-winter-starlight',
    },
  },
  {
    id: 'vault_name_starlight_shimmer',
    name: 'Starlight Shimmer Name',
    description: 'Animated golden star-to-glacier gradient lettering across chat & profiles.',
    category: 'name-style',
    cost: 260,
    previewPrimary: '#fde047',
    previewAccent: '#38bdf8',
    nameStyleValue: {
      font: 'outfit',
      effect: 'gradient',
      colorStart: '#fde047',
      colorEnd: '#38bdf8',
      animated: true,
    },
  },
  {
    id: 'vault_name_supernova_neon',
    name: 'Supernova Neon Name',
    description: 'High-voltage cyan & violet neon tube lettering in Cyber display font.',
    category: 'name-style',
    cost: 340,
    previewPrimary: '#e0f2fe',
    previewAccent: '#a855f7',
    nameStyleValue: {
      font: 'orbitron',
      effect: 'neon',
      colorStart: '#e0f2fe',
      colorEnd: '#a855f7',
      animated: false,
    },
  },
  {
    id: 'vault_name_solar_pop',
    name: 'Solar Flare Pop Name',
    description: 'Crisp layered 3D amber-to-crimson display lettering.',
    category: 'name-style',
    cost: 300,
    previewPrimary: '#fef08a',
    previewAccent: '#e11d48',
    nameStyleValue: {
      font: 'bricolage',
      effect: 'pop',
      colorStart: '#fef08a',
      colorEnd: '#e11d48',
      animated: false,
    },
  },
  {
    id: 'vault_flair_stargazer',
    name: 'Stargazer Flair',
    description: 'Equips the Stargazer tag onto your Profile Card & Star Leaderboard row.',
    category: 'flair',
    cost: 150,
    previewPrimary: '#0c2638',
    previewAccent: '#38bdf8',
    flairValue: STAR_FLAIRS[0],
  },
  {
    id: 'vault_flair_orb_collector',
    name: 'Star Collector Flair',
    description: 'Golden Star Collector insignia for active community grinders.',
    category: 'flair',
    cost: 400,
    previewPrimary: '#291c07',
    previewAccent: '#fbbf24',
    flairValue: STAR_FLAIRS[1],
  },
  {
    id: 'vault_flair_supernova_vip',
    name: 'Supernova VIP Flair',
    description: 'Iridescent violet-rose VIP emblem for elite wheel & quest champions.',
    category: 'flair',
    cost: 850,
    previewPrimary: '#271133',
    previewAccent: '#c084fc',
    flairValue: STAR_FLAIRS[2],
  },
  {
    id: 'vault_flair_galaxy_legend',
    name: 'Galaxy Legend Flair',
    description: 'The rarest Star Vault crown flair across all of Talky v3.',
    category: 'flair',
    cost: 1500,
    previewPrimary: '#2e1b09',
    previewAccent: '#fde047',
    flairValue: STAR_FLAIRS[3],
  },
  {
    id: 'vault_booster_spin_ticket',
    name: 'Wheel Spin Ticket',
    description: 'Grants +1 instant Spin Ticket for the Star Spin Wheel.',
    category: 'booster',
    cost: 90,
    consumable: true,
    previewPrimary: '#0d2621',
    previewAccent: '#34d399',
  },
  {
    id: 'vault_booster_streak_shield',
    name: 'Streak Shield',
    description: 'Automatically protects your Daily Reward streak if you miss a day.',
    category: 'booster',
    cost: 180,
    consumable: true,
    previewPrimary: '#0e2433',
    previewAccent: '#22d3ee',
  },
  {
    id: 'vault_booster_double_daily',
    name: '2x Daily Star Booster',
    description: 'Doubles the Star payout of your next Daily Reward claim.',
    category: 'booster',
    cost: 200,
    consumable: true,
    previewPrimary: '#2b1328',
    previewAccent: '#f472b6',
  },
];

export interface DailyQuestDef {
  id: 'checkin' | 'message' | 'reaction' | 'spin' | 'tip';
  title: string;
  description: string;
  rewardStars: number;
}

export const DAILY_QUESTS: DailyQuestDef[] = [
  {
    id: 'checkin',
    title: 'Daily Check-In',
    description: 'Open Talky today and collect your daily check-in bonus.',
    rewardStars: 30,
  },
  {
    id: 'message',
    title: 'Join the Conversation',
    description: 'Send at least 1 message or poll in any server channel today.',
    rewardStars: 45,
  },
  {
    id: 'reaction',
    title: 'Spread Positive Vibes',
    description: 'Add a reaction to any message in a channel today.',
    rewardStars: 35,
  },
  {
    id: 'spin',
    title: 'Test Your Luck',
    description: 'Spin the Star Spin Wheel at least once today.',
    rewardStars: 40,
  },
  {
    id: 'tip',
    title: 'Star Gifter',
    description: 'Tip Stars to another community member today.',
    rewardStars: 60,
  },
];

export const DAILY_SWEEP_BONUS_STARS = 100;
export const DAILY_SWEEP_BONUS_TICKETS = 1;

export interface StarActivityEntry {
  id: string;
  kind: 'tip' | 'jackpot' | 'daily_chest' | 'vault';
  actorId: string;
  actorName: string;
  targetId?: string | null;
  targetName?: string | null;
  amount: number;
  summary: string;
  createdAt: number;
}

export interface StarLeaderboardEntry {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  avatarColor: string;
  stars: number;
  totalStarsEarned: number;
  streak: number;
  flair: StarFlairDef | null;
}

export function getUtcDayKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPreviousUtcDayKey(dayKey: string): string {
  const parts = dayKey.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return getUtcDayKey(Date.now() - 86_400_000);
  }
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
  return getUtcDayKey(dt.getTime());
}

export function getUtcDayDifference(earlierKey: string | null, laterKey: string): number {
  if (!earlierKey) return Infinity;
  const [y1, m1, d1] = earlierKey.split('-').map(Number);
  const [y2, m2, d2] = laterKey.split('-').map(Number);
  if (
    !Number.isFinite(y1) ||
    !Number.isFinite(m1) ||
    !Number.isFinite(d1) ||
    !Number.isFinite(y2) ||
    !Number.isFinite(m2) ||
    !Number.isFinite(d2)
  ) {
    return Infinity;
  }
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / 86_400_000);
}

export function getMsUntilNextUtcDay(now = Date.now()): number {
  const d = new Date(now);
  const nextMidnight = Date.UTC(
    d.getUTCFullYear(),
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, nextMidnight - now);
}

export function formatCountdownHms(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getEffectiveStars(user: Partial<UserProfile> | null | undefined): number {
  if (!user) return 0;
  return typeof user.stars === 'number' && Number.isFinite(user.stars)
    ? Math.max(0, Math.floor(user.stars))
    : 0;
}

export function getEffectiveTotalStarsEarned(
  user: Partial<UserProfile> | null | undefined,
): number {
  if (!user) return 0;
  const current = getEffectiveStars(user);
  const total =
    typeof user.totalStarsEarned === 'number' && Number.isFinite(user.totalStarsEarned)
      ? Math.max(0, Math.floor(user.totalStarsEarned))
      : 0;
  return Math.max(current, total);
}

export function getEffectiveSpinTickets(
  user: Partial<UserProfile> | null | undefined,
): number {
  if (!user) return 0;
  if (typeof user.spinTickets === 'number' && Number.isFinite(user.spinTickets)) {
    return Math.max(0, Math.floor(user.spinTickets));
  }
  // Every account gets 1 starter spin ticket if they haven't initialized their Star wallet yet
  if (!user.starAccountInitialized && (user.spinState?.totalSpins ?? 0) === 0) {
    return 1;
  }
  return 0;
}

export function getStreakShields(user: Partial<UserProfile> | null | undefined): number {
  if (!user) return 0;
  return typeof user.streakShields === 'number' && Number.isFinite(user.streakShields)
    ? Math.max(0, Math.floor(user.streakShields))
    : 0;
}

export function hasDoubleDailyBuff(
  user: Partial<UserProfile> | null | undefined,
): boolean {
  return Boolean(user?.doubleDailyBuff);
}

export function getUserStarFlair(
  user: Partial<UserProfile> | null | undefined,
): StarFlairDef | null {
  if (!user?.equippedStarFlairId) return null;
  return STAR_FLAIRS.find((f) => f.id === user.equippedStarFlairId) ?? null;
}

export function getNormalizedDailyRewards(
  user: Partial<UserProfile> | null | undefined,
): DailyRewardsState {
  const raw = user?.dailyRewards;
  return {
    streak:
      raw && typeof raw.streak === 'number' && Number.isFinite(raw.streak)
        ? Math.max(0, Math.floor(raw.streak))
        : 0,
    longestStreak:
      raw && typeof raw.longestStreak === 'number' && Number.isFinite(raw.longestStreak)
        ? Math.max(0, Math.floor(raw.longestStreak))
        : 0,
    lastClaimDayKey:
      raw && typeof raw.lastClaimDayKey === 'string' && raw.lastClaimDayKey
        ? raw.lastClaimDayKey
        : null,
    lastClaimAt:
      raw && typeof raw.lastClaimAt === 'number' && Number.isFinite(raw.lastClaimAt)
        ? raw.lastClaimAt
        : null,
    totalClaims:
      raw && typeof raw.totalClaims === 'number' && Number.isFinite(raw.totalClaims)
        ? Math.max(0, Math.floor(raw.totalClaims))
        : 0,
  };
}

export function getNormalizedQuestProgress(
  user: Partial<UserProfile> | null | undefined,
  todayKey = getUtcDayKey(),
): DailyQuestProgress {
  const raw = user?.questProgress;
  if (!raw || raw.dayKey !== todayKey) {
    return {
      dayKey: todayKey,
      checkedIn: true,
      sentMessage: false,
      reacted: false,
      spunWheel: false,
      tippedMember: false,
      claimedIds: [],
      sweepClaimed: false,
    };
  }
  return {
    dayKey: todayKey,
    checkedIn: true,
    sentMessage: Boolean(raw.sentMessage),
    reacted: Boolean(raw.reacted),
    spunWheel: Boolean(raw.spunWheel),
    tippedMember: Boolean(raw.tippedMember),
    claimedIds: Array.isArray(raw.claimedIds)
      ? raw.claimedIds.filter((id): id is string => typeof id === 'string')
      : [],
    sweepClaimed: Boolean(raw.sweepClaimed),
  };
}

export function canClaimDailyReward(
  user: Partial<UserProfile> | null | undefined,
  todayKey = getUtcDayKey(),
): boolean {
  const dr = getNormalizedDailyRewards(user);
  return dr.lastClaimDayKey !== todayKey;
}

export function getNextDailyClaimPreview(
  user: Partial<UserProfile> | null | undefined,
  todayKey = getUtcDayKey(),
): {
  canClaim: boolean;
  nextStreak: number;
  dayIndex: number; // 1..7
  willUseShield: boolean;
  streakReset: boolean;
} {
  const dr = getNormalizedDailyRewards(user);
  const canClaim = dr.lastClaimDayKey !== todayKey;
  const shields = getStreakShields(user);

  if (!canClaim) {
    const cycleDay = dr.streak > 0 ? ((dr.streak - 1) % 7) + 1 : 1;
    return {
      canClaim: false,
      nextStreak: dr.streak,
      dayIndex: cycleDay,
      willUseShield: false,
      streakReset: false,
    };
  }

  if (!dr.lastClaimDayKey || dr.streak === 0) {
    return {
      canClaim: true,
      nextStreak: 1,
      dayIndex: 1,
      willUseShield: false,
      streakReset: false,
    };
  }

  const diff = getUtcDayDifference(dr.lastClaimDayKey, todayKey);
  if (diff <= 1) {
    const nextStreak = dr.streak + 1;
    return {
      canClaim: true,
      nextStreak,
      dayIndex: ((nextStreak - 1) % 7) + 1,
      willUseShield: false,
      streakReset: false,
    };
  }

  if (diff === 2 && shields > 0) {
    const nextStreak = dr.streak + 1;
    return {
      canClaim: true,
      nextStreak,
      dayIndex: ((nextStreak - 1) % 7) + 1,
      willUseShield: true,
      streakReset: false,
    };
  }

  return {
    canClaim: true,
    nextStreak: 1,
    dayIndex: 1,
    willUseShield: false,
    streakReset: true,
  };
}

export function isQuestCompleted(
  questId: DailyQuestDef['id'],
  progress: DailyQuestProgress,
): boolean {
  if (questId === 'checkin') return true;
  if (questId === 'message') return progress.sentMessage;
  if (questId === 'reaction') return progress.reacted;
  if (questId === 'spin') return progress.spunWheel;
  if (questId === 'tip') return progress.tippedMember;
  return false;
}

export function hasClaimableStarAction(
  user: Partial<UserProfile> | null | undefined,
): boolean {
  if (!user) return false;
  if (canClaimDailyReward(user)) return true;
  if (getEffectiveSpinTickets(user) > 0) return true;
  const qp = getNormalizedQuestProgress(user);
  for (const q of DAILY_QUESTS) {
    if (isQuestCompleted(q.id, qp) && !qp.claimedIds.includes(q.id)) {
      return true;
    }
  }
  if (!qp.sweepClaimed && DAILY_QUESTS.every((q) => qp.claimedIds.includes(q.id))) {
    return true;
  }
  return false;
}

async function logStarActivity(entry: Omit<StarActivityEntry, 'id' | 'createdAt'>): Promise<void> {
  try {
    const newRef = dbPush(dbRef('starActivity'));
    const id = newRef.key || `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await dbSet(newRef, {
      id,
      kind: entry.kind,
      actorId: entry.actorId,
      actorName: entry.actorName,
      targetId: entry.targetId ?? null,
      targetName: entry.targetName ?? null,
      amount: entry.amount,
      summary: entry.summary,
      createdAt: Date.now(),
    });
  } catch {
    // Non-critical activity log
  }
}

export async function claimDailyReward(user: UserProfile): Promise<{
  ok: boolean;
  starsAwarded?: number;
  ticketsAwarded?: number;
  doubled?: boolean;
  usedShield?: boolean;
  streak?: number;
  dayIndex?: number;
  error?: string;
}> {
  const todayKey = getUtcDayKey();
  try {
    const snap = await dbGet(dbRef(`users/${user.id}`));
    const live = snap.exists() ? (snap.val() as Partial<UserProfile>) : user;
    const preview = getNextDailyClaimPreview(live, todayKey);
    if (!preview.canClaim) {
      return { ok: false, error: 'You already claimed today’s Daily Reward. Come back after UTC midnight!' };
    }

    const schedule = DAILY_REWARD_SCHEDULE[preview.dayIndex - 1] ?? DAILY_REWARD_SCHEDULE[0];
    const isDoubled = hasDoubleDailyBuff(live);
    const starsAwarded = schedule.stars * (isDoubled ? 2 : 1);
    const ticketsAwarded = schedule.tickets;

    const currentStars = getEffectiveStars(live);
    const currentTotal = getEffectiveTotalStarsEarned(live);
    const currentTickets = getEffectiveSpinTickets(live);
    const currentShields = getStreakShields(live);
    const dr = getNormalizedDailyRewards(live);
    const now = Date.now();

    const nextDaily: DailyRewardsState = {
      streak: preview.nextStreak,
      longestStreak: Math.max(dr.longestStreak, preview.nextStreak),
      lastClaimDayKey: todayKey,
      lastClaimAt: now,
      totalClaims: dr.totalClaims + 1,
    };

    const nextShields = preview.willUseShield ? Math.max(0, currentShields - 1) : currentShields;

    await dbUpdate(dbRef(`users/${user.id}`), {
      stars: currentStars + starsAwarded,
      totalStarsEarned: currentTotal + starsAwarded,
      spinTickets: currentTickets + ticketsAwarded,
      streakShields: nextShields,
      doubleDailyBuff: false,
      starAccountInitialized: true,
      dailyRewards: nextDaily,
      updatedAt: now,
    });

    if (preview.dayIndex === 7) {
      void logStarActivity({
        kind: 'daily_chest',
        actorId: user.id,
        actorName: user.displayName || user.username,
        amount: starsAwarded,
        summary: `unlocked the Day 7 Supernova Chest (+${starsAwarded} Stars)`,
      });
    }

    return {
      ok: true,
      starsAwarded,
      ticketsAwarded,
      doubled: isDoubled,
      usedShield: preview.willUseShield,
      streak: preview.nextStreak,
      dayIndex: preview.dayIndex,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not claim daily reward.',
    };
  }
}

function pickWeightedWheelSlice(): { slice: StarWheelSlice; index: number } {
  const totalWeight = STAR_WHEEL_SLICES.reduce((acc, s) => acc + s.weight, 0);
  let roll = Math.random() * totalWeight;
  for (let i = 0; i < STAR_WHEEL_SLICES.length; i += 1) {
    roll -= STAR_WHEEL_SLICES[i].weight;
    if (roll <= 0) {
      return { slice: STAR_WHEEL_SLICES[i], index: i };
    }
  }
  return { slice: STAR_WHEEL_SLICES[0], index: 0 };
}

export async function spinStarWheel(
  user: UserProfile,
  mode: 'ticket' | 'stars',
): Promise<{
  ok: boolean;
  slice?: StarWheelSlice;
  sliceIndex?: number;
  starsWon?: number;
  ticketsWon?: number;
  error?: string;
}> {
  try {
    const snap = await dbGet(dbRef(`users/${user.id}`));
    const live = snap.exists() ? (snap.val() as Partial<UserProfile>) : user;

    const currentStars = getEffectiveStars(live);
    const currentTotal = getEffectiveTotalStarsEarned(live);
    const currentTickets = getEffectiveSpinTickets(live);
    const currentShields = getStreakShields(live);

    if (mode === 'ticket' && currentTickets < 1) {
      return { ok: false, error: 'You do not have any Free Spin Tickets left.' };
    }
    if (mode === 'stars' && currentStars < STAR_SPIN_COST) {
      return {
        ok: false,
        error: `You need at least ${STAR_SPIN_COST} Stars to spin.`,
      };
    }

    const { slice, index } = pickWeightedWheelSlice();
    const now = Date.now();
    const todayKey = getUtcDayKey(now);

    const spentStars = mode === 'stars' ? STAR_SPIN_COST : 0;
    const spentTickets = mode === 'ticket' ? 1 : 0;

    const nextStars = Math.max(0, currentStars - spentStars) + slice.stars;
    const nextTotal = currentTotal + slice.stars;
    const nextTickets = Math.max(0, currentTickets - spentTickets) + slice.tickets;
    const nextShields =
      slice.bonus === 'shield' ? currentShields + 1 : currentShields;
    const nextDoubleDaily =
      slice.bonus === 'double_daily' ? true : hasDoubleDailyBuff(live);

    const prevHistory = Array.isArray(live.spinState?.history)
      ? live.spinState!.history
      : [];
    const newRecord: StarWheelSpinRecord = {
      id: `spin_${now}_${Math.random().toString(36).slice(2, 6)}`,
      sliceId: slice.id,
      label: slice.label,
      starsWon: slice.stars,
      ticketsWon: slice.tickets,
      bonusType: slice.bonus,
      spunAt: now,
    };

    const nextSpinState: StarWheelSpinState = {
      totalSpins: (live.spinState?.totalSpins ?? 0) + 1,
      lastSpinAt: now,
      history: [newRecord, ...prevHistory].slice(0, 12),
    };

    const qp = getNormalizedQuestProgress(live, todayKey);
    const nextQuestProgress: DailyQuestProgress = {
      ...qp,
      spunWheel: true,
    };

    await dbUpdate(dbRef(`users/${user.id}`), {
      stars: nextStars,
      totalStarsEarned: nextTotal,
      spinTickets: nextTickets,
      streakShields: nextShields,
      doubleDailyBuff: nextDoubleDaily,
      starAccountInitialized: true,
      spinState: nextSpinState,
      questProgress: nextQuestProgress,
      updatedAt: now,
    });

    if (slice.bonus === 'jackpot') {
      void logStarActivity({
        kind: 'jackpot',
        actorId: user.id,
        actorName: user.displayName || user.username,
        amount: slice.stars,
        summary: `hit the Supernova Jackpot on the Spin Wheel (+${slice.stars} Stars)!`,
      });
    }

    return {
      ok: true,
      slice,
      sliceIndex: index,
      starsWon: slice.stars,
      ticketsWon: slice.tickets,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Spin failed. Please try again.',
    };
  }
}

const recordedDailyActivityCache = new Map<string, string>();

export async function recordDailyQuestActivity(
  user: UserProfile,
  kind: 'message' | 'reaction',
): Promise<void> {
  if (!user?.id) return;
  const todayKey = getUtcDayKey();
  const cacheKey = `${user.id}:${kind}`;
  if (recordedDailyActivityCache.get(cacheKey) === todayKey) {
    return;
  }

  const currentQp = getNormalizedQuestProgress(user, todayKey);
  if (
    (kind === 'message' && currentQp.sentMessage) ||
    (kind === 'reaction' && currentQp.reacted)
  ) {
    recordedDailyActivityCache.set(cacheKey, todayKey);
    return;
  }

  recordedDailyActivityCache.set(cacheKey, todayKey);
  try {
    const snap = await dbGet(dbRef(`users/${user.id}/questProgress`));
    const rawQp = snap.exists() ? (snap.val() as Partial<DailyQuestProgress>) : undefined;
    const baseQp = getNormalizedQuestProgress(
      { questProgress: rawQp as DailyQuestProgress | undefined },
      todayKey,
    );
    if (
      (kind === 'message' && baseQp.sentMessage) ||
      (kind === 'reaction' && baseQp.reacted)
    ) {
      return;
    }
    const nextQp: DailyQuestProgress = {
      ...baseQp,
      sentMessage: kind === 'message' ? true : baseQp.sentMessage,
      reacted: kind === 'reaction' ? true : baseQp.reacted,
    };
    await dbUpdate(dbRef(`users/${user.id}`), {
      questProgress: nextQp,
    });
  } catch {
    recordedDailyActivityCache.delete(cacheKey);
  }
}

export async function claimDailyQuestReward(
  user: UserProfile,
  questId: DailyQuestDef['id'],
): Promise<{ ok: boolean; starsAwarded?: number; error?: string }> {
  const quest = DAILY_QUESTS.find((q) => q.id === questId);
  if (!quest) return { ok: false, error: 'Quest not found.' };

  const todayKey = getUtcDayKey();
  try {
    const snap = await dbGet(dbRef(`users/${user.id}`));
    const live = snap.exists() ? (snap.val() as Partial<UserProfile>) : user;
    const qp = getNormalizedQuestProgress(live, todayKey);

    if (!isQuestCompleted(questId, qp)) {
      return { ok: false, error: 'Complete this quest task first to claim its Stars.' };
    }
    if (qp.claimedIds.includes(questId)) {
      return { ok: false, error: 'You already claimed this quest today.' };
    }

    const now = Date.now();
    const currentStars = getEffectiveStars(live);
    const currentTotal = getEffectiveTotalStarsEarned(live);
    const nextQp: DailyQuestProgress = {
      ...qp,
      claimedIds: [...qp.claimedIds, questId],
    };

    await dbUpdate(dbRef(`users/${user.id}`), {
      stars: currentStars + quest.rewardStars,
      totalStarsEarned: currentTotal + quest.rewardStars,
      starAccountInitialized: true,
      questProgress: nextQp,
      updatedAt: now,
    });

    return { ok: true, starsAwarded: quest.rewardStars };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not claim quest reward.',
    };
  }
}

export async function claimDailySweepBonus(user: UserProfile): Promise<{
  ok: boolean;
  starsAwarded?: number;
  ticketsAwarded?: number;
  error?: string;
}> {
  const todayKey = getUtcDayKey();
  try {
    const snap = await dbGet(dbRef(`users/${user.id}`));
    const live = snap.exists() ? (snap.val() as Partial<UserProfile>) : user;
    const qp = getNormalizedQuestProgress(live, todayKey);

    if (qp.sweepClaimed) {
      return { ok: false, error: 'Daily Sweep bonus already claimed today.' };
    }
    if (!DAILY_QUESTS.every((q) => qp.claimedIds.includes(q.id))) {
      return { ok: false, error: 'Claim all 5 Daily Quests first to unlock the Sweep Bonus.' };
    }

    const now = Date.now();
    const currentStars = getEffectiveStars(live);
    const currentTotal = getEffectiveTotalStarsEarned(live);
    const currentTickets = getEffectiveSpinTickets(live);

    await dbUpdate(dbRef(`users/${user.id}`), {
      stars: currentStars + DAILY_SWEEP_BONUS_STARS,
      totalStarsEarned: currentTotal + DAILY_SWEEP_BONUS_STARS,
      spinTickets: currentTickets + DAILY_SWEEP_BONUS_TICKETS,
      starAccountInitialized: true,
      questProgress: {
        ...qp,
        sweepClaimed: true,
      },
      updatedAt: now,
    });

    return {
      ok: true,
      starsAwarded: DAILY_SWEEP_BONUS_STARS,
      ticketsAwarded: DAILY_SWEEP_BONUS_TICKETS,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not claim sweep bonus.',
    };
  }
}

export async function purchaseStarVaultItem(
  user: UserProfile,
  itemId: string,
): Promise<{ ok: boolean; item?: StarVaultItem; error?: string }> {
  const item = STAR_VAULT_ITEMS.find((it) => it.id === itemId);
  if (!item) return { ok: false, error: 'Vault item not found.' };

  try {
    const snap = await dbGet(dbRef(`users/${user.id}`));
    const live = snap.exists() ? (snap.val() as Partial<UserProfile>) : user;
    const currentStars = getEffectiveStars(live);
    const unlocked = Array.isArray(live.unlockedStarItemIds)
      ? live.unlockedStarItemIds
      : [];

    if (!item.consumable && unlocked.includes(item.id)) {
      return { ok: false, error: 'You already own this item.' };
    }
    if (currentStars < item.cost) {
      return { ok: false, error: `You need ${item.cost - currentStars} more Stars.` };
    }

    const now = Date.now();
    const patch: Record<string, unknown> = {
      stars: currentStars - item.cost,
      starAccountInitialized: true,
      updatedAt: now,
    };

    if (item.id === 'vault_booster_spin_ticket') {
      patch.spinTickets = getEffectiveSpinTickets(live) + 1;
    } else if (item.id === 'vault_booster_streak_shield') {
      patch.streakShields = getStreakShields(live) + 1;
    } else if (item.id === 'vault_booster_double_daily') {
      if (hasDoubleDailyBuff(live)) {
        return { ok: false, error: 'You already have a 2x Daily Booster active!' };
      }
      patch.doubleDailyBuff = true;
    } else {
      patch.unlockedStarItemIds = Array.from(new Set([...unlocked, item.id]));
      // Auto-equip cosmetic right on unlock for instant gratification
      if (item.category === 'theme' && item.themeValue) {
        patch.profileTheme = item.themeValue;
      } else if (item.category === 'name-style' && item.nameStyleValue) {
        patch.nameStyle = item.nameStyleValue;
      } else if (item.category === 'flair' && item.flairValue) {
        patch.equippedStarFlairId = item.flairValue.id;
      }
    }

    await dbUpdate(dbRef(`users/${user.id}`), patch);

    if (!item.consumable && item.cost >= 300) {
      void logStarActivity({
        kind: 'vault',
        actorId: user.id,
        actorName: user.displayName || user.username,
        amount: item.cost,
        summary: `unlocked ${item.name} in the Star Vault`,
      });
    }

    return { ok: true, item };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Purchase failed.',
    };
  }
}

export async function equipStarVaultItem(
  user: UserProfile,
  itemId: string,
  unequip = false,
): Promise<{ ok: boolean; error?: string }> {
  const item = STAR_VAULT_ITEMS.find((it) => it.id === itemId);
  if (!item || item.consumable) return { ok: false, error: 'Invalid item.' };

  const unlocked = Array.isArray(user.unlockedStarItemIds)
    ? user.unlockedStarItemIds
    : [];
  if (!unequip && !unlocked.includes(item.id)) {
    return { ok: false, error: 'Unlock this item in the Star Vault first.' };
  }

  const patch: Record<string, unknown> = {
    updatedAt: Date.now(),
  };

  if (item.category === 'theme') {
    patch.profileTheme = unequip ? null : item.themeValue ?? null;
  } else if (item.category === 'name-style') {
    patch.nameStyle = unequip ? null : item.nameStyleValue ?? null;
  } else if (item.category === 'flair') {
    patch.equippedStarFlairId = unequip ? null : item.flairValue?.id ?? null;
  }

  try {
    await dbUpdate(dbRef(`users/${user.id}`), patch);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update equipped cosmetic.',
    };
  }
}

export async function tipMemberStars(
  sender: UserProfile,
  recipient: UserProfile,
  amount: number,
  channelContext?: { channelName?: string },
): Promise<{ ok: boolean; amount?: number; error?: string }> {
  const cleanAmount = Math.floor(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount < 5 || cleanAmount > 5000) {
    return { ok: false, error: 'Tip amount must be between 5 and 5,000 Stars.' };
  }
  if (!recipient?.id || recipient.id === sender.id) {
    return { ok: false, error: 'You cannot tip Stars to yourself.' };
  }

  try {
    const [senderSnap, recipientSnap] = await Promise.all([
      dbGet(dbRef(`users/${sender.id}`)),
      dbGet(dbRef(`users/${recipient.id}`)),
    ]);

    const liveSender = senderSnap.exists()
      ? (senderSnap.val() as Partial<UserProfile>)
      : sender;
    const liveRecipient = recipientSnap.exists()
      ? (recipientSnap.val() as Partial<UserProfile>)
      : recipient;

    const senderStars = getEffectiveStars(liveSender);
    if (senderStars < cleanAmount) {
      return {
        ok: false,
        error: `Not enough Stars (you have ${senderStars}, need ${cleanAmount}).`,
      };
    }

    const now = Date.now();
    const todayKey = getUtcDayKey(now);
    const senderQp = getNormalizedQuestProgress(liveSender, todayKey);
    const recipientStars = getEffectiveStars(liveRecipient);
    const recipientTotal = getEffectiveTotalStarsEarned(liveRecipient);

    await dbUpdate(dbRef(), {
      [`users/${sender.id}/stars`]: senderStars - cleanAmount,
      [`users/${sender.id}/starAccountInitialized`]: true,
      [`users/${sender.id}/questProgress`]: {
        ...senderQp,
        tippedMember: true,
      },
      [`users/${sender.id}/updatedAt`]: now,
      [`users/${recipient.id}/stars`]: recipientStars + cleanAmount,
      [`users/${recipient.id}/totalStarsEarned`]: recipientTotal + cleanAmount,
      [`users/${recipient.id}/starAccountInitialized`]: true,
      [`users/${recipient.id}/updatedAt`]: now,
    });

    const targetLabel = recipient.displayName || recipient.username;
    void logStarActivity({
      kind: 'tip',
      actorId: sender.id,
      actorName: sender.displayName || sender.username,
      targetId: recipient.id,
      targetName: targetLabel,
      amount: cleanAmount,
      summary: channelContext?.channelName
        ? `tipped ${cleanAmount} Stars to ${targetLabel} in #${channelContext.channelName}`
        : `gifted ${cleanAmount} Stars to ${targetLabel}`,
    });

    return { ok: true, amount: cleanAmount };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not send Star tip.',
    };
  }
}

export function subscribeToStarLeaderboard(
  onChange: (entries: StarLeaderboardEntry[]) => void,
): () => void {
  return dbOnValue(dbRef('users'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<UserProfile>>;
    const list: StarLeaderboardEntry[] = [];
    for (const [uid, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object') continue;
      const stars = getEffectiveStars(entry);
      const totalEarned = getEffectiveTotalStarsEarned(entry);
      const streak = getNormalizedDailyRewards(entry).streak;
      list.push({
        userId: uid,
        displayName: entry.displayName || entry.username || 'User',
        username: entry.username || 'user',
        avatarUrl: typeof entry.avatarUrl === 'string' ? entry.avatarUrl : null,
        avatarColor: entry.avatarColor || '#5865F2',
        stars,
        totalStarsEarned: totalEarned,
        streak,
        flair: getUserStarFlair(entry),
      });
    }
    list.sort((a, b) => {
      if (b.totalStarsEarned !== a.totalStarsEarned) {
        return b.totalStarsEarned - a.totalStarsEarned;
      }
      return b.stars - a.stars;
    });
    onChange(list.slice(0, 25));
  });
}

export function subscribeToStarActivity(
  onChange: (entries: StarActivityEntry[]) => void,
): () => void {
  const q = dbQuery(dbRef('starActivity'), dbLimitToLast(24));
  return dbOnValue(q, (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<StarActivityEntry>>;
    const list: StarActivityEntry[] = [];
    for (const [id, entry] of Object.entries(raw)) {
      if (!entry || !entry.actorName || !entry.summary) continue;
      list.push({
        id,
        kind: entry.kind || 'tip',
        actorId: entry.actorId || '',
        actorName: entry.actorName,
        targetId: entry.targetId ?? null,
        targetName: entry.targetName ?? null,
        amount: Number(entry.amount) || 0,
        summary: entry.summary,
        createdAt: Number(entry.createdAt) || 0,
      });
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    onChange(list);
  });
}

/* ---------- Synthesized Web Audio FX (zero external assets, mute-aware) ---------- */

const SOUND_MUTE_KEY = 'talky_v3_stars_sound_muted_v1';
let sharedAudioCtx: AudioContext | null = null;

export function getStarsSoundMuted(): boolean {
  try {
    return localStorage.getItem(SOUND_MUTE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setStarsSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(SOUND_MUTE_KEY, muted ? 'true' : 'false');
  } catch {
    // Ignore storage issues
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || getStarsSoundMuted()) return null;
  try {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function playWheelTickSound(pitchFactor = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchFactor, now);
    osc.frequency.exponentialRampToValueAtTime(210 * pitchFactor, now + 0.032);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  } catch {
    // Ignore audio context issues
  }
}

export function playStarClaimSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch {
    // Ignore audio context issues
  }
}

export function playWheelWinSound(isJackpot = false): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const chord = isJackpot
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
      : [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * (isJackpot ? 0.075 : 0.06);
      osc.type = isJackpot ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(isJackpot ? 0.11 : 0.085, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (isJackpot ? 0.48 : 0.3));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + (isJackpot ? 0.5 : 0.32));
    });
  } catch {
    // Ignore audio context issues
  }
}
