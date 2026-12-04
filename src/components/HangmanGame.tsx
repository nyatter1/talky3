import { useCallback, useEffect, useRef, useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import {
  HANGMAN_WIN_BASE_STARS,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

type RoundStatus = 'PLAYING' | 'WON' | 'LOST';
type WordCategory =
  | 'All'
  | 'Animals'
  | 'Countries'
  | 'Food'
  | 'Tech & Space'
  | 'Nature';

interface HangmanEntry {
  word: string;
  category: Exclude<WordCategory, 'All'>;
  hint: string;
}

const WORD_BANK: HangmanEntry[] = [
  // Animals
  { word: 'PENGUIN', category: 'Animals', hint: 'Flightless tuxedoed swimmer' },
  { word: 'OCTOPUS', category: 'Animals', hint: 'Eight-armed ocean escape artist' },
  { word: 'CHAMELEON', category: 'Animals', hint: 'Color-shifting tree lizard' },
  { word: 'DOLPHIN', category: 'Animals', hint: 'Intelligent echolocating mammal' },
  { word: 'FLAMINGO', category: 'Animals', hint: 'Pink wading bird on one leg' },
  { word: 'CHEETAH', category: 'Animals', hint: 'Fastest land sprinter' },
  { word: 'PLATYPUS', category: 'Animals', hint: 'Egg-laying duck-billed mammal' },
  { word: 'HEDGEHOG', category: 'Animals', hint: 'Small spiky nocturnal mammal' },
  { word: 'KANGAROO', category: 'Animals', hint: 'Australian marsupial jumper' },
  { word: 'ALBATROSS', category: 'Animals', hint: 'Seabird with massive wingspan' },
  { word: 'PANTHER', category: 'Animals', hint: 'Stealthy dark big cat' },
  { word: 'PELICAN', category: 'Animals', hint: 'Bird with an expandable throat pouch' },
  { word: 'MEERKAT', category: 'Animals', hint: 'Desert lookout standing upright' },
  { word: 'WALRUS', category: 'Animals', hint: 'Arctic pinniped with ivory tusks' },
  { word: 'FIREFLY', category: 'Animals', hint: 'Glowing summer night beetle' },
  { word: 'PORCUPINE', category: 'Animals', hint: 'Quill-covered forest rodent' },

  // Countries
  { word: 'PORTUGAL', category: 'Countries', hint: 'Iberian Atlantic nation' },
  { word: 'ICELAND', category: 'Countries', hint: 'Nordic island of glaciers and geysers' },
  { word: 'MOROCCO', category: 'Countries', hint: 'North African kingdom of Atlas peaks' },
  { word: 'AUSTRALIA', category: 'Countries', hint: 'Island continent down under' },
  { word: 'THAILAND', category: 'Countries', hint: 'Southeast Asian land of Bangkok' },
  { word: 'ARGENTINA', category: 'Countries', hint: 'South American home of Patagonia' },
  { word: 'CROATIA', category: 'Countries', hint: 'Adriatic coast nation of Dubrovnik' },
  { word: 'FINLAND', category: 'Countries', hint: 'Nordic land of a thousand lakes' },
  { word: 'VIETNAM', category: 'Countries', hint: 'Southeast Asian home of Ha Long Bay' },
  { word: 'BELGIUM', category: 'Countries', hint: 'European country famed for waffles' },
  { word: 'COLOMBIA', category: 'Countries', hint: 'Andean nation bordering two oceans' },
  { word: 'TANZANIA', category: 'Countries', hint: 'East African home of Kilimanjaro' },
  { word: 'SCOTLAND', category: 'Countries', hint: 'Northern land of lochs and highlands' },
  { word: 'INDONESIA', category: 'Countries', hint: 'World largest island archipelago' },
  { word: 'SINGAPORE', category: 'Countries', hint: 'Equatorial island city-state' },

  // Food
  { word: 'CROISSANT', category: 'Food', hint: 'Flaky crescent French pastry' },
  { word: 'AVOCADO', category: 'Food', hint: 'Creamy green fruit in guacamole' },
  { word: 'PISTACHIO', category: 'Food', hint: 'Green nut inside a split shell' },
  { word: 'ESPRESSO', category: 'Food', hint: 'Concentrated Italian coffee shot' },
  { word: 'PANCAKE', category: 'Food', hint: 'Flat griddle cake with syrup' },
  { word: 'BLUEBERRY', category: 'Food', hint: 'Small indigo antioxidant fruit' },
  { word: 'PRETZEL', category: 'Food', hint: 'Twisted baked knot dusted in salt' },
  { word: 'CINNAMON', category: 'Food', hint: 'Warm sweet bark spice' },
  { word: 'PINEAPPLE', category: 'Food', hint: 'Spiky golden tropical fruit' },
  { word: 'LASAGNA', category: 'Food', hint: 'Layered baked pasta dish' },
  { word: 'TIRAMISU', category: 'Food', hint: 'Coffee-soaked Italian dessert' },
  { word: 'MACARONI', category: 'Food', hint: 'Curved elbow pasta tubes' },
  { word: 'DUMPLING', category: 'Food', hint: 'Savory filling wrapped in dough' },
  { word: 'STRAWBERRY', category: 'Food', hint: 'Sweet red berry with outer seeds' },
  { word: 'CHOCOLATE', category: 'Food', hint: 'Roasted cacao sweet treat' },

  // Tech & Space
  { word: 'KEYBOARD', category: 'Tech & Space', hint: 'Rows of switches for typing' },
  { word: 'SATELLITE', category: 'Tech & Space', hint: 'Orbiting relay around a planet' },
  { word: 'ALGORITHM', category: 'Tech & Space', hint: 'Step-by-step recipe in code' },
  { word: 'TELESCOPE', category: 'Tech & Space', hint: 'Optics for peering at distant stars' },
  { word: 'ASTEROID', category: 'Tech & Space', hint: 'Rocky body orbiting the sun' },
  { word: 'COMPILER', category: 'Tech & Space', hint: 'Translates source code to binary' },
  { word: 'ECLIPSE', category: 'Tech & Space', hint: 'Celestial shadow alignment' },
  { word: 'NEBULA', category: 'Tech & Space', hint: 'Interstellar cloud of dust and gas' },
  { word: 'DATABASE', category: 'Tech & Space', hint: 'Structured store for records' },
  { word: 'FIREWALL', category: 'Tech & Space', hint: 'Network traffic security filter' },
  { word: 'PROTOCOL', category: 'Tech & Space', hint: 'Rules governing data exchange' },
  { word: 'SPECTRUM', category: 'Tech & Space', hint: 'Continuous band of light wavelengths' },
  { word: 'GALAXY', category: 'Tech & Space', hint: 'Gravitationally bound system of stars' },
  { word: 'MICROCHIP', category: 'Tech & Space', hint: 'Tiny silicon integrated circuit' },
  { word: 'QUANTUM', category: 'Tech & Space', hint: 'Smallest discrete physics unit' },

  // Nature
  { word: 'WATERFALL', category: 'Nature', hint: 'River plunging over a cliff' },
  { word: 'VOLCANO', category: 'Nature', hint: 'Mountain vent for molten rock' },
  { word: 'GLACIER', category: 'Nature', hint: 'Slow-moving river of ancient ice' },
  { word: 'HURRICANE', category: 'Nature', hint: 'Spiraling tropical storm system' },
  { word: 'REDWOOD', category: 'Nature', hint: 'Towering coastal California tree' },
  { word: 'CANYON', category: 'Nature', hint: 'Deep gorge carved by a river' },
  { word: 'HORIZON', category: 'Nature', hint: 'Line where earth meets the sky' },
  { word: 'MONSOON', category: 'Nature', hint: 'Seasonal prevailing rain wind' },
  { word: 'TSUNAMI', category: 'Nature', hint: 'Ocean wave triggered underwater' },
  { word: 'MEADOW', category: 'Nature', hint: 'Open grassy field of wildflowers' },
  { word: 'RAINBOW', category: 'Nature', hint: 'Refracted arc of seven colors' },
  { word: 'AVALANCHE', category: 'Nature', hint: 'Sudden cascade of mountain snow' },
  { word: 'CORAL', category: 'Nature', hint: 'Reef-building marine invertebrate' },
  { word: 'SOLSTICE', category: 'Nature', hint: 'Longest or shortest day of the year' },
  { word: 'LIGHTNING', category: 'Nature', hint: 'Atmospheric electrical discharge' },
];

const CATEGORIES: WordCategory[] = [
  'All',
  'Animals',
  'Countries',
  'Food',
  'Tech & Space',
  'Nature',
];

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const MAX_WRONG_GUESSES = 6;

interface HangmanGameProps {
  bestStreak: number;
  totalWins: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

function makeRunId(): string {
  return `hm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function pickRandomEntry(
  category: WordCategory,
  excludeWord?: string,
): HangmanEntry {
  const pool =
    category === 'All'
      ? WORD_BANK
      : WORD_BANK.filter((item) => item.category === category);
  const filtered =
    pool.length > 1 && excludeWord
      ? pool.filter((item) => item.word !== excludeWord)
      : pool;
  return filtered[Math.floor(Math.random() * filtered.length)];
}

export function HangmanGame({
  bestStreak,
  totalWins,
  muted,
  onRunComplete,
}: HangmanGameProps) {
  const [category, setCategory] = useState<WordCategory>('All');
  const [entry, setEntry] = useState<HangmanEntry>(() => pickRandomEntry('All'));
  const [guessed, setGuessed] = useState<Set<string>>(() => new Set());
  const [status, setStatus] = useState<RoundStatus>('PLAYING');
  const [streak, setStreak] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [runId, setRunId] = useState<string>(() => makeRunId());
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const reportedRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const wrongLetters = Array.from(guessed).filter(
    (ch) => !entry.word.includes(ch),
  );
  const wrongCount = wrongLetters.length;
  const livesLeft = Math.max(0, MAX_WRONG_GUESSES - wrongCount);

  const playTone = useCallback(
    (freq: number, durationSec: number, type: OscillatorType = 'sine', vol = 0.08) => {
      if (mutedRef.current || typeof window === 'undefined') return;
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationSec);
      } catch {
        // Ignore audio context blocks
      }
    },
    [],
  );

  const startNextWord = useCallback(
    (nextCat: WordCategory = category) => {
      setEntry((prev) => pickRandomEntry(nextCat, prev.word));
      setGuessed(new Set());
      setStatus('PLAYING');
      setShowHint(false);
      setLastResult(null);
      setSavingReward(false);
      setRunId(makeRunId());
      reportedRef.current = false;
    },
    [category],
  );

  const submitGuess = useCallback(
    (rawLetter: string) => {
      if (status !== 'PLAYING') return;
      const ch = rawLetter.toUpperCase();
      if (!/^[A-Z]$/.test(ch) || guessed.has(ch)) return;

      const nextGuessed = new Set(guessed);
      nextGuessed.add(ch);
      setGuessed(nextGuessed);

      const isHit = entry.word.includes(ch);
      if (isHit) {
        playTone(620, 0.09, 'triangle', 0.07);
      } else {
        playTone(190, 0.14, 'sawtooth', 0.05);
      }

      const nextWrong = Array.from(nextGuessed).filter(
        (l) => !entry.word.includes(l),
      ).length;
      const allSolved = entry.word
        .split('')
        .every((l) => nextGuessed.has(l));

      if (allSolved) {
        setStatus('WON');
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        playTone(784, 0.12, 'triangle', 0.08);
        setTimeout(() => playTone(988, 0.18, 'triangle', 0.08), 95);

        if (!reportedRef.current) {
          reportedRef.current = true;
          const remaining = Math.max(0, MAX_WRONG_GUESSES - nextWrong);
          setSavingReward(true);
          void onRunComplete(nextStreak, runId, {
            won: true,
            livesRemaining: remaining,
            streak: nextStreak,
          })
            .then((res) => {
              if (res) setLastResult(res);
            })
            .finally(() => {
              setSavingReward(false);
            });
        }
      } else if (nextWrong >= MAX_WRONG_GUESSES) {
        setStatus('LOST');
        setStreak(0);
        playTone(150, 0.25, 'sawtooth', 0.06);

        if (!reportedRef.current) {
          reportedRef.current = true;
          setSavingReward(true);
          void onRunComplete(0, runId, {
            won: false,
            livesRemaining: 0,
            streak: 0,
          })
            .then((res) => {
              if (res) setLastResult(res);
            })
            .finally(() => {
              setSavingReward(false);
            });
        }
      }
    },
    [entry.word, guessed, onRunComplete, playTone, runId, status, streak],
  );

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (status !== 'PLAYING') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startNextWord();
        }
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        submitGuess(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [startNextWord, status, submitGuess]);

  const effectiveBestStreak = Math.max(
    bestStreak,
    lastResult?.updatedBestScore ?? 0,
    streak,
  );

  return (
    <div className="flex flex-col items-center gap-5 max-w-xl mx-auto">
      {/* Top Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-white/75 tabular-nums">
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
            Solved{' '}
            <strong className="text-emerald-300 font-semibold">
              {totalWins + (status === 'WON' ? 1 : 0)}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => startNextWord()}
          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Word</span>
        </button>
      </div>

      {/* Category Filter */}
      <div className="w-full flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategory(cat);
              startNextWord(cat);
            }}
            className={`h-7 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              category === cat
                ? 'bg-white text-black font-semibold'
                : 'bg-white/[0.04] border border-white/10 text-white/65 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Classic Gallows + Word Display Card */}
      <div className="w-full rounded-2xl border border-white/12 bg-[#0d1017] p-5 sm:p-6 flex flex-col items-center gap-5 shadow-inner">
        <div className="w-full flex items-center justify-between gap-2 text-xs">
          <span className="text-white/55">
            Category:{' '}
            <strong className="text-white/85 font-medium">
              {entry.category}
            </strong>
          </span>

          <div className="flex items-center gap-2">
            <span
              className={`font-semibold tabular-nums ${
                livesLeft <= 2 ? 'text-rose-300' : 'text-white/75'
              }`}
            >
              Lives: {livesLeft}/{MAX_WRONG_GUESSES}
            </span>

            {status === 'PLAYING' && !showHint && (
              <button
                type="button"
                onClick={() => setShowHint(true)}
                className="h-7 px-2.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-amber-200 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Lightbulb className="w-3 h-3" />
                <span>Hint</span>
              </button>
            )}
          </div>
        </div>

        {/* Classic 6-stage Gallows SVG */}
        <svg
          viewBox="0 0 220 190"
          className="w-48 h-40 text-white"
          aria-label={`Hangman figure with ${wrongCount} wrong guesses out of ${MAX_WRONG_GUESSES}`}
        >
          {/* Base & Gallows Frame */}
          <line
            x1="24"
            y1="174"
            x2="128"
            y2="174"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="56"
            y1="174"
            x2="56"
            y2="22"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="56"
            y1="22"
            x2="146"
            y2="22"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <line
            x1="56"
            y1="48"
            x2="82"
            y2="22"
            stroke="rgba(255,255,255,0.35)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <line
            x1="146"
            y1="22"
            x2="146"
            y2="46"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Stage 1: Head */}
          {wrongCount >= 1 && (
            <circle
              cx="146"
              cy="64"
              r="18"
              fill="none"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
            />
          )}

          {/* Classic X eyes on loss */}
          {status === 'LOST' && (
            <>
              <line x1="138" y1="59" x2="143" y2="64" stroke="#fb7185" strokeWidth="2" />
              <line x1="143" y1="59" x2="138" y2="64" stroke="#fb7185" strokeWidth="2" />
              <line x1="149" y1="59" x2="154" y2="64" stroke="#fb7185" strokeWidth="2" />
              <line x1="154" y1="59" x2="149" y2="64" stroke="#fb7185" strokeWidth="2" />
            </>
          )}

          {/* Stage 2: Torso */}
          {wrongCount >= 2 && (
            <line
              x1="146"
              y1="82"
              x2="146"
              y2="128"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Stage 3: Left Arm */}
          {wrongCount >= 3 && (
            <line
              x1="146"
              y1="94"
              x2="120"
              y2="112"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Stage 4: Right Arm */}
          {wrongCount >= 4 && (
            <line
              x1="146"
              y1="94"
              x2="172"
              y2="112"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Stage 5: Left Leg */}
          {wrongCount >= 5 && (
            <line
              x1="146"
              y1="128"
              x2="124"
              y2="158"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}

          {/* Stage 6: Right Leg */}
          {wrongCount >= 6 && (
            <line
              x1="146"
              y1="128"
              x2="168"
              y2="158"
              stroke={status === 'LOST' ? '#fb7185' : '#ffffff'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          )}
        </svg>

        {showHint && (
          <p className="text-xs text-amber-200/90 text-center">
            Hint: {entry.hint}
          </p>
        )}

        {/* Word Blank Slots */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-1">
          {entry.word.split('').map((ch, idx) => {
            const revealed = guessed.has(ch);
            const showMissed = !revealed && status === 'LOST';
            return (
              <div
                key={`${ch}-${idx}`}
                className={`w-8 sm:w-9 h-11 border-b-2 flex items-center justify-center text-lg sm:text-xl font-bold tracking-wider select-none transition-colors ${
                  revealed
                    ? status === 'WON'
                      ? 'border-emerald-400 text-emerald-300'
                      : 'border-white/75 text-white'
                    : showMissed
                      ? 'border-rose-400/70 text-rose-300'
                      : 'border-white/30 text-transparent'
                }`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {revealed || showMissed ? ch : '_'}
              </div>
            );
          })}
        </div>

        {/* Round Result Banner */}
        {status !== 'PLAYING' && (
          <div className="w-full rounded-xl border border-white/15 bg-white/[0.05] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5 text-center sm:text-left">
              <div
                className={`text-sm font-bold ${
                  status === 'WON' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {status === 'WON'
                  ? 'Word Solved!'
                  : `Out of lives — the word was ${entry.word}`}
              </div>
              <div className="text-xs text-white/70 flex items-center justify-center sm:justify-start gap-1.5">
                {status === 'WON' ? (
                  <>
                    <img
                      src="/stars.png"
                      alt=""
                      className="w-3.5 h-3.5 object-contain shrink-0"
                    />
                    {savingReward ? (
                      <span>Crediting Stars...</span>
                    ) : lastResult && lastResult.starsEarned > 0 ? (
                      <span className="text-amber-200 font-semibold tabular-nums">
                        +{lastResult.starsEarned} Stars earned
                        {lastResult.newBestBonus > 0
                          ? ` (incl. +${lastResult.newBestBonus} streak PB bonus)`
                          : ''}
                      </span>
                    ) : (
                      <span>+{HANGMAN_WIN_BASE_STARS}+ Stars per solve</span>
                    )}
                  </>
                ) : (
                  <span>Solve words without running out of lives to earn Stars.</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => startNextWord()}
              className="h-9 px-4 rounded-xl bg-white text-black text-xs font-bold hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Next Word
            </button>
          </div>
        )}
      </div>

      {/* Tactile QWERTY Keyboard */}
      <div className="w-full space-y-1.5 select-none">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex items-center justify-center gap-1 sm:gap-1.5">
            {row.map((letter) => {
              const wasGuessed = guessed.has(letter);
              const isCorrect = wasGuessed && entry.word.includes(letter);
              const isWrong = wasGuessed && !entry.word.includes(letter);
              return (
                <button
                  key={letter}
                  type="button"
                  disabled={wasGuessed || status !== 'PLAYING'}
                  onClick={() => submitGuess(letter)}
                  className={`h-10 sm:h-11 min-w-[30px] sm:min-w-[40px] flex-1 max-w-[46px] rounded-lg border text-xs sm:text-sm font-bold transition-colors ${
                    isCorrect
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : isWrong
                        ? 'bg-rose-500/10 border-rose-400/20 text-white/25 line-through'
                        : 'bg-white/[0.06] hover:bg-white/[0.15] active:bg-white/[0.22] border-white/12 text-white cursor-pointer disabled:opacity-50'
                  }`}
                >
                  {letter}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      <p className="text-xs text-white/50 text-center">
        Click letters or type A–Z on your keyboard · Press Enter for next word
      </p>
    </div>
  );
}
