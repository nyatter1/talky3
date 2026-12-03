import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Hash,
  Lock,
  Megaphone,
  RotateCcw,
  Sparkles,
  Volume2,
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
  initialSelectedChannelIds?: string[];
  memberCanViewChannel?: (channel: ServerChannelItem) => boolean;
  previewMode?: boolean;
  onSkip: () => void;
  onComplete: (
    selectedOptionIds: string[],
    highlightedChannelId?: string | null,
    selectedChannelIds?: string[],
  ) => Promise<void> | void;
}

type ModalTab = 'questions' | 'channels';

export function ServerOnboardingModal({
  server,
  initialSelectedOptionIds = [],
  initialSelectedChannelIds,
  memberCanViewChannel,
  previewMode = false,
  onSkip,
  onComplete,
}: ServerOnboardingModalProps) {
  const onboarding = useMemo(
    () => normalizeServerOnboarding(server.onboarding),
    [server.onboarding],
  );
  const prompts = onboarding.prompts;
  const accentColor = server.theme?.accentColor || '#ffffff';

  const [activeTab, setActiveTab] = useState<ModalTab>(() =>
    prompts.length > 0 ? 'questions' : 'channels',
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    Array.from(new Set(initialSelectedOptionIds)),
  );
  const [channelFilter, setChannelFilter] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const roleById = useMemo(
    () => new Map((server.roles || []).map((r) => [r.id, r])),
    [server.roles],
  );
  const channels = useMemo(
    () =>
      (server.items || []).filter(
        (it): it is ServerChannelItem =>
          it.type === 'channel' &&
          (!memberCanViewChannel || memberCanViewChannel(it)),
      ),
    [server.items, memberCanViewChannel],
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

  const recommendedChannelIds = useMemo(() => {
    const ids = new Set<string>();
    for (const cid of onboarding.defaultChannelIds) {
      if (channelById.has(cid)) ids.add(cid);
    }
    for (const p of prompts) {
      for (const opt of p.options) {
        if (!selectedSet.has(opt.id)) continue;
        for (const cid of opt.channelIds) {
          if (channelById.has(cid)) ids.add(cid);
        }
      }
    }
    if (ids.size === 0) {
      for (const ch of channels) {
        ids.add(ch.id);
      }
    }
    return Array.from(ids);
  }, [onboarding.defaultChannelIds, prompts, selectedSet, channelById, channels]);

  const [selectedChannelIds, setSelectedChannelIds] = useState<string[]>(() => {
    if (initialSelectedChannelIds && initialSelectedChannelIds.length > 0) {
      const valid = initialSelectedChannelIds.filter((cid) => channelById.has(cid));
      if (valid.length > 0) return Array.from(new Set(valid));
    }
    return recommendedChannelIds;
  });
  const [channelsCustomized, setChannelsCustomized] = useState<boolean>(() =>
    Boolean(initialSelectedChannelIds && initialSelectedChannelIds.length > 0),
  );

  // Sync recommended channels automatically while user answers questions before customizing channels directly
  useEffect(() => {
    if (!channelsCustomized) {
      setSelectedChannelIds(recommendedChannelIds);
    }
  }, [channelsCustomized, recommendedChannelIds]);

  const selectedChannelSet = useMemo(
    () => new Set(selectedChannelIds),
    [selectedChannelIds],
  );

  const groupedChannels = useMemo(() => {
    const filter = channelFilter.trim().toLowerCase();
    const groups: { title: string; channels: ServerChannelItem[] }[] = [];
    let currentGroup: { title: string; channels: ServerChannelItem[] } = {
      title: 'Channels',
      channels: [],
    };
    const sorted = [...(server.items || [])].sort((a, b) => a.order - b.order);
    for (const item of sorted) {
      if (item.type === 'divider') {
        if (currentGroup.channels.length > 0) {
          groups.push(currentGroup);
        }
        currentGroup = { title: item.label || 'Category', channels: [] };
      } else if (item.type === 'channel') {
        if (memberCanViewChannel && !memberCanViewChannel(item)) continue;
        if (
          filter &&
          !item.name.toLowerCase().includes(filter) &&
          !item.topic.toLowerCase().includes(filter)
        ) {
          continue;
        }
        currentGroup.channels.push(item);
      }
    }
    if (currentGroup.channels.length > 0) {
      groups.push(currentGroup);
    }
    return groups;
  }, [server.items, memberCanViewChannel, channelFilter]);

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
          const valid = opt.channelIds.find(
            (cid) => channelById.has(cid) && selectedChannelSet.has(cid),
          );
          if (valid) return valid;
        }
      }
    }
    const preferredDefault = onboarding.defaultChannelIds.find(
      (cid) => channelById.has(cid) && selectedChannelSet.has(cid),
    );
    if (preferredDefault) return preferredDefault;
    return selectedChannelIds.find((cid) => channelById.has(cid)) ?? null;
  }, [
    prompts,
    selectedSet,
    onboarding.defaultChannelIds,
    channelById,
    selectedChannelSet,
    selectedChannelIds,
  ]);

  function toggleOption(optionId: string) {
    if (!currentPrompt) return;
    if (error) setError('');
    const option = currentPrompt.options.find((o) => o.id === optionId);
    const willSelect = !selectedSet.has(optionId);
    setSelectedIds((prev) => {
      const promptOptionIds = new Set(currentPrompt.options.map((o) => o.id));
      const exists = prev.includes(optionId);
      if (currentPrompt.singleSelect) {
        const withoutThisPrompt = prev.filter((id) => !promptOptionIds.has(id));
        return exists ? withoutThisPrompt : [...withoutThisPrompt, optionId];
      }
      return exists ? prev.filter((id) => id !== optionId) : [...prev, optionId];
    });
    if (willSelect && option && option.channelIds.length > 0 && channelsCustomized) {
      setSelectedChannelIds((prev) =>
        Array.from(
          new Set([
            ...prev,
            ...option.channelIds.filter((cid) => channelById.has(cid)),
          ]),
        ),
      );
    }
  }

  function toggleChannelSelection(channelId: string) {
    setChannelsCustomized(true);
    setSelectedChannelIds((prev) =>
      prev.includes(channelId)
        ? prev.filter((id) => id !== channelId)
        : [...prev, channelId],
    );
  }

  async function handleFinish() {
    if (saving) return;
    if (!allRequiredSatisfied) {
      const missingIdx = prompts.findIndex((_, idx) => !isPromptSatisfied(idx));
      setActiveTab('questions');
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
      await onComplete(selectedIds, firstHighlightedChannelId, selectedChannelIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save choices.');
    } finally {
      setSaving(false);
    }
  }

  if (typeof document === 'undefined') return null;

  const isLastStep = prompts.length === 0 || stepIndex >= prompts.length - 1;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: [0.16, 1, 0.3, 1] }}
      onClick={onSkip}
      role="dialog"
      aria-modal="true"
      aria-label={`${server.name} Channels & Roles`}
      className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-3 sm:p-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.11, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-[660px] max-h-[90dvh] rounded-2xl flex flex-col overflow-hidden"
      >
        {/* Top Welcome Banner */}
        <div
          className="relative px-5 sm:px-6 pt-5 pb-4 border-b border-white/10 shrink-0"
          style={{
            background: `linear-gradient(135deg, ${hexToRgba(accentColor, 0.14)} 0%, rgba(12,12,12,0.82) 68%)`,
          }}
        >
          <button
            type="button"
            onClick={onSkip}
            aria-label="Close Channels & Roles"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 border border-white/15 text-white/75 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3.5 pr-10">
            <div className="w-12 h-12 rounded-2xl bg-black/45 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
              {server.iconUrl ? (
                <img
                  src={server.iconUrl}
                  alt={server.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-base font-bold text-white/90 tracking-tight select-none">
                  {server.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('') || 'S'}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-white/80">
                  <Sparkles className="w-3 h-3" />
                  {previewMode ? 'Channels & Roles Preview' : 'Channels & Roles'}
                </span>
                {activeTab === 'questions' && prompts.length > 1 && (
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

          {/* Segmented Tab Switcher: Questions vs Browse Channels */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="mac-glass-subtle inline-flex items-center rounded-xl border border-white/12 p-1 gap-1">
              <button
                type="button"
                onClick={() => setActiveTab('questions')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'questions'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Customize Roles</span>
                {prompts.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] tabular-nums">
                    {prompts.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('channels')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'channels'
                    ? 'bg-white/[0.14] text-white'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Browse Channels</span>
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] tabular-nums">
                  {selectedChannelIds.length}/{channels.length}
                </span>
              </button>
            </div>

            {activeTab === 'questions' && prompts.length > 1 && (
              <div className="flex-1 min-w-[140px] max-w-[240px] flex items-center gap-1.5">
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
                          backgroundColor: isCurrent ? accentColor : '#ffffff',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {activeTab === 'questions' ? (
            !currentPrompt ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm font-medium text-white/75">
                  No role questions have been added yet.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('channels')}
                  className="px-4 py-2 rounded-lg bg-white/[0.1] hover:bg-white/[0.16] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Browse Channels Instead</span>
                </button>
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
                            ? 'shadow-[0_0_20px_rgba(255,255,255,0.08)]'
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
                                ? 'bg-white border-white text-black'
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
            )
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  placeholder="Search channels..."
                  className="flex-1 min-w-[180px] h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setChannelsCustomized(true);
                      setSelectedChannelIds(channels.map((c) => c.id));
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-semibold text-white/80 cursor-pointer"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChannelsCustomized(false);
                      setSelectedChannelIds(recommendedChannelIds);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-semibold text-white/80 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Recommended</span>
                  </button>
                </div>
              </div>

              {groupedChannels.length === 0 ? (
                <p className="py-8 text-center text-xs text-white/50">
                  No matching channels found.
                </p>
              ) : (
                <div className="space-y-4">
                  {groupedChannels.map((group, gIdx) => (
                    <div key={`${group.title}_${gIdx}`} className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/45 px-1">
                        {group.title}
                      </p>
                      <div className="space-y-1.5">
                        {group.channels.map((ch) => {
                          const checked = selectedChannelSet.has(ch.id);
                          const isRecommended = recommendedChannelIds.includes(ch.id);
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => toggleChannelSelection(ch.id)}
                              className={`w-full px-3 py-2.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                                checked
                                  ? 'bg-white/[0.07] border-white/25'
                                  : 'bg-black/30 border-white/[0.08] opacity-70 hover:opacity-100'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <span className="mt-0.5 text-white/60 shrink-0">
                                  {ch.kind === 'announcement' ? (
                                    <Megaphone className="w-4 h-4" />
                                  ) : ch.kind === 'voice' ? (
                                    <Volume2 className="w-4 h-4" />
                                  ) : (
                                    <Hash className="w-4 h-4" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-sm font-semibold text-white">
                                      {ch.name}
                                    </span>
                                    {ch.locked && (
                                      <Lock className="w-3 h-3 text-white/45 shrink-0" />
                                    )}
                                    {isRecommended && (
                                      <span className="px-1.5 py-0.5 rounded bg-white/[0.14] border border-white/30 text-[9px] font-bold uppercase tracking-wider text-white">
                                        Recommended
                                      </span>
                                    )}
                                  </div>
                                  {ch.topic && (
                                    <p className="text-[11px] text-white/55 truncate mt-0.5">
                                      {ch.topic}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <span
                                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                  checked
                                    ? 'bg-white border-white text-black'
                                    : 'border-white/25 bg-black/40 text-transparent'
                                }`}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && <p className="text-xs font-medium text-rose-300">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-3.5 border-t border-white/10 discord-glass-dock flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-white/55">
            <span>
              <strong className="text-white">{selectedRoleSummary.length}</strong> role
              {selectedRoleSummary.length === 1 ? '' : 's'}
            </span>
            <span className="mx-1.5 text-white/30">·</span>
            <span>
              <strong className="text-white">{selectedChannelIds.length}</strong> channel
              {selectedChannelIds.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {activeTab === 'questions' && stepIndex > 0 ? (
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

            {activeTab === 'questions' && !isLastStep ? (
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
