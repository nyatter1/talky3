import { useState } from 'react';
import { X } from 'lucide-react';
import type { ServerAutoModConfig } from '../lib/serverStyles';
import { CustomSlider } from './CustomControls';

interface AutoModSettingsTabProps {
  serverName: string;
  autoMod: ServerAutoModConfig;
  onChangeAutoMod: (next: ServerAutoModConfig) => void;
}

const COOLDOWN_PRESETS = [
  { seconds: 0, label: 'Off' },
  { seconds: 3, label: '3s' },
  { seconds: 5, label: '5s' },
  { seconds: 10, label: '10s' },
  { seconds: 15, label: '15s' },
  { seconds: 30, label: '30s' },
  { seconds: 60, label: '1m' },
  { seconds: 120, label: '2m' },
];

function SettingSwitch({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative w-11 h-7 sm:w-10 sm:h-6 rounded-full transition-colors shrink-0 border cursor-pointer ${
        checked
          ? 'bg-white border-white'
          : 'bg-white/[0.08] border-white/15'
      }`}
    >
      <span
        className={`block w-5 h-5 sm:w-4 sm:h-4 mt-0.5 rounded-full shadow transition-transform ${
          checked ? 'translate-x-5 bg-black' : 'translate-x-1 bg-white/80'
        }`}
      />
    </button>
  );
}

export function AutoModSettingsTab({
  serverName,
  autoMod,
  onChangeAutoMod,
}: AutoModSettingsTabProps) {
  const [wordInput, setWordInput] = useState('');

  function update(patch: Partial<ServerAutoModConfig>) {
    onChangeAutoMod({
      ...autoMod,
      ...patch,
    });
  }

  function handleAddWords() {
    const rawParts = wordInput
      .split(',')
      .map((w) => w.trim().toLowerCase())
      .filter((w) => w.length > 0);
    if (rawParts.length === 0) return;

    const merged = Array.from(new Set([...autoMod.bannedWords, ...rawParts])).slice(
      0,
      200,
    );
    update({
      bannedWords: merged,
      bannedWordsEnabled: true,
    });
    setWordInput('');
  }

  function handleRemoveWord(word: string) {
    update({
      bannedWords: autoMod.bannedWords.filter((w) => w !== word),
    });
  }

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AutoMod
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Word filtering, slowmode, and spam limits for {serverName || 'this server'}.
          </p>
        </div>

        <div className="flex items-center gap-3 pt-0.5">
          <span className="text-xs font-medium text-white/70">
            {autoMod.enabled ? 'Enabled' : 'Paused'}
          </span>
          <SettingSwitch
            checked={autoMod.enabled}
            onToggle={() => update({ enabled: !autoMod.enabled })}
            label="Enable AutoMod"
          />
        </div>
      </div>

      {/* Staff Exemption */}
      <div className="border-t border-white/10 pt-5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-white">
            Exempt owner and administrators
          </p>
          <p className="text-xs text-white/50 mt-0.5">
            Turn this off if you want to test filters and cooldowns on your own messages.
          </p>
        </div>
        <SettingSwitch
          checked={autoMod.exemptStaff}
          onToggle={() => update({ exemptStaff: !autoMod.exemptStaff })}
          label="Exempt owner and administrators"
        />
      </div>

      {/* Banned Words */}
      <div className="border-t border-white/10 pt-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Banned Words</h2>
            <p className="text-xs text-white/50 mt-0.5">
              Words or phrases blocked only inside {serverName || 'this server'}.
            </p>
          </div>
          <SettingSwitch
            checked={autoMod.bannedWordsEnabled}
            onToggle={() =>
              update({ bannedWordsEnabled: !autoMod.bannedWordsEnabled })
            }
            label="Enable banned words filter"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-white/65">When detected</span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/35 border border-white/12 w-full sm:w-auto">
            {(
              [
                { id: 'block', label: 'Block message' },
                { id: 'censor', label: 'Censor with ****' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ bannedWordsAction: opt.id })}
                className={`flex-1 sm:flex-initial min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  autoMod.bannedWordsAction === opt.id
                    ? 'bg-white/[0.15] text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={wordInput}
            onChange={(e) => setWordInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddWords();
              }
            }}
            placeholder="Add word or phrase (comma-separated)..."
            className="flex-1 min-w-0 h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
          />
          <button
            type="button"
            onClick={handleAddWords}
            disabled={!wordInput.trim()}
            className="mac-glass-button glass-sheen-layer px-4 h-11 sm:h-10 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Add
          </button>
        </div>

        {autoMod.bannedWords.length === 0 ? (
          <p className="text-xs text-white/40">No banned words added yet.</p>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-white/50">
              <span className="tabular-nums">
                {autoMod.bannedWords.length}{' '}
                {autoMod.bannedWords.length === 1 ? 'word' : 'words'}
              </span>
              <button
                type="button"
                onClick={() => update({ bannedWords: [] })}
                className="text-white/55 hover:text-white transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
              {autoMod.bannedWords.map((word) => (
                <span
                  key={word}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 sm:py-1 rounded bg-white/[0.07] border border-white/12 text-xs text-white/90"
                >
                  <span>{word}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveWord(word)}
                    aria-label={`Remove ${word}`}
                    className="w-6 h-6 sm:w-4 sm:h-4 rounded flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Message Cooldown */}
      <div className="border-t border-white/10 pt-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Message Cooldown</h2>
            <p className="text-xs text-white/50 mt-0.5">
              Minimum wait time between messages per user.
            </p>
          </div>
          <span className="text-xs font-medium text-white/75 tabular-nums">
            {autoMod.cooldownSeconds === 0
              ? 'Off'
              : `${autoMod.cooldownSeconds}s`}
          </span>
        </div>

        <div className="flex flex-wrap gap-2 sm:gap-1.5">
          {COOLDOWN_PRESETS.map((preset) => {
            const active = autoMod.cooldownSeconds === preset.seconds;
            return (
              <button
                key={preset.seconds}
                type="button"
                onClick={() => update({ cooldownSeconds: preset.seconds })}
                className={`min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white/[0.15] border-white/40 text-white'
                    : 'bg-black/30 border-white/12 text-white/60 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <CustomSlider
          label="Custom Cooldown"
          value={autoMod.cooldownSeconds}
          min={0}
          max={120}
          step={1}
          unit="s"
          displayValue={
            autoMod.cooldownSeconds === 0 ? 'Off' : `${autoMod.cooldownSeconds}s`
          }
          onChange={(val) => update({ cooldownSeconds: val })}
        />
      </div>

      {/* Auto Spam */}
      <div className="border-t border-white/10 pt-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Auto Spam</h2>
            <p className="text-xs text-white/50 mt-0.5">
              Temporarily restrict members who send too many messages too quickly.
            </p>
          </div>
          <SettingSwitch
            checked={autoMod.antiSpamEnabled}
            onToggle={() =>
              update({ antiSpamEnabled: !autoMod.antiSpamEnabled })
            }
            label="Enable auto spam protection"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <CustomSlider
            label="Max Messages"
            value={autoMod.antiSpamMaxMessages}
            min={2}
            max={15}
            step={1}
            unit=" msgs"
            onChange={(val) => update({ antiSpamMaxMessages: val })}
          />
          <CustomSlider
            label="Within"
            value={autoMod.antiSpamWindowSeconds}
            min={2}
            max={30}
            step={1}
            unit="s"
            onChange={(val) => update({ antiSpamWindowSeconds: val })}
          />
          <CustomSlider
            label="Timeout"
            value={autoMod.antiSpamTimeoutSeconds}
            min={5}
            max={120}
            step={5}
            unit="s"
            onChange={(val) => update({ antiSpamTimeoutSeconds: val })}
          />
        </div>

        <div className="flex items-center justify-between gap-4 pt-1">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white">
              Block duplicate messages
            </p>
            <p className="text-xs text-white/50 mt-0.5">
              Stop identical messages sent back-to-back within 30 seconds.
            </p>
          </div>
          <SettingSwitch
            checked={autoMod.blockDuplicateMessages}
            onToggle={() =>
              update({
                blockDuplicateMessages: !autoMod.blockDuplicateMessages,
              })
            }
            label="Block duplicate messages"
          />
        </div>
      </div>
    </div>
  );
}
