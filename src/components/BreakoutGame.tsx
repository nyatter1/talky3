import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  pts: number;
  alive: boolean;
}

interface BreakoutGameProps {
  bestScore: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
  ) => Promise<RecordMinigameRunResult | null>;
}

const CANVAS_W = 480;
const CANVAS_H = 540;
const PADDLE_W = 86;
const PADDLE_H = 12;
const PADDLE_Y = CANVAS_H - 34;
const BALL_R = 7;

const ROW_CONFIG = [
  { color: '#ef4444', pts: 50 },
  { color: '#f97316', pts: 40 },
  { color: '#eab308', pts: 30 },
  { color: '#22c55e', pts: 20 },
  { color: '#3b82f6', pts: 10 },
  { color: '#a855f7', pts: 10 },
];

function makeRunId(): string {
  return `bo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildBricks(): Brick[] {
  const cols = 8;
  const padX = 24;
  const gap = 6;
  const brickW = Math.floor((CANVAS_W - padX * 2 - gap * (cols - 1)) / cols);
  const brickH = 18;
  const list: Brick[] = [];

  for (let r = 0; r < ROW_CONFIG.length; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      list.push({
        x: padX + c * (brickW + gap),
        y: 56 + r * (brickH + gap),
        w: brickW,
        h: brickH,
        color: ROW_CONFIG[r].color,
        pts: ROW_CONFIG[r].pts,
        alive: true,
      });
    }
  }
  return list;
}

export function BreakoutGame({
  bestScore,
  muted,
  onRunComplete,
}: BreakoutGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [wave, setWave] = useState(1);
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
    (freq: number, dur = 0.05, type: OscillatorType = 'square', vol = 0.04) => {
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
        // Ignore audio context blocks
      }
    },
    [],
  );

  const simRef = useRef({
    paddleX: (CANVAS_W - PADDLE_W) / 2,
    ballX: CANVAS_W / 2,
    ballY: PADDLE_Y - BALL_R - 2,
    ballVx: 3.1,
    ballVy: -4.2,
    keys: { left: false, right: false },
    bricks: buildBricks(),
    score: 0,
    lives: 3,
    wave: 1,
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

  const launchBall = (w: number) => {
    const speedScale = 1 + (w - 1) * 0.1;
    const angle = (Math.random() - 0.5) * 0.9;
    const speed = 5.2 * speedScale;
    simRef.current.ballX = simRef.current.paddleX + PADDLE_W / 2;
    simRef.current.ballY = PADDLE_Y - BALL_R - 2;
    simRef.current.ballVx = Math.sin(angle) * speed;
    simRef.current.ballVy = -Math.cos(angle) * speed;
  };

  const startNewGame = useCallback(() => {
    simRef.current = {
      paddleX: (CANVAS_W - PADDLE_W) / 2,
      ballX: CANVAS_W / 2,
      ballY: PADDLE_Y - BALL_R - 2,
      ballVx: 3.1,
      ballVy: -4.2,
      keys: { left: false, right: false },
      bricks: buildBricks(),
      score: 0,
      lives: 3,
      wave: 1,
      runId: makeRunId(),
      reportedGameOver: false,
    };
    launchBall(1);
    setScore(0);
    setLives(3);
    setWave(1);
    setLastResult(null);
    setSavingReward(false);
    setPhaseSync('PLAYING');
  }, [setPhaseSync]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') setPhaseSync('PAUSED');
    else if (phaseRef.current === 'PAUSED') setPhaseSync('PLAYING');
  }, [setPhaseSync]);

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
        simRef.current.keys.left = true;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        simRef.current.keys.right = true;
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'Space') {
        if (
          phaseRef.current === 'TITLE_MENU' ||
          phaseRef.current === 'GAME_OVER'
        ) {
          e.preventDefault();
          startNewGame();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        simRef.current.keys.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        simRef.current.keys.right = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startNewGame, togglePause]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const stepFrame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const step = dtSec * 60;
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        if (sim.keys.left) sim.paddleX -= 7.2 * step;
        if (sim.keys.right) sim.paddleX += 7.2 * step;
        sim.paddleX = Math.max(0, Math.min(CANVAS_W - PADDLE_W, sim.paddleX));

        sim.ballX += sim.ballVx * step;
        sim.ballY += sim.ballVy * step;

        // Wall bounces
        if (sim.ballX - BALL_R <= 0) {
          sim.ballX = BALL_R;
          sim.ballVx = Math.abs(sim.ballVx);
          playTone(300, 0.03, 'triangle', 0.03);
        } else if (sim.ballX + BALL_R >= CANVAS_W) {
          sim.ballX = CANVAS_W - BALL_R;
          sim.ballVx = -Math.abs(sim.ballVx);
          playTone(300, 0.03, 'triangle', 0.03);
        }
        if (sim.ballY - BALL_R <= 0) {
          sim.ballY = BALL_R;
          sim.ballVy = Math.abs(sim.ballVy);
          playTone(330, 0.03, 'triangle', 0.03);
        }

        // Paddle collision
        if (
          sim.ballVy > 0 &&
          sim.ballY + BALL_R >= PADDLE_Y &&
          sim.ballY - BALL_R <= PADDLE_Y + PADDLE_H &&
          sim.ballX + BALL_R >= sim.paddleX &&
          sim.ballX - BALL_R <= sim.paddleX + PADDLE_W
        ) {
          const hitOffset =
            (sim.ballX - (sim.paddleX + PADDLE_W / 2)) / (PADDLE_W / 2);
          const speed = Math.min(8.5, Math.hypot(sim.ballVx, sim.ballVy) * 1.01);
          const bounceAngle = hitOffset * (Math.PI / 3);
          sim.ballVx = Math.sin(bounceAngle) * speed;
          sim.ballVy = -Math.abs(Math.cos(bounceAngle) * speed);
          sim.ballY = PADDLE_Y - BALL_R - 0.5;
          playTone(480, 0.045, 'triangle', 0.05);
        }

        // Brick collisions
        for (const brick of sim.bricks) {
          if (!brick.alive) continue;
          if (
            sim.ballX + BALL_R > brick.x &&
            sim.ballX - BALL_R < brick.x + brick.w &&
            sim.ballY + BALL_R > brick.y &&
            sim.ballY - BALL_R < brick.y + brick.h
          ) {
            brick.alive = false;
            const overlapLeft = sim.ballX + BALL_R - brick.x;
            const overlapRight = brick.x + brick.w - (sim.ballX - BALL_R);
            const overlapTop = sim.ballY + BALL_R - brick.y;
            const overlapBottom = brick.y + brick.h - (sim.ballY - BALL_R);
            const minOverlap = Math.min(
              overlapLeft,
              overlapRight,
              overlapTop,
              overlapBottom,
            );
            if (minOverlap === overlapLeft || minOverlap === overlapRight) {
              sim.ballVx = -sim.ballVx;
            } else {
              sim.ballVy = -sim.ballVy;
            }
            sim.score += brick.pts;
            setScore(sim.score);
            playTone(540 + brick.pts * 4, 0.05, 'triangle', 0.05);
            break;
          }
        }

        // Wave cleared -> respawn bricks faster
        if (sim.bricks.every((b) => !b.alive)) {
          sim.wave += 1;
          setWave(sim.wave);
          sim.bricks = buildBricks();
          launchBall(sim.wave);
          playTone(880, 0.15, 'triangle', 0.07);
        }

        // Missed bottom
        if (sim.ballY - BALL_R > CANVAS_H) {
          sim.lives -= 1;
          setLives(sim.lives);
          playTone(150, 0.18, 'sawtooth', 0.05);
          if (sim.lives <= 0) {
            setPhaseSync('GAME_OVER');
            if (!sim.reportedGameOver) {
              sim.reportedGameOver = true;
              finishRun(sim.score, sim.runId);
            }
          } else {
            launchBall(sim.wave);
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070a12';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        for (const brick of sim.bricks) {
          if (!brick.alive) continue;
          ctx.fillStyle = brick.color;
          ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(brick.x, brick.y, brick.w, 3);
        }

        // Paddle
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(sim.paddleX, PADDLE_Y, PADDLE_W, PADDLE_H, 6);
        ctx.fill();

        // Ball
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(sim.ballX, sim.ballY, BALL_R, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    rafId = window.requestAnimationFrame(stepFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [finishRun, playTone, setPhaseSync]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-2 px-1">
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
            Wave <strong className="text-sky-300 font-semibold">{wave}</strong>
          </span>
          <span className="text-white/25">·</span>
          <span>
            Lives <strong className="text-rose-300 font-semibold">{lives}</strong>
          </span>
        </div>

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <button
            type="button"
            onClick={togglePause}
            className="h-7 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1 cursor-pointer"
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

      <div className="relative w-full max-w-[440px] aspect-[48/54] rounded-2xl overflow-hidden border border-white/15 bg-[#070a12] shadow-2xl select-none touch-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerMove={(e) => {
            if (phaseRef.current !== 'PLAYING') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
            simRef.current.paddleX = Math.max(
              0,
              Math.min(CANVAS_W - PADDLE_W, relX - PADDLE_W / 2),
            );
          }}
          className="w-full h-full block cursor-crosshair"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-5 text-center">
            <div className="rounded-2xl mac-glass border border-white/20 p-5 max-w-xs w-full space-y-4">
              <div className="space-y-1">
                <h3
                  className="text-xl font-extrabold text-sky-300"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  BREAKOUT
                </h3>
                <p className="text-xs text-white/65">
                  Smash every brick wave with your paddle. Aim edge hits for
                  sharp angles.
                </p>
              </div>
              <button
                type="button"
                onClick={startNewGame}
                className="w-full h-10 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-white/90 cursor-pointer"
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
                className="h-9 px-4 rounded-xl bg-white text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={startNewGame}
                className="h-9 px-3 rounded-xl bg-white/[0.08] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4">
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
                  <span className="text-white/70">+1 Star per 50 pts</span>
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
        Move with mouse/touch or Arrow keys / A &amp; D · +1 Star per 50 pts
      </p>
    </div>
  );
}
