import { useCallback, useEffect, useRef, useState } from 'react';
import { Bomb, Flag } from 'lucide-react';
import type { MinigameRunMeta, RecordMinigameRunResult } from '../lib/minigames';

type Difficulty = 'beginner' | 'intermediate' | 'expert';
type GameStatus = 'READY' | 'PLAYING' | 'WON' | 'LOST';

interface CellState {
  isMine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
  exploded?: boolean;
}

interface MinesweeperGameProps {
  totalWins: number;
  bestTimeSec: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

const PRESETS: Record<
  Difficulty,
  { label: string; cols: number; rows: number; mines: number; stars: number }
> = {
  beginner: { label: 'Beginner 9×9', cols: 9, rows: 9, mines: 10, stars: 25 },
  intermediate: {
    label: 'Intermediate 16×16',
    cols: 16,
    rows: 16,
    mines: 40,
    stars: 60,
  },
  expert: { label: 'Expert 30×16', cols: 30, rows: 16, mines: 99, stars: 120 },
};

const NUM_COLORS: Record<number, string> = {
  1: '#0000FF',
  2: '#008000',
  3: '#FF0000',
  4: '#000080',
  5: '#800000',
  6: '#008080',
  7: '#000000',
  8: '#6b7280',
};

function makeRunId(): string {
  return `ms_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyGrid(rows: number, cols: number): CellState[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({
      isMine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  );
}

function populateMines(
  grid: CellState[][],
  rows: number,
  cols: number,
  mines: number,
  safeRow: number,
  safeCol: number,
): CellState[][] {
  const next = grid.map((r) => r.map((c) => ({ ...c })));
  const candidates: Array<[number, number]> = [];
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (Math.abs(r - safeRow) <= 1 && Math.abs(c - safeCol) <= 1) continue;
      candidates.push([r, c]);
    }
  }

  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  for (let i = 0; i < Math.min(mines, candidates.length); i += 1) {
    const [mr, mc] = candidates[i];
    next[mr][mc].isMine = true;
  }

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (next[r][c].isMine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && next[nr][nc].isMine) {
            count += 1;
          }
        }
      }
      next[r][c].adjacent = count;
    }
  }
  return next;
}

function formatLed(val: number): string {
  const clamped = Math.max(-99, Math.min(999, Math.floor(val)));
  if (clamped < 0) return `-${String(Math.abs(clamped)).padStart(2, '0')}`;
  return String(clamped).padStart(3, '0');
}

export function MinesweeperGame({
  totalWins,
  bestTimeSec,
  muted,
  onRunComplete,
}: MinesweeperGameProps) {
  const [difficulty, setDifficulty] = useState<Difficulty>('beginner');
  const [grid, setGrid] = useState<CellState[][]>(() =>
    createEmptyGrid(PRESETS.beginner.rows, PRESETS.beginner.cols),
  );
  const [status, setStatus] = useState<GameStatus>('READY');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [pressingFace, setPressingFace] = useState(false);
  const [runId, setRunId] = useState<string>(() => makeRunId());
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const reportedRef = useRef(false);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const spec = PRESETS[difficulty];

  const playTone = useCallback(
    (freq: number, dur = 0.05, type: OscillatorType = 'triangle', vol = 0.05) => {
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
        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur);
      } catch {
        // Ignore audio context errors
      }
    },
    [],
  );

  // Live seconds timer
  useEffect(() => {
    if (status !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => Math.min(999, prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const resetBoard = useCallback((nextDiff: Difficulty = difficulty) => {
    const p = PRESETS[nextDiff];
    setGrid(createEmptyGrid(p.rows, p.cols));
    setStatus('READY');
    setElapsedSec(0);
    setLastResult(null);
    setSavingReward(false);
    setRunId(makeRunId());
    reportedRef.current = false;
  }, [difficulty]);

  const completeRound = useCallback(
    (won: boolean, timeSec: number) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setSavingReward(true);
      void onRunComplete(won ? Math.max(1, timeSec) : 0, runId, {
        won,
        difficulty,
        elapsedSec: Math.max(1, timeSec),
      })
        .then((res) => {
          if (res) setLastResult(res);
        })
        .finally(() => {
          setSavingReward(false);
        });
    },
    [difficulty, onRunComplete, runId],
  );

  const checkWin = (board: CellState[][]): boolean => {
    let hiddenSafe = 0;
    for (let r = 0; r < spec.rows; r += 1) {
      for (let c = 0; c < spec.cols; c += 1) {
        if (!board[r][c].isMine && !board[r][c].revealed) {
          hiddenSafe += 1;
        }
      }
    }
    return hiddenSafe === 0;
  };

  const revealFlood = (
    board: CellState[][],
    startR: number,
    startC: number,
  ): { next: CellState[][]; hitMine: boolean } => {
    const next = board.map((r) => r.map((c) => ({ ...c })));
    const target = next[startR][startC];
    if (target.flagged || target.revealed) {
      return { next, hitMine: false };
    }

    if (target.isMine) {
      target.revealed = true;
      target.exploded = true;
      for (let r = 0; r < spec.rows; r += 1) {
        for (let c = 0; c < spec.cols; c += 1) {
          if (next[r][c].isMine) next[r][c].revealed = true;
        }
      }
      return { next, hitMine: true };
    }

    const queue: Array<[number, number]> = [[startR, startC]];
    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      const cell = next[cr][cc];
      if (cell.revealed || cell.flagged) continue;
      cell.revealed = true;
      if (cell.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const nr = cr + dr;
            const nc = cc + dc;
            if (
              nr >= 0 &&
              nr < spec.rows &&
              nc >= 0 &&
              nc < spec.cols &&
              !next[nr][nc].revealed &&
              !next[nr][nc].flagged
            ) {
              queue.push([nr, nc]);
            }
          }
        }
      }
    }
    return { next, hitMine: false };
  };

  const handleToggleFlag = (r: number, c: number) => {
    if (status === 'WON' || status === 'LOST') return;
    if (grid[r][c].revealed) return;
    const next = grid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].flagged = !next[r][c].flagged;
    setGrid(next);
    playTone(next[r][c].flagged ? 520 : 380, 0.04, 'sine', 0.04);
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'WON' || status === 'LOST') return;

    if (flagMode && status === 'PLAYING' && !grid[r][c].revealed) {
      handleToggleFlag(r, c);
      return;
    }

    let workingGrid = grid;
    let curStatus = status;

    if (curStatus === 'READY') {
      workingGrid = populateMines(grid, spec.rows, spec.cols, spec.mines, r, c);
      curStatus = 'PLAYING';
      setStatus('PLAYING');
    }

    const clicked = workingGrid[r][c];
    if (clicked.flagged) return;

    // Classic chord click on revealed number when surrounding flags == adjacent
    if (clicked.revealed && clicked.adjacent > 0) {
      let flagsAround = 0;
      const neighbors: Array<[number, number]> = [];
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < spec.rows && nc >= 0 && nc < spec.cols) {
            if (workingGrid[nr][nc].flagged) flagsAround += 1;
            else if (!workingGrid[nr][nc].revealed) neighbors.push([nr, nc]);
          }
        }
      }
      if (flagsAround !== clicked.adjacent || neighbors.length === 0) return;

      let chordBoard = workingGrid;
      for (const [nr, nc] of neighbors) {
        const res = revealFlood(chordBoard, nr, nc);
        chordBoard = res.next;
        if (res.hitMine) {
          setGrid(chordBoard);
          setStatus('LOST');
          playTone(110, 0.25, 'sawtooth', 0.07);
          completeRound(false, elapsedSec);
          return;
        }
      }
      setGrid(chordBoard);
      if (checkWin(chordBoard)) {
        // Auto-flag remaining mines on win
        const wonBoard = chordBoard.map((row) =>
          row.map((cell) => (cell.isMine ? { ...cell, flagged: true } : cell)),
        );
        setGrid(wonBoard);
        setStatus('WON');
        playTone(880, 0.16, 'triangle', 0.08);
        completeRound(true, Math.max(1, elapsedSec));
      } else {
        playTone(460, 0.035, 'triangle', 0.035);
      }
      return;
    }

    if (clicked.revealed) return;

    const { next, hitMine } = revealFlood(workingGrid, r, c);
    if (hitMine) {
      setGrid(next);
      setStatus('LOST');
      playTone(110, 0.25, 'sawtooth', 0.07);
      completeRound(false, elapsedSec);
      return;
    }

    if (checkWin(next)) {
      const wonBoard = next.map((row) =>
        row.map((cell) => (cell.isMine ? { ...cell, flagged: true } : cell)),
      );
      setGrid(wonBoard);
      setStatus('WON');
      playTone(880, 0.16, 'triangle', 0.08);
      completeRound(true, Math.max(1, elapsedSec));
    } else {
      setGrid(next);
      playTone(460, 0.035, 'triangle', 0.035);
    }
  };

  const flagCount = grid
    .flat()
    .reduce((sum, cell) => sum + (cell.flagged ? 1 : 0), 0);
  const minesLeft = spec.mines - flagCount;

  const faceIcon =
    status === 'WON'
      ? '😎'
      : status === 'LOST'
        ? '😵'
        : pressingFace
          ? '😮'
          : '🙂';

  const cellSizeClass =
    difficulty === 'expert'
      ? 'w-6 h-6 text-xs'
      : difficulty === 'intermediate'
        ? 'w-7 h-7 text-xs'
        : 'w-9 h-9 text-sm';

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Difficulty + Stats Strip */}
      <div className="w-full max-w-2xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['beginner', 'intermediate', 'expert'] as const).map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => {
                setDifficulty(diff);
                resetBoard(diff);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                difficulty === diff
                  ? 'bg-white text-black font-semibold'
                  : 'bg-white/[0.05] border border-white/10 text-white/70 hover:text-white hover:bg-white/[0.1]'
              }`}
            >
              {PRESETS[diff].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-white/75 tabular-nums">
          <span>
            Clears{' '}
            <strong className="text-emerald-300 font-semibold">
              {totalWins}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best Time{' '}
            <strong className="text-amber-200 font-semibold">
              {bestTimeSec > 0 ? `${bestTimeSec}s` : '—'}
            </strong>
          </span>
          <span className="text-white/25">·</span>
          <button
            type="button"
            onClick={() => setFlagMode((prev) => !prev)}
            className={`h-7 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              flagMode
                ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                : 'bg-white/[0.05] border-white/12 text-white/75 hover:text-white'
            }`}
          >
            <Flag className="w-3 h-3" />
            <span>{flagMode ? 'Flag Mode On' : 'Dig Mode'}</span>
          </button>
        </div>
      </div>

      {/* Classic 1:1 Windows Beveled Minesweeper Cabinet */}
      <div className="max-w-full overflow-x-auto pb-1">
        <div className="inline-block bg-[#c0c0c0] p-2.5 border-t-[3px] border-l-[3px] border-white border-r-[3px] border-b-[3px] border-r-[#808080] border-b-[#808080] shadow-2xl select-none">
          {/* Top LCD Counter & Smiley Header */}
          <div className="mb-2.5 px-2 py-1.5 bg-[#c0c0c0] border-t-2 border-l-2 border-[#808080] border-r-2 border-b-2 border-r-white border-b-white flex items-center justify-between gap-4">
            <div
              className="bg-black px-1.5 py-0.5 text-[#ff1e1e] text-xl font-bold tracking-widest leading-none border border-[#808080] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatLed(minesLeft)}
            </div>

            <button
              type="button"
              onClick={() => resetBoard()}
              title="Reset board"
              className="w-8 h-8 bg-[#c0c0c0] border-t-2 border-l-2 border-white border-r-2 border-b-2 border-r-[#808080] border-b-[#808080] active:border-t-[#808080] active:border-l-[#808080] active:border-r-white active:border-b-white flex items-center justify-center text-lg leading-none cursor-pointer"
            >
              {faceIcon}
            </button>

            <div
              className="bg-black px-1.5 py-0.5 text-[#ff1e1e] text-xl font-bold tracking-widest leading-none border border-[#808080] tabular-nums"
              style={{ fontFamily: 'var(--font-mono)' }}
            >
              {formatLed(elapsedSec)}
            </div>
          </div>

          {/* Tile Grid */}
          <div
            className="grid bg-[#808080] border-t-2 border-l-2 border-[#808080] border-r-2 border-b-2 border-r-white border-b-white"
            style={{
              gridTemplateColumns: `repeat(${spec.cols}, minmax(0, 1fr))`,
            }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                if (!cell.revealed) {
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onMouseDown={() => setPressingFace(true)}
                      onMouseUp={() => setPressingFace(false)}
                      onMouseLeave={() => setPressingFace(false)}
                      onClick={() => handleCellClick(r, c)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        handleToggleFlag(r, c);
                      }}
                      className={`${cellSizeClass} bg-[#c0c0c0] border-t-2 border-l-2 border-white border-r-2 border-b-2 border-r-[#808080] border-b-[#808080] active:border-[#808080] flex items-center justify-center font-bold cursor-pointer`}
                    >
                      {cell.flagged && (
                        <Flag className="w-3.5 h-3.5 text-red-600 fill-red-600" />
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellClick(r, c)}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`${cellSizeClass} ${
                      cell.exploded ? 'bg-red-600' : 'bg-[#c0c0c0]'
                    } border border-[#9e9e9e] flex items-center justify-center font-extrabold leading-none`}
                    style={{
                      color:
                        !cell.isMine && cell.adjacent > 0
                          ? NUM_COLORS[cell.adjacent]
                          : undefined,
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {cell.isMine ? (
                      <Bomb className="w-3.5 h-3.5 text-black fill-black" />
                    ) : cell.adjacent > 0 ? (
                      cell.adjacent
                    ) : null}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      {/* Win / Loss Star Banner */}
      {(status === 'WON' || status === 'LOST') && (
        <div className="w-full max-w-md rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 flex items-center justify-between gap-3">
          <div className="space-y-0.5 text-xs">
            <div
              className={`font-bold ${
                status === 'WON' ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {status === 'WON'
                ? `Board Cleared in ${elapsedSec}s!`
                : 'Boom! Hit a mine.'}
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
                  <span>
                    +{lastResult.starsEarned} Stars earned
                    {lastResult.newBestBonus > 0
                      ? ` (incl. +${lastResult.newBestBonus} best time bonus)`
                      : ''}
                  </span>
                ) : (
                  <span>+{spec.stars}+ Stars reward</span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => resetBoard()}
            className="h-8 px-3.5 rounded-lg bg-white text-black text-xs font-bold hover:bg-white/90 transition-colors whitespace-nowrap cursor-pointer"
          >
            Play Again
          </button>
        </div>
      )}

      <p className="text-xs text-white/50 text-center">
        Left-click to dig or chord a number · Right-click (or toggle Flag Mode)
        to place flags · +{spec.stars}+ Stars on clear
      </p>
    </div>
  );
}
