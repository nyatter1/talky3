import {
  dbLimitToLast,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbRemove,
  dbSet,
} from './rtdb';

export type AdminLogCategory =
  | 'admin'
  | 'moderation'
  | 'badges'
  | 'ranks'
  | 'applications'
  | 'verification'
  | 'feedback'
  | 'accessories';

export interface AdminLogEntry {
  id: string;
  category: AdminLogCategory;
  action: string;
  actorId: string;
  actorName: string;
  actorUsername: string;
  targetId?: string | null;
  targetName?: string | null;
  serverId?: string | null;
  serverName?: string | null;
  details?: string | null;
  createdAt: number;
}

export async function recordAdminLog(params: {
  category: AdminLogCategory;
  action: string;
  actor: {
    id: string;
    displayName?: string;
    username?: string;
  };
  targetId?: string | null;
  targetName?: string | null;
  serverId?: string | null;
  serverName?: string | null;
  details?: string | null;
}): Promise<void> {
  try {
    const listRef = dbRef('adminLogs');
    const newRef = dbPush(listRef);
    const id = newRef.key || `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const payload: AdminLogEntry = {
      id,
      category: params.category,
      action: params.action.trim().slice(0, 140),
      actorId: params.actor.id,
      actorName: (params.actor.displayName || params.actor.username || 'User').slice(0, 60),
      actorUsername: (params.actor.username || 'user').slice(0, 40),
      targetId: params.targetId || null,
      targetName: params.targetName ? params.targetName.slice(0, 80) : null,
      serverId: params.serverId || null,
      serverName: params.serverName ? params.serverName.slice(0, 80) : null,
      details: params.details ? params.details.trim().slice(0, 300) : null,
      createdAt: Date.now(),
    };
    await dbSet(newRef, payload);
  } catch {
    // Logging should never block primary actions
  }
}

export function subscribeToAdminLogs(
  onChange: (logs: AdminLogEntry[]) => void,
  limit = 250,
): () => void {
  const q = dbQuery(dbRef('adminLogs'), dbLimitToLast(limit));
  return dbOnValue(q, (snap) => {
    if (!snap.exists()) {
      onChange([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<AdminLogEntry>>;
    const list: AdminLogEntry[] = [];
    for (const [id, entry] of Object.entries(raw)) {
      if (!entry || typeof entry !== 'object' || !entry.action) continue;
      list.push({
        id,
        category:
          entry.category === 'moderation' ||
          entry.category === 'badges' ||
          entry.category === 'ranks' ||
          entry.category === 'applications' ||
          entry.category === 'verification' ||
          entry.category === 'feedback'
            ? entry.category
            : 'admin',
        action: String(entry.action),
        actorId: String(entry.actorId || ''),
        actorName: String(entry.actorName || 'User'),
        actorUsername: String(entry.actorUsername || 'user'),
        targetId: entry.targetId ?? null,
        targetName: entry.targetName ?? null,
        serverId: entry.serverId ?? null,
        serverName: entry.serverName ?? null,
        details: entry.details ?? null,
        createdAt: Number(entry.createdAt) || 0,
      });
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    onChange(list);
  });
}

export async function clearAllAdminLogs(): Promise<{ ok: boolean; error?: string }> {
  try {
    await dbRemove(dbRef('adminLogs'));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not clear admin logs.',
    };
  }
}
