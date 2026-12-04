import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { BarChart2, Clock, Plus, Trash2, X } from 'lucide-react';
import type { MessagePoll, PollOption } from '../lib/messages';
import { TwemojiImg } from './Twemoji';

interface PollModalProps {
  channelName: string;
  maxOptions?: number;
  onCancel: () => void;
  onSubmit: (poll: MessagePoll) => Promise<void> | void;
}

const DURATION_OPTIONS: { label: string; ms: number | null }[] = [
  { label: '1 hour', ms: 60 * 60 * 1000 },
  { label: '4 hours', ms: 4 * 60 * 60 * 1000 },
  { label: '24 hours', ms: 24 * 60 * 60 * 1000 },
  { label: '3 days', ms: 3 * 24 * 60 * 60 * 1000 },
  { label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { label: 'No expiry', ms: null },
];

const QUICK_OPTION_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '🔥', '✅', '❌', '🎉'];

interface DraftOption {
  id: string;
  text: string;
  emoji: string;
}

export function PollModal({
  channelName,
  maxOptions = 8,
  onCancel,
  onSubmit,
}: PollModalProps) {
  const effectiveMaxOptions = Math.max(2, Math.min(16, maxOptions));
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<DraftOption[]>([
    { id: 'opt_1', text: '', emoji: '' },
    { id: 'opt_2', text: '', emoji: '' },
  ]);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [durationIdx, setDurationIdx] = useState(2); // 24 hours default
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submitting) {
        onCancel();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onCancel, submitting]);

  function addOption() {
    if (options.length >= effectiveMaxOptions) return;
    setOptions((prev) => [
      ...prev,
      {
        id: `opt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        text: '',
        emoji: '',
      },
    ]);
  }

  function removeOption(id: string) {
    if (options.length <= 2) return;
    setOptions((prev) => prev.filter((o) => o.id !== id));
  }

  function updateOption(id: string, patch: Partial<DraftOption>) {
    setOptions((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)));
    if (error) setError('');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const cleanQ = question.trim();
    if (!cleanQ) {
      setError('Enter a poll question.');
      return;
    }

    const cleanOptions: PollOption[] = [];
    for (const o of options) {
      const text = o.text.trim();
      if (!text) continue;
      const emoji = o.emoji.trim();
      cleanOptions.push({
        id: o.id,
        text: text.slice(0, 80),
        ...(emoji ? { emoji: emoji.slice(0, 8) } : {}),
      });
    }

    if (cleanOptions.length < 2) {
      setError('Provide at least 2 answer choices.');
      return;
    }

    const duration = DURATION_OPTIONS[durationIdx] ?? DURATION_OPTIONS[2];
    const poll: MessagePoll = {
      question: cleanQ.slice(0, 200),
      options: cleanOptions,
      allowMultiple,
      closesAt: duration.ms !== null ? Date.now() + duration.ms : null,
      closed: false,
    };

    setSubmitting(true);
    setError('');
    try {
      await onSubmit(poll);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create poll.');
      setSubmitting(false);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1 }}
      onClick={() => !submitting && onCancel()}
      className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4"
    >
      <motion.form
        onSubmit={handleSubmit}
        initial={{ opacity: 0, scale: 0.97, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.11, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/[0.1] border border-white/25 text-white flex items-center justify-center">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white leading-tight">Create a Poll</h2>
              <p className="text-[11px] text-white/50">Posting to #{channelName}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            aria-label="Close poll creator"
            className="w-8 h-8 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="poll-question-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/60"
            >
              Question
            </label>
            <input
              id="poll-question-input"
              type="text"
              maxLength={200}
              autoFocus
              value={question}
              onChange={(e) => {
                setQuestion(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ask something..."
              className="w-full h-10 rounded-xl discord-glass-input border px-3 text-[16px] sm:text-sm text-white placeholder:text-white/35"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 tabular-nums">
                Answers ({options.length}/{effectiveMaxOptions})
              </span>
              {options.length < effectiveMaxOptions && (
                <button
                  type="button"
                  onClick={addOption}
                  className="text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add choice
                </button>
              )}
            </div>

            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div key={opt.id} className="flex items-center gap-2">
                  <div className="relative shrink-0">
                    <input
                      type="text"
                      maxLength={8}
                      value={opt.emoji}
                      onChange={(e) => updateOption(opt.id, { emoji: e.target.value })}
                      placeholder={QUICK_OPTION_EMOJIS[idx] || '🙂'}
                      title="Optional emoji"
                      aria-label={`Choice ${idx + 1} emoji`}
                      className="w-11 h-10 rounded-xl discord-glass-input border text-center text-[16px] sm:text-sm text-white placeholder:text-white/25"
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={80}
                    value={opt.text}
                    onChange={(e) => updateOption(opt.id, { text: e.target.value })}
                    placeholder={`Choice ${idx + 1}`}
                    aria-label={`Choice ${idx + 1}`}
                    className="flex-1 min-w-0 h-10 rounded-xl discord-glass-input border px-3 text-[16px] sm:text-sm text-white placeholder:text-white/35"
                  />
                  {options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.id)}
                      aria-label={`Remove choice ${idx + 1}`}
                      className="w-9 h-10 rounded-xl text-white/45 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto no-scrollbar">
              <span className="text-[10px] text-white/40 shrink-0">Quick emoji:</span>
              {QUICK_OPTION_EMOJIS.map((em, i) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    const target = options[i] ?? options.find((o) => !o.emoji);
                    if (target) updateOption(target.id, { emoji: em });
                  }}
                  className="w-6 h-6 rounded-md bg-white/[0.05] hover:bg-white/[0.14] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <TwemojiImg emoji={em} className="w-3.5 h-3.5" />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <label
                htmlFor="poll-duration-select"
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/60"
              >
                <Clock className="w-3 h-3" />
                Duration
              </label>
              <select
                id="poll-duration-select"
                value={durationIdx}
                onChange={(e) => setDurationIdx(Number(e.target.value))}
                className="w-full h-9 rounded-xl discord-glass-input border px-2.5 text-xs text-white cursor-pointer"
              >
                {DURATION_OPTIONS.map((d, idx) => (
                  <option key={d.label} value={idx} className="bg-[#111111] text-white">
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                role="switch"
                aria-checked={allowMultiple}
                onClick={() => setAllowMultiple((v) => !v)}
                className={`w-full h-9 px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer ${
                  allowMultiple
                    ? 'bg-white/[0.15] border-white/40 text-white'
                    : 'bg-white/[0.04] border-white/12 text-white/75 hover:bg-white/[0.08]'
                }`}
              >
                <span>Multiple answers</span>
                <span
                  className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                    allowMultiple ? 'bg-white justify-end' : 'bg-white/20 justify-start'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full shadow ${
                      allowMultiple ? 'bg-black' : 'bg-white'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-300">{error}</p>}
        </div>

        <div className="px-5 py-3.5 border-t border-white/10 discord-glass-dock flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onCancel}
            className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white/80 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 px-4 rounded-xl bg-white hover:bg-white/90 border border-white text-xs font-bold text-black shadow-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Posting...' : 'Post Poll'}
          </button>
        </div>
      </motion.form>
    </motion.div>,
    document.body,
  );
}
