import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bug,
  Check,
  CheckCircle2,
  ImagePlus,
  Lightbulb,
  Search,
  Send,
  Shield,
  Sparkles,
  ThumbsUp,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { isAdminUser, type GlobalBadge } from '../lib/badges';
import { uploadChatAttachmentToCloudinary } from '../lib/cloudinary';
import {
  BUG_AREAS,
  BUG_SEVERITY_OPTIONS,
  deleteBugReport,
  deleteSuggestion,
  reviewBugReport,
  reviewSuggestion,
  submitBugReport,
  submitSuggestion,
  SUGGESTION_CATEGORIES,
  toggleSuggestionUpvote,
  updateFeedbackConfig,
  type BugReportRecord,
  type BugReportStatus,
  type BugSeverity,
  type FeedbackConfig,
  type SuggestionCategory,
  type SuggestionRecord,
  type SuggestionStatus,
} from '../lib/feedback';
import type { GlobalRank } from '../lib/ranks';
import type { UserProfile } from '../lib/storage';
import { AvatarMedia } from './ProfileMedia';
import { RoleIconGlyph } from './StatusIndicator';

export function SuggestionsTab({
  user,
  suggestions,
  globalBadges,
  feedbackConfig,
}: {
  user: UserProfile;
  suggestions: SuggestionRecord[];
  globalBadges: GlobalBadge[];
  feedbackConfig: FeedbackConfig;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<SuggestionCategory>('features');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [listSearch, setListSearch] = useState('');

  const rewardBadge = useMemo(
    () =>
      feedbackConfig.suggestionRewardBadgeId
        ? globalBadges.find((b) => b.id === feedbackConfig.suggestionRewardBadgeId) ?? null
        : null,
    [feedbackConfig.suggestionRewardBadgeId, globalBadges],
  );

  const acceptedSuggestions = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return suggestions
      .filter((s) => s.status === 'accepted' || s.status === 'implemented')
      .filter((s) => {
        if (!q) return true;
        return (
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.username.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          b.upvoterIds.length - a.upvoterIds.length || b.submittedAt - a.submittedAt,
      );
  }, [suggestions, listSearch]);

  const mySuggestions = useMemo(
    () => suggestions.filter((s) => s.userId === user.id),
    [suggestions, user.id],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    const res = await submitSuggestion(user, { title, description, category });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not submit suggestion.');
      return;
    }
    setTitle('');
    setDescription('');
    setSuccessMsg(
      'Suggestion submitted! Once reviewed and accepted, it will appear in the Accepted Suggestions list below.',
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Suggestions
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Share ideas to improve Talky v3. Accepted ideas appear in the community list below.
          </p>
        </div>

        {rewardBadge && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-xs text-white/85">
            <img
              src={rewardBadge.imageUrl}
              alt={rewardBadge.name}
              referrerPolicy="no-referrer"
              className="w-4 h-4 object-contain"
            />
            <span>
              Accepted ideas earn <strong className="text-white">{rewardBadge.name}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Submit Suggestion Form */}
      <form
        onSubmit={handleSubmit}
        className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4"
      >
        <h2 className="text-sm font-bold text-white">Submit a Suggestion</h2>

        {error && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/35 px-3 py-2 text-xs text-emerald-100">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="sug-title"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Title
            </label>
            <input
              id="sug-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short summary of your idea..."
              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="sug-cat"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Category
            </label>
            <select
              id="sug-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as SuggestionCategory)}
              className="w-full h-10 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45 cursor-pointer"
            >
              {SUGGESTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id} className="bg-neutral-900 text-white">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="sug-desc"
            className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
          >
            Details
          </label>
          <textarea
            id="sug-desc"
            rows={3}
            maxLength={1500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain how this feature or improvement should work..."
            className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="mac-glass-button glass-sheen-layer h-11 sm:h-9 w-full sm:w-auto px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Submitting...' : 'Submit Suggestion'}</span>
          </button>
        </div>
      </form>

      {/* Accepted Suggestions List */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-300" />
              <span>Accepted Suggestions ({acceptedSuggestions.length})</span>
            </h2>
            <p className="text-[11px] text-white/50">
              Ideas approved by the team and queued or shipped for Talky v3.
            </p>
          </div>

          <div className="relative w-full sm:w-60">
            <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 sm:left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={listSearch}
              onChange={(e) => setListSearch(e.target.value)}
              placeholder="Search accepted ideas..."
              className="w-full h-10 sm:h-8 pl-9 sm:pl-8 pr-3 sm:pr-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>
        </div>

        {acceptedSuggestions.length === 0 ? (
          <div className="mac-glass-subtle rounded-xl border border-white/10 p-6 text-center text-xs text-white/45">
            No accepted suggestions in the list yet. Submit an idea above!
          </div>
        ) : (
          <div className="space-y-2.5">
            {acceptedSuggestions.map((s) => {
              const upvoted = s.upvoterIds.includes(user.id);
              const catLabel =
                SUGGESTION_CATEGORIES.find((c) => c.id === s.category)?.label ?? 'Feature';
              return (
                <div
                  key={s.id}
                  className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold text-white break-words">
                          {s.title}
                        </h3>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            s.status === 'implemented'
                              ? 'text-sky-200 border-sky-400/35 bg-sky-500/15'
                              : 'text-emerald-200 border-emerald-400/35 bg-emerald-500/15'
                          }`}
                        >
                          {s.status === 'implemented' ? 'Shipped' : 'Accepted'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] font-medium text-white/65">
                          {catLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-white/50">
                        <AvatarMedia
                          avatarUrl={s.avatarUrl}
                          avatarColor={s.avatarColor}
                          avatarCrop={s.avatarCrop}
                          sizeClass="w-4 h-4"
                          logoClass="w-3 h-3"
                        />
                        <span>@{s.username}</span>
                        <span>·</span>
                        <span>{new Date(s.submittedAt).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSuggestionUpvote(user.id, s)}
                      className={`h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer tabular-nums ${
                        upvoted
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/15 text-white/85'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      <span>{s.upvoterIds.length}</span>
                    </button>
                  </div>

                  <p className="text-xs text-white/80 whitespace-pre-wrap break-words leading-relaxed">
                    {s.description}
                  </p>

                  {s.adminNote && (
                    <p className="text-[11px] text-emerald-200/85 bg-emerald-500/10 border border-emerald-400/20 rounded-lg px-2.5 py-1.5">
                      Team note: {s.adminNote}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Submitted Suggestions */}
      {mySuggestions.length > 0 && (
        <section className="space-y-2.5 pt-2 border-t border-white/10">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white/65">
            My Submissions ({mySuggestions.length})
          </h2>
          <div className="space-y-2">
            {mySuggestions.map((s) => (
              <div
                key={s.id}
                className="rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white truncate">{s.title}</p>
                  <p className="text-[11px] text-white/45">
                    {new Date(s.submittedAt).toLocaleString()}
                    {s.grantedBadgeName ? ` · Earned "${s.grantedBadgeName}" badge` : ''}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                    s.status === 'accepted' || s.status === 'implemented'
                      ? 'text-emerald-200 border-emerald-400/35 bg-emerald-500/15'
                      : s.status === 'declined'
                        ? 'text-rose-200 border-rose-400/35 bg-rose-500/15'
                        : 'text-amber-200 border-amber-400/35 bg-amber-500/15'
                  }`}
                >
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function BugReportsTab({
  user,
  bugReports,
  globalBadges,
  feedbackConfig,
}: {
  user: UserProfile;
  bugReports: BugReportRecord[];
  globalBadges: GlobalBadge[];
  feedbackConfig: FeedbackConfig;
}) {
  const [title, setTitle] = useState('');
  const [area, setArea] = useState<string>(BUG_AREAS[0]);
  const [severity, setSeverity] = useState<BugSeverity>('medium');
  const [description, setDescription] = useState('');
  const [stepsToReproduce, setStepsToReproduce] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState<string | null>(null);
  const [uploadingShot, setUploadingShot] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const rewardBadge = useMemo(
    () =>
      feedbackConfig.bugRewardBadgeId
        ? globalBadges.find((b) => b.id === feedbackConfig.bugRewardBadgeId) ?? null
        : null,
    [feedbackConfig.bugRewardBadgeId, globalBadges],
  );

  const myReports = useMemo(
    () => bugReports.filter((r) => r.userId === user.id),
    [bugReports, user.id],
  );

  async function handlePickScreenshot(file: File | undefined) {
    if (!file) return;
    setError('');
    setUploadingShot(true);
    try {
      const att = await uploadChatAttachmentToCloudinary(file);
      setScreenshotUrl(att.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload screenshot.');
    } finally {
      setUploadingShot(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || uploadingShot) return;
    setError('');
    setSuccessMsg('');
    setSubmitting(true);
    const res = await submitBugReport(user, {
      title,
      description,
      stepsToReproduce,
      area,
      severity,
      screenshotUrl,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not submit bug report.');
      return;
    }
    setTitle('');
    setDescription('');
    setStepsToReproduce('');
    setScreenshotUrl(null);
    setSuccessMsg(
      rewardBadge
        ? `Bug report submitted! If accepted, you will automatically receive the "${rewardBadge.name}" badge.`
        : 'Bug report submitted! Staff will review it shortly.',
    );
  }

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          void handlePickScreenshot(e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-rose-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Bug Reports
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Spot a glitch or broken flow? Report it here so we can fix it fast.
          </p>
        </div>

        {rewardBadge && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-xs text-white/85">
            <img
              src={rewardBadge.imageUrl}
              alt={rewardBadge.name}
              referrerPolicy="no-referrer"
              className="w-4 h-4 object-contain"
            />
            <span>
              Accepted bugs grant <strong className="text-white">{rewardBadge.name}</strong>
            </span>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/12 space-y-4"
      >
        <h2 className="text-sm font-bold text-white">Report a Bug</h2>

        {error && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}
        {successMsg && (
          <div className="rounded-lg bg-emerald-500/15 border border-emerald-400/35 px-3 py-2 text-xs text-emerald-100">
            {successMsg}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 space-y-1.5">
            <label
              htmlFor="bug-title"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Bug Summary
            </label>
            <input
              id="bug-title"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What went wrong?"
              className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bug-area"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Area
            </label>
            <select
              id="bug-area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              className="w-full h-10 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45 cursor-pointer"
            >
              {BUG_AREAS.map((a) => (
                <option key={a} value={a} className="bg-neutral-900 text-white">
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
            Severity
          </span>
          <div className="flex flex-wrap gap-2 sm:gap-1.5">
            {BUG_SEVERITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeverity(opt.id)}
                className={`min-h-[40px] sm:min-h-0 px-3.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  severity === opt.id
                    ? 'bg-white text-black border-white'
                    : 'bg-black/30 border-white/12 text-white/70 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bug-desc"
            className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
          >
            What Happened
          </label>
          <textarea
            id="bug-desc"
            rows={3}
            maxLength={1500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the bug and what you expected to happen..."
            className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 resize-none"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="bug-steps"
            className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
          >
            Steps to Reproduce (Optional)
          </label>
          <textarea
            id="bug-steps"
            rows={2}
            maxLength={1000}
            value={stepsToReproduce}
            onChange={(e) => setStepsToReproduce(e.target.value)}
            placeholder="1. Open... 2. Click... 3. Notice..."
            className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 resize-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploadingShot}
              onClick={() => fileInputRef.current?.click()}
              className="h-10 sm:h-9 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>
                {uploadingShot
                  ? 'Uploading...'
                  : screenshotUrl
                    ? 'Change Screenshot'
                    : 'Attach Screenshot'}
              </span>
            </button>
            {screenshotUrl && (
              <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/40 border border-white/15">
                <img
                  src={screenshotUrl}
                  alt="Bug screenshot"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded object-cover"
                />
                <button
                  type="button"
                  onClick={() => setScreenshotUrl(null)}
                  className="w-7 h-7 flex items-center justify-center text-white/55 hover:text-white cursor-pointer"
                  aria-label="Remove screenshot"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploadingShot}
            className="mac-glass-button glass-sheen-layer h-11 sm:h-9 w-full sm:w-auto px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{submitting ? 'Submitting...' : 'Submit Bug Report'}</span>
          </button>
        </div>
      </form>

      {/* My Submitted Bug Reports */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-white/65">
          My Bug Reports ({myReports.length})
        </h2>
        {myReports.length === 0 ? (
          <div className="mac-glass-subtle rounded-xl border border-white/10 p-5 text-center text-xs text-white/45">
            You haven&apos;t submitted any bug reports yet.
          </div>
        ) : (
          <div className="space-y-2">
            {myReports.map((r) => (
              <div
                key={r.id}
                className="mac-glass-subtle rounded-xl border border-white/10 p-3.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {r.title}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] text-white/65">
                      {r.area}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                      r.status === 'accepted' || r.status === 'fixed'
                        ? 'text-emerald-200 border-emerald-400/35 bg-emerald-500/15'
                        : r.status === 'declined'
                          ? 'text-rose-200 border-rose-400/35 bg-rose-500/15'
                          : 'text-amber-200 border-amber-400/35 bg-amber-500/15'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
                <p className="text-xs text-white/75 line-clamp-2">{r.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/45">
                  <span>{new Date(r.submittedAt).toLocaleString()}</span>
                  {r.grantedBadgeName && (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                      <Award className="w-3 h-3" />
                      Badge granted: {r.grantedBadgeName}
                    </span>
                  )}
                </div>
                {r.adminNote && (
                  <p className="text-[11px] text-white/75 bg-black/35 border border-white/[0.08] rounded-md px-2.5 py-1">
                    Reviewer note: {r.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function AdminFeedbackSettingsCard({
  mode,
  actingUser,
  globalBadges,
  globalRanks,
  feedbackConfig,
}: {
  mode: 'bugs' | 'suggestions';
  actingUser: UserProfile;
  globalBadges: GlobalBadge[];
  globalRanks: GlobalRank[];
  feedbackConfig: FeedbackConfig;
}) {
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  if (!isAdminUser(actingUser)) return null;

  const badgeKey =
    mode === 'bugs' ? 'bugRewardBadgeId' : 'suggestionRewardBadgeId';
  const ranksKey =
    mode === 'bugs' ? 'bugAllowedRankIds' : 'suggestionAllowedRankIds';
  const currentBadgeId = feedbackConfig[badgeKey] ?? '';
  const currentRankIds = feedbackConfig[ranksKey];
  const selectedBadge = globalBadges.find((b) => b.id === currentBadgeId) ?? null;

  async function handleBadgeChange(nextBadgeId: string) {
    setSaving(true);
    setMsg('');
    const res = await updateFeedbackConfig(actingUser, {
      [badgeKey]: nextBadgeId || null,
    });
    setSaving(false);
    setMsg(
      res.ok
        ? nextBadgeId
          ? 'Reward badge updated.'
          : 'Reward badge cleared.'
        : res.error || 'Could not update badge.',
    );
  }

  async function handleToggleRank(rankId: string) {
    const nextRanks = currentRankIds.includes(rankId)
      ? currentRankIds.filter((id) => id !== rankId)
      : [...currentRankIds, rankId];
    setSaving(true);
    setMsg('');
    const res = await updateFeedbackConfig(actingUser, {
      [ranksKey]: nextRanks,
    });
    setSaving(false);
    setMsg(res.ok ? 'Allowed ranks updated.' : res.error || 'Could not update ranks.');
  }

  return (
    <div className="mac-glass-subtle rounded-xl p-4 sm:p-5 border border-white/15 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-white/85" />
          <h2 className="text-sm font-bold text-white">
            {mode === 'bugs'
              ? 'Bug Report Reward & Rank Access'
              : 'Suggestion Reward & Rank Access'}
          </h2>
        </div>
        {msg && <span className="text-[11px] font-medium text-emerald-300">{msg}</span>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Badge Reward Selector */}
        <div className="space-y-2">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
            {mode === 'bugs'
              ? 'Badge Granted When Bug Is Accepted'
              : 'Badge Granted When Suggestion Is Accepted'}
          </label>
          <div className="flex items-center gap-2.5">
            {selectedBadge && (
              <img
                src={selectedBadge.imageUrl}
                alt={selectedBadge.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 object-contain rounded-md bg-black/40 border border-white/15 p-1 shrink-0"
              />
            )}
            <select
              value={currentBadgeId}
              disabled={saving}
              onChange={(e) => void handleBadgeChange(e.target.value)}
              className="flex-1 min-w-0 h-10 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none focus:border-white/45 cursor-pointer"
            >
              <option value="" className="bg-neutral-900 text-white">
                No automatic badge reward
              </option>
              {globalBadges.map((b) => (
                <option key={b.id} value={b.id} className="bg-neutral-900 text-white">
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <p className="text-[11px] text-white/45">
            Automatically assigns and equips this badge on the reporter&apos;s profile when accepted.
          </p>
        </div>

        {/* Rank Access Selector */}
        <div className="space-y-2">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
            Staff Ranks Allowed to View Inbox
          </span>
          {globalRanks.length === 0 ? (
            <p className="text-xs text-white/45">
              No Global Staff Ranks created yet. Create ranks in Staff Ranks first.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {globalRanks.map((rank) => {
                const active = currentRankIds.includes(rank.id);
                return (
                  <button
                    key={rank.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleToggleRank(rank.id)}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/[0.16] border-white/45 text-white'
                        : 'bg-black/30 border-white/12 text-white/60 hover:text-white hover:border-white/30'
                    }`}
                  >
                    <RoleIconGlyph
                      icon={rank.icon}
                      color={rank.color}
                      className="w-3.5 h-3.5"
                    />
                    <span>{rank.name}</span>
                    {active && <Check className="w-3 h-3 text-emerald-300" />}
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-[11px] text-white/45">
            Admins always have access. Selected ranks can view and review{' '}
            {mode === 'bugs' ? 'bug reports' : 'suggestions'}.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AdminSuggestionsInboxTab({
  actingUser,
  suggestions,
  globalBadges,
  globalRanks,
  feedbackConfig,
}: {
  actingUser: UserProfile;
  suggestions: SuggestionRecord[];
  globalBadges: GlobalBadge[];
  globalRanks: GlobalRank[];
  feedbackConfig: FeedbackConfig;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | SuggestionStatus>('pending');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const counts = useMemo(
    () => ({
      all: suggestions.length,
      pending: suggestions.filter((s) => s.status === 'pending').length,
      accepted: suggestions.filter((s) => s.status === 'accepted').length,
      implemented: suggestions.filter((s) => s.status === 'implemented').length,
      declined: suggestions.filter((s) => s.status === 'declined').length,
    }),
    [suggestions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.displayName.toLowerCase().includes(q)
      );
    });
  }, [suggestions, statusFilter, search]);

  async function handleReview(s: SuggestionRecord, status: SuggestionStatus) {
    if (busyId) return;
    setFeedback(null);
    setBusyId(s.id);
    const note = notes[s.id] ?? s.adminNote ?? '';
    const res = await reviewSuggestion(actingUser, s, status, note, feedbackConfig);
    setBusyId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not update suggestion.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text:
        status === 'accepted' || status === 'implemented'
          ? `Suggestion "${s.title}" marked ${status} and added to Accepted Suggestions${
              res.grantedBadgeName ? ` (granted "${res.grantedBadgeName}" badge)` : ''
            }.`
          : `Updated "${s.title}" to ${status}.`,
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Suggestions Inbox
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Accepting a suggestion adds it to the public Accepted Suggestions list and awards the configured badge.
          </p>
        </div>
      </div>

      <AdminFeedbackSettingsCard
        mode="suggestions"
        actingUser={actingUser}
        globalBadges={globalBadges}
        globalRanks={globalRanks}
        feedbackConfig={feedbackConfig}
      />

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suggestions..."
            className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-1">
          {(
            [
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'accepted', label: `Accepted (${counts.accepted})` },
              { key: 'implemented', label: `Shipped (${counts.implemented})` },
              { key: 'declined', label: `Declined (${counts.declined})` },
              { key: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer tabular-nums ${
                statusFilter === item.key
                  ? 'bg-white/[0.15] border-white/35 text-white'
                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/50 border border-white/10">
          No suggestions match this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const noteVal = notes[s.id] ?? s.adminNote ?? '';
            const busy = busyId === s.id;
            return (
              <div
                key={s.id}
                className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMedia
                      avatarUrl={s.avatarUrl}
                      avatarColor={s.avatarColor}
                      avatarCrop={s.avatarCrop}
                      sizeClass="w-8 h-8"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-white break-words">
                          {s.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            s.status === 'accepted' || s.status === 'implemented'
                              ? 'text-emerald-200 border-emerald-400/35 bg-emerald-500/15'
                              : s.status === 'declined'
                                ? 'text-rose-200 border-rose-400/35 bg-rose-500/15'
                                : 'text-amber-200 border-amber-400/35 bg-amber-500/15'
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50">
                        @{s.username} · {new Date(s.submittedAt).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {isAdminUser(actingUser) && (
                    <button
                      type="button"
                      onClick={() => void deleteSuggestion(actingUser, s.id)}
                      title="Delete suggestion"
                      className="w-10 h-10 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-white/45 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}
                </div>

                <p className="text-xs text-white/85 whitespace-pre-wrap break-words bg-black/35 border border-white/[0.08] rounded-lg p-3">
                  {s.description}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [s.id]: e.target.value }))
                    }
                    placeholder="Optional team note..."
                    className="w-full sm:flex-1 sm:min-w-[160px] h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(s, 'accepted')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(s, 'implemented')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-semibold text-sky-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Shipped</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(s, 'declined')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function AdminBugReportsInboxTab({
  actingUser,
  bugReports,
  globalBadges,
  globalRanks,
  feedbackConfig,
}: {
  actingUser: UserProfile;
  bugReports: BugReportRecord[];
  globalBadges: GlobalBadge[];
  globalRanks: GlobalRank[];
  feedbackConfig: FeedbackConfig;
}) {
  const [statusFilter, setStatusFilter] = useState<'all' | BugReportStatus>('pending');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const counts = useMemo(
    () => ({
      all: bugReports.length,
      pending: bugReports.filter((r) => r.status === 'pending').length,
      accepted: bugReports.filter((r) => r.status === 'accepted').length,
      fixed: bugReports.filter((r) => r.status === 'fixed').length,
      declined: bugReports.filter((r) => r.status === 'declined').length,
    }),
    [bugReports],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bugReports.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.area.toLowerCase().includes(q) ||
        r.username.toLowerCase().includes(q)
      );
    });
  }, [bugReports, statusFilter, search]);

  async function handleReview(r: BugReportRecord, status: BugReportStatus) {
    if (busyId) return;
    setFeedback(null);
    setBusyId(r.id);
    const note = notes[r.id] ?? r.adminNote ?? '';
    const res = await reviewBugReport(actingUser, r, status, note, feedbackConfig);
    setBusyId(null);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Could not update bug report.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text:
        status === 'accepted' || status === 'fixed'
          ? `Bug report "${r.title}" marked ${status}${
              res.grantedBadgeName
                ? ` — automatically granted "${res.grantedBadgeName}" to @${r.username}!`
                : '.'
            }`
          : `Updated "${r.title}" to ${status}.`,
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-rose-300" />
            <h1
              className="text-[18px] font-bold uppercase tracking-wide text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Bug Reports Inbox
            </h1>
          </div>
          <p className="mt-1 text-xs text-white/55">
            Accepting a valid bug report automatically grants the selected Bug Hunter badge to the reporter.
          </p>
        </div>
      </div>

      <AdminFeedbackSettingsCard
        mode="bugs"
        actingUser={actingUser}
        globalBadges={globalBadges}
        globalRanks={globalRanks}
        feedbackConfig={feedbackConfig}
      />

      {feedback && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-100'
              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:flex-1 sm:min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search bug reports..."
            className="w-full h-10 sm:h-9 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-1">
          {(
            [
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'accepted', label: `Accepted (${counts.accepted})` },
              { key: 'fixed', label: `Fixed (${counts.fixed})` },
              { key: 'declined', label: `Declined (${counts.declined})` },
              { key: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setStatusFilter(item.key)}
              className={`min-h-[38px] sm:min-h-0 px-3 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer tabular-nums ${
                statusFilter === item.key
                  ? 'bg-white/[0.15] border-white/35 text-white'
                  : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mac-glass-subtle rounded-xl p-8 text-center text-xs text-white/50 border border-white/10">
          No bug reports match this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => {
            const sevMeta =
              BUG_SEVERITY_OPTIONS.find((o) => o.id === r.severity) ??
              BUG_SEVERITY_OPTIONS[1];
            const noteVal = notes[r.id] ?? r.adminNote ?? '';
            const busy = busyId === r.id;

            return (
              <div
                key={r.id}
                className="mac-glass-subtle rounded-xl p-4 border border-white/12 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMedia
                      avatarUrl={r.avatarUrl}
                      avatarColor={r.avatarColor}
                      avatarCrop={r.avatarCrop}
                      sizeClass="w-8 h-8"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-white break-words">
                          {r.title}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${sevMeta.badgeClass}`}
                        >
                          {sevMeta.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] text-white/70">
                          {r.area}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase ${
                            r.status === 'accepted' || r.status === 'fixed'
                              ? 'text-emerald-200 border-emerald-400/35 bg-emerald-500/15'
                              : r.status === 'declined'
                                ? 'text-rose-200 border-rose-400/35 bg-rose-500/15'
                                : 'text-amber-200 border-amber-400/35 bg-amber-500/15'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50">
                        @{r.username} · {new Date(r.submittedAt).toLocaleString()}
                        {r.grantedBadgeName ? ` · Rewarded "${r.grantedBadgeName}"` : ''}
                      </p>
                    </div>
                  </div>

                  {isAdminUser(actingUser) && (
                    <button
                      type="button"
                      onClick={() => void deleteBugReport(actingUser, r.id)}
                      title="Delete bug report"
                      className="w-10 h-10 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center text-white/45 hover:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}
                </div>

                <div className="rounded-lg bg-black/35 border border-white/[0.08] p-3 space-y-2 text-xs">
                  <p className="text-white/85 whitespace-pre-wrap break-words">
                    {r.description}
                  </p>
                  {r.stepsToReproduce && (
                    <div className="pt-2 border-t border-white/[0.07]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-white/45 mb-1">
                        Steps to Reproduce
                      </p>
                      <p className="text-white/75 whitespace-pre-wrap break-words">
                        {r.stepsToReproduce}
                      </p>
                    </div>
                  )}
                  {r.screenshotUrl && (
                    <div className="pt-2 border-t border-white/[0.07]">
                      <img
                        src={r.screenshotUrl}
                        alt="Bug report screenshot"
                        referrerPolicy="no-referrer"
                        className="max-h-52 rounded-lg border border-white/15 object-contain bg-black/50"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={noteVal}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))
                    }
                    placeholder="Optional note..."
                    className="w-full sm:flex-1 sm:min-w-[160px] h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(r, 'accepted')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-semibold text-emerald-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Accept</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(r, 'fixed')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-semibold text-sky-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Fixed</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleReview(r, 'declined')}
                    className="flex-1 sm:flex-initial justify-center h-10 sm:h-8 px-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-xs font-semibold text-rose-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
