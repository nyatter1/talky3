import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GameStatus = 'PLAYING' | 'WON_CONTINUE' | 'GAME_OVER';
type MoveDir = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

interface Game2048Props {
  bestScore: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
  ) => Promise<RecordMinigameRunResult | null>;
}

const SIZE = 4;

const TILE_STYLES: Record<number, { bg: string; text: string }> = {
  0: { bg: 'bg-[#cdc1b4]/25', text: '' },
  2: { bg: 'bg-[#eee4da]', text: 'text-[#776e65]' },
  4: { bg: 'bg-[#ede0c8]', text: 'text-[#776e65]' },
  8: { bg: 'bg-[#f2b179]', text: 'text-white' },
  16: { bg: 'bg-[#f59563]', text: 'text-white' },
  32: { bg: 'bg-[#f67c5f]', text: 'text-white' },
  64: { bg: 'bg-[#f65e3b]', text: 'text-white' },
  128: { bg: 'bg-[#edcf72]', text: 'text-white' },
  256: { bg: 'bg-[#edcc61]', text: 'text-white' },
  512: { bg: 'bg-[#edc850]', text: 'text-white' },
  1024: { bg: 'bg-[#edc53f]', text: 'text-white' },
  2048: { bg: 'bg-[#edc22e]', text: 'text-white shadow-[0_0_24px_rgba(237,194,46,0.6)]' },
};

function makeRunId(): string {
  return `g2048_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function emptyBoard(): number[][] {
  return Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0));
}

function addRandomTile(board: number[][]): number[][] {
  const next = board.map((r) => [...r]);
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return next;
  const [rr, cc] = empty[Math.floor(Math.random() * empty.length)];
  next[rr][cc] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function createInitialBoard(): number[][] {
  return addRandomTile(addRandomTile(emptyBoard()));
}

function slideLineLeft(line: number[]): {
  result: number[];
  gained: number;
  moved: boolean;
} {
  const nonZero = line.filter((n) => n !== 0);
  const merged: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i += 1) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      gained += val;
      i += 1;
    } else {
      merged.push(nonZero[i]);
    }
  }
  while (merged.length < SIZE) merged.push(0);
  const moved = merged.some((v, idx) => v !== line[idx]);
  return { result: merged, gained, moved };
}

function moveBoard(
  board: number[][],
  dir: MoveDir,
): { next: number[][]; gained: number; moved: boolean } {
  const next = emptyBoard();
  let gained = 0;
  let moved = false;

  if (dir === 'LEFT' || dir === 'RIGHT') {
    for (let r = 0; r < SIZE; r += 1) {
      const row = dir === 'LEFT' ? [...board[r]] : [...board[r]].reverse();
      const res = slideLineLeft(row);
      const finalRow = dir === 'LEFT' ? res.result : [...res.result].reverse();
      next[r] = finalRow;
      gained += res.gained;
      if (res.moved) moved = true;
    }
  } else {
    for (let c = 0; c < SIZE; c += 1) {
      const col = [board[0][c], board[1][c], board[2][c], board[3][c]];
      const oriented = dir === 'UP' ? col : [...col].reverse();
      const res = slideLineLeft(oriented);
      const finalCol = dir === 'UP' ? res.result : [...res.result].reverse();
      for (let r = 0; r < SIZE; r += 1) {
        next[r][c] = finalCol[r];
      }
      gained += res.gained;
      if (res.moved) moved = true;
    }
  }

  return { next, gained, moved };
}

function hasAnyMove(board: number[][]): boolean {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === 0) return true;
      if (c + 1 < SIZE && board[r][c] === board[r][c + 1]) return true;
      if (r + 1 < SIZE && board[r][c] === board[r + 1][c]) return true;
    }
  }
  return false;
}

export function Game2048({
  bestScore,
  muted,
  onRunComplete,
}: Game2048Props) {
  const [board, setBoard] = useState<number[][]>(() => createInitialBoard());
  const [score, setScore] = useState(0);
  const [status, setStatus] = useState<GameStatus>('PLAYING');
  const [winDismissed, setWinDismissed] = useState(false);
  const [runId, setRunId] = useState<string>(() => makeRunId());
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const reportedRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const playPop = useCallback((freq: number) => {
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
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
    } catch {
      // Ignore audio errors
    }
  }, []);

  const submitFinalScore = useCallback(
    (finalScore: number, currentRunId: string) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setSavingReward(true);
      void onRunComplete(finalScore, currentRunId)
        .then((res) => {
          if (res) setLastResult(res);
        })
        .finally(() => {
          setSavingReward(false);
        });
    },
    [onRunComplete],
  );

  const startNewGame = useCallback(() => {
    if (!reportedRef.current && score >= 250) {
      submitFinalScore(score, runId);
    }
    setBoard(createInitialBoard());
    setScore(0);
    setStatus('PLAYING');
    setWinDismissed(false);
    setLastResult(null);
    setSavingReward(false);
    setRunId(makeRunId());
    reportedRef.current = false;
  }, [runId, score, submitFinalScore]);

  const handleMove = useCallback(
    (dir: MoveDir) => {
      if (status === 'GAME_OVER') return;
      if (status === 'WON_CONTINUE' && !winDismissed) return;

      const { next, gained, moved } = moveBoard(board, dir);
      if (!moved) return;

      const spawned = addRandomTile(next);
      const nextScore = score + gained;
      setBoard(spawned);
      setScore(nextScore);
      playPop(gained > 0 ? 520 : 280);

      const reached2048 = spawned.some((r) => r.some((v) => v >= 2048));
      if (reached2048 && !winDismissed) {
        setStatus('WON_CONTINUE');
        return;
      }

      if (!hasAnyMove(spawned)) {
        setStatus('GAME_OVER');
        submitFinalScore(nextScore, runId);
      }
    },
    [board, playPop, runId, score, status, submitFinalScore, winDismissed],
  );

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
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        handleMove('UP');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        handleMove('DOWN');
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        handleMove('LEFT');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        handleMove('RIGHT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMove]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );

  return (
    <div className="flex flex-col items-center gap-4 max-w-md mx-auto">
      {/* Header Strip */}
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-xs text-white/80 tabular-nums">
          <span>
            Score{' '}
            <strong className="text-white font-semibold">
              {score.toLocaleString()}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best{' '}
            <strong className="text-amber-200 font-semibold">
              {effectiveBest.toLocaleString()}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={startNewGame}
          className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Game</span>
        </button>
      </div>

      {/* Classic 4x4 2048 Board */}
      <div
        className="relative w-full max-w-[360px] aspect-square rounded-2xl bg-[#bbada0] p-3 grid grid-cols-4 gap-2.5 shadow-2xl select-none touch-none"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const t = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.hypot(dx, dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            handleMove(dx > 0 ? 'RIGHT' : 'LEFT');
          } else {
            handleMove(dy > 0 ? 'DOWN' : 'UP');
          }
        }}
      >
        {board.flatMap((row, r) =>
          row.map((val, c) => {
            const st = TILE_STYLES[val] ?? {
              bg: 'bg-[#3c3a32]',
              text: 'text-white',
            };
            const fontSize =
              val >= 1024
                ? 'text-xl sm:text-2xl'
                : val >= 128
                  ? 'text-2xl sm:text-3xl'
                  : 'text-3xl sm:text-4xl';
            return (
              <div
                key={`${r}-${c}`}
                className={`rounded-xl flex items-center justify-center font-extrabold tabular-nums transition-all duration-100 ${st.bg} ${st.text} ${fontSize}`}
              >
                {val > 0 ? val : ''}
              </div>
            );
          }),
        )}

        {status === 'WON_CONTINUE' && !winDismissed && (
          <div className="absolute inset-0 rounded-2xl bg-[#edc22e]/85 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center gap-4">
            <div className="space-y-1">
              <h3 className="text-2xl font-extrabold text-white">You reached 2048!</h3>
              <p className="text-xs text-white/90">
                Keep merging tiles for an even bigger score, or cash out now.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setWinDismissed(true);
                  setStatus('PLAYING');
                }}
                className="h-9 px-4 rounded-xl bg-white text-black text-xs font-bold hover:bg-white/90 cursor-pointer"
              >
                Keep Playing
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus('GAME_OVER');
                  submitFinalScore(score, runId);
                }}
                className="h-9 px-4 rounded-xl bg-black/75 text-white text-xs font-bold hover:bg-black cursor-pointer"
              >
                Claim Stars
              </button>
            </div>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl mac-glass border border-white/20 p-4 space-y-3 text-center">
              <h3 className="text-base font-bold text-white">Game Over</h3>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2">
                  <div className="text-[11px] text-white/55">Score</div>
                  <div className="text-base font-bold text-white tabular-nums">
                    {score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2">
                  <div className="text-[11px] text-white/55">Best</div>
                  <div className="text-base font-bold text-amber-200 tabular-nums">
                    {effectiveBest.toLocaleString()}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2 flex items-center justify-center gap-2 text-xs">
                <img
                  src="/stars.png"
                  alt=""
                  className="w-4 h-4 object-contain shrink-0"
                />
                {savingReward ? (
                  <span className="text-amber-100/80">Crediting Stars...</span>
                ) : lastResult && lastResult.starsEarned > 0 ? (
                  <span className="text-amber-100 font-semibold tabular-nums">
                    +{lastResult.starsEarned.toLocaleString()} Stars earned
                  </span>
                ) : (
                  <span className="text-white/70">+1 Star per 250 pts</span>
                )}
              </div>
              <button
                type="button"
                onClick={startNewGame}
                className="w-full h-9 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/90 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-white/50 text-center">
        Use Arrow keys, WASD, or swipe tiles · +1 Star per 250 pts
      </p>
    </div>
  );
}
