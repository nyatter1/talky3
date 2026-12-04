import { useEffect, useState } from 'react';
import { Keyboard, RotateCcw } from 'lucide-react';
import {
  formatKeybindCombo,
  loadUserKeybinds,
  resetUserKeybinds,
  saveUserKeybinds,
  type KeybindAction,
  type KeybindConfigItem,
} from '../lib/keybinds';

interface KeybindsSettingsTabProps {
  userId: string;
}

const MODIFIER_KEYS = new Set(['control', 'shift', 'alt', 'meta', 'capslock']);

export function KeybindsSettingsTab({ userId }: KeybindsSettingsTabProps) {
  const [items, setItems] = useState<KeybindConfigItem[]>(() =>
    loadUserKeybinds(userId),
  );
  const [recordingAction, setRecordingAction] = useState<KeybindAction | null>(
    null,
  );

  useEffect(() => {
    setItems(loadUserKeybinds(userId));
  }, [userId]);

  useEffect(() => {
    if (!recordingAction) return;
    function onKeyDown(e: KeyboardEvent) {
      e.preventDefault();
      e.stopPropagation();
      const lower = e.key.toLowerCase();
      if (lower === 'escape') {
        setRecordingAction(null);
        return;
      }
      if (lower === 'backspace' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        setItems((prev) => {
          const next = prev.map((it) =>
            it.action === recordingAction
              ? { ...it, key: '', enabled: false }
              : it,
          );
          saveUserKeybinds(userId, next);
          return next;
        });
        setRecordingAction(null);
        return;
      }
      if (MODIFIER_KEYS.has(lower)) return;

      const nextCtrl = e.ctrlKey || e.metaKey;
      const nextShift = e.shiftKey;
      const nextAlt = e.altKey;

      setItems((prev) => {
        const next = prev.map((it) =>
          it.action === recordingAction
            ? {
                ...it,
                key: lower,
                ctrl: nextCtrl,
                shift: nextShift,
                alt: nextAlt,
                enabled: true,
              }
            : it,
        );
        saveUserKeybinds(userId, next);
        return next;
      });
      setRecordingAction(null);
    }

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [recordingAction, userId]);

  function handleToggleEnabled(action: KeybindAction) {
    setItems((prev) => {
      const next = prev.map((it) =>
        it.action === action ? { ...it, enabled: !it.enabled && Boolean(it.key) } : it,
      );
      saveUserKeybinds(userId, next);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Keybinds
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Customize keyboard shortcuts for voice controls, search, and navigation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setRecordingAction(null);
            setItems(resetUserKeybinds(userId));
          }}
          className="h-10 sm:h-9 w-full sm:w-auto px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3 flex items-center gap-2.5 text-xs text-white/65">
        <Keyboard className="w-4 h-4 text-white/75 shrink-0" />
        <span>
          Click any keybind button and press a key combination (use{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-[10px] font-mono text-white">
            Backspace
          </kbd>{' '}
          to unbind or{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-black/50 border border-white/15 text-[10px] font-mono text-white">
            Esc
          </kbd>{' '}
          to cancel).
        </span>
      </div>

      <div className="space-y-3 sm:space-y-2.5">
        {items.map((item) => {
          const isRecording = recordingAction === item.action;
          return (
            <div
              key={item.action}
              className="mac-glass-subtle rounded-xl border border-white/12 p-4 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-3"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">{item.label}</p>
                <p className="text-xs text-white/50 mt-0.5">{item.description}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setRecordingAction((curr) =>
                      curr === item.action ? null : item.action,
                    )
                  }
                  className={`h-11 sm:h-9 flex-1 sm:flex-initial min-w-0 sm:min-w-[140px] px-3 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isRecording
                      ? 'bg-rose-500/20 border-rose-400/70 text-rose-200 animate-pulse'
                      : item.enabled && item.key
                        ? 'bg-black/55 hover:bg-black/75 border-white/20 text-white'
                        : 'bg-black/35 hover:bg-black/55 border-white/10 text-white/45'
                  }`}
                >
                  {isRecording ? 'Press any keys...' : formatKeybindCombo(item)}
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={item.enabled}
                  disabled={!item.key}
                  onClick={() => handleToggleEnabled(item.action)}
                  aria-label={`Toggle ${item.label} keybind`}
                  className={`w-11 h-7 sm:w-10 sm:h-6 rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-40 shrink-0 ${
                    item.enabled ? 'bg-emerald-500' : 'bg-white/15'
                  }`}
                >
                  <span
                    className={`block w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-white shadow transition-transform ${
                      item.enabled ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
