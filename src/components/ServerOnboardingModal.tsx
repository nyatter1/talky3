import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Hash,
  Sparkles,
  X,
} from 'lucide-react';
import type { ServerProfile } from '../lib/servers';
import {
  getOnboardingManagedRoleIds,
  normalizeServerOnboarding,
} from '../lib/onboarding';
import { buildRoleNamePresentation } from '../lib/roles';
import { hexToRgba, type ServerChannelItem } from '../lib/serverStyles';
import { RoleIconGlyph } from './StatusIndicator';
import { TwemojiText } from './Twemoji';

interface ServerOnboardingModalProps {
  server: ServerProfile;
  initialSelectedOptionIds?: string[];
  previewMode?: boolean;
  onSkip: () => void;
  onComplete: (
    selectedOptionIds: string[],
    highlightedChannelId?: string | null,
  ) => Promise<void> | void;
}

export function ServerOnboardingModal({
  server,
  initialSelectedOptionIds = [],
  previewMode = false,
  onSkip,
  onComplete,
}: ServerOnboardingModalProps) {
  const onboarding = useMemo(
    () => normalizeServerOnboarding(server.onboarding),
    [server.onboarding],
  );
  const prompts = onboarding.prompts;
  const accentColor = server.theme?.accentColor || '#38bdf8';

  const [stepIndex, setStepIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    Array.from(new Set(initialSelectedOptionIds)),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const roleById = useMemo(
    () => new Map((server.roles || []).map((r) => [r.id, r])),
    [server.roles],
  );
  const channels = useMemo(
    () =>
      (server.items || []).filter(
        (it): it is ServerChannelItem => it.type === 'channel',
      ),
    [server.items],
  );
  const channelById = useMemo(
    () => new Map(channels.map((c) => [c.id, c])),
    [channels],
  );
  const managedSafeRoleIds = useMemo(
    () => getOnboardingManagedRoleIds(onboarding, server.roles || []),
    [onboarding, server.roles],
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const currentPrompt = prompts[stepIndex] ?? null;

  const isPromptSatisfied = (promptIdx: number): boolean => {
    const prompt = prompts[promptIdx];
    if (!prompt || !prompt.required || prompt.options.length === 0) return true;
    return prompt.options.some((opt) => selectedSet.has(opt.id));
  };

  const allRequiredSatisfied = prompts.every((_, idx) => isPromptSatisfied(idx));
  const currentStepSatisfied = isPromptSatisfied(stepIndex);

  const selectedRoleSummary = useMemo(() => {
    const ids = new Set<string>();
    for (const p of prompts) {
      for (const opt of p.options) {
        if (!selectedSet.has(opt.id)) continue;
        for (const rid of opt.roleIds) {
          if (managedSafeRoleIds.has(rid)) {
            ids.add(rid);
          }
        }
      }
    }
    return Array.from(ids);
  }, [prompts, selectedSet, managedSafeRoleIds]);

  const firstHighlightedChannelId = useMemo(() => {
    for (const p of prompts) {
      for (const opt of p.options) {
        if (selectedSet.has(opt.id) && opt.channelIds.length > 0) {
          const valid = opt.channelIds.find((cid) => channelById.has(cid));
          if (valid) return valid;
        }
      }
    }
    return onboarding.defaultChannelIds.find((cid) => channelById.has(cid)) ?? null;
  }, [prompts, selectedSet, onboarding.defaultChannelIds, channelById]);

  function toggleOption(optionId: string) {
    if (!currentPrompt) return;
    if (error) setError('');
    setSelectedIds((prev) => {
      const promptOptionIds = new Set(currentPrompt.options.map((o) => o.id));
      const exists = prev.includes(optionId);
      if (currentPrompt.singleSelect) {
        const withoutThisPrompt = prev.filter((id) => !promptOptionIds.has(id));
        return exists ? withoutThisPrompt : [...withoutThisPrompt, optionId];
      }
      return exists ? prev.filter((id) => id !== optionId) : [...prev, optionId];
    });
  }

  async function handleFinish() {
    if (saving) return;
    if (!allRequiredSatisfied) {
      const missingIdx = prompts.findIndex((_, idx) => !isPromptSatisfied(idx));
      if (missingIdx >= 0) {
        setStepIndex(missingIdx);
      }
      setError('Please choose an answer for all required questions.');
      return;
    }
    if (previewMode) {
      onSkip();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onComplete(selectedIds, firstHighlightedChannelId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save choices.');
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      onClick={onSkip}
      role="dialog"
      aria-modal="true"
      aria-label={`${server.name} Onboarding`}
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[620px] max-h-[90dvh] rounded-2xl bg-[#111218] border border-white/15 shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      >
        {/* Top Welcome Banner */}
        <div
          className="relative px-5 sm:px-6 pt-5 pb-4 border-b border-white/10 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${hexToRgba(accentColor, 0.22)} 0%, rgba(17,18,24,0.95) 68%)`,
          }}
        >
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close onboarding"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-10">
            <div className="w-12 h-12 rounded-2xl bg-black/45 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src={server.iconUrl || '/logo.png'}
                alt={server.name}
                referrerPolicy="no-referrer"
                className={
                  server.iconUrl ? 'w-full h-full object-cover' : 'w-8 h-8 object-contain'
                }
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  <Sparkles className="w-3 h-3" />
                  {previewMode ? 'Onboarding Preview' : 'Channels & Roles'}
                </span>
                {prompts.length > 1 && (
                  <span className="text-[10px] font-semibold text-white/50 tabular-nums">
                    Step {stepIndex + 1} of {prompts.length}
                  </span>
                )}
              </div>
              <h2 className="text-lg font-bold text-white truncate mt-0.5">
                {onboarding.welcomeTitle || `Welcome to ${server.name}!`}
              </h2>
              {onboarding.welcomeMessage && (
                <p className="text-xs text-white/65 line-clamp-2 mt-0.5">
                  {onboarding.welcomeMessage}
                </p>
              )}
            </div>
          </div>

          {/* Step progress bar */}
          {prompts.length > 1 && (
            <div className="mt-4 flex items-center gap-1.5">
              {prompts.map((p, idx) => {
                const isCurrent = idx === stepIndex;
                const answered = p.options.some((o) => selectedSet.has(o.id));
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    aria-label={`Go to step ${idx + 1}: ${p.title}`}
                    className="flex-1 h-1.5 rounded-full overflow-hidden bg-white/15 cursor-pointer"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: isCurrent || answered ? '100%' : '0%',
                        backgroundColor: isCurrent ? accentColor : '#34d399',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Prompt Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {!currentPrompt ? (
            <div className="py-8 text-center text-sm text-white/60">
              No onboarding questions are configured yet.
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    {currentPrompt.title}
                  </h3>
                  {currentPrompt.required && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/35 text-[10px] font-bold uppercase tracking-wider text-rose-200">
                      Required
                    </span>
                  )}
                  <span className="text-[11px] text-white/45">
                    {currentPrompt.singleSelect ? 'Pick one' : 'Pick any'}
                  </span>
                </div>
                {currentPrompt.subtitle && (
                  <p className="text-xs text-white/60">{currentPrompt.subtitle}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentPrompt.options.map((opt) => {
                  const selected = selectedSet.has(opt.id);
                  const linkedRoles = opt.roleIds
                    .filter((rid) => managedSafeRoleIds.has(rid))
                    .map((rid) => roleById.get(rid))
                    .filter((r): r is NonNullable<typeof r> => Boolean(r));
                  const linkedChannels = opt.channelIds
                    .map((cid) => channelById.get(cid))
                    .filter((c): c is NonNullable<typeof c> => Boolean(c));

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleOption(opt.id)}
                      style={
                        selected
                          ? {
                              borderColor: hexToRgba(accentColor, 0.75),
                              backgroundColor: hexToRgba(accentColor, 0.14),
                            }
                          : undefined
                      }
                      className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${
                        selected
                          ? 'shadow-[0_0_20px_rgba(56,189,248,0.12)]'
                          : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <span className="w-9 h-9 rounded-lg bg-black/40 border border-white/10 flex items-center justify-center text-lg shrink-0">
                            <TwemojiText text={opt.emoji || '✨'} />
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white leading-snug">
                              {opt.label}
                            </p>
                            {opt.description && (
                              <p className="text-[11px] text-white/60 leading-snug mt-0.5">
                                {opt.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            selected
                              ? 'bg-emerald-500 border-emerald-400 text-black'
                              : 'border-white/25 bg-black/35 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      </div>

                      {(linkedRoles.length > 0 || linkedChannels.length > 0) && (
                        <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-white/[0.06]">
                          {linkedRoles.map((role) => {
                            const pres = buildRoleNamePresentation(role);
                            return (
                              <span
                                key={role.id}
                                className="px-1.5 py-0.5 rounded bg-black/45 border border-white/10 text-[10px] font-bold inline-flex items-center gap-1"
                              >
                                <RoleIconGlyph
                                  icon={role.icon}
                                  color={role.colorStart}
                                  className="w-2.5 h-2.5"
                                />
                                <span className={pres.className} style={pres.style}>
                                  {role.name}
                                </span>
                              </span>
                            );
                          })}
                          {linkedChannels.map((ch) => (
                            <span
                              key={ch.id}
                              className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 text-[10px] font-medium text-white/75 inline-flex items-center gap-0.5"
                            >
                              <Hash className="w-2.5 h-2.5 text-white/50" />
                              <span>{ch.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-300">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-white/10 bg-black/35 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-white/55">
            {selectedRoleSummary.length > 0 ? (
              <span>
                <strong className="text-white">{selectedRoleSummary.length}</strong>{' '}
                role{selectedRoleSummary.length === 1 ? '' : 's'} selected
              </span>
            ) : (
              <span>Customize your roles anytime from the sidebar</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {stepIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white/75 hover:text-white hover:bg-white/[0.08] inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            ) : (
              (previewMode || allRequiredSatisfied) && (
                <button
                  type="button"
                  onClick={onSkip}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/60 hover:text-white hover:underline cursor-pointer"
                >
                  {previewMode ? 'Close Preview' : 'Skip for now'}
                </button>
              )
            )}

            {stepIndex < prompts.length - 1 ? (
              <button
                type="button"
                disabled={!currentStepSatisfied}
                onClick={() =>
                  setStepIndex((i) => Math.min(prompts.length - 1, i + 1))
                }
                className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-white/[0.14] hover:bg-white/[0.22] border border-white/20 disabled:opacity-40 inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving || (!previewMode && !allRequiredSatisfied)}
                onClick={handleFinish}
                style={{
                  backgroundColor: hexToRgba(accentColor, 0.35),
                  borderColor: hexToRgba(accentColor, 0.65),
                }}
                className="px-4 py-1.5 rounded-lg border text-xs font-bold text-white hover:brightness-110 disabled:opacity-40 inline-flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {previewMode
                    ? 'Done Previewing'
                    : saving
                      ? 'Saving...'
                      : 'Save & Enter Server'}
                </span>
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  );
}
