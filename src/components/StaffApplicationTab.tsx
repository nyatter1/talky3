import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  countAnsweredQuestions,
  isQuestionAnswered,
  STAFF_APPLICATION_QUESTIONS,
  STAFF_APPLICATION_SECTIONS,
  submitStaffApplication,
  subscribeToUserStaffApplications,
  type StaffAnswerValue,
  type StaffApplicationRecord,
  type StaffApplicationStatus,
  type StaffQuestion,
} from '../lib/staffApplications';
import { ADMIN_EMAIL } from '../lib/badges';
import type { UserProfile } from '../lib/storage';

interface StaffApplicationTabProps {
  user: UserProfile;
}

const DRAFT_STORAGE_PREFIX = 'talky_staff_app_draft_v1_';

function loadDraftAnswers(userId: string): Record<string, StaffAnswerValue> {
  try {
    const raw = localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, StaffAnswerValue>;
    }
  } catch {
    // Ignore invalid draft JSON
  }
  return {};
}

function statusMeta(status: StaffApplicationStatus): {
  label: string;
  colorClass: string;
  icon: typeof Clock;
} {
  switch (status) {
    case 'accepted':
      return {
        label: 'Accepted',
        colorClass: 'text-emerald-300 border-emerald-400/25 bg-emerald-500/10',
        icon: CheckCircle2,
      };
    case 'declined':
      return {
        label: 'Declined',
        colorClass: 'text-rose-300 border-rose-400/25 bg-rose-500/10',
        icon: XCircle,
      };
    case 'reviewed':
      return {
        label: 'Reviewed',
        colorClass: 'text-white/90 border-white/30 bg-white/10',
        icon: ShieldCheck,
      };
    default:
      return {
        label: 'Pending Review',
        colorClass: 'text-amber-300 border-amber-400/25 bg-amber-500/10',
        icon: Clock,
      };
  }
}

export function StaffApplicationTab({ user }: StaffApplicationTabProps) {
  const [answers, setAnswers] = useState<Record<string, StaffAnswerValue>>(() =>
    loadDraftAnswers(user.id),
  );
  const [activeSection, setActiveSection] = useState<string>('ALL');
  const [showMissing, setShowMissing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [myApps, setMyApps] = useState<StaffApplicationRecord[]>([]);
  const [expandedMyAppId, setExpandedMyAppId] = useState<string | null>(null);
  const questionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setAnswers(loadDraftAnswers(user.id));
  }, [user.id]);

  useEffect(() => {
    try {
      localStorage.setItem(`${DRAFT_STORAGE_PREFIX}${user.id}`, JSON.stringify(answers));
    } catch {
      // Ignore storage quota errors
    }
  }, [answers, user.id]);

  useEffect(() => {
    return subscribeToUserStaffApplications(user.id, setMyApps);
  }, [user.id]);

  const totalQuestions = STAFF_APPLICATION_QUESTIONS.length;
  const answeredCount = useMemo(() => countAnsweredQuestions(answers), [answers]);
  const progressPct = Math.round((answeredCount / totalQuestions) * 100);

  const sectionCounts = useMemo(() => {
    const map: Record<string, { total: number; answered: number }> = {};
    for (const sec of STAFF_APPLICATION_SECTIONS) {
      map[sec] = { total: 0, answered: 0 };
    }
    for (const q of STAFF_APPLICATION_QUESTIONS) {
      if (!map[q.section]) map[q.section] = { total: 0, answered: 0 };
      map[q.section].total += 1;
      if (isQuestionAnswered(q, answers[q.id])) {
        map[q.section].answered += 1;
      }
    }
    return map;
  }, [answers]);

  const visibleQuestions = useMemo(() => {
    if (activeSection === 'ALL') return STAFF_APPLICATION_QUESTIONS;
    return STAFF_APPLICATION_QUESTIONS.filter((q) => q.section === activeSection);
  }, [activeSection]);

  function setSingleValue(questionId: string, value: string) {
    setSubmitError('');
    setSubmitSuccess('');
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function toggleMultiOption(questionId: string, option: string) {
    setSubmitError('');
    setSubmitSuccess('');
    setAnswers((prev) => {
      const existing = Array.isArray(prev[questionId]) ? (prev[questionId] as string[]) : [];
      const exists = existing.includes(option);
      return {
        ...prev,
        [questionId]: exists
          ? existing.filter((item) => item !== option)
          : [...existing, option],
      };
    });
  }

  function clearDraft() {
    setAnswers({});
    setShowMissing(false);
    setSubmitError('');
    setSubmitSuccess('');
    try {
      localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${user.id}`);
    } catch {
      // Ignore
    }
  }

  function scrollToQuestion(questionId: string) {
    const el = questionRefs.current[questionId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');

    const firstUnanswered = STAFF_APPLICATION_QUESTIONS.find(
      (q) => !isQuestionAnswered(q, answers[q.id]),
    );

    if (firstUnanswered) {
      setShowMissing(true);
      if (activeSection !== 'ALL' && activeSection !== firstUnanswered.section) {
        setActiveSection('ALL');
        setTimeout(() => scrollToQuestion(firstUnanswered.id), 60);
      } else {
        scrollToQuestion(firstUnanswered.id);
      }
      const remaining = totalQuestions - answeredCount;
      setSubmitError(
        `Please complete all ${totalQuestions} questions before submitting (${remaining} remaining — starting at #${firstUnanswered.number}).`,
      );
      return;
    }

    setSubmitting(true);
    const res = await submitStaffApplication(user, answers);
    setSubmitting(false);

    if (!res.ok) {
      setSubmitError(res.error || 'Could not submit staff application.');
      return;
    }

    setAnswers({});
    setShowMissing(false);
    try {
      localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${user.id}`);
    } catch {
      // Ignore
    }
    setSubmitSuccess(
      `Application #${res.application?.id.slice(-6) || ''} submitted directly to ${ADMIN_EMAIL}.`,
    );
  }

  function renderQuestionInput(q: StaffQuestion) {
    const val = answers[q.id];

    if (q.type === 'tick' && q.options) {
      const selected = typeof val === 'string' ? val : '';
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {q.options.map((opt) => {
            const isChecked = selected === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setSingleValue(q.id, opt)}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-left text-xs sm:text-[13px] flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isChecked
                    ? 'bg-white/[0.14] border-white/40 text-white font-medium'
                    : 'bg-black/30 border-white/10 text-white/75 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                    isChecked
                      ? 'bg-white border-white text-black'
                      : 'border-white/30 bg-black/40'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="leading-snug">{opt}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (q.type === 'multi-tick' && q.options) {
      const selectedList = Array.isArray(val) ? val : [];
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
          {q.options.map((opt) => {
            const isChecked = selectedList.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                onClick={() => toggleMultiOption(q.id, opt)}
                className={`min-h-[42px] px-3 py-2 rounded-lg border text-left text-xs sm:text-[13px] flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isChecked
                    ? 'bg-white/[0.14] border-white/40 text-white font-medium'
                    : 'bg-black/30 border-white/10 text-white/75 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border transition-colors ${
                    isChecked
                      ? 'bg-white border-white text-black'
                      : 'border-white/30 bg-black/40'
                  }`}
                >
                  {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                </span>
                <span className="leading-snug">{opt}</span>
              </button>
            );
          })}
        </div>
      );
    }

    if (q.type === 'textarea') {
      const textVal = typeof val === 'string' ? val : '';
      return (
        <div className="pt-1 space-y-1">
          <textarea
            value={textVal}
            maxLength={q.maxLength ?? 800}
            rows={3}
            onChange={(e) => setSingleValue(q.id, e.target.value)}
            placeholder={q.placeholder || 'Write your answer...'}
            className="w-full rounded-lg discord-glass-input px-3 py-2.5 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/40 resize-y min-h-[84px]"
          />
          <div className="flex justify-end">
            <span className="text-[11px] text-white/40 tabular-nums">
              {textVal.length}/{q.maxLength ?? 800}
            </span>
          </div>
        </div>
      );
    }

    const textVal = typeof val === 'string' ? val : '';
    return (
      <div className="pt-1">
        <input
          type="text"
          value={textVal}
          maxLength={q.maxLength ?? 200}
          onChange={(e) => setSingleValue(q.id, e.target.value)}
          placeholder={q.placeholder || 'Fill out your answer...'}
          className="w-full h-11 rounded-lg discord-glass-input px-3 text-[16px] md:text-sm text-white placeholder-white/35 focus:outline-none focus:border-white/40"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Staff Applications
          </h1>
          <p className="mt-1 text-xs text-white/60 leading-relaxed">
            50-question Talky staff application (mix of tick boxes and written answers). Submitted
            forms are delivered straight to{' '}
            <span className="text-white font-medium">{ADMIN_EMAIL}</span> in Admin.
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-xs font-semibold text-white tabular-nums">
            {answeredCount} / {totalQuestions} answered
          </div>
          <div className="text-[11px] text-white/50 tabular-nums">{progressPct}% complete</div>
        </div>
      </div>

      {/* Previous Submissions Status */}
      {myApps.length > 0 && (
        <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/75">
              Your Submitted Applications ({myApps.length})
            </h2>
            <span className="text-[11px] text-white/45">Sent to {ADMIN_EMAIL}</span>
          </div>

          <div className="space-y-2">
            {myApps.map((app) => {
              const meta = statusMeta(app.status);
              const StatusIcon = meta.icon;
              const isExpanded = expandedMyAppId === app.id;
              return (
                <div
                  key={app.id}
                  className="rounded-lg bg-black/35 border border-white/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedMyAppId(isExpanded ? null : app.id)}
                    className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold ${meta.colorClass}`}
                        >
                          <StatusIcon className="w-3 h-3" />
                          <span>{meta.label}</span>
                        </span>
                        {app.status === 'accepted' && app.assignedRankName && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded border border-sky-400/35 bg-sky-500/15 text-[10.5px] font-bold uppercase text-sky-200">
                            Rank: {app.assignedRankName}
                          </span>
                        )}
                        <span className="text-xs text-white/60 tabular-nums">
                          Submitted {new Date(app.submittedAt).toLocaleString()}
                        </span>
                      </div>
                      {app.adminNote && (
                        <p className="mt-1 text-xs text-white/75 truncate">
                          Reviewer note: {app.adminNote}
                        </p>
                      )}
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-white/50 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-white/50 shrink-0" />
                    )}
                  </button>

                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-white/[0.08] space-y-2 max-h-72 overflow-y-auto">
                      {app.adminNote && (
                        <div className="rounded-lg bg-white/[0.05] border border-white/10 p-2.5 text-xs text-white/85">
                          <span className="font-semibold text-white">Staff Note: </span>
                          {app.adminNote}
                        </div>
                      )}
                      {STAFF_APPLICATION_QUESTIONS.map((q) => {
                        const ans = app.answers[q.id];
                        const formatted = Array.isArray(ans) ? ans.join(', ') : ans || '—';
                        return (
                          <div key={q.id} className="text-xs border-b border-white/[0.06] pb-1.5">
                            <p className="text-white/55">
                              <span className="font-semibold text-white/75 tabular-nums">
                                #{q.number}.
                              </span>{' '}
                              {q.prompt}
                            </p>
                            <p className="mt-0.5 text-white font-medium whitespace-pre-wrap break-words">
                              {formatted}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Progress bar + Section filter */}
      <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-3">
        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveSection('ALL')}
            className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              activeSection === 'ALL'
                ? 'bg-white/[0.15] border-white/35 text-white'
                : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
            }`}
          >
            All ({answeredCount}/{totalQuestions})
          </button>

          {STAFF_APPLICATION_SECTIONS.map((sec) => {
            const counts = sectionCounts[sec] || { total: 0, answered: 0 };
            const isSelected = activeSection === sec;
            const isDone = counts.answered === counts.total && counts.total > 0;
            return (
              <button
                key={sec}
                type="button"
                onClick={() => setActiveSection(sec)}
                className={`min-h-[40px] sm:min-h-0 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer tabular-nums ${
                  isSelected
                    ? 'bg-white/[0.15] border-white/35 text-white'
                    : isDone
                      ? 'bg-white/[0.12] border-white/35 text-white hover:bg-white/[0.16]'
                      : 'bg-black/30 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {sec} ({counts.answered}/{counts.total})
              </button>
            );
          })}
        </div>
      </div>

      {submitError && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs font-medium text-rose-200">
          {submitError}
        </div>
      )}

      {submitSuccess && (
        <div className="rounded-xl bg-white/[0.1] border border-white/35 px-4 py-3 text-xs font-medium text-white">
          {submitSuccess}
        </div>
      )}

      {/* 50-Question Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {visibleQuestions.map((q) => {
          const answered = isQuestionAnswered(q, answers[q.id]);
          const missingHighlight = showMissing && !answered;
          const kindLabel =
            q.type === 'tick'
              ? 'Tick One'
              : q.type === 'multi-tick'
                ? 'Tick All That Apply'
                : q.type === 'textarea'
                  ? 'Fill Out (Detailed)'
                  : 'Fill Out (Short)';

          return (
            <div
              key={q.id}
              ref={(el) => {
                questionRefs.current[q.id] = el;
              }}
              className={`mac-glass-subtle rounded-xl p-4 sm:p-5 border transition-colors space-y-2.5 ${
                missingHighlight
                  ? 'border-rose-400/50 bg-rose-500/[0.06]'
                  : answered
                    ? 'border-white/15'
                    : 'border-white/10'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/45">
                    <span className="font-bold text-white/75 tabular-nums">
                      Question {q.number} of {totalQuestions}
                    </span>
                    <span>•</span>
                    <span>{q.section}</span>
                    <span>•</span>
                    <span>{kindLabel}</span>
                  </div>
                  <p className="text-sm font-medium text-white leading-snug pt-0.5">
                    {q.prompt}
                  </p>
                  {q.hint && <p className="text-xs text-white/50">{q.hint}</p>}
                </div>

                {answered ? (
                  <span className="shrink-0 text-[11px] font-semibold text-white/85">
                    Done
                  </span>
                ) : missingHighlight ? (
                  <span className="shrink-0 text-[11px] font-semibold text-rose-300">
                    Required
                  </span>
                ) : null}
              </div>

              {renderQuestionInput(q)}
            </div>
          );
        })}

        {/* Bottom Submit Footer */}
        <div className="mac-glass-subtle rounded-xl border border-white/15 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold text-white tabular-nums">
              {answeredCount} of {totalQuestions} questions completed
            </p>
            <p className="text-[11px] text-white/55">
              Submitting sends your full application directly to {ADMIN_EMAIL}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto sm:ml-auto">
            {answeredCount > 0 && (
              <button
                type="button"
                onClick={clearDraft}
                className="h-11 sm:h-10 px-3.5 rounded-lg text-xs font-medium text-white/65 hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                Clear Draft
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="mac-glass-button h-11 sm:h-10 flex-1 sm:flex-initial justify-center px-4 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Application'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
