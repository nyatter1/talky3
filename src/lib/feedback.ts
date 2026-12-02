import { dbGet, dbOnValue, dbPush, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import {
  grantRewardBadgeToUser,
  isAdminUser,
} from './badges';
import { recordAdminLog } from './adminLogs';
import { DEFAULT_CROP, safeMediaUrl, type MediaCrop, type UserProfile } from './storage';

export type BugSeverity = 'low' | 'medium' | 'high' | 'critical';
export type BugReportStatus = 'pending' | 'accepted' | 'fixed' | 'declined';
export type SuggestionCategory =
  | 'features'
  | 'ui'
  | 'profiles'
  | 'servers'
  | 'moderation'
  | 'other';
export type SuggestionStatus = 'pending' | 'accepted' | 'implemented' | 'declined';

export interface FeedbackConfig {
  bugRewardBadgeId: string | null;
  suggestionRewardBadgeId: string | null;
  bugAllowedRankIds: string[];
  suggestionAllowedRankIds: string[];
  updatedAt?: number;
}

export const DEFAULT_FEEDBACK_CONFIG: FeedbackConfig = {
  bugRewardBadgeId: null,
  suggestionRewardBadgeId: null,
  bugAllowedRankIds: [],
  suggestionAllowedRankIds: [],
};

export interface BugReportRecord {
  id: string;
  title: string;
  description: string;
  stepsToReproduce: string;
  area: string;
  severity: BugSeverity;
  screenshotUrl: string | null;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  status: BugReportStatus;
  adminNote: string;
  grantedBadgeId: string | null;
  grantedBadgeName: string | null;
  submittedAt: number;
  reviewedAt: number | null;
  reviewedBy: string | null;
}

export interface SuggestionRecord {
  id: string;
  title: string;
  description: string;
  category: SuggestionCategory;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  status: SuggestionStatus;
  upvoterIds: string[];
  adminNote: string;
  grantedBadgeId: string | null;
  grantedBadgeName: string | null;
  submittedAt: number;
  reviewedAt: number | null;
  reviewedBy: string | null;
}

export const BUG_AREAS = [
  'Profiles',
  'Chat & Messaging',
  'Media & Uploads',
  'Servers & Roles',
  'Friends & DMs',
  'Settings',
  'Mobile / PWA',
  'Other',
] as const;

export const BUG_SEVERITY_OPTIONS: Array<{
  id: BugSeverity;
  label: string;
  badgeClass: string;
}> = [
  {
    id: 'low',
    label: 'Low',
    badgeClass: 'text-white/75 border-white/20 bg-white/[0.06]',
  },
  {
    id: 'medium',
    label: 'Medium',
    badgeClass: 'text-sky-200 border-sky-400/35 bg-sky-500/15',
  },
  {
    id: 'high',
    label: 'High',
    badgeClass: 'text-amber-200 border-amber-400/35 bg-amber-500/15',
  },
  {
    id: 'critical',
    label: 'Critical',
    badgeClass: 'text-rose-200 border-rose-400/40 bg-rose-500/20',
  },
];

export const SUGGESTION_CATEGORIES: Array<{
  id: SuggestionCategory;
  label: string;
}> = [
  { id: 'features', label: 'New Feature' },
  { id: 'ui', label: 'UI & Polish' },
  { id: 'profiles', label: 'Profiles & Cosmetics' },
  { id: 'servers', label: 'Servers & Channels' },
  { id: 'moderation', label: 'Moderation & Safety' },
  { id: 'other', label: 'Other' },
];

function cleanIdList(raw: unknown): string[] {
  const arr = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? Object.values(raw as Record<string, unknown>)
      : [];
  return Array.from(
    new Set(arr.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)),
  );
}

export function normalizeFeedbackConfig(
  raw: Partial<FeedbackConfig> | null | undefined,
): FeedbackConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_FEEDBACK_CONFIG };
  }
  return {
    bugRewardBadgeId:
      typeof raw.bugRewardBadgeId === 'string' && raw.bugRewardBadgeId.trim()
        ? raw.bugRewardBadgeId.trim()
        : null,
    suggestionRewardBadgeId:
      typeof raw.suggestionRewardBadgeId === 'string' &&
      raw.suggestionRewardBadgeId.trim()
        ? raw.suggestionRewardBadgeId.trim()
        : null,
    bugAllowedRankIds: cleanIdList(raw.bugAllowedRankIds),
    suggestionAllowedRankIds: cleanIdList(raw.suggestionAllowedRankIds),
    ...(typeof raw.updatedAt === 'number' ? { updatedAt: raw.updatedAt } : {}),
  };
}

export function canViewBugReportsInbox(
  user: Partial<Pick<UserProfile, 'id' | 'email' | 'isPlatformAdmin' | 'staffRankId'>> | null | undefined,
  config: FeedbackConfig,
): boolean {
  if (!user) return false;
  if (isAdminUser(user)) return true;
  return Boolean(user.staffRankId && config.bugAllowedRankIds.includes(user.staffRankId));
}

export function canViewSuggestionsInbox(
  user: Partial<Pick<UserProfile, 'id' | 'email' | 'isPlatformAdmin' | 'staffRankId'>> | null | undefined,
  config: FeedbackConfig,
): boolean {
  if (!user) return false;
  if (isAdminUser(user)) return true;
  return Boolean(
    user.staffRankId && config.suggestionAllowedRankIds.includes(user.staffRankId),
  );
}

export function subscribeToFeedbackConfig(
  onChange: (config: FeedbackConfig) => void,
): () => void {
  return dbOnValue(dbRef('feedbackConfig'), (snap) => {
    if (!snap.exists()) {
      onChange({ ...DEFAULT_FEEDBACK_CONFIG });
      return;
    }
    onChange(normalizeFeedbackConfig(snap.val() as Partial<FeedbackConfig>));
  });
}

export async function updateFeedbackConfig(
  actingUser: UserProfile,
  patch: Partial<FeedbackConfig>,
): Promise<{ ok: boolean; config?: FeedbackConfig; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can update feedback settings.' };
  }
  try {
    const snap = await dbGet(dbRef('feedbackConfig'));
    const current = snap.exists()
      ? normalizeFeedbackConfig(snap.val() as Partial<FeedbackConfig>)
      : { ...DEFAULT_FEEDBACK_CONFIG };
    const next = normalizeFeedbackConfig({
      ...current,
      ...patch,
      updatedAt: Date.now(),
    });
    await dbSet(dbRef('feedbackConfig'), next);
    await recordAdminLog({
      category: 'feedback',
      action: 'Updated Bugs & Suggestions settings',
      actor: actingUser,
      details: `Bug ranks: ${next.bugAllowedRankIds.length}, Suggestion ranks: ${next.suggestionAllowedRankIds.length}`,
    });
    return { ok: true, config: next };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update settings.',
    };
  }
}

export function normalizeBugReport(
  id: string,
  raw: Partial<BugReportRecord>,
): BugReportRecord | null {
  if (!raw || typeof raw !== 'object' || !raw.userId || !raw.title) return null;
  const severity: BugSeverity =
    raw.severity === 'low' ||
    raw.severity === 'high' ||
    raw.severity === 'critical' ||
    raw.severity === 'medium'
      ? raw.severity
      : 'medium';
  const status: BugReportStatus =
    raw.status === 'accepted' ||
    raw.status === 'fixed' ||
    raw.status === 'declined' ||
    raw.status === 'pending'
      ? raw.status
      : 'pending';
  return {
    id,
    title: String(raw.title).slice(0, 120),
    description: typeof raw.description === 'string' ? raw.description : '',
    stepsToReproduce:
      typeof raw.stepsToReproduce === 'string' ? raw.stepsToReproduce : '',
    area: typeof raw.area === 'string' && raw.area.trim() ? raw.area.trim() : 'Other',
    severity,
    screenshotUrl: safeMediaUrl(raw.screenshotUrl),
    userId: String(raw.userId),
    username: String(raw.username || 'user'),
    displayName: String(raw.displayName || raw.username || 'User'),
    email: String(raw.email || ''),
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarColor: String(raw.avatarColor || '#262626'),
    avatarCrop: raw.avatarCrop || { ...DEFAULT_CROP },
    status,
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    grantedBadgeId:
      typeof raw.grantedBadgeId === 'string' && raw.grantedBadgeId.trim()
        ? raw.grantedBadgeId.trim()
        : null,
    grantedBadgeName:
      typeof raw.grantedBadgeName === 'string' && raw.grantedBadgeName.trim()
        ? raw.grantedBadgeName.trim()
        : null,
    submittedAt: Number(raw.submittedAt) || Date.now(),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
  };
}

export function subscribeToAllBugReports(
  onChange: (reports: BugReportRecord[]) => void,
): () => void {
  return dbOnValue(dbRef('bugReports'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<BugReportRecord>>;
    const list: BugReportRecord[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const norm = normalizeBugReport(id, entry);
      if (norm) list.push(norm);
    }
    list.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(list);
  });
}

export async function submitBugReport(
  user: UserProfile,
  params: {
    title: string;
    description: string;
    stepsToReproduce?: string;
    area: string;
    severity: BugSeverity;
    screenshotUrl?: string | null;
  },
): Promise<{ ok: boolean; report?: BugReportRecord; error?: string }> {
  const title = params.title.trim().slice(0, 120);
  const description = params.description.trim().slice(0, 1500);
  const stepsToReproduce = (params.stepsToReproduce || '').trim().slice(0, 1000);
  if (title.length < 4) {
    return { ok: false, error: 'Please provide a short title (at least 4 characters).' };
  }
  if (description.length < 10) {
    return { ok: false, error: 'Please describe what happened (at least 10 characters).' };
  }

  try {
    const newRef = dbPush(dbRef('bugReports'));
    const id = newRef.key || `bug_${Date.now().toString(36)}`;
    const record: BugReportRecord = {
      id,
      title,
      description,
      stepsToReproduce,
      area: params.area.trim() || 'Other',
      severity: params.severity,
      screenshotUrl: safeMediaUrl(params.screenshotUrl),
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      avatarColor: user.avatarColor || '#262626',
      avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
      status: 'pending',
      adminNote: '',
      grantedBadgeId: null,
      grantedBadgeName: null,
      submittedAt: Date.now(),
      reviewedAt: null,
      reviewedBy: null,
    };

    await dbSet(newRef, record);
    return { ok: true, report: record };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not submit bug report.',
    };
  }
}

export async function reviewBugReport(
  actingUser: UserProfile,
  report: BugReportRecord,
  status: BugReportStatus,
  adminNote: string,
  config: FeedbackConfig,
): Promise<{ ok: boolean; grantedBadgeName?: string | null; error?: string }> {
  if (!canViewBugReportsInbox(actingUser, config)) {
    return { ok: false, error: 'You do not have permission to review bug reports.' };
  }

  const now = Date.now();
  let grantedBadgeId = report.grantedBadgeId;
  let grantedBadgeName = report.grantedBadgeName;

  try {
    if (
      (status === 'accepted' || status === 'fixed') &&
      config.bugRewardBadgeId &&
      report.grantedBadgeId !== config.bugRewardBadgeId
    ) {
      const rewardRes = await grantRewardBadgeToUser(
        config.bugRewardBadgeId,
        report.userId,
      );
      if (rewardRes.granted && rewardRes.badge) {
        grantedBadgeId = rewardRes.badge.id;
        grantedBadgeName = rewardRes.badge.name;
      }
    }

    await dbUpdate(dbRef(`bugReports/${report.id}`), {
      status,
      adminNote: adminNote.trim().slice(0, 400),
      reviewedAt: now,
      reviewedBy: actingUser.username || actingUser.email,
      grantedBadgeId: grantedBadgeId ?? null,
      grantedBadgeName: grantedBadgeName ?? null,
    });

    await recordAdminLog({
      category: 'feedback',
      action:
        status === 'accepted' || status === 'fixed'
          ? `Accepted bug report "${report.title}" from @${report.username}${
              grantedBadgeName ? ` & granted "${grantedBadgeName}" badge` : ''
            }`
          : `Updated bug report "${report.title}" to ${status}`,
      actor: actingUser,
      targetId: report.userId,
      targetName: `${report.displayName} (@${report.username})`,
      details: adminNote.trim() || null,
    });

    return { ok: true, grantedBadgeName };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not review bug report.',
    };
  }
}

export async function deleteBugReport(
  actingUser: UserProfile,
  reportId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete bug reports.' };
  }
  try {
    await dbRemove(dbRef(`bugReports/${reportId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete bug report.',
    };
  }
}

export function normalizeSuggestion(
  id: string,
  raw: Partial<SuggestionRecord>,
): SuggestionRecord | null {
  if (!raw || typeof raw !== 'object' || !raw.userId || !raw.title) return null;
  const category: SuggestionCategory =
    raw.category === 'ui' ||
    raw.category === 'profiles' ||
    raw.category === 'servers' ||
    raw.category === 'moderation' ||
    raw.category === 'other' ||
    raw.category === 'features'
      ? raw.category
      : 'features';
  const status: SuggestionStatus =
    raw.status === 'accepted' ||
    raw.status === 'implemented' ||
    raw.status === 'declined' ||
    raw.status === 'pending'
      ? raw.status
      : 'pending';
  return {
    id,
    title: String(raw.title).slice(0, 120),
    description: typeof raw.description === 'string' ? raw.description : '',
    category,
    userId: String(raw.userId),
    username: String(raw.username || 'user'),
    displayName: String(raw.displayName || raw.username || 'User'),
    email: String(raw.email || ''),
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarColor: String(raw.avatarColor || '#262626'),
    avatarCrop: raw.avatarCrop || { ...DEFAULT_CROP },
    status,
    upvoterIds: cleanIdList(raw.upvoterIds),
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    grantedBadgeId:
      typeof raw.grantedBadgeId === 'string' && raw.grantedBadgeId.trim()
        ? raw.grantedBadgeId.trim()
        : null,
    grantedBadgeName:
      typeof raw.grantedBadgeName === 'string' && raw.grantedBadgeName.trim()
        ? raw.grantedBadgeName.trim()
        : null,
    submittedAt: Number(raw.submittedAt) || Date.now(),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
  };
}

export function subscribeToAllSuggestions(
  onChange: (suggestions: SuggestionRecord[]) => void,
): () => void {
  return dbOnValue(dbRef('suggestions'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<SuggestionRecord>>;
    const list: SuggestionRecord[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const norm = normalizeSuggestion(id, entry);
      if (norm) list.push(norm);
    }
    list.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(list);
  });
}

export async function submitSuggestion(
  user: UserProfile,
  params: {
    title: string;
    description: string;
    category: SuggestionCategory;
  },
): Promise<{ ok: boolean; suggestion?: SuggestionRecord; error?: string }> {
  const title = params.title.trim().slice(0, 120);
  const description = params.description.trim().slice(0, 1500);
  if (title.length < 4) {
    return { ok: false, error: 'Please provide a title (at least 4 characters).' };
  }
  if (description.length < 10) {
    return { ok: false, error: 'Please describe your idea (at least 10 characters).' };
  }

  try {
    const newRef = dbPush(dbRef('suggestions'));
    const id = newRef.key || `sug_${Date.now().toString(36)}`;
    const record: SuggestionRecord = {
      id,
      title,
      description,
      category: params.category,
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      avatarColor: user.avatarColor || '#262626',
      avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
      status: 'pending',
      upvoterIds: [user.id],
      adminNote: '',
      grantedBadgeId: null,
      grantedBadgeName: null,
      submittedAt: Date.now(),
      reviewedAt: null,
      reviewedBy: null,
    };

    await dbSet(newRef, record);
    return { ok: true, suggestion: record };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not submit suggestion.',
    };
  }
}

export async function reviewSuggestion(
  actingUser: UserProfile,
  suggestion: SuggestionRecord,
  status: SuggestionStatus,
  adminNote: string,
  config: FeedbackConfig,
): Promise<{ ok: boolean; grantedBadgeName?: string | null; error?: string }> {
  if (!canViewSuggestionsInbox(actingUser, config)) {
    return { ok: false, error: 'You do not have permission to review suggestions.' };
  }

  const now = Date.now();
  let grantedBadgeId = suggestion.grantedBadgeId;
  let grantedBadgeName = suggestion.grantedBadgeName;

  try {
    if (
      (status === 'accepted' || status === 'implemented') &&
      config.suggestionRewardBadgeId &&
      suggestion.grantedBadgeId !== config.suggestionRewardBadgeId
    ) {
      const rewardRes = await grantRewardBadgeToUser(
        config.suggestionRewardBadgeId,
        suggestion.userId,
      );
      if (rewardRes.granted && rewardRes.badge) {
        grantedBadgeId = rewardRes.badge.id;
        grantedBadgeName = rewardRes.badge.name;
      }
    }

    await dbUpdate(dbRef(`suggestions/${suggestion.id}`), {
      status,
      adminNote: adminNote.trim().slice(0, 400),
      reviewedAt: now,
      reviewedBy: actingUser.username || actingUser.email,
      grantedBadgeId: grantedBadgeId ?? null,
      grantedBadgeName: grantedBadgeName ?? null,
    });

    await recordAdminLog({
      category: 'feedback',
      action:
        status === 'accepted' || status === 'implemented'
          ? `Accepted suggestion "${suggestion.title}" from @${suggestion.username}${
              grantedBadgeName ? ` & granted "${grantedBadgeName}" badge` : ''
            }`
          : `Updated suggestion "${suggestion.title}" to ${status}`,
      actor: actingUser,
      targetId: suggestion.userId,
      targetName: `${suggestion.displayName} (@${suggestion.username})`,
      details: adminNote.trim() || null,
    });

    return { ok: true, grantedBadgeName };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not review suggestion.',
    };
  }
}

export async function toggleSuggestionUpvote(
  userId: string,
  suggestion: SuggestionRecord,
): Promise<void> {
  if (!userId) return;
  const has = suggestion.upvoterIds.includes(userId);
  const next = has
    ? suggestion.upvoterIds.filter((id) => id !== userId)
    : [...suggestion.upvoterIds, userId];
  await dbUpdate(dbRef(`suggestions/${suggestion.id}`), {
    upvoterIds: next,
  }).catch(() => {});
}

export async function deleteSuggestion(
  actingUser: UserProfile,
  suggestionId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete suggestions.' };
  }
  try {
    await dbRemove(dbRef(`suggestions/${suggestionId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete suggestion.',
    };
  }
}
