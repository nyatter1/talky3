import { useState } from 'react';
import {
  Ban,
  Clock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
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
    <div className="space-y-6">
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1
            className="text-[18px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            AutoMod &amp; Message Safety
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Configure banned words for {serverName || 'this server'}, message cooldowns, and anti-spam protection.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoMod.enabled}
          onClick={() => update({ enabled: !autoMod.enabled })}
          className="px-3.5 py-2 rounded-lg bg-black/35 border border-white/15 flex items-center gap-3 cursor-pointer hover:bg-black/50 transition-colors shrink-0"
        >
          <ShieldCheck
            className={`w-4 h-4 ${
              autoMod.enabled ? 'text-emerald-400' : 'text-white/40'
            }`}
          />
          <span className="text-xs font-semibold text-white">
            {autoMod.enabled ? 'AutoMod Enabled' : 'AutoMod Paused'}
          </span>
          <span
            className={`relative w-9 h-5 rounded-full transition-colors border ${
              autoMod.enabled
                ? 'bg-emerald-500/80 border-emerald-300/50'
                : 'bg-white/10 border-white/15'
            }`}
          >
            <span
              className={`block w-3.5 h-3.5 mt-0.5 rounded-full bg-white shadow transition-transform ${
                autoMod.enabled ? 'translate-x-4.5' : 'translate-x-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Staff Exemption Toggle */}
      <button
        type="button"
        role="switch"
        aria-checked={autoMod.exemptStaff}
        onClick={() => update({ exemptStaff: !autoMod.exemptStaff })}
        className="w-full px-4 py-3 rounded-xl bg-black/25 hover:bg-black/40 border border-white/10 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white">
            Exempt Server Owner &amp; Administrators
          </p>
          <p className="text-[11px] text-white/50 mt-0.5">
            When off, word filters, cooldowns, and anti-spam also apply to the owner and admins so you can test rules directly.
          </p>
        </div>
        <span
          className={`relative w-10 h-6 rounded-full transition-colors shrink-0 border ${
            autoMod.exemptStaff
              ? 'bg-emerald-500/80 border-emerald-300/50'
              : 'bg-white/10 border-white/15'
          }`}
        >
          <span
            className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${
              autoMod.exemptStaff ? 'translate-x-5' : 'translate-x-1'
            }`}
          />
        </span>
      </button>

      {/* 1. Banned Words (Server-Specific) */}
      <section className="rounded-xl border border-white/10 bg-black/25 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-400/25 flex items-center justify-center text-rose-300 shrink-0">
              <Ban className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Banned Words (This Server Only)
              </h2>
              <p className="text-[11px] text-white/50">
                Block or automatically censor words and phrases in {serverName || 'this server'}.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoMod.bannedWordsEnabled}
            onClick={() =>
              update({ bannedWordsEnabled: !autoMod.bannedWordsEnabled })
            }
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors border ${
              autoMod.bannedWordsEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.06] border-white/10 text-white/55'
            }`}
          >
            {autoMod.bannedWordsEnabled ? 'Active' : 'Off'}
          </button>
        </div>

        {/* Action Mode */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/[0.07]">
          <span className="text-xs font-medium text-white/70">
            When a banned word is detected
          </span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
            {(
              [
                { id: 'block', label: 'Block Message' },
                { id: 'censor', label: 'Censor with ****' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => update({ bannedWordsAction: opt.id })}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  autoMod.bannedWordsAction === opt.id
                    ? 'bg-white/[0.16] text-white'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Add Banned Word Input */}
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
            placeholder="Add banned word or phrase (comma-separated)..."
            className="flex-1 h-10 px-3 rounded-lg bg-black/45 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
          />
          <button
            type="button"
            onClick={handleAddWords}
            disabled={!wordInput.trim()}
            className="mac-glass-button glass-sheen-layer px-4 h-10 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Word</span>
          </button>
        </div>

        {/* Banned Word List */}
        {autoMod.bannedWords.length === 0 ? (
          <p className="text-xs text-white/40 py-2">
            No banned words configured for this server yet.
          </p>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-white/50">
              <span className="tabular-nums">
                {autoMod.bannedWords.length}{' '}
                {autoMod.bannedWords.length === 1 ? 'word' : 'words'} banned
              </span>
              <button
                type="button"
                onClick={() => update({ bannedWords: [] })}
                className="inline-flex items-center gap-1 text-rose-300/80 hover:text-rose-200 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear All</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
              {autoMod.bannedWords.map((word) => (
                <span
                  key={word}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-500/12 border border-rose-400/25 text-xs text-rose-100"
                >
                  <span>{word}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveWord(word)}
                    aria-label={`Remove ${word}`}
                    className="text-rose-200/70 hover:text-white cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. Cooldown Per Message (Slowmode) */}
      <section className="rounded-xl border border-white/10 bg-black/25 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-300 shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Message Cooldown (Slowmode)
              </h2>
              <p className="text-[11px] text-white/50">
                Require members to wait between messages across this server.
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-white/80 tabular-nums">
            {autoMod.cooldownSeconds === 0
              ? 'Off'
              : `${autoMod.cooldownSeconds}s per message`}
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {COOLDOWN_PRESETS.map((preset) => {
            const active = autoMod.cooldownSeconds === preset.seconds;
            return (
              <button
                key={preset.seconds}
                type="button"
                onClick={() => update({ cooldownSeconds: preset.seconds })}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-white/[0.16] border-white/40 text-white'
                    : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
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
      </section>

      {/* 3. Auto Spam Protection */}
      <section className="rounded-xl border border-white/10 bg-black/25 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-400/25 flex items-center justify-center text-amber-300 shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                Auto Spam Protection
              </h2>
              <p className="text-[11px] text-white/50">
                Automatically detect rapid message bursts or repeated spam and temporarily time out the sender.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoMod.antiSpamEnabled}
            onClick={() => update({ antiSpamEnabled: !autoMod.antiSpamEnabled })}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors border ${
              autoMod.antiSpamEnabled
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.06] border-white/10 text-white/55'
            }`}
          >
            {autoMod.antiSpamEnabled ? 'Active' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/[0.07]">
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
            label="Within Window"
            value={autoMod.antiSpamWindowSeconds}
            min={2}
            max={30}
            step={1}
            unit="s"
            onChange={(val) => update({ antiSpamWindowSeconds: val })}
          />
          <CustomSlider
            label="Timeout Duration"
            value={autoMod.antiSpamTimeoutSeconds}
            min={5}
            max={120}
            step={5}
            unit="s"
            onChange={(val) => update({ antiSpamTimeoutSeconds: val })}
          />
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={autoMod.blockDuplicateMessages}
          onClick={() =>
            update({ blockDuplicateMessages: !autoMod.blockDuplicateMessages })
          }
          className="w-full px-3.5 py-3 rounded-lg bg-black/30 hover:bg-black/45 border border-white/10 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">
              Block Duplicate Message Spam
            </p>
            <p className="text-[11px] text-white/50 mt-0.5">
              Prevent sending the exact same message repeatedly within 30 seconds.
            </p>
          </div>
          <span
            className={`relative w-10 h-6 rounded-full transition-colors shrink-0 border ${
              autoMod.blockDuplicateMessages
                ? 'bg-emerald-500/80 border-emerald-300/50'
                : 'bg-white/10 border-white/15'
            }`}
          >
            <span
              className={`block w-4 h-4 mt-0.5 rounded-full bg-white shadow transition-transform ${
                autoMod.blockDuplicateMessages ? 'translate-x-5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        <p className="text-[11px] text-white/45 leading-relaxed">
          Current rule: sending more than {autoMod.antiSpamMaxMessages} messages within{' '}
          {autoMod.antiSpamWindowSeconds}s triggers a {autoMod.antiSpamTimeoutSeconds}s cooldown.
        </p>
      </section>
    </div>
  );
}
