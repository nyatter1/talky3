import { dbOnValue, dbPush, dbRef, dbRemove, dbSet, dbUpdate } from './rtdb';
import { recordAdminLog } from './adminLogs';
import { isAdminUser } from './badges';
import { DEFAULT_CROP, safeMediaUrl, type MediaCrop, type UserProfile } from './storage';

export type VerificationStatus = 'pending' | 'accepted' | 'declined';

export interface VerificationApplication {
  id: string;
  userId: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  reason: string;
  highlights: string;
  portfolioUrl: string;
  status: VerificationStatus;
  adminNote: string;
  submittedAt: number;
  reviewedAt: number | null;
  reviewedBy: string | null;
}

export function normalizeVerificationApp(
  id: string,
  raw: Partial<VerificationApplication>,
): VerificationApplication | null {
  if (!raw || typeof raw !== 'object' || !raw.userId) return null;
  const status: VerificationStatus =
    raw.status === 'accepted' || raw.status === 'declined' ? raw.status : 'pending';
  return {
    id,
    userId: String(raw.userId),
    username: String(raw.username || 'user'),
    displayName: String(raw.displayName || raw.username || 'User'),
    email: String(raw.email || ''),
    avatarUrl: safeMediaUrl(raw.avatarUrl),
    avatarColor: String(raw.avatarColor || '#262626'),
    avatarCrop: raw.avatarCrop || { ...DEFAULT_CROP },
    reason: typeof raw.reason === 'string' ? raw.reason : '',
    highlights: typeof raw.highlights === 'string' ? raw.highlights : '',
    portfolioUrl: typeof raw.portfolioUrl === 'string' ? raw.portfolioUrl : '',
    status,
    adminNote: typeof raw.adminNote === 'string' ? raw.adminNote : '',
    submittedAt: Number(raw.submittedAt) || Date.now(),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : null,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : null,
  };
}

export async function submitVerificationApplication(
  user: UserProfile,
  params: {
    reason: string;
    highlights: string;
    portfolioUrl?: string;
  },
): Promise<{ ok: boolean; application?: VerificationApplication; error?: string }> {
  const reason = params.reason.trim().slice(0, 600);
  const highlights = params.highlights.trim().slice(0, 600);
  const portfolioUrl = (params.portfolioUrl || '').trim().slice(0, 200);

  if (reason.length < 10) {
    return {
      ok: false,
      error: 'Please write at least 10 characters explaining why you are applying for verification.',
    };
  }

  try {
    const newRef = dbPush(dbRef('verificationApplications'));
    const id = newRef.key || `ver_${Date.now().toString(36)}`;
    const record: VerificationApplication = {
      id,
      userId: user.id,
      username: user.username,
      displayName: user.displayName || user.username,
      email: user.email,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      avatarColor: user.avatarColor || '#262626',
      avatarCrop: user.avatarCrop || { ...DEFAULT_CROP },
      reason,
      highlights,
      portfolioUrl,
      status: 'pending',
      adminNote: '',
      submittedAt: Date.now(),
      reviewedAt: null,
      reviewedBy: null,
    };

    await dbSet(newRef, record);
    await recordAdminLog({
      category: 'verification',
      action: `@${user.username} submitted a verification application`,
      actor: user,
      targetId: user.id,
      targetName: `${user.displayName || user.username} (@${user.username})`,
    });
    return { ok: true, application: record };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to submit verification application.',
    };
  }
}

export function subscribeToAllVerificationApps(
  onChange: (apps: VerificationApplication[]) => void,
): () => void {
  return dbOnValue(dbRef('verificationApplications'), (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const rawMap = snap.val() as Record<string, Partial<VerificationApplication>>;
    const list: VerificationApplication[] = [];
    for (const [id, entry] of Object.entries(rawMap)) {
      const normalized = normalizeVerificationApp(id, entry);
      if (normalized) list.push(normalized);
    }
    list.sort((a, b) => b.submittedAt - a.submittedAt);
    onChange(list);
  });
}

export function subscribeToUserVerificationApps(
  userId: string,
  onChange: (apps: VerificationApplication[]) => void,
): () => void {
  return subscribeToAllVerificationApps((all) => {
    onChange(all.filter((a) => a.userId === userId));
  });
}

export async function reviewVerificationApplication(
  actingUser: UserProfile,
  app: VerificationApplication,
  status: VerificationStatus,
  adminNote: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can review verification applications.' };
  }
  const now = Date.now();
  try {
    const updates: Record<string, unknown> = {
      [`verificationApplications/${app.id}/status`]: status,
      [`verificationApplications/${app.id}/adminNote`]: adminNote.trim().slice(0, 400),
      [`verificationApplications/${app.id}/reviewedAt`]: now,
      [`verificationApplications/${app.id}/reviewedBy`]: actingUser.email || actingUser.username,
    };
    if (status === 'accepted') {
      updates[`users/${app.userId}/verified`] = true;
      updates[`users/${app.userId}/verifiedAt`] = now;
      updates[`users/${app.userId}/updatedAt`] = now;
    } else if (status === 'declined') {
      updates[`users/${app.userId}/verified`] = false;
      updates[`users/${app.userId}/verifiedAt`] = null;
      updates[`users/${app.userId}/updatedAt`] = now;
    }
    await dbUpdate(dbRef(), updates);
    await recordAdminLog({
      category: 'verification',
      action:
        status === 'accepted'
          ? `Accepted verification & verified @${app.username}`
          : status === 'declined'
            ? `Declined verification for @${app.username}`
            : `Marked verification for @${app.username} as pending`,
      actor: actingUser,
      targetId: app.userId,
      targetName: `${app.displayName} (@${app.username})`,
      details: adminNote.trim() || null,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update verification status.',
    };
  }
}

export async function setUserVerifiedStatus(
  actingUser: UserProfile,
  targetUser: Pick<UserProfile, 'id' | 'username' | 'displayName'>,
  verified: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can change verification status.' };
  }
  const now = Date.now();
  try {
    await dbUpdate(dbRef(`users/${targetUser.id}`), {
      verified,
      verifiedAt: verified ? now : null,
      updatedAt: now,
    });
    await recordAdminLog({
      category: 'verification',
      action: verified
        ? `Manually verified @${targetUser.username}`
        : `Revoked verification from @${targetUser.username}`,
      actor: actingUser,
      targetId: targetUser.id,
      targetName: `${targetUser.displayName || targetUser.username} (@${targetUser.username})`,
    });
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not update verified status.',
    };
  }
}

export async function deleteVerificationApplication(
  actingUser: UserProfile,
  appId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isAdminUser(actingUser)) {
    return { ok: false, error: 'Only admins can delete verification applications.' };
  }
  try {
    await dbRemove(dbRef(`verificationApplications/${appId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not delete verification application.',
    };
  }
}
