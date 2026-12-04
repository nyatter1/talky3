import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Play, RotateCcw, Shuffle, Square, Timer } from 'lucide-react';
import {
  STOP_TIMER_EXACT_STARS,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

type TimerPhase = 'IDLE' | 'RUNNING' | 'STOPPED';

interface StopTimerGameProps {
  bestScore: number;
  exactHits: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

interface TargetPreset {
  id: string;
  label: string;
  targetMs: number;
}

const TARGET_PRESETS: TargetPreset[] = [
  { id: '10s', label: '10.00s', targetMs: 10_000 },
  { id: '5s', label: '5.00s', targetMs: 5_000 },
  { id: '777', label: '7.77s', targetMs: 7_770 },
  { id: 'pi', label: '3.14s', targetMs: 3_140 },
  { id: '1s', label: '1.00s', targetMs: 1_000 },
  { id: '15s', label: '15.00s', targetMs: 15_000 },
];

interface AttemptRecord {
  id: string;
  targetMs: number;
  stoppedMs: number;
  diffMs: number;
  signedDiffMs: number;
  blindMode: boolean;
  tier: string;
}

function makeRunId(): string {
  return `st_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatSeconds(ms: number): string {
  const clamped = Math.max(0, ms);
  const whole = Math.floor(clamped / 1000);
  const centis = Math.floor((clamped % 1000) / 10);
  return `${String(whole).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function formatSignedDelta(signedMs: number): string {
  const sign = signedMs >= 0 ? '+' : '-';
  const absSec = Math.abs(signedMs) / 1000;
  return `${sign}${absSec.toFixed(3)}s`;
}

function getAccuracyTier(diffMs: number): {
  label: string;
  tone: string;
  badgeBg: string;
} {
  if (diffMs <= 9) {
    return {
      label: 'EXACT HIT!',
      tone: 'text-emerald-300',
      badgeBg: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
    };
  }
  if (diffMs <= 25) {
    return {
      label: 'GODLIKE',
      tone: 'text-amber-300',
      badgeBg: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
    };
  }
  if (diffMs <= 55) {
    return {
      label: 'INSANE',
      tone: 'text-sky-300',
      badgeBg: 'bg-sky-500/20 border-sky-400/50 text-sky-200',
    };
  }
  if (diffMs <= 110) {
    return {
      label: 'GREAT',
      tone: 'text-violet-300',
      badgeBg: 'bg-violet-500/20 border-violet-400/45 text-violet-200',
    };
  }
  if (diffMs <= 250) {
    return {
      label: 'CLOSE',
      tone: 'text-white',
      badgeBg: 'bg-white/10 border-white/25 text-white',
    };
  }
  if (diffMs <= 500) {
    return {
      label: 'NOT BAD',
      tone: 'text-white/75',
      badgeBg: 'bg-white/5 border-white/15 text-white/75',
    };
  }
  return {
    label: 'MISS',
    tone: 'text-rose-300',
    badgeBg: 'bg-rose-500/15 border-rose-400/35 text-rose-200',
  };
}

export function StopTimerGame({
  bestScore,
  exactHits,
  muted,
  onRunComplete,
}: StopTimerGameProps) {
  const [phase, setPhase] = useState<TimerPhase>('IDLE');
  const [presetId, setPresetId] = useState<string>('10s');
  const [targetMs, setTargetMs] = useState<number>(10_000);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [blindMode, setBlindMode] = useState<boolean>(false);
  const [lastAttempt, setLastAttempt] = useState<AttemptRecord | null>(null);
  const [history, setHistory] = useState<AttemptRecord[]>([]);
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const phaseRef = useRef<TimerPhase>('IDLE');
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const targetMsRef = useRef<number>(targetMs);
  const blindModeRef = useRef<boolean>(blindMode);
  const mutedRef = useRef<boolean>(muted);
  const audioCtxRef = useRef<AudioContext | null>(null);

  phaseRef.current = phase;
  targetMsRef.current = targetMs;
  blindModeRef.current = blindMode;
  mutedRef.current = muted;

  const playTone = useCallback((freq: number, dur = 0.08, type: OscillatorType = 'triangle') => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.06, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Ignore audio errors
    }
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const tick = useCallback(() => {
    if (phaseRef.current !== 'RUNNING') return;
    const now = performance.now();
    const nextElapsed = Math.max(0, now - startTimeRef.current);
    setElapsedMs(nextElapsed);

    // Auto-stop if player walks away past 60s
    if (nextElapsed >= 60_000) {
      phaseRef.current = 'STOPPED';
      setPhase('STOPPED');
      return;
    }
    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  const startTimer = useCallback(() => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    startTimeRef.current = performance.now();
    setElapsedMs(0);
    setLastResult(null);
    setLastAttempt(null);
    phaseRef.current = 'RUNNING';
    setPhase('RUNNING');
    playTone(540, 0.06);
    rafRef.current = window.requestAnimationFrame(tick);
  }, [playTone, tick]);

  const stopTimer = useCallback(() => {
    if (phaseRef.current !== 'RUNNING') return;
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);

    const stoppedMs = Math.max(0, performance.now() - startTimeRef.current);
    phaseRef.current = 'STOPPED';
    setPhase('STOPPED');
    setElapsedMs(stoppedMs);

    const target = targetMsRef.current;
    // Compare centisecond precision as well as ms precision so hitting 10.00 on screen feels awesome
    const signedDiffMs = Math.round(stoppedMs - target);
    const diffMs = Math.abs(signedDiffMs);
    const accuracyScore = Math.max(0, 1000 - diffMs);
    const tier = getAccuracyTier(diffMs);

    if (diffMs <= 9) {
      playTone(880, 0.14);
      setTimeout(() => playTone(1174, 0.18), 90);
    } else if (diffMs <= 55) {
      playTone(720, 0.12);
    } else if (diffMs <= 250) {
      playTone(460, 0.08);
    } else {
      playTone(200, 0.14, 'sawtooth');
    }

    const attempt: AttemptRecord = {
      id: makeRunId(),
      targetMs: target,
      stoppedMs,
      diffMs,
      signedDiffMs,
      blindMode: blindModeRef.current,
      tier: tier.label,
    };
    setLastAttempt(attempt);
    setHistory((prev) => [attempt, ...prev].slice(0, 6));

    setSavingReward(true);
    void onRunComplete(accuracyScore, attempt.id, {
      diffMs,
      blindMode: blindModeRef.current,
    })
      .then((res) => {
        if (res) setLastResult(res);
      })
      .finally(() => {
        setSavingReward(false);
      });
  }, [onRunComplete, playTone]);

  const handleMainAction = useCallback(() => {
    if (phaseRef.current === 'RUNNING') {
      stopTimer();
    } else {
      startTimer();
    }
  }, [startTimer, stopTimer]);

  const selectPreset = useCallback((preset: TargetPreset) => {
    if (phaseRef.current === 'RUNNING') return;
    setPresetId(preset.id);
    setTargetMs(preset.targetMs);
    setElapsedMs(0);
    setLastAttempt(null);
    setLastResult(null);
    phaseRef.current = 'IDLE';
    setPhase('IDLE');
  }, []);

  const pickRandomTarget = useCallback(() => {
    if (phaseRef.current === 'RUNNING') return;
    const randomCentis = 300 + Math.floor(Math.random() * 900); // 3.00s - 11.99s
    setPresetId('random');
    setTargetMs(randomCentis * 10);
    setElapsedMs(0);
    setLastAttempt(null);
    setLastResult(null);
    phaseRef.current = 'IDLE';
    setPhase('IDLE');
  }, []);

  const resetTimer = useCallback(() => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    phaseRef.current = 'IDLE';
    setPhase('IDLE');
    setElapsedMs(0);
    setLastAttempt(null);
    setLastResult(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleMainAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMainAction]);

  const isHiddenByBlind =
    blindMode && phase === 'RUNNING' && elapsedMs >= targetMs * 0.35;

  const effectiveBestScore = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
  );
  const bestDiffLabel =
    effectiveBestScore > 0 ? `±${((1000 - effectiveBestScore) / 1000).toFixed(3)}s` : '—';
  const tierInfo = lastAttempt ? getAccuracyTier(lastAttempt.diffMs) : null;

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Top Stats Bar */}
      <div className="w-full max-w-[540px] flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Target{' '}
            <strong className="text-white font-semibold">
              {formatSeconds(targetMs)}s
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best Offset{' '}
            <strong className="text-amber-200 font-semibold">
              {bestDiffLabel}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Exact Hits{' '}
            <strong className="text-emerald-300 font-semibold">
              {exactHits + (lastAttempt && lastAttempt.diffMs <= 9 ? 1 : 0)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          disabled={phase === 'RUNNING'}
          onClick={() => setBlindMode((prev) => !prev)}
          className={`h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            blindMode
              ? 'bg-violet-500/20 border-violet-400/45 text-violet-200'
              : 'bg-white/[0.05] border-white/10 text-white/75 hover:text-white hover:bg-white/[0.1]'
          } ${phase === 'RUNNING' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          {blindMode ? (
            <EyeOff className="w-3.5 h-3.5" />
          ) : (
            <Eye className="w-3.5 h-3.5" />
          )}
          <span>Blind Mode {blindMode ? 'On (1.5× ⭐)' : 'Off'}</span>
        </button>
      </div>

      {/* Target Presets */}
      <div className="w-full max-w-[540px] flex flex-wrap items-center justify-center gap-1.5">
        {TARGET_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            disabled={phase === 'RUNNING'}
            onClick={() => selectPreset(preset)}
            className={`h-8 px-3 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
              presetId === preset.id
                ? 'bg-white text-black border-white'
                : 'bg-white/[0.04] text-white/75 border-white/10 hover:bg-white/[0.09] hover:text-white'
            } ${phase === 'RUNNING' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          disabled={phase === 'RUNNING'}
          onClick={pickRandomTarget}
          className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
            presetId === 'random'
              ? 'bg-amber-400 text-black border-amber-300'
              : 'bg-white/[0.04] text-white/75 border-white/10 hover:bg-white/[0.09] hover:text-white'
          } ${phase === 'RUNNING' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <Shuffle className="w-3.5 h-3.5" />
          <span>Random</span>
        </button>
      </div>

      {/* Main Stopwatch Stage */}
      <div className="w-full max-w-[540px] rounded-3xl border border-white/15 bg-gradient-to-b from-white/[0.05] to-black/70 p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 text-[11px] font-medium text-white/70">
          <Timer className="w-3.5 h-3.5 text-amber-300" />
          <span>
            Stop exactly at{' '}
            <strong className="text-white tabular-nums">
              {formatSeconds(targetMs)}s
            </strong>{' '}
            to win +{STOP_TIMER_EXACT_STARS} ⭐
          </span>
        </div>

        {/* Digital Readout */}
        <div className="py-2">
          <div
            className={`text-5xl sm:text-7xl font-extrabold tracking-tight tabular-nums font-mono transition-colors ${
              lastAttempt
                ? tierInfo?.tone ?? 'text-white'
                : isHiddenByBlind
                  ? 'text-violet-300/60'
                  : 'text-white'
            }`}
          >
            {isHiddenByBlind ? '??.??' : formatSeconds(elapsedMs)}
            <span className="text-2xl sm:text-3xl text-white/45 ml-1">s</span>
          </div>
          {isHiddenByBlind && (
            <p className="text-xs text-violet-300/80 mt-2 animate-pulse">
              Blind mode active — count in your head!
            </p>
          )}
        </div>

        {/* Result Banner */}
        {phase === 'STOPPED' && lastAttempt && tierInfo && (
          <div className="w-full rounded-2xl border border-white/12 bg-black/50 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <span
                className={`px-2.5 py-0.5 rounded-full border text-xs font-extrabold tracking-wide ${tierInfo.badgeBg}`}
              >
                {tierInfo.label}
              </span>
              <span className="text-sm font-semibold text-white tabular-nums">
                Offset: {formatSignedDelta(lastAttempt.signedDiffMs)} (
                {lastAttempt.diffMs}ms)
              </span>
            </div>

            <div className="flex items-center justify-center gap-2 text-xs">
              <img
                src="/stars.png"
                alt=""
                className="w-4 h-4 object-contain shrink-0"
              />
              {savingReward ? (
                <span className="text-amber-100/80">Crediting Stars...</span>
              ) : lastResult && lastResult.starsEarned > 0 ? (
                <span className="text-amber-200 font-semibold tabular-nums">
                  +{lastResult.starsEarned.toLocaleString()} Stars earned
                  {lastResult.newBestBonus > 0
                    ? ` (incl. +${lastResult.newBestBonus} PB bonus)`
                    : ''}
                </span>
              ) : (
                <span className="text-white/60">
                  Stop within ±0.500s of {formatSeconds(targetMs)}s to earn Stars
                </span>
              )}
            </div>
          </div>
        )}

        {/* Primary Arcade Stop/Start Button */}
        <div className="w-full flex items-center gap-3">
          <button
            type="button"
            onClick={handleMainAction}
            className={`flex-1 h-14 rounded-2xl font-extrabold text-base tracking-wide inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer shadow-xl active:scale-[0.98] ${
              phase === 'RUNNING'
                ? 'bg-gradient-to-b from-rose-500 to-rose-600 text-white border border-rose-300/50 hover:brightness-110'
                : 'bg-gradient-to-b from-emerald-400 to-emerald-500 text-black border border-emerald-200 hover:brightness-105'
            }`}
          >
            {phase === 'RUNNING' ? (
              <>
                <Square className="w-5 h-5 fill-current" />
                <span>STOP TIMER</span>
              </>
            ) : (
              <>
                <Play className="w-5 h-5 fill-current" />
                <span>{phase === 'STOPPED' ? 'TRY AGAIN' : 'START TIMER'}</span>
              </>
            )}
          </button>

          {phase === 'STOPPED' && (
            <button
              type="button"
              onClick={resetTimer}
              title="Reset"
              className="h-14 px-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-white/80 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Recent Stops Strip */}
      {history.length > 0 && (
        <div className="w-full max-w-[540px] space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45 px-1">
            Recent Stops
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 flex items-center justify-between text-xs tabular-nums"
              >
                <div>
                  <div className="font-bold text-white">
                    {formatSeconds(item.stoppedMs)}s
                  </div>
                  <div className="text-[10px] text-white/50">
                    Goal {formatSeconds(item.targetMs)}s
                    {item.blindMode ? ' · Blind' : ''}
                  </div>
                </div>
                <span
                  className={`font-semibold ${
                    item.diffMs <= 9
                      ? 'text-emerald-300'
                      : item.diffMs <= 55
                        ? 'text-amber-200'
                        : 'text-white/60'
                  }`}
                >
                  {formatSignedDelta(item.signedDiffMs)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-white/50 text-center">
        Press Space or Enter to start and stop · Hit within ±9ms for +{STOP_TIMER_EXACT_STARS} ⭐
      </p>
    </div>
  );
}
