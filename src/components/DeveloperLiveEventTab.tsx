import { useMemo, useState } from 'react';
import {
  CalendarClock,
  Clock,
  Film,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  devResetLiveEventDefault,
  devSetLiveEventDurationSeconds,
  devSetLiveEventTargetAtMs,
  devTriggerLiveEventNow,
  devTriggerLiveEventPreShow,
  formatCountdownClock,
  formatCountdownWords,
  isLiveEventDeveloper,
  useLiveEventState,
} from '../lib/liveEvent';
import type { UserProfile } from '../lib/storage';

interface DeveloperLiveEventTabProps {
  user: UserProfile;
  onCloseSettings?: () => void;
}

function toLocalDateTimeInputValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export function DeveloperLiveEventTab({
  user,
  onCloseSettings,
}: DeveloperLiveEventTabProps) {
  const isDev = isLiveEventDeveloper(user);
  const liveState = useLiveEventState();

  const [hoursInput, setHoursInput] = useState('0');
  const [minutesInput, setMinutesInput] = useState('10');
  const [secondsInput, setSecondsInput] = useState('0');
  const [dateTimeInput, setDateTimeInput] = useState(() =>
    toLocalDateTimeInputValue(Date.now() + 10 * 60 * 1000),
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const customTotalSeconds = useMemo(() => {
    const h = Math.max(0, Math.floor(Number(hoursInput) || 0));
    const m = Math.max(0, Math.floor(Number(minutesInput) || 0));
    const s = Math.max(0, Math.floor(Number(secondsInput) || 0));
    return h * 3600 + m * 60 + s;
  }, [hoursInput, minutesInput, secondsInput]);

  if (!isDev) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center space-y-2">
        <Clock className="w-7 h-7 text-white/35 mx-auto" />
        <h2
          className="text-base font-bold text-white"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Developer Restricted
        </h2>
        <p className="text-xs text-white/55 max-w-md mx-auto">
          Only <span className="text-white font-semibold">developer@gmail.com</span>{' '}
          can adjust the global Live Event countdown time.
        </p>
      </div>
    );
  }

  async function runAction(
    actionKey: string,
    fn: () => Promise<{ ok: boolean; error?: string }>,
    successText: string,
    closeAfter = false,
  ) {
    if (busyAction) return;
    setBusyAction(actionKey);
    setStatusMessage(null);
    const res = await fn();
    setBusyAction(null);
    if (!res.ok) {
      setStatusMessage({
        ok: false,
        text: res.error || 'Could not update the global Live Event.',
      });
      return;
    }
    setStatusMessage({ ok: true, text: successText });
    if (closeAfter && onCloseSettings) {
      onCloseSettings();
    }
  }

  const targetFormatted = liveState.config
    ? new Date(liveState.config.targetAtMs).toLocaleString()
    : 'Syncing...';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-white/85" />
            <h1
              className="text-[20px] font-bold tracking-tight text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Global Live Event
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/10 border border-white/20 text-white/85">
              Developer Only
            </span>
          </div>
          <p className="text-xs text-white/55 mt-1 max-w-xl">
            Controls the global synced bottom-right countdown visible to everyone across Talky v3, plus the Cinema Rating pre-show and 4-minute multi-character Live Event storyline.
          </p>
        </div>

        <div className="rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-right shrink-0">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-white/45">
            {liveState.phase === 'live'
              ? 'Event Playing Live'
              : liveState.phase === 'preshow'
                ? 'Cinema Pre-Show Active'
                : liveState.phase === 'completed'
                  ? 'Event Completed'
                  : 'Global Countdown'}
          </div>
          <div
            className="text-xl font-black tracking-wider text-white tabular-nums"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {liveState.phase === 'live'
              ? `${Math.floor(liveState.elapsedSinceZeroSec)}s / ${
                  liveState.config?.eventDurationSec ?? 255
                }s`
              : formatCountdownClock(liveState.remainingMs)}
          </div>
          <div className="text-[11px] text-white/45 mt-0.5">
            Target: {targetFormatted}
          </div>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
            statusMessage.ok
              ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/10 text-rose-200'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Instant Event Triggers */}
      <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Play className="w-4 h-4 text-white/80" />
          <h2 className="text-sm font-semibold text-white">
            Live Show Triggers &amp; Quick Presets
          </h2>
        </div>
        <p className="text-xs text-white/55">
          Test or launch the event globally right now for all connected users. Pre-Show opens the Cinema All-Ages rating card 35 seconds before the server screen cracks.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction(
                'preshow',
                () => devTriggerLiveEventPreShow(user, 35),
                'Pre-Show Cinema started (35s until server crack).',
                true,
              )
            }
            className="h-10 px-3.5 rounded-xl bg-white/[0.09] hover:bg-white/[0.16] border border-white/20 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Film className="w-3.5 h-3.5" />
            <span>Start Cinema Pre-Show (35s)</span>
          </button>

          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction(
                'now',
                () => devTriggerLiveEventNow(user),
                'Live Event started immediately for everyone!',
                true,
              )
            }
            className="h-10 px-3.5 rounded-xl bg-white text-black hover:bg-white/90 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Trigger Event Now (00:00)</span>
          </button>

          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction(
                'reset',
                () => devResetLiveEventDefault(user),
                'Global countdown reset to 10 minutes for everyone.',
              )
            }
            className="h-10 px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/12 text-xs font-medium text-white/85 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to 10m</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
          <span className="text-[11px] font-medium text-white/45 mr-1">
            Quick Timers:
          </span>
          {[
            { label: '15 sec', sec: 15 },
            { label: '1 min', sec: 60 },
            { label: '5 min', sec: 5 * 60 },
            { label: '10 min', sec: 10 * 60 },
            { label: '15 min', sec: 15 * 60 },
            { label: '30 min', sec: 30 * 60 },
            { label: '1 hr 10 min', sec: 70 * 60 },
            { label: '2 hours', sec: 2 * 3600 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() =>
                runAction(
                  `preset:${preset.sec}`,
                  () => devSetLiveEventDurationSeconds(user, preset.sec),
                  `Global countdown set to ${preset.label}.`,
                )
              }
              className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 transition-colors cursor-pointer disabled:opacity-50"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </section>

      {/* Custom Countdown Duration */}
      <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-white/80" />
          <h2 className="text-sm font-semibold text-white">
            Set Custom Countdown Time
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-md">
          <div className="space-y-1.5">
            <label
              htmlFor="live-evt-hours"
              className="block text-[11px] font-medium text-white/60"
            >
              Hours
            </label>
            <input
              id="live-evt-hours"
              type="number"
              min={0}
              max={720}
              value={hoursInput}
              onChange={(e) => setHoursInput(e.target.value)}
              className="w-full h-10 px-3 rounded-lg discord-glass-input text-sm text-white tabular-nums focus:outline-none focus:border-white/45"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="live-evt-mins"
              className="block text-[11px] font-medium text-white/60"
            >
              Minutes
            </label>
            <input
              id="live-evt-mins"
              type="number"
              min={0}
              max={59}
              value={minutesInput}
              onChange={(e) => setMinutesInput(e.target.value)}
              className="w-full h-10 px-3 rounded-lg discord-glass-input text-sm text-white tabular-nums focus:outline-none focus:border-white/45"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="live-evt-secs"
              className="block text-[11px] font-medium text-white/60"
            >
              Seconds
            </label>
            <input
              id="live-evt-secs"
              type="number"
              min={0}
              max={59}
              value={secondsInput}
              onChange={(e) => setSecondsInput(e.target.value)}
              className="w-full h-10 px-3 rounded-lg discord-glass-input text-sm text-white tabular-nums focus:outline-none focus:border-white/45"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-white/55">
            New duration:{' '}
            <strong className="text-white">
              {formatCountdownWords(customTotalSeconds * 1000)}
            </strong>
          </span>

          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() =>
              runAction(
                'custom-duration',
                () => devSetLiveEventDurationSeconds(user, customTotalSeconds),
                `Countdown updated globally to ${formatCountdownWords(
                  customTotalSeconds * 1000,
                )}.`,
              )
            }
            className="h-9 px-4 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            Apply Custom Timer
          </button>
        </div>
      </section>

      {/* Exact Date & Time Scheduler */}
      <section className="mac-glass-subtle rounded-2xl border border-white/12 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-white/80" />
          <h2 className="text-sm font-semibold text-white">
            Schedule Exact Date &amp; Time
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="datetime-local"
            value={dateTimeInput}
            onChange={(e) => setDateTimeInput(e.target.value)}
            className="h-10 px-3 rounded-lg discord-glass-input text-sm text-white focus:outline-none focus:border-white/45 flex-1 max-w-xs"
          />
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => {
              const parsed = new Date(dateTimeInput).getTime();
              void runAction(
                'schedule-date',
                () => devSetLiveEventTargetAtMs(user, parsed),
                `Scheduled global Live Event for ${new Date(parsed).toLocaleString()}.`,
              );
            }}
            className="h-10 px-4 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            Set Scheduled Timestamp
          </button>
        </div>
      </section>
    </div>
  );
}
