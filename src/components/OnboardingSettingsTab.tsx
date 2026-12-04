import { useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Hash,
  Plus,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  createOnboardingPresetConfig,
  type OnboardingPresetId,
  type OnboardingPrompt,
  type OnboardingPromptOption,
  type ServerOnboardingConfig,
} from '../lib/onboarding';
import {
  buildRoleNamePresentation,
  isPrivilegedStaffRole,
  type ServerRole,
} from '../lib/roles';
import {
  hexToRgba,
  type ServerChannelItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { RoleIconGlyph } from './StatusIndicator';
import { TwemojiText } from './Twemoji';

interface OnboardingSettingsTabProps {
  serverName: string;
  items: ServerSidebarItem[];
  roles: ServerRole[];
  onboarding: ServerOnboardingConfig;
  accentColor?: string;
  onChangeOnboarding: (next: ServerOnboardingConfig) => void;
  onPreviewOnboarding: () => void;
}

const QUICK_OPTION_EMOJIS = [
  '💬',
  '🎉',
  '🎮',
  '🎨',
  '🎵',
  '📢',
  '🔔',
  '🌙',
  '⚡',
  '🔥',
  '✨',
  '🛡️',
];

export function OnboardingSettingsTab({
  serverName,
  items,
  roles,
  onboarding,
  accentColor = '#ffffff',
  onChangeOnboarding,
  onPreviewOnboarding,
}: OnboardingSettingsTabProps) {
  const channels = useMemo(
    () => items.filter((it): it is ServerChannelItem => it.type === 'channel'),
    [items],
  );

  const safeRoles = useMemo(
    () => roles.filter((r) => !isPrivilegedStaffRole(r)),
    [roles],
  );

  const privilegedRoleCount = roles.length - safeRoles.length;

  function updatePrompt(promptId: string, patch: Partial<OnboardingPrompt>) {
    onChangeOnboarding({
      ...onboarding,
      prompts: onboarding.prompts.map((p) =>
        p.id === promptId ? { ...p, ...patch } : p,
      ),
    });
  }

  function addPrompt() {
    const newPrompt: OnboardingPrompt = {
      id: `prompt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: 'What are you interested in?',
      subtitle: 'Choose one or more options below.',
      singleSelect: false,
      required: false,
      options: [
        {
          id: `opt_${Date.now()}_a`,
          label: 'Option 1',
          description: '',
          emoji: '✨',
          roleIds: [],
          channelIds: [],
        },
      ],
    };
    onChangeOnboarding({
      ...onboarding,
      prompts: [...onboarding.prompts, newPrompt],
    });
  }

  function removePrompt(promptId: string) {
    onChangeOnboarding({
      ...onboarding,
      prompts: onboarding.prompts.filter((p) => p.id !== promptId),
    });
  }

  function movePrompt(index: number, delta: -1 | 1) {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= onboarding.prompts.length) return;
    const next = [...onboarding.prompts];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onChangeOnboarding({ ...onboarding, prompts: next });
  }

  function addOption(promptId: string) {
    const newOption: OnboardingPromptOption = {
      id: `opt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: 'New Option',
      description: '',
      emoji: '✨',
      roleIds: [],
      channelIds: [],
    };
    onChangeOnboarding({
      ...onboarding,
      prompts: onboarding.prompts.map((p) =>
        p.id === promptId ? { ...p, options: [...p.options, newOption] } : p,
      ),
    });
  }

  function updateOption(
    promptId: string,
    optionId: string,
    patch: Partial<OnboardingPromptOption>,
  ) {
    onChangeOnboarding({
      ...onboarding,
      prompts: onboarding.prompts.map((p) =>
        p.id === promptId
          ? {
              ...p,
              options: p.options.map((o) =>
                o.id === optionId ? { ...o, ...patch } : o,
              ),
            }
          : p,
      ),
    });
  }

  function removeOption(promptId: string, optionId: string) {
    onChangeOnboarding({
      ...onboarding,
      prompts: onboarding.prompts.map((p) =>
        p.id === promptId
          ? { ...p, options: p.options.filter((o) => o.id !== optionId) }
          : p,
      ),
    });
  }

  function toggleDefaultChannel(channelId: string) {
    const exists = onboarding.defaultChannelIds.includes(channelId);
    onChangeOnboarding({
      ...onboarding,
      defaultChannelIds: exists
        ? onboarding.defaultChannelIds.filter((id) => id !== channelId)
        : [...onboarding.defaultChannelIds, channelId],
    });
  }

  function toggleOptionRole(promptId: string, optionId: string, roleId: string) {
    const prompt = onboarding.prompts.find((p) => p.id === promptId);
    const opt = prompt?.options.find((o) => o.id === optionId);
    if (!opt) return;
    const exists = opt.roleIds.includes(roleId);
    updateOption(promptId, optionId, {
      roleIds: exists
        ? opt.roleIds.filter((id) => id !== roleId)
        : [...opt.roleIds, roleId],
    });
  }

  function toggleOptionChannel(promptId: string, optionId: string, channelId: string) {
    const prompt = onboarding.prompts.find((p) => p.id === promptId);
    const opt = prompt?.options.find((o) => o.id === optionId);
    if (!opt) return;
    const exists = opt.channelIds.includes(channelId);
    updateOption(promptId, optionId, {
      channelIds: exists
        ? opt.channelIds.filter((id) => id !== channelId)
        : [...opt.channelIds, channelId],
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Server Onboarding
          </h1>
          <p className="text-xs text-white/55 mt-1">
            Give new and returning members a Channels &amp; Roles questionnaire to pick self-assignable roles and favorite channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {(
            [
              { id: 'community', label: 'Community Preset' },
              { id: 'gaming', label: 'Gaming Preset' },
              { id: 'creator', label: 'Creator Preset' },
            ] as { id: OnboardingPresetId; label: string }[]
          ).map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                onChangeOnboarding(
                  createOnboardingPresetConfig(preset.id, serverName, items, roles),
                )
              }
              className="h-10 sm:h-9 px-3 rounded-lg text-xs font-semibold text-white/85 bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-white/85" />
              <span>{preset.label}</span>
            </button>
          ))}
          <button
            type="button"
            disabled={onboarding.prompts.length === 0 && channels.length === 0}
            onClick={onPreviewOnboarding}
            className="h-10 sm:h-9 px-3.5 rounded-lg text-xs font-semibold text-white bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 disabled:opacity-40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Member View</span>
          </button>
        </div>
      </div>

      {/* Master Enable Toggle & Welcome Copy */}
      <div className="rounded-2xl mac-glass-subtle p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white">Enable Server Onboarding</p>
            <p className="text-xs text-white/55 mt-0.5">
              Shows the Channels &amp; Roles prompt when members join and adds a Channels &amp; Roles button to the top of the channel sidebar.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeOnboarding({
                ...onboarding,
                enabled: !onboarding.enabled,
              })
            }
            style={
              onboarding.enabled
                ? {
                    backgroundColor: hexToRgba(accentColor, 0.28),
                    borderColor: hexToRgba(accentColor, 0.6),
                  }
                : undefined
            }
            className={`h-10 sm:h-8 px-4 rounded-lg border text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              onboarding.enabled
                ? 'text-white'
                : 'bg-white/[0.06] border-white/15 text-white/60 hover:text-white'
            }`}
          >
            {onboarding.enabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.08]">
          <div className="space-y-1.5">
            <label
              htmlFor="onboarding-welcome-title"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/65"
            >
              Welcome Title
            </label>
            <input
              id="onboarding-welcome-title"
              type="text"
              maxLength={80}
              value={onboarding.welcomeTitle}
              onChange={(e) =>
                onChangeOnboarding({
                  ...onboarding,
                  welcomeTitle: e.target.value,
                })
              }
              placeholder={`Welcome to ${serverName || 'the server'}!`}
              className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="onboarding-welcome-msg"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/65"
            >
              Welcome Subtitle
            </label>
            <input
              id="onboarding-welcome-msg"
              type="text"
              maxLength={240}
              value={onboarding.welcomeMessage}
              onChange={(e) =>
                onChangeOnboarding({
                  ...onboarding,
                  welcomeMessage: e.target.value,
                })
              }
              placeholder="Pick your roles and customize your channels."
              className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
            />
          </div>
        </div>

        {/* Starter / Default Highlighted Channels */}
        <div className="space-y-2 pt-3 border-t border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
              Recommended Starter Channels
            </span>
            <span className="text-[11px] text-white/45 tabular-nums">
              {onboarding.defaultChannelIds.length} selected
            </span>
          </div>
          {channels.length === 0 ? (
            <p className="text-xs text-white/45">No text channels created yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2 sm:gap-1.5">
              {channels.map((ch) => {
                const selected = onboarding.defaultChannelIds.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => toggleDefaultChannel(ch.id)}
                    className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md border text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-white/[0.16] border-white/45 text-white'
                        : 'bg-black/35 border-white/12 text-white/60 hover:text-white hover:border-white/25'
                    }`}
                  >
                    <Hash className="w-3 h-3 opacity-75" />
                    <span>{ch.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Role Security Notice */}
      {privilegedRoleCount > 0 && (
        <div className="rounded-xl bg-amber-500/[0.08] border border-amber-400/25 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-100/90">
          <Shield className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Staff role protection active:</strong> {privilegedRoleCount} role
            {privilegedRoleCount === 1 ? '' : 's'} with moderation or admin permissions (such as Administrator, Manage Server, Kick Members, or Manage Messages) are automatically hidden from Onboarding so members cannot self-assign staff powers.
          </p>
        </div>
      )}

      {/* Prompts Builder */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-white/75">
            Onboarding Questions ({onboarding.prompts.length})
          </h2>
          <button
            type="button"
            onClick={addPrompt}
            className="mac-glass-button glass-sheen-layer h-10 sm:h-8 px-3.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Question</span>
          </button>
        </div>

        {onboarding.prompts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-white/[0.02] py-12 px-6 text-center space-y-3">
            <Sparkles className="w-7 h-7 text-white/80 mx-auto" />
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-semibold text-white">
                No onboarding questions yet
              </p>
              <p className="text-xs text-white/55">
                Add your own custom questions or load starter templates to let members pick roles and jump straight into their favorite channels.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {(
                [
                  { id: 'community', label: 'Community Template' },
                  { id: 'gaming', label: 'Gaming Template' },
                  { id: 'creator', label: 'Creator Template' },
                ] as { id: OnboardingPresetId; label: string }[]
              ).map((preset, idx) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangeOnboarding(
                      createOnboardingPresetConfig(preset.id, serverName, items, roles),
                    )
                  }
                  className={
                    idx === 0
                      ? 'mac-glass-button glass-sheen-layer px-4 py-2 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer'
                      : 'px-3.5 py-2 rounded-lg text-xs font-semibold text-white/85 bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 inline-flex items-center gap-1.5 cursor-pointer'
                  }
                >
                  <Sparkles className="w-3.5 h-3.5 text-white/85" />
                  <span>{preset.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={addPrompt}
                className="px-4 py-2 rounded-lg text-xs font-semibold text-white/85 bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Blank Question</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {onboarding.prompts.map((prompt, pIdx) => (
              <div
                key={prompt.id}
                className="rounded-2xl mac-glass-subtle p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-white/[0.08] text-[11px] font-bold text-white/80 tabular-nums">
                      Question {pIdx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updatePrompt(prompt.id, { singleSelect: !prompt.singleSelect })
                      }
                      className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        prompt.singleSelect
                          ? 'bg-white/[0.16] border-white/45 text-white'
                          : 'bg-white/[0.05] border-white/12 text-white/70 hover:text-white'
                      }`}
                    >
                      {prompt.singleSelect ? 'Single Choice' : 'Multi-Select'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePrompt(prompt.id, { required: !prompt.required })
                      }
                      className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                        prompt.required
                          ? 'bg-white/[0.16] border-white/45 text-white'
                          : 'bg-white/[0.05] border-white/12 text-white/60 hover:text-white'
                      }`}
                    >
                      {prompt.required ? 'Required' : 'Optional'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pIdx === 0}
                      onClick={() => movePrompt(pIdx, -1)}
                      title="Move up"
                      aria-label="Move question up"
                      className="w-9 h-9 sm:w-7 sm:h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 text-white/75 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={pIdx === onboarding.prompts.length - 1}
                      onClick={() => movePrompt(pIdx, 1)}
                      title="Move down"
                      aria-label="Move question down"
                      className="w-9 h-9 sm:w-7 sm:h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] disabled:opacity-30 text-white/75 flex items-center justify-center cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removePrompt(prompt.id)}
                      title="Delete question"
                      aria-label="Delete question"
                      className="w-9 h-9 sm:w-7 sm:h-7 rounded-md bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 flex items-center justify-center cursor-pointer ml-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Question Title
                    </label>
                    <input
                      type="text"
                      maxLength={90}
                      value={prompt.title}
                      onChange={(e) =>
                        updatePrompt(prompt.id, { title: e.target.value })
                      }
                      placeholder="What do you want to do here?"
                      className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Subtitle / Helper Text
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={prompt.subtitle}
                      onChange={(e) =>
                        updatePrompt(prompt.id, { subtitle: e.target.value })
                      }
                      placeholder="Select any options that fit you."
                      className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />
                  </div>
                </div>

                {/* Options inside prompt */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Answer Choices ({prompt.options.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => addOption(prompt.id)}
                      className="h-9 sm:h-7 px-3 rounded-md bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs sm:text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      <span>Add Choice</span>
                    </button>
                  </div>

                  {prompt.options.length === 0 ? (
                    <p className="text-xs text-white/45 py-2">
                      Add at least one answer choice for members to select.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {prompt.options.map((opt) => (
                        <div
                          key={opt.id}
                          className="rounded-xl bg-black/35 border border-white/10 p-3 space-y-3"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1.2fr_auto] gap-3 items-end">
                            <div className="flex items-end justify-between sm:justify-start gap-2">
                              <div className="space-y-1 shrink-0">
                                <label className="block text-[10px] font-bold uppercase tracking-wider text-white/45">
                                  Emoji
                                </label>
                                <div className="flex items-center gap-1.5">
                                  <span className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-white/[0.06] border border-white/12 flex items-center justify-center text-base">
                                    <TwemojiText text={opt.emoji || '✨'} />
                                  </span>
                                  <input
                                    type="text"
                                    maxLength={8}
                                    value={opt.emoji}
                                    onChange={(e) =>
                                      updateOption(prompt.id, opt.id, {
                                        emoji: e.target.value,
                                      })
                                    }
                                    aria-label="Option emoji"
                                    className="w-14 sm:w-12 h-11 sm:h-9 px-2 rounded-lg discord-glass-input text-center text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/40"
                                  />
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => removeOption(prompt.id, opt.id)}
                                title="Remove choice"
                                aria-label="Remove choice"
                                className="sm:hidden w-10 h-11 rounded-lg text-white/55 hover:text-rose-300 bg-white/[0.04] hover:bg-rose-500/15 flex items-center justify-center shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="min-w-0 space-y-1">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-white/45">
                                Choice Label
                              </label>
                              <input
                                type="text"
                                maxLength={60}
                                value={opt.label}
                                onChange={(e) =>
                                  updateOption(prompt.id, opt.id, {
                                    label: e.target.value,
                                  })
                                }
                                placeholder="e.g. Gamer"
                                className="w-full h-11 sm:h-9 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                              />
                            </div>

                            <div className="min-w-0 space-y-1">
                              <label className="block text-[10px] font-bold uppercase tracking-wider text-white/45">
                                Short Description
                              </label>
                              <input
                                type="text"
                                maxLength={120}
                                value={opt.description}
                                onChange={(e) =>
                                  updateOption(prompt.id, opt.id, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Optional details shown on the card"
                                className="w-full h-11 sm:h-9 px-3 sm:px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => removeOption(prompt.id, opt.id)}
                              title="Remove choice"
                              aria-label="Remove choice"
                              className="hidden sm:flex w-8 h-9 rounded-lg text-white/45 hover:text-rose-300 hover:bg-rose-500/15 items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Quick emoji strip */}
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-1">
                            {QUICK_OPTION_EMOJIS.map((em) => (
                              <button
                                key={em}
                                type="button"
                                onClick={() =>
                                  updateOption(prompt.id, opt.id, { emoji: em })
                                }
                                className={`w-8 h-8 sm:w-6 sm:h-6 rounded flex items-center justify-center text-sm sm:text-xs transition-colors cursor-pointer ${
                                  opt.emoji === em
                                    ? 'bg-white/20'
                                    : 'hover:bg-white/10 opacity-75 hover:opacity-100'
                                }`}
                              >
                                <TwemojiText text={em} />
                              </button>
                            ))}
                          </div>

                          {/* Roles & Channels granted/highlighted */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
                            <div className="space-y-1.5">
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Roles Granted ({opt.roleIds.length})
                              </span>
                              {safeRoles.length === 0 ? (
                                <p className="text-[11px] text-white/40">
                                  No non-staff roles available to assign.
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {safeRoles.map((role) => {
                                    const active = opt.roleIds.includes(role.id);
                                    const pres = buildRoleNamePresentation(role);
                                    return (
                                      <button
                                        key={role.id}
                                        type="button"
                                        onClick={() =>
                                          toggleOptionRole(prompt.id, opt.id, role.id)
                                        }
                                        className={`min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                                          active
                                            ? 'bg-white/[0.16] border-white/40'
                                            : 'bg-black/35 border-white/10 opacity-65 hover:opacity-100'
                                        }`}
                                      >
                                        <RoleIconGlyph
                                          icon={role.icon}
                                          color={role.colorStart}
                                          className="w-3 h-3"
                                        />
                                        <span className={pres.className} style={pres.style}>
                                          {role.name}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="space-y-1.5">
                              <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                                Channels Highlighted ({opt.channelIds.length})
                              </span>
                              {channels.length === 0 ? (
                                <p className="text-[11px] text-white/40">
                                  No channels in this server.
                                </p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {channels.map((ch) => {
                                    const active = opt.channelIds.includes(ch.id);
                                    return (
                                      <button
                                        key={ch.id}
                                        type="button"
                                        onClick={() =>
                                          toggleOptionChannel(prompt.id, opt.id, ch.id)
                                        }
                                        className={`min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                          active
                                            ? 'bg-white/[0.16] border-white/45 text-white'
                                            : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                                        }`}
                                      >
                                        <Hash className="w-3 h-3 opacity-75" />
                                        <span>{ch.name}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
