import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
type SpeedPreset = 'normal' | 'fast';

interface Point {
  x: number;
  y: number;
}

interface SnakeGameProps {
  bestScore: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
  ) => Promise<RecordMinigameRunResult | null>;
}

const GRID_SIZE = 20;
const CELL_PX = 32;
const CANVAS_PX = GRID_SIZE * CELL_PX; // 640x640 crisp board

const SPRITES = {
  apple: '/games/snake/graphics/apple.png',
  headUp: '/games/snake/graphics/head_up.png',
  headDown: '/games/snake/graphics/head_down.png',
  headLeft: '/games/snake/graphics/head_left.png',
  headRight: '/games/snake/graphics/head_right.png',
  tailUp: '/games/snake/graphics/tail_up.png',
  tailDown: '/games/snake/graphics/tail_down.png',
  tailLeft: '/games/snake/graphics/tail_left.png',
  tailRight: '/games/snake/graphics/tail_right.png',
  bodyVertical: '/games/snake/graphics/body_vertical.png',
  bodyHorizontal: '/games/snake/graphics/body_horizontal.png',
  bodyTl: '/games/snake/graphics/body_tl.png',
  bodyTr: '/games/snake/graphics/body_tr.png',
  bodyBl: '/games/snake/graphics/body_bl.png',
  bodyBr: '/games/snake/graphics/body_br.png',
};

const CRUNCH_SOUND = '/games/snake/sound/crunch.wav';

function makeRunId(): string {
  return `sn_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialSnake(): Point[] {
  return [
    { x: 6, y: 10 },
    { x: 5, y: 10 },
    { x: 4, y: 10 },
  ];
}

function spawnApple(occupied: Point[]): Point {
  const taken = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const candidates: Point[] = [];
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      if (!taken.has(`${x},${y}`)) {
        candidates.push({ x, y });
      }
    }
  }
  if (candidates.length === 0) return { x: 0, y: 0 };
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function isOpposite(a: Point, b: Point): boolean {
  return a.x + b.x === 0 && a.y + b.y === 0;
}

export function SnakeGame({
  bestScore,
  muted,
  onRunComplete,
}: SnakeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [speedPreset, setSpeedPreset] = useState<SpeedPreset>('normal');
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const speedPresetRef = useRef<SpeedPreset>('normal');
  const mutedRef = useRef(muted);
  const onRunCompleteRef = useRef(onRunComplete);

  speedPresetRef.current = speedPreset;
  mutedRef.current = muted;
  onRunCompleteRef.current = onRunComplete;

  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  const simRef = useRef({
    body: createInitialSnake(),
    dir: { x: 1, y: 0 } as Point,
    dirQueue: [] as Point[],
    apple: { x: 14, y: 10 } as Point,
    growPending: false,
    score: 0,
    runId: makeRunId(),
    reportedGameOver: false,
    stepAccumulatorMs: 0,
    applePulse: 0,
  });

  const setPhaseSync = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const playCrunch = useCallback(() => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const audio = new Audio(CRUNCH_SOUND);
      audio.volume = 0.65;
      void audio.play().catch(() => {});
    } catch {
      // Ignore audio errors
    }
  }, []);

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

  const startNewGame = useCallback(
    (initialDir?: Point) => {
      const initialBody = createInitialSnake();
      const chosenDir =
        initialDir && !isOpposite(initialDir, { x: 1, y: 0 })
          ? initialDir
          : { x: 1, y: 0 };
      simRef.current = {
        body: initialBody,
        dir: chosenDir,
        dirQueue: [],
        apple: spawnApple(initialBody),
        growPending: false,
        score: 0,
        runId: makeRunId(),
        reportedGameOver: false,
        stepAccumulatorMs: 0,
        applePulse: 0,
      };
      setScore(0);
      setLastResult(null);
      setSavingReward(false);
      setPhaseSync('PLAYING');
    },
    [setPhaseSync],
  );

  const queueDirection = useCallback(
    (nextDir: Point) => {
      if (phaseRef.current === 'TITLE_MENU') {
        startNewGame(nextDir);
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;

      const sim = simRef.current;
      const lastPlanned =
        sim.dirQueue.length > 0
          ? sim.dirQueue[sim.dirQueue.length - 1]
          : sim.dir;

      if (
        (nextDir.x === lastPlanned.x && nextDir.y === lastPlanned.y) ||
        isOpposite(nextDir, lastPlanned)
      ) {
        return;
      }
      if (sim.dirQueue.length < 2) {
        sim.dirQueue.push(nextDir);
      }
    },
    [startNewGame],
  );

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      setPhaseSync('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setPhaseSync('PLAYING');
    }
  }, [setPhaseSync]);

  // Preload snake sprites
  useEffect(() => {
    for (const src of Object.values(SPRITES)) {
      if (!imagesRef.current[src]) {
        const img = new Image();
        img.src = src;
        imagesRef.current[src] = img;
      }
    }
  }, []);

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

      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        queueDirection({ x: 0, y: -1 });
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        queueDirection({ x: 0, y: 1 });
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        queueDirection({ x: -1, y: 0 });
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        queueDirection({ x: 1, y: 0 });
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (
          phaseRef.current === 'TITLE_MENU' ||
          phaseRef.current === 'GAME_OVER'
        ) {
          startNewGame();
        } else {
          togglePause();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [queueDirection, startNewGame, togglePause]);

  // Main game tick + canvas render loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const getTickIntervalMs = (currentScore: number) => {
      const base = speedPresetRef.current === 'fast' ? 92 : 128;
      const min = speedPresetRef.current === 'fast' ? 60 : 76;
      return Math.max(min, base - currentScore * 1.35);
    };

    const drawSprite = (
      ctx: CanvasRenderingContext2D,
      src: string,
      gx: number,
      gy: number,
      scale = 1,
    ) => {
      const img = imagesRef.current[src];
      const px = gx * CELL_PX;
      const py = gy * CELL_PX;
      if (img && img.complete && img.naturalWidth > 0) {
        if (scale === 1) {
          ctx.drawImage(img, px, py, CELL_PX, CELL_PX);
        } else {
          const size = CELL_PX * scale;
          const offset = (CELL_PX - size) / 2;
          ctx.drawImage(img, px + offset, py + offset, size, size);
        }
      } else {
        ctx.fillStyle = src === SPRITES.apple ? '#ef4444' : '#3b82f6';
        ctx.fillRect(px + 2, py + 2, CELL_PX - 4, CELL_PX - 4);
      }
    };

    const getHeadSprite = (body: Point[]): string => {
      if (body.length < 2) return SPRITES.headRight;
      const dx = body[1].x - body[0].x;
      const dy = body[1].y - body[0].y;
      if (dx === 1) return SPRITES.headLeft;
      if (dx === -1) return SPRITES.headRight;
      if (dy === 1) return SPRITES.headUp;
      if (dy === -1) return SPRITES.headDown;
      return SPRITES.headRight;
    };

    const getTailSprite = (body: Point[]): string => {
      const last = body.length - 1;
      if (last < 1) return SPRITES.tailLeft;
      const dx = body[last - 1].x - body[last].x;
      const dy = body[last - 1].y - body[last].y;
      if (dx === 1) return SPRITES.tailLeft;
      if (dx === -1) return SPRITES.tailRight;
      if (dy === 1) return SPRITES.tailUp;
      if (dy === -1) return SPRITES.tailDown;
      return SPRITES.tailLeft;
    };

    const getBodySprite = (body: Point[], i: number): string => {
      const prev = {
        x: body[i + 1].x - body[i].x,
        y: body[i + 1].y - body[i].y,
      };
      const next = {
        x: body[i - 1].x - body[i].x,
        y: body[i - 1].y - body[i].y,
      };

      if (prev.x === next.x) return SPRITES.bodyVertical;
      if (prev.y === next.y) return SPRITES.bodyHorizontal;

      if (
        (prev.x === -1 && next.y === -1) ||
        (prev.y === -1 && next.x === -1)
      ) {
        return SPRITES.bodyTl;
      }
      if ((prev.x === -1 && next.y === 1) || (prev.y === 1 && next.x === -1)) {
        return SPRITES.bodyBl;
      }
      if ((prev.x === 1 && next.y === -1) || (prev.y === -1 && next.x === 1)) {
        return SPRITES.bodyTr;
      }
      if ((prev.x === 1 && next.y === 1) || (prev.y === 1 && next.x === 1)) {
        return SPRITES.bodyBr;
      }
      return SPRITES.bodyHorizontal;
    };

    const tickStep = (now: number) => {
      const dtMs = Math.min(80, Math.max(1, now - lastTime));
      lastTime = now;

      const sim = simRef.current;
      sim.applePulse += dtMs * 0.005;

      if (phaseRef.current === 'PLAYING') {
        sim.stepAccumulatorMs += dtMs;
        const interval = getTickIntervalMs(sim.score);

        while (sim.stepAccumulatorMs >= interval) {
          sim.stepAccumulatorMs -= interval;

          if (sim.dirQueue.length > 0) {
            const nextDir = sim.dirQueue.shift();
            if (nextDir && !isOpposite(nextDir, sim.dir)) {
              sim.dir = nextDir;
            }
          }

          const nextHead: Point = {
            x: sim.body[0].x + sim.dir.x,
            y: sim.body[0].y + sim.dir.y,
          };

          const hitsWall =
            nextHead.x < 0 ||
            nextHead.x >= GRID_SIZE ||
            nextHead.y < 0 ||
            nextHead.y >= GRID_SIZE;

          const bodyToCheck = sim.growPending
            ? sim.body
            : sim.body.slice(0, -1);
          const hitsSelf = bodyToCheck.some(
            (seg) => seg.x === nextHead.x && seg.y === nextHead.y,
          );

          if (hitsWall || hitsSelf) {
            if (!sim.reportedGameOver) {
              sim.reportedGameOver = true;
              setPhaseSync('GAME_OVER');
              finishRun(sim.score, sim.runId);
            }
            break;
          }

          const nextBody = sim.growPending
            ? [nextHead, ...sim.body]
            : [nextHead, ...sim.body.slice(0, -1)];
          sim.body = nextBody;
          sim.growPending = false;

          if (nextHead.x === sim.apple.x && nextHead.y === sim.apple.y) {
            sim.growPending = true;
            sim.score += 1;
            setScore(sim.score);
            playCrunch();
            sim.apple = spawnApple(sim.body);
          }
        }
      }

      // Render canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;

        // Classic checkerboard grass board (#aad751 / #a2d149)
        ctx.fillStyle = '#aad751';
        ctx.fillRect(0, 0, CANVAS_PX, CANVAS_PX);
        ctx.fillStyle = '#a2d149';
        for (let row = 0; row < GRID_SIZE; row += 1) {
          for (let col = 0; col < GRID_SIZE; col += 1) {
            if ((row + col) % 2 === 1) {
              ctx.fillRect(col * CELL_PX, row * CELL_PX, CELL_PX, CELL_PX);
            }
          }
        }

        // Apple with subtle breathing pulse
        const appleScale = 0.94 + Math.sin(sim.applePulse) * 0.05;
        drawSprite(ctx, SPRITES.apple, sim.apple.x, sim.apple.y, appleScale);

        // Snake segments using exact sprite relation vectors
        const { body } = sim;
        for (let i = 0; i < body.length; i += 1) {
          const seg = body[i];
          if (i === 0) {
            drawSprite(ctx, getHeadSprite(body), seg.x, seg.y);
          } else if (i === body.length - 1) {
            drawSprite(ctx, getTailSprite(body), seg.x, seg.y);
          } else {
            drawSprite(ctx, getBodySprite(body, i), seg.x, seg.y);
          }
        }
      }

      rafId = window.requestAnimationFrame(tickStep);
    };

    rafId = window.requestAnimationFrame(tickStep);
    return () => window.cancelAnimationFrame(rafId);
  }, [finishRun, playCrunch, setPhaseSync]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Compact top control strip */}
      <div className="w-full max-w-[480px] flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3 text-xs text-white/75 tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <img
              src={SPRITES.apple}
              alt=""
              className="w-4 h-4 object-contain"
            />
            <span>
              Apples{' '}
              <strong className="text-white font-semibold">{score}</strong>
            </span>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Best{' '}
            <strong className="text-amber-200 font-semibold">
              {effectiveBest}
            </strong>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
            {(['normal', 'fast'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setSpeedPreset(preset)}
                className={`h-6 px-2.5 rounded text-[11px] font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  speedPreset === preset
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={togglePause}
              className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              {phase === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Playable Square Board */}
      <div
        className="relative w-full max-w-[460px] aspect-square rounded-2xl overflow-hidden border-2 border-[#4d6f1f] shadow-2xl select-none touch-none"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          if (touch) {
            touchStartRef.current = { x: touch.clientX, y: touch.clientY };
          }
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const touch = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !touch) return;
          const dx = touch.clientX - start.x;
          const dy = touch.clientY - start.y;
          if (Math.hypot(dx, dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) {
            queueDirection(dx > 0 ? { x: 1, y: 0 } : { x: -1, y: 0 });
          } else {
            queueDirection(dy > 0 ? { x: 0, y: 1 } : { x: 0, y: -1 });
          }
        }}
      >
        <canvas
          ref={canvasRef}
          width={CANVAS_PX}
          height={CANVAS_PX}
          className="w-full h-full block"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
            <div className="rounded-2xl mac-glass border border-white/20 px-6 py-5 max-w-xs w-full space-y-4 shadow-2xl">
              <div className="flex items-center justify-center gap-2.5">
                <img
                  src={SPRITES.headRight}
                  alt=""
                  className="w-7 h-7 object-contain"
                />
                <img
                  src={SPRITES.apple}
                  alt=""
                  className="w-7 h-7 object-contain"
                />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white">Classic Snake</h3>
                <p className="text-xs text-white/65">
                  Eat apples to grow and earn +3 Stars each. Beat your best for
                  +15 bonus Stars.
                </p>
              </div>
              <button
                type="button"
                onClick={() => startNewGame()}
                className="w-full h-10 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Start Game</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/55 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <h3 className="text-lg font-bold text-white">Paused</h3>
            <p className="text-xs text-white/65">
              Press Space or P to continue.
            </p>
            <div className="flex items-center gap-2 pt-1">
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
                onClick={() => startNewGame()}
                className="h-9 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl mac-glass border border-white/20 p-4 shadow-2xl space-y-3 text-center">
              <h3 className="text-base font-bold text-white">Game Over</h3>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-3">
                  <div className="text-[11px] text-white/55">Apples</div>
                  <div className="text-lg font-bold text-white tabular-nums">
                    {score}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-3">
                  <div className="text-[11px] text-white/55">Best</div>
                  <div className="text-lg font-bold text-amber-200 tabular-nums">
                    {effectiveBest}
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
                    {lastResult.newBestBonus > 0
                      ? ` (incl. +${lastResult.newBestBonus} PB bonus)`
                      : ''}
                  </span>
                ) : (
                  <span className="text-white/70">
                    Eat apples to earn +3 Stars each
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => startNewGame()}
                className="w-full h-9 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/90 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Again</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Compact On-Screen D-Pad for mobile / mouse play */}
      <div className="grid grid-cols-3 gap-1.5 w-36 select-none">
        <div />
        <button
          type="button"
          aria-label="Move up"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection({ x: 0, y: -1 });
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Move left"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection({ x: -1, y: 0 });
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Move down"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection({ x: 0, y: 1 });
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowDown className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Move right"
          onPointerDown={(e) => {
            e.preventDefault();
            queueDirection({ x: 1, y: 0 });
          }}
          className="h-10 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] active:bg-white/[0.2] border border-white/12 flex items-center justify-center text-white cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-white/50 text-center">
        Use Arrow keys, WASD, swipe, or the D-Pad · Press P to pause
      </p>
    </div>
  );
}
