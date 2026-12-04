import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
} from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';

interface TetrisGameProps {
  bestScore: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
  ) => Promise<RecordMinigameRunResult | null>;
}

const COLS = 10;
const VISIBLE_ROWS = 20;
const HIDDEN_ROWS = 2;
const TOTAL_ROWS = VISIBLE_ROWS + HIDDEN_ROWS;
const CELL = 26;
const BOARD_W = COLS * CELL; // 260
const BOARD_H = VISIBLE_ROWS * CELL; // 520

const PIECE_COLORS: Record<PieceType, { fill: string; light: string; dark: string }> = {
  I: { fill: '#06b6d4', light: '#67e8f9', dark: '#0e7490' },
  O: { fill: '#eab308', light: '#fde047', dark: '#a16207' },
  T: { fill: '#a855f7', light: '#d8b4fe', dark: '#6b21a8' },
  S: { fill: '#22c55e', light: '#86efac', dark: '#15803d' },
  Z: { fill: '#ef4444', light: '#fca5a5', dark: '#b91c1c' },
  J: { fill: '#3b82f6', light: '#93c5fd', dark: '#1d4ed8' },
  L: { fill: '#f97316', light: '#fdba74', dark: '#c2410c' },
};

// Base 4x4 or 3x3 rotation matrices
const SHAPES: Record<PieceType, number[][][]> = {
  I: [
    [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
      [0, 0, 1, 0],
    ],
    [
      [0, 0, 0, 0],
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
      [0, 1, 0, 0],
    ],
  ],
  O: [
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
      [0, 0, 0, 0],
    ],
  ],
  T: [
    [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  S: [
    [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 0, 0],
      [0, 1, 1],
      [1, 1, 0],
    ],
    [
      [1, 0, 0],
      [1, 1, 0],
      [0, 1, 0],
    ],
  ],
  Z: [
    [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
  ],
  J: [
    [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [0, 0, 1],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0],
    ],
  ],
  L: [
    [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
    [
      [0, 1, 0],
      [0, 1, 0],
      [0, 1, 1],
    ],
    [
      [0, 0, 0],
      [1, 1, 1],
      [1, 0, 0],
    ],
    [
      [1, 1, 0],
      [0, 1, 0],
      [0, 1, 0],
    ],
  ],
};

// SRS Wall Kick tables (y inverted to +y = down)
const JLSTZ_KICKS: Record<string, Array<[number, number]>> = {
  '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};

const I_KICKS: Record<string, Array<[number, number]>> = {
  '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

function makeRunId(): string {
  return `tt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyBoard(): (PieceType | null)[][] {
  return Array.from({ length: TOTAL_ROWS }, () =>
    Array<PieceType | null>(COLS).fill(null),
  );
}

function makeBag(): PieceType[] {
  const bag: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function MiniPiecePreview({
  type,
  label,
}: {
  type: PieceType | null;
  label?: string;
}) {
  const matrix = type ? SHAPES[type][0] : null;
  const cols = matrix ? matrix[0].length : 4;
  return (
    <div className="flex flex-col items-center gap-1">
      {label && (
        <span className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
          {label}
        </span>
      )}
      <div className="w-16 h-12 rounded-lg bg-black/50 border border-white/10 flex items-center justify-center p-1.5">
        {matrix && type ? (
          <div
            className="grid gap-[1px]"
            style={{ gridTemplateColumns: `repeat(${cols}, 10px)` }}
          >
            {matrix.flatMap((row, r) =>
              row.map((val, c) => (
                <div
                  key={`${r}-${c}`}
                  className="w-[10px] h-[10px] rounded-[1.5px]"
                  style={
                    val
                      ? {
                          backgroundColor: PIECE_COLORS[type].fill,
                          boxShadow: `inset 1.5px 1.5px 0 ${PIECE_COLORS[type].light}, inset -1.5px -1.5px 0 ${PIECE_COLORS[type].dark}`,
                        }
                      : undefined
                  }
                />
              )),
            )}
          </div>
        ) : (
          <span className="text-[10px] text-white/25">—</span>
        )}
      </div>
    </div>
  );
}

export function TetrisGame({
  bestScore,
  muted,
  onRunComplete,
}: TetrisGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [holdPiece, setHoldPiece] = useState<PieceType | null>(null);
  const [nextQueue, setNextQueue] = useState<PieceType[]>([]);
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const mutedRef = useRef(muted);
  const onRunCompleteRef = useRef(onRunComplete);
  mutedRef.current = muted;
  onRunCompleteRef.current = onRunComplete;

  const setPhaseSync = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const playTone = useCallback(
    (freq: number, dur = 0.06, type: OscillatorType = 'square', vol = 0.04) => {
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

  const simRef = useRef({
    board: createEmptyBoard(),
    queue: [...makeBag(), ...makeBag()],
    active: { type: 'T' as PieceType, x: 3, y: 0, rot: 0 },
    hold: null as PieceType | null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    b2b: false,
    dropAccMs: 0,
    lockAccMs: 0,
    lockResets: 0,
    runId: makeRunId(),
    reportedGameOver: false,
  });

  const finishRun = useCallback((finalScore: number, runId: string) => {
    setSavingReward(true);
    void onRunCompleteRef
      .current(finalScore, runId)
      .then((res) => {
        if (res) setLastResult(res);
      })
      .finally(() => {
        setSavingReward(false);
      });
  }, []);

  const collides = (
    board: (PieceType | null)[][],
    type: PieceType,
    x: number,
    y: number,
    rot: number,
  ): boolean => {
    const mat = SHAPES[type][rot];
    for (let r = 0; r < mat.length; r += 1) {
      for (let c = 0; c < mat[r].length; c += 1) {
        if (!mat[r][c]) continue;
        const nx = x + c;
        const ny = y + r;
        if (nx < 0 || nx >= COLS || ny >= TOTAL_ROWS) return true;
        if (ny >= 0 && board[ny][nx] !== null) return true;
      }
    }
    return false;
  };

  const pullNextFromQueue = useCallback((): PieceType => {
    const sim = simRef.current;
    if (sim.queue.length < 7) {
      sim.queue.push(...makeBag());
    }
    const next = sim.queue.shift() ?? 'T';
    setNextQueue(sim.queue.slice(0, 3));
    return next;
  }, []);

  const spawnPiece = useCallback(
    (typeOverride?: PieceType): boolean => {
      const sim = simRef.current;
      const type = typeOverride ?? pullNextFromQueue();
      const startX = type === 'O' ? 3 : 3;
      const startY = type === 'I' ? 0 : 1;
      sim.active = { type, x: startX, y: startY, rot: 0 };
      sim.lockAccMs = 0;
      sim.lockResets = 0;
      sim.dropAccMs = 0;
      if (collides(sim.board, type, startX, startY, 0)) {
        return false;
      }
      return true;
    },
    [pullNextFromQueue],
  );

  const lockActivePiece = useCallback(() => {
    const sim = simRef.current;
    const { type, x, y, rot } = sim.active;
    const mat = SHAPES[type][rot];
    let lockedAboveVisible = true;

    for (let r = 0; r < mat.length; r += 1) {
      for (let c = 0; c < mat[r].length; c += 1) {
        if (!mat[r][c]) continue;
        const by = y + r;
        const bx = x + c;
        if (by >= HIDDEN_ROWS) lockedAboveVisible = false;
        if (by >= 0 && by < TOTAL_ROWS && bx >= 0 && bx < COLS) {
          sim.board[by][bx] = type;
        }
      }
    }

    if (lockedAboveVisible) {
      setPhaseSync('GAME_OVER');
      playTone(130, 0.25, 'sawtooth', 0.06);
      if (!sim.reportedGameOver) {
        sim.reportedGameOver = true;
        finishRun(sim.score, sim.runId);
      }
      return;
    }

    // Clear full rows
    const remaining: (PieceType | null)[][] = [];
    let cleared = 0;
    for (let r = 0; r < TOTAL_ROWS; r += 1) {
      if (sim.board[r].every((cell) => cell !== null)) {
        cleared += 1;
      } else {
        remaining.push(sim.board[r]);
      }
    }
    while (remaining.length < TOTAL_ROWS) {
      remaining.unshift(Array<PieceType | null>(COLS).fill(null));
    }
    sim.board = remaining;

    if (cleared > 0) {
      const basePts = [0, 100, 300, 500, 800][cleared] ?? 800;
      const isDifficult = cleared === 4;
      const multiplier = isDifficult && sim.b2b ? 1.5 : 1;
      sim.b2b = isDifficult;
      sim.score += Math.round(basePts * sim.level * multiplier);
      sim.lines += cleared;
      sim.level = Math.floor(sim.lines / 10) + 1;
      setScore(sim.score);
      setLines(sim.lines);
      setLevel(sim.level);

      if (cleared === 4) {
        playTone(784, 0.14, 'triangle', 0.08);
        setTimeout(() => playTone(1046, 0.18, 'triangle', 0.08), 80);
      } else {
        playTone(540 + cleared * 90, 0.1, 'triangle', 0.07);
      }
    } else {
      playTone(170, 0.04, 'triangle', 0.04);
    }

    sim.holdUsed = false;
    if (!spawnPiece()) {
      setPhaseSync('GAME_OVER');
      playTone(130, 0.25, 'sawtooth', 0.06);
      if (!sim.reportedGameOver) {
        sim.reportedGameOver = true;
        finishRun(sim.score, sim.runId);
      }
    }
  }, [finishRun, playTone, setPhaseSync, spawnPiece]);

  const startNewGame = useCallback(() => {
    const bag = [...makeBag(), ...makeBag()];
    const first = bag.shift() ?? 'T';
    simRef.current = {
      board: createEmptyBoard(),
      queue: bag,
      active: { type: first, x: 3, y: first === 'I' ? 0 : 1, rot: 0 },
      hold: null,
      holdUsed: false,
      score: 0,
      lines: 0,
      level: 1,
      b2b: false,
      dropAccMs: 0,
      lockAccMs: 0,
      lockResets: 0,
      runId: makeRunId(),
      reportedGameOver: false,
    };
    setScore(0);
    setLines(0);
    setLevel(1);
    setHoldPiece(null);
    setNextQueue(bag.slice(0, 3));
    setLastResult(null);
    setSavingReward(false);
    setPhaseSync('PLAYING');
  }, [setPhaseSync]);

  const moveHorizontal = useCallback(
    (dx: number) => {
      if (phaseRef.current !== 'PLAYING') return;
      const sim = simRef.current;
      const { type, x, y, rot } = sim.active;
      if (!collides(sim.board, type, x + dx, y, rot)) {
        sim.active.x += dx;
        if (sim.lockAccMs > 0 && sim.lockResets < 15) {
          sim.lockAccMs = 0;
          sim.lockResets += 1;
        }
        playTone(260, 0.025, 'sine', 0.025);
      }
    },
    [playTone],
  );

  const rotatePiece = useCallback(
    (dir: 1 | -1) => {
      if (phaseRef.current !== 'PLAYING') return;
      const sim = simRef.current;
      const { type, x, y, rot } = sim.active;
      if (type === 'O') return;
      const nextRot = (rot + dir + 4) % 4;
      const kickKey = `${rot}>${nextRot}`;
      const kicks =
        type === 'I'
          ? (I_KICKS[kickKey] ?? [[0, 0]])
          : (JLSTZ_KICKS[kickKey] ?? [[0, 0]]);
      for (const [kx, ky] of kicks) {
        if (!collides(sim.board, type, x + kx, y + ky, nextRot)) {
          sim.active.x += kx;
          sim.active.y += ky;
          sim.active.rot = nextRot;
          if (sim.lockAccMs > 0 && sim.lockResets < 15) {
            sim.lockAccMs = 0;
            sim.lockResets += 1;
          }
          playTone(410, 0.04, 'triangle', 0.04);
          return;
        }
      }
    },
    [playTone],
  );

  const softDrop = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    const { type, x, y, rot } = sim.active;
    if (!collides(sim.board, type, x, y + 1, rot)) {
      sim.active.y += 1;
      sim.dropAccMs = 0;
      sim.score += 1;
      setScore(sim.score);
    }
  }, []);

  const hardDrop = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    const { type, x, rot } = sim.active;
    let dist = 0;
    while (!collides(sim.board, type, x, sim.active.y + 1, rot)) {
      sim.active.y += 1;
      dist += 1;
    }
    sim.score += dist * 2;
    setScore(sim.score);
    playTone(140, 0.06, 'triangle', 0.06);
    lockActivePiece();
  }, [lockActivePiece, playTone]);

  const holdCurrentPiece = useCallback(() => {
    if (phaseRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    if (sim.holdUsed) return;
    const curType = sim.active.type;
    const prevHold = sim.hold;
    sim.hold = curType;
    sim.holdUsed = true;
    setHoldPiece(curType);
    playTone(340, 0.05, 'sine', 0.04);
    if (!spawnPiece(prevHold ?? undefined)) {
      setPhaseSync('GAME_OVER');
      if (!sim.reportedGameOver) {
        sim.reportedGameOver = true;
        finishRun(sim.score, sim.runId);
      }
    }
  }, [finishRun, playTone, setPhaseSync, spawnPiece]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setPhaseSync('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setPhaseSync('PLAYING');
    }
  }, [setPhaseSync]);

  // Keyboard bindings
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
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        moveHorizontal(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        moveHorizontal(1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        softDrop();
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyX') {
        e.preventDefault();
        rotatePiece(1);
      } else if (e.code === 'KeyZ') {
        e.preventDefault();
        rotatePiece(-1);
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (
          phaseRef.current === 'TITLE_MENU' ||
          phaseRef.current === 'GAME_OVER'
        ) {
          startNewGame();
        } else {
          hardDrop();
        }
      } else if (
        e.code === 'KeyC' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight'
      ) {
        e.preventDefault();
        holdCurrentPiece();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hardDrop,
    holdCurrentPiece,
    moveHorizontal,
    rotatePiece,
    softDrop,
    startNewGame,
    togglePause,
  ]);

  // Game tick & rendering loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const drawCell = (
      ctx: CanvasRenderingContext2D,
      gx: number,
      gy: number,
      type: PieceType,
      ghost = false,
    ) => {
      const visRow = gy - HIDDEN_ROWS;
      if (visRow < 0) return;
      const px = gx * CELL;
      const py = visRow * CELL;
      const palette = PIECE_COLORS[type];

      if (ghost) {
        ctx.strokeStyle = palette.fill;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 2, py + 2, CELL - 4, CELL - 4);
        ctx.globalAlpha = 1;
        return;
      }

      ctx.fillStyle = palette.fill;
      ctx.fillRect(px + 1, py + 1, CELL - 2, CELL - 2);

      // Bevel highlights
      ctx.fillStyle = palette.light;
      ctx.fillRect(px + 1, py + 1, CELL - 2, 3);
      ctx.fillRect(px + 1, py + 1, 3, CELL - 2);
      ctx.fillStyle = palette.dark;
      ctx.fillRect(px + 1, py + CELL - 4, CELL - 2, 3);
      ctx.fillRect(px + CELL - 4, py + 1, 3, CELL - 2);
    };

    const loop = (now: number) => {
      const dtMs = Math.min(80, Math.max(1, now - lastTime));
      lastTime = now;

      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        const dropIntervalMs = Math.max(
          75,
          820 * Math.pow(0.84, sim.level - 1),
        );
        const { type, x, y, rot } = sim.active;
        const onGround = collides(sim.board, type, x, y + 1, rot);

        if (onGround) {
          sim.lockAccMs += dtMs;
          if (sim.lockAccMs >= 500) {
            lockActivePiece();
          }
        } else {
          sim.lockAccMs = 0;
          sim.dropAccMs += dtMs;
          if (sim.dropAccMs >= dropIntervalMs) {
            sim.dropAccMs -= dropIntervalMs;
            sim.active.y += 1;
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#07090f';
        ctx.fillRect(0, 0, BOARD_W, BOARD_H);

        // Subtle playfield grid
        ctx.strokeStyle = 'rgba(255,255,255,0.045)';
        ctx.lineWidth = 1;
        for (let c = 1; c < COLS; c += 1) {
          ctx.beginPath();
          ctx.moveTo(c * CELL, 0);
          ctx.lineTo(c * CELL, BOARD_H);
          ctx.stroke();
        }
        for (let r = 1; r < VISIBLE_ROWS; r += 1) {
          ctx.beginPath();
          ctx.moveTo(0, r * CELL);
          ctx.lineTo(BOARD_W, r * CELL);
          ctx.stroke();
        }

        // Placed blocks
        for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r += 1) {
          for (let c = 0; c < COLS; c += 1) {
            const cell = sim.board[r][c];
            if (cell) drawCell(ctx, c, r, cell, false);
          }
        }

        if (phaseRef.current !== 'TITLE_MENU') {
          const { type, x, y, rot } = sim.active;
          const mat = SHAPES[type][rot];

          // Compute ghost row
          let ghostY = y;
          while (!collides(sim.board, type, x, ghostY + 1, rot)) {
            ghostY += 1;
          }

          if (ghostY > y) {
            for (let r = 0; r < mat.length; r += 1) {
              for (let c = 0; c < mat[r].length; c += 1) {
                if (mat[r][c]) {
                  drawCell(ctx, x + c, ghostY + r, type, true);
                }
              }
            }
          }

          // Active piece
          for (let r = 0; r < mat.length; r += 1) {
            for (let c = 0; c < mat[r].length; c += 1) {
              if (mat[r][c]) {
                drawCell(ctx, x + c, y + r, type, false);
              }
            }
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [lockActivePiece]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Top HUD */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-1">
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
          <span className="text-white/25">·</span>
          <span>
            Lines <strong className="text-cyan-300 font-semibold">{lines}</strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Lv <strong className="text-white font-semibold">{level}</strong>
          </span>
        </div>

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <button
            type="button"
            onClick={togglePause}
            className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
          >
            {phase === 'PAUSED' ? (
              <>
                <Play className="w-3 h-3" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="w-3 h-3" />
                <span>Pause</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Main Playfield + Side Hold/Next Panels */}
      <div className="flex items-start justify-center gap-3 w-full">
        {/* Hold Panel */}
        <div className="hidden sm:flex flex-col gap-3">
          <MiniPiecePreview type={holdPiece} label="Hold" />
        </div>

        {/* Playfield Canvas */}
        <div className="relative w-[260px] h-[520px] rounded-xl overflow-hidden border-2 border-white/18 bg-[#07090f] shadow-2xl select-none shrink-0">
          <canvas ref={canvasRef} width={BOARD_W} height={BOARD_H} />

          {phase === 'TITLE_MENU' && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-5 text-center">
              <div className="rounded-2xl mac-glass border border-white/20 p-5 w-full space-y-4 shadow-2xl">
                <div className="space-y-1">
                  <h3
                    className="text-xl font-extrabold tracking-wider text-cyan-300"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    TETRIS
                  </h3>
                  <p className="text-xs text-white/65">
                    Guideline 7-bag Tetris with SRS wall kicks, Hold slot, and
                    Ghost piece.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="w-full h-10 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Game</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'PAUSED' && (
            <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
              <h3 className="text-lg font-bold text-white">Paused</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePause}
                  className="h-9 px-4 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              </div>
            </div>
          )}

          {phase === 'GAME_OVER' && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
              <div className="w-full rounded-2xl mac-glass border border-white/20 p-4 space-y-3 text-center shadow-2xl">
                <h3 className="text-base font-bold text-white">Top Out</h3>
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
                    <span className="text-white/70">
                      +1 Star per 200 pts
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={startNewGame}
                  className="w-full h-9 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Next Queue Panel */}
        <div className="flex flex-col gap-2">
          <div className="sm:hidden">
            <MiniPiecePreview type={holdPiece} label="Hold" />
          </div>
          {nextQueue.slice(0, 3).map((p, idx) => (
            <MiniPiecePreview
              key={`${p}-${idx}`}
              type={p}
              label={idx === 0 ? 'Next' : undefined}
            />
          ))}
        </div>
      </div>

      {/* Tactile Arcade Touch Controls */}
      <div className="flex flex-wrap items-center justify-center gap-2 select-none">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveHorizontal(-1);
          }}
          aria-label="Move left"
          className="w-11 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            softDrop();
          }}
          aria-label="Soft drop"
          className="w-11 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            moveHorizontal(1);
          }}
          aria-label="Move right"
          className="w-11 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            rotatePiece(1);
          }}
          aria-label="Rotate clockwise"
          className="w-11 h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            hardDrop();
          }}
          aria-label="Hard drop"
          className="h-10 px-3 rounded-xl bg-white/[0.09] hover:bg-white/[0.16] border border-white/15 flex items-center justify-center gap-1 text-xs font-semibold text-white cursor-pointer"
        >
          <ChevronsDown className="w-4 h-4" />
          <span>Drop</span>
        </button>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            holdCurrentPiece();
          }}
          aria-label="Hold piece"
          className="h-10 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center gap-1 text-xs font-medium text-white cursor-pointer"
        >
          <Repeat className="w-3.5 h-3.5" />
          <span>Hold</span>
        </button>
      </div>

      <p className="text-xs text-white/50 text-center">
        Arrows/WASD move &amp; rotate · Space hard drop · C/Shift hold · +1 Star
        per 200 pts
      </p>
    </div>
  );
}
