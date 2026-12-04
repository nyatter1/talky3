import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eraser,
  HelpCircle,
  Loader2,
  Pickaxe,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MCWORDLE_WIN_BASE_STARS,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

interface McItem {
  id: number;
  name: string;
  displayName: string;
  iconUrl: string;
}

interface McRecipe {
  resultId: number;
  count: number;
  inShape?: Array<Array<number | null>>;
  ingredients?: number[];
}

interface McPuzzlePayload {
  target: McItem;
  targetVariants: Array<Array<number | null>>;
  filledCount: number;
  distinctCount: number;
  itemsById?: Record<number, McItem>;
  recipes?: McRecipe[];
  totalItemsCount?: number;
  totalRecipesCount?: number;
}

type SlotEval = 'empty' | 'correct' | 'present' | 'absent';
type RoundStatus = 'PLAYING' | 'WON' | 'LOST';

interface GuessRecord {
  grid: Array<number | null>;
  evals: SlotEval[];
  craftedItem: McItem | null;
}

interface MinecraftWordleGameProps {
  bestStreak: number;
  totalWins: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

const MAX_TRIES = 5;

function makeRunId(): string {
  return `mcw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function matchGridToRecipe(
  grid: Array<number | null>,
  recipes: McRecipe[],
): McRecipe | null {
  const filledCount = grid.filter((v) => typeof v === 'number' && v > 0).length;
  if (filledCount === 0) return null;

  // Trim bounding box of the 3x3 grid for shaped matching
  let minR = 3;
  let maxR = -1;
  let minC = 3;
  let maxC = -1;
  for (let i = 0; i < 9; i += 1) {
    if (typeof grid[i] === 'number' && grid[i]! > 0) {
      const r = Math.floor(i / 3);
      const c = i % 3;
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
  }
  const shapeRows = maxR - minR + 1;
  const shapeCols = maxC - minC + 1;

  for (const rec of recipes) {
    if (Array.isArray(rec.inShape) && rec.inShape.length > 0) {
      const recRows = rec.inShape.length;
      const recCols = Math.max(0, ...rec.inShape.map((r) => r.length));
      if (recRows !== shapeRows || recCols !== shapeCols) continue;
      let match = true;
      for (let r = 0; r < recRows; r += 1) {
        for (let c = 0; c < recCols; c += 1) {
          const expected = rec.inShape[r]?.[c] ?? null;
          const actual = grid[(minR + r) * 3 + (minC + c)] ?? null;
          if ((expected ?? null) !== (actual ?? null)) {
            match = false;
            break;
          }
        }
        if (!match) break;
      }
      if (match) return rec;
    }
  }

  // Shapeless fallback
  const placedSorted = grid
    .filter((v): v is number => typeof v === 'number' && v > 0)
    .slice()
    .sort((a, b) => a - b);

  for (const rec of recipes) {
    if (!Array.isArray(rec.ingredients) || rec.ingredients.length === 0) continue;
    if (rec.ingredients.length !== placedSorted.length) continue;
    const reqSorted = rec.ingredients.slice().sort((a, b) => a - b);
    let same = true;
    for (let i = 0; i < reqSorted.length; i += 1) {
      if (reqSorted[i] !== placedSorted[i]) {
        same = false;
        break;
      }
    }
    if (same) return rec;
  }

  return null;
}

function evaluateSingleVariant(
  guess: Array<number | null>,
  targetGrid: Array<number | null>,
): { evals: SlotEval[]; score: number; exactMatch: boolean } {
  const evals: SlotEval[] = Array(9).fill('empty');
  const remaining: Record<number, number> = {};
  let exactMatch = true;

  for (let i = 0; i < 9; i += 1) {
    const g = guess[i] ?? null;
    const t = targetGrid[i] ?? null;
    if (g !== t) exactMatch = false;
    if (g !== null && g === t) {
      evals[i] = 'correct';
    } else if (t !== null) {
      remaining[t] = (remaining[t] ?? 0) + 1;
    }
  }

  for (let i = 0; i < 9; i += 1) {
    const g = guess[i] ?? null;
    if (g === null || evals[i] === 'correct') continue;
    if ((remaining[g] ?? 0) > 0) {
      evals[i] = 'present';
      remaining[g] -= 1;
    } else {
      evals[i] = 'absent';
    }
  }

  let score = 0;
  for (const ev of evals) {
    if (ev === 'correct') score += 3;
    else if (ev === 'present') score += 1;
  }
  return { evals, score, exactMatch };
}

function evaluateAgainstTarget(
  guess: Array<number | null>,
  targetVariants: Array<Array<number | null>>,
  craftedId: number | null,
  targetId: number,
): { evals: SlotEval[]; won: boolean } {
  if (targetVariants.length === 0) {
    return {
      evals: guess.map((v) => (v === null ? 'empty' : 'absent')),
      won: false,
    };
  }

  let best = evaluateSingleVariant(guess, targetVariants[0]);
  for (let i = 1; i < targetVariants.length; i += 1) {
    const candidate = evaluateSingleVariant(guess, targetVariants[i]);
    if (
      candidate.exactMatch ||
      (!best.exactMatch && candidate.score > best.score)
    ) {
      best = candidate;
    }
  }

  const won = best.exactMatch || craftedId === targetId;
  if (won) {
    return {
      evals: guess.map((v) => (v !== null ? 'correct' : 'empty')),
      won: true,
    };
  }
  return { evals: best.evals, won: false };
}

function McItemIcon({
  item,
  size = 28,
}: {
  item: McItem;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [item.iconUrl]);

  if (failed) {
    const initials = item.displayName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');
    return (
      <span
        style={{ width: size, height: size }}
        className="rounded bg-white/10 border border-white/15 inline-flex items-center justify-center text-[10px] font-bold text-white/80 shrink-0 select-none"
      >
        {initials || '?'}
      </span>
    );
  }

  return (
    <img
      src={item.iconUrl}
      alt={item.displayName}
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      style={{ width: size, height: size }}
      className="object-contain [image-rendering:pixelated] shrink-0 select-none pointer-events-none"
    />
  );
}

export function MinecraftWordleGame({
  bestStreak,
  totalWins,
  muted,
  onRunComplete,
}: MinecraftWordleGameProps) {
  const [loadingPuzzle, setLoadingPuzzle] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [puzzle, setPuzzle] = useState<McPuzzlePayload | null>(null);
  const [itemsById, setItemsById] = useState<Record<number, McItem>>({});
  const [recipes, setRecipes] = useState<McRecipe[]>([]);
  const [totalItemsCount, setTotalItemsCount] = useState<number>(0);

  const [grid, setGrid] = useState<Array<number | null>>(() =>
    Array(9).fill(null),
  );
  const [selectedSlot, setSelectedSlot] = useState<number | null>(0);
  const [activeBrush, setActiveBrush] = useState<McItem | null>(null);

  const [guesses, setGuesses] = useState<GuessRecord[]>([]);
  const [status, setStatus] = useState<RoundStatus>('PLAYING');
  const [streak, setStreak] = useState(0);
  const [runId, setRunId] = useState<string>(() => makeRunId());
  const [notice, setNotice] = useState<string | null>(null);
  const [hintRevealed, setHintRevealed] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<McItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [recentItems, setRecentItems] = useState<McItem[]>([]);

  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const reportedRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(muted);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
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
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // Ignore audio errors
    }
  }, []);

  const loadNewPuzzle = useCallback(
    async (excludeId?: number) => {
      setLoadingPuzzle(true);
      setLoadError(null);
      try {
        const hasCatalog = Object.keys(itemsById).length > 0 && recipes.length > 0;
        const params = new URLSearchParams();
        if (excludeId) params.set('excludeId', String(excludeId));
        if (hasCatalog) params.set('meta', '0');

        const res = await fetch(`/api/minecraft/puzzle?${params.toString()}`);
        if (!res.ok) {
          throw new Error('Could not load online Minecraft crafting data.');
        }
        const data = (await res.json()) as McPuzzlePayload;
        if (data.itemsById) setItemsById(data.itemsById);
        if (data.recipes) setRecipes(data.recipes);
        if (data.totalItemsCount) setTotalItemsCount(data.totalItemsCount);

        setPuzzle(data);
        setGrid(Array(9).fill(null));
        setSelectedSlot(0);
        setGuesses([]);
        setStatus('PLAYING');
        setNotice(null);
        setHintRevealed(false);
        setLastResult(null);
        setSavingReward(false);
        setRunId(makeRunId());
        reportedRef.current = false;
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Failed to connect to Minecraft online assets.',
        );
      } finally {
        setLoadingPuzzle(false);
      }
    },
    [itemsById, recipes.length],
  );

  useEffect(() => {
    void loadNewPuzzle();
    // Load only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Online search across every Minecraft item (debounced)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = window.setTimeout(() => {
      fetch(`/api/minecraft/search?q=${encodeURIComponent(q)}&limit=36`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Search failed'))))
        .then((json: { results?: McItem[] }) => {
          if (!cancelled) {
            setSearchResults(Array.isArray(json.results) ? json.results : []);
          }
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        })
        .finally(() => {
          if (!cancelled) setSearching(false);
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  const liveCraftMatch = useMemo(
    () => matchGridToRecipe(grid, recipes),
    [grid, recipes],
  );
  const liveCraftedItem = useMemo(() => {
    if (!liveCraftMatch) return null;
    return itemsById[liveCraftMatch.resultId] ?? null;
  }, [itemsById, liveCraftMatch]);

  const rememberRecentItem = useCallback((item: McItem) => {
    setRecentItems((prev) => {
      const filtered = prev.filter((x) => x.id !== item.id);
      return [item, ...filtered].slice(0, 18);
    });
  }, []);

  const placeItemInSlot = useCallback(
    (item: McItem, slotIndex: number) => {
      if (status !== 'PLAYING') return;
      rememberRecentItem(item);
      setActiveBrush(item);
      setNotice(null);
      playTone(420, 0.04);

      setGrid((prev) => {
        const next = [...prev];
        next[slotIndex] = item.id;
        return next;
      });
    },
    [playTone, rememberRecentItem, status],
  );

  const handleSearchItemPick = useCallback(
    (item: McItem) => {
      if (status !== 'PLAYING') return;
      rememberRecentItem(item);
      setActiveBrush(item);
      setNotice(null);

      // If a slot is currently selected, place there and advance to next empty slot
      if (selectedSlot !== null) {
        const targetIdx = selectedSlot;
        setGrid((prev) => {
          const next = [...prev];
          next[targetIdx] = item.id;
          let nextEmpty: number | null = null;
          for (let offset = 1; offset <= 9; offset += 1) {
            const probe = (targetIdx + offset) % 9;
            if (next[probe] === null) {
              nextEmpty = probe;
              break;
            }
          }
          setSelectedSlot(nextEmpty);
          return next;
        });
        playTone(460, 0.045);
      } else {
        const firstEmpty = grid.findIndex((v) => v === null);
        if (firstEmpty >= 0) {
          placeItemInSlot(item, firstEmpty);
          setSelectedSlot(null);
        }
      }
    },
    [grid, placeItemInSlot, playTone, rememberRecentItem, selectedSlot, status],
  );

  const handleGridSlotClick = useCallback(
    (idx: number) => {
      if (status !== 'PLAYING') return;
      const currentVal = grid[idx];

      if (currentVal !== null) {
        // Clicking an occupied slot when brush differs replaces; if same or no brush, clears it
        if (activeBrush && activeBrush.id !== currentVal && selectedSlot === null) {
          placeItemInSlot(activeBrush, idx);
        } else {
          setGrid((prev) => {
            const next = [...prev];
            next[idx] = null;
            return next;
          });
          setSelectedSlot(idx);
          playTone(260, 0.04);
        }
        return;
      }

      if (activeBrush && selectedSlot !== idx) {
        placeItemInSlot(activeBrush, idx);
        setSelectedSlot(idx);
      } else if (activeBrush && selectedSlot === idx) {
        placeItemInSlot(activeBrush, idx);
      } else {
        setSelectedSlot(idx);
        searchInputRef.current?.focus();
      }
    },
    [activeBrush, grid, placeItemInSlot, playTone, selectedSlot, status],
  );

  const handleClearSlot = useCallback(
    (idx: number) => {
      if (status !== 'PLAYING') return;
      setGrid((prev) => {
        const next = [...prev];
        next[idx] = null;
        return next;
      });
      setSelectedSlot(idx);
      playTone(240, 0.03);
    },
    [playTone, status],
  );

  const handleClearGrid = useCallback(() => {
    if (status !== 'PLAYING') return;
    setGrid(Array(9).fill(null));
    setSelectedSlot(0);
    setNotice(null);
  }, [status]);

  const submitGuess = useCallback(() => {
    if (status !== 'PLAYING' || !puzzle) return;
    const filledCount = grid.filter((v) => v !== null).length;
    if (filledCount === 0) {
      setNotice('Place at least 1 Minecraft item into the 3×3 grid.');
      return;
    }

    setNotice(null);
    const matched = matchGridToRecipe(grid, recipes);
    const craftedItem = matched ? (itemsById[matched.resultId] ?? null) : null;

    const { evals, won } = evaluateAgainstTarget(
      grid,
      puzzle.targetVariants,
      craftedItem?.id ?? null,
      puzzle.target.id,
    );

    const nextGuesses: GuessRecord[] = [
      ...guesses,
      { grid: [...grid], evals, craftedItem },
    ];
    setGuesses(nextGuesses);

    if (won) {
      setStatus('WON');
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      playTone(880, 0.14);
      setTimeout(() => playTone(1174, 0.16), 90);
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
    } else if (nextGuesses.length >= MAX_TRIES) {
      setStatus('LOST');
      setStreak(0);
      playTone(170, 0.22);
      if (!reportedRef.current) {
        reportedRef.current = true;
        setSavingReward(true);
        void onRunComplete(0, runId, {
          won: false,
          guessesUsed: MAX_TRIES,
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
      playTone(500, 0.06);
      setGrid(Array(9).fill(null));
      setSelectedSlot(0);
    }
  }, [
    grid,
    guesses,
    itemsById,
    onRunComplete,
    playTone,
    puzzle,
    recipes,
    runId,
    status,
    streak,
  ]);

  // Aggregate best known Wordle state per tested item ID
  const testedIngredientStates = useMemo(() => {
    const rank: Record<SlotEval, number> = {
      empty: 0,
      absent: 1,
      present: 2,
      correct: 3,
    };
    const map = new Map<number, SlotEval>();
    for (const g of guesses) {
      for (let i = 0; i < 9; i += 1) {
        const id = g.grid[i];
        if (!id) continue;
        const ev = g.evals[i];
        const prev = map.get(id) ?? 'empty';
        if (rank[ev] > rank[prev]) {
          map.set(id, ev);
        }
      }
    }
    return map;
  }, [guesses]);

  const maskedTargetHint = useMemo(() => {
    if (!puzzle) return '';
    return puzzle.target.displayName
      .split(' ')
      .map((word) =>
        word.length <= 2
          ? word
          : `${word[0]}${' _'.repeat(Math.min(6, word.length - 1))}`,
      )
      .join('   ');
  }, [puzzle]);

  if (loadingPuzzle && !puzzle) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-white/70">
        <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
        <p className="text-sm font-medium">
          Fetching live Minecraft items, recipes &amp; assets from online...
        </p>
      </div>
    );
  }

  if (loadError && !puzzle) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-rose-300">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadNewPuzzle()}
          className="h-9 px-4 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retry Online Fetch</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Top Status Strip */}
      <div className="w-full max-w-[720px] flex flex-wrap items-center justify-between gap-2 text-xs text-white/75">
        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          <span>
            Tries{' '}
            <strong className="text-white font-semibold">
              {guesses.length} / {MAX_TRIES}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Streak <strong className="text-white font-semibold">{streak}</strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best{' '}
            <strong className="text-amber-200 font-semibold">
              {Math.max(bestStreak, streak)}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Wins <strong className="text-white font-semibold">{totalWins}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {puzzle && status === 'PLAYING' && !hintRevealed && (
            <button
              type="button"
              onClick={() => setHintRevealed(true)}
              className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>Name Hint</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadNewPuzzle(puzzle?.target.id)}
            disabled={loadingPuzzle}
            className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>New Block</span>
          </button>
        </div>
      </div>

      {/* Mystery Target Clue Banner */}
      {puzzle && (
        <div className="w-full max-w-[720px] rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.06] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Pickaxe className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-white">
                Guess &amp; craft the mystery Minecraft block/item in {MAX_TRIES} tries
              </div>
              <div className="text-[11px] text-white/65 tabular-nums">
                Recipe uses{' '}
                <strong className="text-emerald-300">
                  {puzzle.filledCount}
                </strong>{' '}
                slot{puzzle.filledCount === 1 ? '' : 's'} ·{' '}
                <strong className="text-amber-200">
                  {puzzle.distinctCount}
                </strong>{' '}
                distinct ingredient{puzzle.distinctCount === 1 ? '' : 's'}
                {hintRevealed && (
                  <span className="ml-2 text-amber-200 font-mono">
                    · Clue: {maskedTargetHint}
                  </span>
                )}
              </div>
            </div>
          </div>
          {totalItemsCount > 0 && (
            <span className="text-[11px] text-white/50 tabular-nums">
              {totalItemsCount.toLocaleString()} online items searchable
            </span>
          )}
        </div>
      )}

      {/* Main Two-Column Arena: Left = Attempts & Crafting Table, Right = Online Item Search */}
      <div className="w-full max-w-[720px] grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-4 items-start">
        {/* Left Column: 5 Attempt Grids + Active Crafting Table */}
        <div className="space-y-4">
          {/* 5 Attempt Rows */}
          <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/45">
              <span>Crafting Attempts ({guesses.length}/{MAX_TRIES})</span>
              <div className="flex items-center gap-2 normal-case tracking-normal font-medium">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> Exact
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <span className="w-2 h-2 rounded-sm bg-amber-500 inline-block" /> Elsewhere
                </span>
                <span className="inline-flex items-center gap-1 text-white/50">
                  <span className="w-2 h-2 rounded-sm bg-white/25 inline-block" /> Wrong
                </span>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {Array.from({ length: MAX_TRIES }, (_, attemptIdx) => {
                const attempt = guesses[attemptIdx];
                return (
                  <div
                    key={attemptIdx}
                    className={`rounded-xl border p-1.5 flex flex-col items-center gap-1.5 ${
                      attempt
                        ? 'border-white/15 bg-black/45'
                        : attemptIdx === guesses.length && status === 'PLAYING'
                          ? 'border-emerald-400/45 bg-emerald-500/[0.05]'
                          : 'border-white/8 bg-white/[0.02] opacity-55'
                    }`}
                  >
                    <div className="grid grid-cols-3 gap-0.5 w-full aspect-square">
                      {Array.from({ length: 9 }, (__, slotIdx) => {
                        const itemId = attempt?.grid[slotIdx] ?? null;
                        const ev = attempt?.evals[slotIdx] ?? 'empty';
                        const item = itemId ? itemsById[itemId] : null;
                        const slotStyle =
                          ev === 'correct'
                            ? 'bg-emerald-500/35 border-emerald-400'
                            : ev === 'present'
                              ? 'bg-amber-500/35 border-amber-400'
                              : ev === 'absent'
                                ? 'bg-white/[0.07] border-white/20 opacity-65'
                                : 'bg-black/45 border-white/10';
                        return (
                          <div
                            key={slotIdx}
                            title={item?.displayName || 'Empty'}
                            className={`rounded-[4px] border flex items-center justify-center overflow-hidden ${slotStyle}`}
                          >
                            {item && <McItemIcon item={item} size={18} />}
                          </div>
                        );
                      })}
                    </div>
                    <div className="h-4 w-full flex items-center justify-center">
                      {attempt ? (
                        attempt.craftedItem ? (
                          <div
                            className="inline-flex items-center gap-1 max-w-full"
                            title={attempt.craftedItem.displayName}
                          >
                            <McItemIcon item={attempt.craftedItem} size={14} />
                            <span className="text-[9px] text-white/75 truncate">
                              {attempt.craftedItem.displayName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[9px] text-white/40 truncate">
                            Custom grid
                          </span>
                        )
                      ) : (
                        <span className="text-[9px] text-white/35">
                          Try {attemptIdx + 1}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active 3x3 Crafting Table */}
          <div className="rounded-2xl border border-white/15 bg-gradient-to-b from-white/[0.04] to-black/60 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-white/85">
                3×3 Crafting Grid
                {activeBrush && (
                  <span className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/15 text-[11px] font-medium text-amber-200">
                    Brush: <McItemIcon item={activeBrush} size={14} />
                    <span>{activeBrush.displayName}</span>
                  </span>
                )}
              </div>
              {status === 'PLAYING' && (
                <button
                  type="button"
                  onClick={handleClearGrid}
                  className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-center gap-3 sm:gap-5">
              {/* 3x3 Slots */}
              <div className="grid grid-cols-3 gap-2">
                {grid.map((itemId, idx) => {
                  const item = itemId ? itemsById[itemId] : null;
                  const isSelected = selectedSlot === idx && status === 'PLAYING';
                  return (
                    <div key={idx} className="relative">
                      <button
                        type="button"
                        disabled={status !== 'PLAYING'}
                        onClick={() => handleGridSlotClick(idx)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          handleClearSlot(idx);
                        }}
                        title={
                          item
                            ? `${item.displayName} (click to clear)`
                            : `Slot ${idx + 1} (click to select or paint brush)`
                        }
                        className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-xl border-2 flex items-center justify-center transition-all ${
                          isSelected
                            ? 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_12px_rgba(52,211,153,0.25)]'
                            : item
                              ? 'border-white/25 bg-[#1b1c20] hover:border-white/45'
                              : 'border-white/12 bg-[#121316] hover:border-white/30'
                        } ${status === 'PLAYING' ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {item ? (
                          <McItemIcon item={item} size={40} />
                        ) : (
                          <span className="text-[10px] text-white/20 tabular-nums">
                            {idx + 1}
                          </span>
                        )}
                      </button>
                      {item && status === 'PLAYING' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearSlot(idx);
                          }}
                          aria-label={`Remove ${item.displayName}`}
                          className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/90 border border-white/25 text-white/80 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Arrow + Live Crafted Output Preview */}
              <div className="flex flex-col items-center gap-1.5">
                <span className="text-white/40 text-lg font-bold">→</span>
                <div
                  title={
                    liveCraftedItem
                      ? `Crafts: ${liveCraftedItem.displayName}`
                      : 'No matching recipe yet'
                  }
                  className={`w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-xl border-2 flex items-center justify-center relative ${
                    liveCraftedItem
                      ? 'border-amber-300/60 bg-amber-500/10'
                      : 'border-white/10 bg-black/50'
                  }`}
                >
                  {liveCraftedItem ? (
                    <>
                      <McItemIcon item={liveCraftedItem} size={40} />
                      {liveCraftMatch && liveCraftMatch.count > 1 && (
                        <span className="absolute bottom-1 right-1.5 text-[11px] font-bold text-white drop-shadow">
                          {liveCraftMatch.count}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-white/30 text-center px-1">
                      Result
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-white/65 max-w-[84px] truncate text-center">
                  {liveCraftedItem ? liveCraftedItem.displayName : 'Any shape'}
                </span>
              </div>
            </div>

            {notice && (
              <p className="text-xs text-amber-200 font-medium text-center">
                {notice}
              </p>
            )}

            {status === 'PLAYING' ? (
              <button
                type="button"
                onClick={submitGuess}
                className="w-full h-11 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-lg"
              >
                <Check className="w-4 h-4" />
                <span>
                  Submit Craft Guess ({guesses.length + 1}/{MAX_TRIES})
                </span>
              </button>
            ) : (
              puzzle && (
                <div className="rounded-xl border border-white/15 bg-black/60 p-3.5 space-y-2.5 text-center">
                  <div className="flex items-center justify-center gap-2.5">
                    <McItemIcon item={puzzle.target} size={36} />
                    <div className="text-left">
                      <div
                        className={`text-sm font-bold ${
                          status === 'WON' ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {status === 'WON'
                          ? `Crafted in ${guesses.length}/${MAX_TRIES}!`
                          : 'Out of tries!'}
                      </div>
                      <div className="text-xs text-white/80">
                        Target block:{' '}
                        <strong className="text-white">
                          {puzzle.target.displayName}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Reveal canonical recipe if lost */}
                  {status === 'LOST' && puzzle.targetVariants[0] && (
                    <div className="flex flex-col items-center gap-1 pt-1">
                      <span className="text-[10px] uppercase tracking-wider text-white/45">
                        Correct Recipe
                      </span>
                      <div className="grid grid-cols-3 gap-1 p-1.5 rounded-lg bg-white/[0.04] border border-white/10">
                        {puzzle.targetVariants[0].map((id, sIdx) => {
                          const reqItem = id ? itemsById[id] : null;
                          return (
                            <div
                              key={sIdx}
                              title={reqItem?.displayName || 'Empty'}
                              className="w-8 h-8 rounded bg-black/50 border border-white/10 flex items-center justify-center"
                            >
                              {reqItem && <McItemIcon item={reqItem} size={22} />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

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
                          ? ` (incl. +${lastResult.newBestBonus} PB)`
                          : ''}
                      </span>
                    ) : (
                      <span className="text-white/60">
                        Solve within {MAX_TRIES} tries for +{MCWORDLE_WIN_BASE_STARS}+ ⭐
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void loadNewPuzzle(puzzle.target.id)}
                    className="w-full h-10 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Next Mystery Block</span>
                  </button>
                </div>
              )
            )}
          </div>
        </div>

        {/* Right Column: Live Online Item Search (No Static Catalog!) */}
        <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-4 space-y-3.5">
          <div className="space-y-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/75">
              Online Minecraft Item Search
            </h3>
            <p className="text-[11px] text-white/55">
              Search any item or block in Minecraft — assets &amp; icons are fetched live from online.
            </p>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search item (e.g. oak planks, redstone, diamond)..."
              className="w-full h-10 pl-9 pr-8 rounded-xl discord-glass-input text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-emerald-400/50"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/50 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Brush helper */}
          {activeBrush && (
            <div className="flex items-center justify-between rounded-xl bg-white/[0.04] border border-white/10 px-3 py-1.5 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <McItemIcon item={activeBrush} size={20} />
                <span className="text-white/85 truncate">
                  Active brush: <strong>{activeBrush.displayName}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveBrush(null)}
                className="text-white/55 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Eraser className="w-3 h-3" />
                <span>Clear</span>
              </button>
            </div>
          )}

          {/* Live Search Results */}
          <div className="min-h-[180px] max-h-[290px] overflow-y-auto pr-1">
            {!searchQuery.trim() ? (
              <div className="h-[180px] rounded-xl border border-dashed border-white/12 flex flex-col items-center justify-center text-center px-4 gap-1.5 text-white/45">
                <Search className="w-5 h-5 text-white/30" />
                <p className="text-xs font-medium text-white/65">
                  Type an item name above to search all Minecraft items
                </p>
                <p className="text-[11px] text-white/40">
                  Every icon &amp; recipe is fetched online on demand — no pre-loaded catalog.
                </p>
              </div>
            ) : searching ? (
              <div className="h-[180px] flex items-center justify-center gap-2 text-xs text-white/60">
                <Loader2 className="w-4 h-4 animate-spin text-emerald-300" />
                <span>Searching Minecraft items...</span>
              </div>
            ) : searchResults.length === 0 ? (
              <div className="h-[180px] flex items-center justify-center text-xs text-white/50 text-center px-4">
                No Minecraft items matched &ldquo;{searchQuery.trim()}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {searchResults.map((item) => {
                  const clueState = testedIngredientStates.get(item.id);
                  const borderCls =
                    clueState === 'correct'
                      ? 'border-emerald-400/60 bg-emerald-500/15'
                      : clueState === 'present'
                        ? 'border-amber-400/60 bg-amber-500/15'
                        : clueState === 'absent'
                          ? 'border-white/10 bg-white/[0.02] opacity-55'
                          : activeBrush?.id === item.id
                            ? 'border-white/50 bg-white/[0.12]'
                            : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.1] hover:border-white/25';

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={status !== 'PLAYING'}
                      onClick={() => handleSearchItemPick(item)}
                      className={`rounded-xl border px-2 py-2 flex items-center gap-2 text-left transition-all cursor-pointer disabled:opacity-50 ${borderCls}`}
                    >
                      <McItemIcon item={item} size={24} />
                      <span className="text-[11px] font-medium text-white/90 leading-tight line-clamp-2">
                        {item.displayName}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Items Used / Tested This Session (Quick Re-pick) */}
          {recentItems.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-white/10">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/45">
                Recently Searched &amp; Tested
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentItems.map((item) => {
                  const clueState = testedIngredientStates.get(item.id);
                  const chipStyle =
                    clueState === 'correct'
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : clueState === 'present'
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                        : clueState === 'absent'
                          ? 'border-white/10 bg-white/[0.02] text-white/45'
                          : 'border-white/15 bg-white/[0.05] text-white/85 hover:bg-white/[0.1]';
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={status !== 'PLAYING'}
                      onClick={() => handleSearchItemPick(item)}
                      title={item.displayName}
                      className={`h-8 px-2 rounded-lg border inline-flex items-center gap-1.5 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${chipStyle}`}
                    >
                      <McItemIcon item={item} size={18} />
                      <span className="max-w-[95px] truncate">
                        {item.displayName}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="text-xs text-white/50 text-center">
        Click a slot, search any Minecraft item, and submit your 3×3 craft · 5 tries to win +{MCWORDLE_WIN_BASE_STARS}+ ⭐
      </p>
    </div>
  );
}
