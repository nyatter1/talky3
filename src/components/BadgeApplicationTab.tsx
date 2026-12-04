import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  getUserAssignedBadges,
  submitBadgeApplication,
  subscribeToUserBadgeApplications,
  type BadgeApplication,
  type GlobalBadge,
} from '../lib/badges';
import type { UserProfile } from '../lib/storage';

interface BadgeApplicationTabProps {
  user: UserProfile;
  globalBadges: GlobalBadge[];
}

export function BadgeApplicationTab({
  user,
  globalBadges,
}: BadgeApplicationTabProps) {
  const [myApps, setMyApps] = useState<BadgeApplication[]>([]);
  const [selectedBadgeId, setSelectedBadgeId] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    return subscribeToUserBadgeApplications(user.id, setMyApps);
  }, [user.id]);

  const openBadges = useMemo(
    () => globalBadges.filter((b) => b.allowApplications),
    [globalBadges],
  );
  const ownedBadges = useMemo(
    () => getUserAssignedBadges(globalBadges, user.id),
    [globalBadges, user.id],
  );

  const selectedBadge = useMemo(
    () => openBadges.find((b) => b.id === selectedBadgeId) ?? null,
    [openBadges, selectedBadgeId],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBadge || submitting) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    const res = await submitBadgeApplication(user, selectedBadge, {
      reason,
      proofUrl,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not submit badge application.');
      return;
    }
    const appliedName = selectedBadge.name;
    setSelectedBadgeId(null);
    setReason('');
    setProofUrl('');
    setSuccess(
      `Applied for the "${appliedName}" badge! Once accepted by an admin, it will appear on your profile automatically.`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Badge Applications
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/60">
            Browse custom community badges open for applications and apply to earn them on your profile.
          </p>
        </div>

        <span className="text-[11px] font-semibold uppercase tracking-wider text-white/55 tabular-nums">
          {openBadges.length} Open • {ownedBadges.length} Earned
        </span>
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

      {/* Badges Open for Applications */}
      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
          Available Badges to Apply For ({openBadges.length})
        </h2>

        {openBadges.length === 0 ? (
          <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/50 border border-white/10">
            No badges are currently open for applications. Check back soon!
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {openBadges.map((badge) => {
              const isOwned = badge.assignedUserIds.includes(user.id);
              const pendingApp = myApps.find(
                (a) => a.badgeId === badge.id && a.status === 'pending',
              );
              const isSelected = selectedBadgeId === badge.id;

              return (
                <div
                  key={badge.id}
                  className={`mac-glass-subtle rounded-xl p-4 border transition-colors flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'border-white/50 bg-white/[0.08]'
                      : isOwned
                        ? 'border-emerald-400/30 bg-emerald-500/[0.05]'
                        : 'border-white/12'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-12 rounded-xl bg-black/50 border border-white/15 flex items-center justify-center shrink-0 p-1.5">
                      <img
                        src={badge.imageUrl}
                        alt={badge.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-white truncate">
                          {badge.name}
                        </h3>
                        {isOwned && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-emerald-200">
                            Owned
                          </span>
                        )}
                        {!isOwned && pendingApp && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                            Pending
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-white/60 mt-1 leading-relaxed break-words">
                        {badge.applicationPrompt?.trim()
                          ? badge.applicationPrompt
                          : 'Tell an admin why you would like to earn this badge.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                    <span className="text-[11px] text-white/45 tabular-nums">
                      {badge.assignedUserIds.length}{' '}
                      {badge.assignedUserIds.length === 1 ? 'holder' : 'holders'}
                    </span>

                    {isOwned ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Unlocked</span>
                      </span>
                    ) : pendingApp ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Awaiting Review</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setSuccess('');
                          setSelectedBadgeId((curr) =>
                            curr === badge.id ? null : badge.id,
                          );
                        }}
                        className={`h-10 sm:h-8 px-4 sm:px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-white text-black'
                            : 'mac-glass-button glass-sheen-layer text-white'
                        }`}
                      >
                        {isSelected ? 'Close Form' : 'Apply'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Application Form */}
      {selectedBadge && (
        <form
          onSubmit={handleSubmit}
          className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/25 space-y-4"
        >
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <div className="w-10 h-10 rounded-lg bg-black/50 border border-white/15 flex items-center justify-center p-1.5 shrink-0">
              <img
                src={selectedBadge.imageUrl}
                alt={selectedBadge.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span>Apply for &ldquo;{selectedBadge.name}&rdquo;</span>
              </h2>
              {selectedBadge.applicationPrompt && (
                <p className="text-xs text-white/60 mt-0.5">
                  {selectedBadge.applicationPrompt}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="badge-apply-reason"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Why should you receive this badge?
            </label>
            <textarea
              id="badge-apply-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you qualify or how you contributed..."
              className="w-full rounded-lg discord-glass-input px-3 py-2.5 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/45 resize-y"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="badge-apply-proof"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Reference Link / Proof (Optional)
            </label>
            <input
              id="badge-apply-proof"
              type="text"
              maxLength={200}
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setSelectedBadgeId(null)}
              className="h-10 sm:h-9 px-3.5 rounded-lg text-xs text-white/65 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || reason.trim().length < 8}
              className="mac-glass-button glass-sheen-layer h-10 sm:h-9 px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 w-full sm:w-auto"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Badge Application'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Application History */}
      {myApps.length > 0 && (
        <div className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
            Your Badge Applications ({myApps.length})
          </h2>
          <div className="space-y-2">
            {myApps.map((app) => (
              <div
                key={app.id}
                className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {app.badgeImageUrl && (
                      <img
                        src={app.badgeImageUrl}
                        alt={app.badgeName}
                        referrerPolicy="no-referrer"
                        className="w-5 h-5 object-contain shrink-0"
                      />
                    )}
                    <span className="text-xs font-bold text-white truncate">
                      {app.badgeName}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10.5px] font-semibold ${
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
                      <span className="capitalize">{app.status}</span>
                    </span>
                  </div>
                  <span className="text-[11px] text-white/45 tabular-nums">
                    {new Date(app.submittedAt).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-white/80 whitespace-pre-wrap break-words">
                  {app.reason}
                </p>

                {app.proofUrl && (
                  <div className="flex items-center gap-1.5 text-[11px] text-sky-300">
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{app.proofUrl}</span>
                  </div>
                )}

                {app.adminNote && (
                  <p className="text-xs text-white/75 bg-white/[0.05] border border-white/10 rounded px-2.5 py-1.5">
                    <span className="font-semibold text-white">Reviewer note: </span>
                    {app.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
