import {
  dbLimitToLast,
  dbOnValue,
  dbPush,
  dbQuery,
  dbRef,
  dbRemove,
  dbSet,
} from './rtdb';
import type { UserProfile } from './storage';

export interface ProfileGuestbookNote {
  id: string;
  targetUserId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl?: string | null;
  sticker: string;
  text: string;
  createdAt: number;
}

export const GUESTBOOK_STICKERS = ['✨', '⭐', '🔥', '💙', '🎮', '🎄', '🫡', '💎'] as const;

export function subscribeToProfileGuestbook(
  targetUserId: string,
  onUpdate: (notes: ProfileGuestbookNote[]) => void,
): () => void {
  if (!targetUserId) {
    onUpdate([]);
    return () => {};
  }
  const q = dbQuery(dbRef(`guestbook/${targetUserId}`), dbLimitToLast(30));
  return dbOnValue(q, (snap) => {
    if (!snap.exists()) {
      onUpdate([]);
      return;
    }
    const raw = snap.val() as Record<string, Partial<ProfileGuestbookNote>>;
    const list: ProfileGuestbookNote[] = [];
    for (const [id, item] of Object.entries(raw)) {
      if (!item || !item.authorId || !item.text) continue;
      list.push({
        id,
        targetUserId,
        authorId: item.authorId,
        authorName: item.authorName || 'Member',
        authorUsername: item.authorUsername || 'user',
        authorAvatarUrl: item.authorAvatarUrl ?? null,
        sticker: item.sticker || '✨',
        text: String(item.text).slice(0, 180),
        createdAt: Number(item.createdAt) || 0,
      });
    }
    list.sort((a, b) => b.createdAt - a.createdAt);
    onUpdate(list);
  });
}

export async function addGuestbookNote(params: {
  targetUserId: string;
  author: UserProfile;
  sticker: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cleanText = params.text.trim();
  if (!cleanText) {
    return { ok: false, error: 'Write a short note first.' };
  }
  if (cleanText.length > 180) {
    return { ok: false, error: 'Notes must be 180 characters or fewer.' };
  }
  if (!params.targetUserId || !params.author?.id) {
    return { ok: false, error: 'Missing profile details.' };
  }
  try {
    const listRef = dbRef(`guestbook/${params.targetUserId}`);
    const newRef = dbPush(listRef);
    const id = newRef.key || `gb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const note: ProfileGuestbookNote = {
      id,
      targetUserId: params.targetUserId,
      authorId: params.author.id,
      authorName: params.author.displayName || params.author.username,
      authorUsername: params.author.username,
      authorAvatarUrl: params.author.avatarUrl ?? null,
      sticker: params.sticker || '✨',
      text: cleanText,
      createdAt: Date.now(),
    };
    await dbSet(dbRef(`guestbook/${params.targetUserId}/${id}`), note);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Could not post guestbook note.',
    };
  }
}

export async function deleteGuestbookNote(
  targetUserId: string,
  noteId: string,
  actingUserId: string,
  noteAuthorId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (actingUserId !== targetUserId && actingUserId !== noteAuthorId) {
    return { ok: false, error: 'Only the profile owner or note author can remove this note.' };
  }
  try {
    await dbRemove(dbRef(`guestbook/${targetUserId}/${noteId}`));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to delete guestbook note.',
    };
  }
}
