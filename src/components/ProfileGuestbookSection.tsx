import { useEffect, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Sparkles, Trash2 } from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  GUESTBOOK_STICKERS,
  addGuestbookNote,
  deleteGuestbookNote,
  subscribeToProfileGuestbook,
  type ProfileGuestbookNote,
} from '../lib/guestbook';
import { STAR_TIP_PRESETS } from '../lib/starTips';

interface ProfileGuestbookSectionProps {
  targetProfile: UserProfile;
  viewerUser: UserProfile;
  onGiftStars?: (amount: number) => Promise<{ ok: boolean; error?: string }>;
}

export function ProfileGuestbookSection({
  targetProfile,
  viewerUser,
  onGiftStars,
}: ProfileGuestbookSectionProps) {
  const [notes, setNotes] = useState<ProfileGuestbookNote[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [sticker, setSticker] = useState<string>(GUESTBOOK_STICKERS[0]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [tipOpen, setTipOpen] = useState(false);
  const [tipBusy, setTipBusy] = useState(false);
  const [tipFeedback, setTipFeedback] = useState<{ text: string; isError?: boolean } | null>(
    null,
  );

  const isOwn = targetProfile.id === viewerUser.id;
  const canGift = Boolean(onGiftStars && !isOwn && !targetProfile.isBot);

  useEffect(() => {
    return subscribeToProfileGuestbook(targetProfile.id, setNotes);
  }, [targetProfile.id]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !text.trim()) return;
    setBusy(true);
    setError('');
    const res = await addGuestbookNote({
      targetUserId: targetProfile.id,
      author: viewerUser,
      sticker,
      text,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.error || 'Could not sign guestbook.');
      return;
    }
    setText('');
    setExpanded(true);
  }

  async function handleGift(amount: number) {
    if (!onGiftStars || tipBusy) return;
    setTipBusy(true);
    setTipFeedback(null);
    const res = await onGiftStars(amount);
    setTipBusy(false);
    if (res.ok) {
      setTipOpen(false);
      setTipFeedback({
        text: `Sent ${amount} Stars to ${targetProfile.displayName || targetProfile.username}!`,
      });
    } else {
      setTipFeedback({ text: res.error || 'Could not send Stars.', isError: true });
    }
  }

  return (
    <div className="mt-2 rounded-xl discord-glass-popover p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90 hover:text-white cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-white/70" />
          <span>Profile Guestbook</span>
          <span className="text-[11px] font-medium text-white/50 tabular-nums">
            ({notes.length})
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-white/50" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-white/50" />
          )}
        </button>

        {canGift && (
          <button
            type="button"
            onClick={() => {
              setTipFeedback(null);
              setTipOpen((v) => !v);
            }}
            className="h-7 px-2.5 rounded-lg bg-amber-500/15 hover:bg-amber-400 hover:text-black border border-amber-400/35 text-[11px] font-semibold text-amber-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Gift Stars</span>
          </button>
        )}
      </div>

      {tipOpen && canGift && (
        <div className="rounded-lg bg-black/40 border border-amber-400/25 p-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-amber-100/85">Send tip:</span>
          <div className="flex items-center gap-1">
            {STAR_TIP_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                disabled={tipBusy}
                onClick={() => void handleGift(amt)}
                className="h-7 px-2 rounded-md bg-amber-500/20 hover:bg-amber-400 hover:text-black border border-amber-400/35 text-[11px] font-bold text-amber-200 tabular-nums transition-colors cursor-pointer disabled:opacity-50"
              >
                {amt} ⭐
              </button>
            ))}
          </div>
        </div>
      )}

      {tipFeedback && (
        <p
          className={`text-[11px] font-medium ${
            tipFeedback.isError ? 'text-rose-300' : 'text-amber-200'
          }`}
        >
          {tipFeedback.text}
        </p>
      )}

      {expanded && (
        <div className="space-y-2.5 pt-1 border-t border-white/[0.08]">
          {!targetProfile.isBot && (
            <form onSubmit={handlePost} className="space-y-1.5">
              <div className="flex items-center gap-1 flex-wrap">
                {GUESTBOOK_STICKERS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSticker(s)}
                    className={`w-6 h-6 rounded-md text-xs flex items-center justify-center transition-colors cursor-pointer ${
                      sticker === s
                        ? 'bg-white/20 border border-white/45'
                        : 'bg-white/[0.04] hover:bg-white/[0.1] border border-transparent'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={180}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    isOwn ? 'Pin a note on your wall...' : `Leave a note on @${targetProfile.username}'s wall...`
                  }
                  className="flex-1 h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                />
                <button
                  type="submit"
                  disabled={busy || !text.trim()}
                  className="h-8 px-3 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold disabled:opacity-45 cursor-pointer shrink-0"
                >
                  {busy ? '...' : 'Sign'}
                </button>
              </div>
              {error && <p className="text-[11px] text-rose-300">{error}</p>}
            </form>
          )}

          {notes.length === 0 ? (
            <p className="text-[11px] text-white/40 italic py-1">
              No guestbook notes yet. Be the first to leave one!
            </p>
          ) : (
            <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
              {notes.map((n) => {
                const canDelete =
                  viewerUser.id === targetProfile.id || viewerUser.id === n.authorId;
                return (
                  <div
                    key={n.id}
                    className="rounded-lg bg-white/[0.04] border border-white/[0.08] px-2.5 py-2 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-white/90 break-words">
                        <span className="mr-1.5">{n.sticker}</span>
                        <span>{n.text}</span>
                      </p>
                      <p className="text-[10.5px] text-white/45">
                        — {n.authorName} (@{n.authorUsername})
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() =>
                          void deleteGuestbookNote(
                            targetProfile.id,
                            n.id,
                            viewerUser.id,
                            n.authorId,
                          )
                        }
                        title="Remove note"
                        aria-label="Remove guestbook note"
                        className="text-white/35 hover:text-rose-300 p-1 rounded shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
