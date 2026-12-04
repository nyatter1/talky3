import { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, RotateCcw } from 'lucide-react';
import {
  WORDLE_WIN_BASE_STARS,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

type TileEval = 'empty' | 'typing' | 'correct' | 'present' | 'absent';
type RoundStatus = 'PLAYING' | 'WON' | 'LOST';

interface WordleGameProps {
  bestStreak: number;
  totalWins: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

const WORDS_5 = [
  'APPLE', 'BRAIN', 'CRANE', 'DRIVE', 'EAGLE', 'FLAME', 'GRAPE', 'HEART',
  'INDEX', 'JUICE', 'KNIFE', 'LEMON', 'MAGIC', 'NIGHT', 'OCEAN', 'PIANO',
  'QUEST', 'RIVER', 'SOLAR', 'TIGER', 'UNITY', 'VIVID', 'WHALE', 'YOUTH',
  'ZEBRA', 'ANGEL', 'BEACH', 'CLOUD', 'DREAM', 'EARTH', 'FROST', 'GHOST',
  'HONEY', 'IVORY', 'JOKER', 'KARMA', 'LIGHT', 'MANGO', 'NOBLE', 'OLIVE',
  'PEARL', 'QUICK', 'ROAST', 'SHARK', 'TRAIN', 'URBAN', 'VOICE', 'WORLD',
  'AUDIO', 'BLAZE', 'CHESS', 'DANCE', 'EMBER', 'FEAST', 'GLORY', 'HAPPY',
  'IMAGE', 'JAZZY', 'KOALA', 'LUCKY', 'MUSIC', 'NORTH', 'ORBIT', 'PRIZE',
  'QUIET', 'RADAR', 'SMILE', 'TOAST', 'ULTRA', 'VIPER', 'WAVES', 'SPARK',
  'CROWN', 'STONE', 'PIXEL', 'LASER', 'CYBER', 'PULSE', 'DELTA', 'STAGE',
];

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BACK'],
];

const MAX_ROWS = 6;
const WORD_LEN = 5;

function makeRunId(): string {
  return `wd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function pickWord(exclude?: string): string {
  const pool = exclude ? WORDS_5.filter((w) => w !== exclude) : WORDS_5;
  return pool[Math.floor(Math.random() * pool.length)];
}

function evaluateGuess(guess: string, target: string): TileEval[] {
  const res: TileEval[] = Array(WORD_LEN).fill('absent');
  const remaining: Record<string, number> = {};

  for (let i = 0; i < WORD_LEN; i += 1) {
    if (guess[i] === target[i]) {
      res[i] = 'correct';
    } else {
      const ch = target[i];
      remaining[ch] = (remaining[ch] ?? 0) + 1;
    }
  }

  for (let i = 0; i < WORD_LEN; i += 1) {
    if (res[i] === 'correct') continue;
    const ch = guess[i];
    if ((remaining[ch] ?? 0) > 0) {
      res[i] = 'present';
      remaining[ch] -= 1;
    }
  }
  return res;
}

export function WordleGame({
  bestStreak,
  totalWins,
  muted,
  onRunComplete,
}: WordleGameProps) {
  const [target, setTarget] = useState<string>(() => pickWord());
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [status, setStatus] = useState<RoundStatus>('PLAYING');
  const [streak, setStreak] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [runId, setRunId] = useState<string>(() => makeRunId());
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const reportedRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const playTone = useCallback((freq: number, dur = 0.06) => {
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
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Ignore audio errors
    }
  }, []);

  const startNextWord = useCallback(() => {
    setTarget((prev) => pickWord(prev));
    setGuesses([]);
    setCurrentGuess('');
    setStatus('PLAYING');
    setNotice(null);
    setLastResult(null);
    setSavingReward(false);
    setRunId(makeRunId());
    reportedRef.current = false;
  }, []);

  const submitRow = useCallback(() => {
    if (status !== 'PLAYING') return;
    if (currentGuess.length < WORD_LEN) {
      setNotice('Not enough letters');
      return;
    }
    setNotice(null);

    const nextGuesses = [...guesses, currentGuess];
    setGuesses(nextGuesses);
    setCurrentGuess('');

    if (currentGuess === target) {
      setStatus('WON');
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playTone(880, 0.14);
      if (!reportedRef.current) {
        reportedRef.current = true;
        setSavingReward(true);
        void onRunComplete(nextStreak, runId, {
          won: true,
          guessesUsed: nextGuesses.length,
          streak: nextStreak,
        })
          .then((res) => {
            if (res) setLastResult(res);
          })
          .finally(() => {
            setSavingReward(false);
          });
      }
    } else if (nextGuesses.length >= MAX_ROWS) {
      setStatus('LOST');
      setStreak(0);
      playTone(180, 0.2);
      if (!reportedRef.current) {
        reportedRef.current = true;
        setSavingReward(true);
        void onRunComplete(0, runId, {
          won: false,
          guessesUsed: MAX_ROWS,
          streak: 0,
        })
          .then((res) => {
            if (res) setLastResult(res);
          })
          .finally(() => {
            setSavingReward(false);
          });
      }
    } else {
      playTone(460, 0.06);
    }
  }, [currentGuess, guesses, onRunComplete, playTone, runId, status, streak, target]);

  const handleKeyInput = useCallback(
    (key: string) => {
      if (status !== 'PLAYING') {
        if (key === 'ENTER') startNextWord();
        return;
      }
      if (key === 'ENTER') {
        submitRow();
      } else if (key === 'BACK' || key === 'BACKSPACE') {
        setCurrentGuess((prev) => prev.slice(0, -1));
        setNotice(null);
      } else if (/^[A-Z]$/.test(key) && currentGuess.length < WORD_LEN) {
        setCurrentGuess((prev) => prev + key);
        setNotice(null);
        playTone(340, 0.03);
      }
    },
    [currentGuess.length, playTone, startNextWord, status, submitRow],
  );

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
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        handleKeyInput('ENTER');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyInput('BACK');
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleKeyInput(e.key.toUpperCase());
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput]);

  // Compute best keyboard colors per letter
  const keyEvalMap = new Map<string, TileEval>();
  const rank: Record<TileEval, number> = {
    empty: 0,
    typing: 0,
    absent: 1,
    present: 2,
    correct: 3,
  };
  for (const g of guesses) {
    const evals = evaluateGuess(g, target);
    for (let i = 0; i < WORD_LEN; i += 1) {
      const ch = g[i];
      const nextEv = evals[i];
      const prevEv = keyEvalMap.get(ch) ?? 'empty';
      if (rank[nextEv] > rank[prevEv]) {
        keyEvalMap.set(ch, nextEv);
      }
    }
  }

  const effectiveBestStreak = Math.max(
    bestStreak,
    lastResult?.updatedBestScore ?? 0,
    streak,
  );

  return (
    <div className="flex flex-col items-center gap-4 max-w-md mx-auto">
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-white/80 tabular-nums">
          <span>
            Streak <strong className="text-white font-semibold">{streak}</strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best Streak{' '}
            <strong className="text-amber-200 font-semibold">
              {effectiveBestStreak}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Wins{' '}
            <strong className="text-emerald-300 font-semibold">
              {totalWins + (status === 'WON' ? 1 : 0)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={startNextWord}
          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Word</span>
        </button>
      </div>

      {notice && (
        <div className="px-3 py-1 rounded-lg bg-white text-black text-xs font-bold">
          {notice}
        </div>
      )}

      {/* 6x5 Wordle Grid */}
      <div className="grid grid-rows-6 gap-1.5 select-none">
        {Array.from({ length: MAX_ROWS }).map((_, rIdx) => {
          const submitted = guesses[rIdx];
          const isCurrent = rIdx === guesses.length && status === 'PLAYING';
          const rowText = submitted ?? (isCurrent ? currentGuess : '');
          const evals = submitted ? evaluateGuess(submitted, target) : null;

          return (
            <div key={rIdx} className="grid grid-cols-5 gap-1.5">
              {Array.from({ length: WORD_LEN }).map((__, cIdx) => {
                const ch = rowText[cIdx] ?? '';
                const ev: TileEval = evals
                  ? evals[cIdx]
                  : ch
                    ? 'typing'
                    : 'empty';

                const styleCls =
                  ev === 'correct'
                    ? 'bg-[#538d4e] border-[#538d4e] text-white'
                    : ev === 'present'
                      ? 'bg-[#b59f3b] border-[#b59f3b] text-white'
                      : ev === 'absent'
                        ? 'bg-[#3a3a3c] border-[#3a3a3c] text-white/85'
                        : ev === 'typing'
                          ? 'bg-transparent border-white/50 text-white'
                          : 'bg-transparent border-white/18 text-white';

                return (
                  <div
                    key={cIdx}
                    className={`w-12 h-12 sm:w-14 sm:h-14 border-2 rounded-md flex items-center justify-center text-xl sm:text-2xl font-extrabold uppercase transition-colors ${styleCls}`}
                  >
                    {ch}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Round Summary */}
      {status !== 'PLAYING' && (
        <div className="w-full rounded-xl border border-white/15 bg-white/[0.05] p-3.5 flex items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div
              className={`font-bold ${
                status === 'WON' ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {status === 'WON'
                ? `Solved in ${guesses.length}/6!`
                : `The word was ${target}`}
            </div>
            {status === 'WON' && (
              <div className="flex items-center gap-1.5 text-amber-200 font-semibold tabular-nums">
                <img
                  src="/stars.png"
                  alt=""
                  className="w-3.5 h-3.5 object-contain shrink-0"
                />
                {savingReward ? (
                  <span>Crediting Stars...</span>
                ) : lastResult && lastResult.starsEarned > 0 ? (
                  <span>+{lastResult.starsEarned} Stars earned</span>
                ) : (
                  <span>+{WORDLE_WIN_BASE_STARS}+ Stars per win</span>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={startNextWord}
            className="h-9 px-4 rounded-xl bg-white text-black text-xs font-bold hover:bg-white/90 cursor-pointer"
          >
            Next Word
          </button>
        </div>
      )}

      {/* Wordle Keyboard */}
      <div className="w-full space-y-1.5 select-none">
        {KEY_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1">
            {row.map((k) => {
              const ev = keyEvalMap.get(k);
              const colorCls =
                ev === 'correct'
                  ? 'bg-[#538d4e] border-[#538d4e] text-white'
                  : ev === 'present'
                    ? 'bg-[#b59f3b] border-[#b59f3b] text-white'
                    : ev === 'absent'
                      ? 'bg-[#2c2c2e] border-[#2c2c2e] text-white/40'
                      : 'bg-white/[0.12] hover:bg-white/[0.2] border-white/12 text-white';

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeyInput(k)}
                  className={`h-11 rounded-lg border text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                    k === 'ENTER' || k === 'BACK'
                      ? 'px-2.5 sm:px-3.5 text-[11px]'
                      : 'flex-1 max-w-[40px]'
                  } ${colorCls}`}
                >
                  {k === 'BACK' ? <Delete className="w-4 h-4" /> : k}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="text-xs text-white/50 text-center">
        Guess the 5-letter word in 6 tries · +16+ Stars per solve
      </p>
    </div>
  );
}
