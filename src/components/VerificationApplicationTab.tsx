import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  Send,
  XCircle,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  submitVerificationApplication,
  subscribeToUserVerificationApps,
  type VerificationApplication,
} from '../lib/verification';
import { VerifiedBadgeInline } from './BadgeStrip';

export function VerificationApplicationTab({ user }: { user: UserProfile }) {
  const [reason, setReason] = useState('');
  const [highlights, setHighlights] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [myApps, setMyApps] = useState<VerificationApplication[]>([]);

  useEffect(() => {
    return subscribeToUserVerificationApps(user.id, setMyApps);
  }, [user.id]);

  const hasPending = myApps.some((a) => a.status === 'pending');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    const res = await submitVerificationApplication(user, {
      reason,
      highlights,
      portfolioUrl,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not submit verification application.');
      return;
    }
    setReason('');
    setHighlights('');
    setPortfolioUrl('');
    setSuccess(
      'Your verification application was submitted! Once accepted by an admin, your account is verified immediately.',
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-sky-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Account Verification
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/60">
            Apply for a Verified badge next to your name across all servers, chats, and your profile card.
          </p>
        </div>

        {user.verified && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-xs font-semibold text-sky-200">
            <VerifiedBadgeInline verified size="sm" />
            <span>Verified Account</span>
          </span>
        )}
      </div>

      {user.verified && (
        <div className="mac-glass-subtle rounded-xl p-5 border border-sky-400/30 bg-sky-500/[0.07] flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center shrink-0">
            <BadgeCheck className="w-6 h-6 text-sky-300" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white">You are Verified!</h2>
            <p className="text-xs text-white/70 mt-0.5">
              Your Verified checkmark is live next to your name in chats, member lists, direct messages, and profile cards
              {user.verifiedAt
                ? ` (verified ${new Date(user.verifiedAt).toLocaleDateString()}).`
                : '.'}
            </p>
          </div>
        </div>
      )}

      {myApps.length > 0 && (
        <div className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
            Your Verification Requests ({myApps.length})
          </h2>
          <div className="space-y-2">
            {myApps.map((app) => (
              <div
                key={app.id}
                className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${
                      app.status === 'accepted'
                        ? 'text-emerald-300 border-emerald-400/30 bg-emerald-500/12'
                        : app.status === 'declined'
                          ? 'text-rose-300 border-rose-400/30 bg-rose-500/12'
                          : 'text-amber-300 border-amber-400/30 bg-amber-500/12'
                    }`}
                  >
                    {app.status === 'accepted' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : app.status === 'declined' ? (
                      <XCircle className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    <span className="capitalize">
                      {app.status === 'pending' ? 'Pending Review' : app.status}
                    </span>
                  </span>

                  <span className="text-[11px] text-white/45 tabular-nums">
                    {new Date(app.submittedAt).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-white/85 whitespace-pre-wrap break-words">
                  {app.reason}
                </p>

                {app.adminNote && (
                  <p className="text-xs text-white/70 bg-white/[0.05] border border-white/10 rounded px-2.5 py-1.5">
                    <span className="font-semibold text-white">Reviewer note: </span>
                    {app.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!user.verified && (
        <form
          onSubmit={handleSubmit}
          className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4"
        >
          <div>
            <h2 className="text-sm font-bold text-white">Apply for Verification</h2>
            <p className="text-xs text-white/55 mt-0.5">
              Tell admins who you are and why your account should carry the Verified checkmark.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-xl bg-white/[0.1] border border-white/30 px-4 py-2.5 text-xs text-white">
              {success}
            </div>
          )}

          {hasPending && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 px-4 py-2.5 text-xs text-amber-200">
              You already have a verification application awaiting review.
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="verify-reason"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Why should your account be verified?
            </label>
            <textarea
              id="verify-reason"
              rows={3}
              maxLength={600}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Share your role in the community, creator/server presence, or why people look for your official account..."
              className="w-full rounded-lg discord-glass-input px-3 py-2.5 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/45 resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="verify-highlights"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Community Highlights / Servers Owned (Optional)
            </label>
            <textarea
              id="verify-highlights"
              rows={2}
              maxLength={600}
              value={highlights}
              onChange={(e) => setHighlights(e.target.value)}
              placeholder="Mention servers you run, projects, or notable contributions..."
              className="w-full rounded-lg discord-glass-input px-3 py-2 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/45 resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="verify-link"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Reference Link / Socials (Optional)
            </label>
            <input
              id="verify-link"
              type="text"
              maxLength={200}
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting || hasPending || reason.trim().length < 10}
              className="mac-glass-button glass-sheen-layer h-11 sm:h-9 w-full sm:w-auto px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Verification Application'}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
