import { useCallback, useEffect, useRef, useState } from 'react';
import { Flame, Play, RotateCcw, Trophy } from 'lucide-react';
import {
  BASKETBALL_POINTS_PER_STAR,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'GAME_OVER';

interface BasketballGameProps {
  bestScore: number;
  bestStreak: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

const CANVAS_W = 540;
const CANVAS_H = 420;
const GRAVITY = 880; // px / s^2
const BALL_R = 14;
const RIM_RADIUS = 4.5;
const HOOP_OPENING_R = 23;
const BASE_HOOP_X = 436;
const BASE_HOOP_Y = 178;
const BACKBOARD_X = 466;
const BACKBOARD_TOP_OFFSET = -58;
const BACKBOARD_H = 82;
const FLOOR_Y = CANVAS_H - 36;
const ROUND_SECONDS = 60;

function makeRunId(): string {
  return `bb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function BasketballGame({
  bestScore,
  bestStreak,
  muted,
  onRunComplete,
}: BasketballGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [makesCount, setMakesCount] = useState(0);
  const [shotsCount, setShotsCount] = useState(0);
  const [savingReward, setSavingReward] = useState(false);
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const mutedRef = useRef(muted);
  const onRunCompleteRef = useRef(onRunComplete);
  mutedRef.current = muted;
  onRunCompleteRef.current = onRunComplete;

  const setPhaseSync = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const playSfx = useCallback(
    (
      kind: 'shoot' | 'swish' | 'rim' | 'board' | 'score' | 'buzzer',
    ) => {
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

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        if (kind === 'shoot') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(220, now);
          osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
          gain.gain.setValueAtTime(0.05, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.09);
        } else if (kind === 'rim') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(340, now);
          osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.09);
        } else if (kind === 'board') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.exponentialRampToValueAtTime(85, now + 0.07);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
        } else if (kind === 'swish') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(660, now);
          osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
          gain.gain.setValueAtTime(0.07, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.16);
        } else if (kind === 'score') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(523, now);
          osc.frequency.setValueAtTime(659, now + 0.06);
          gain.gain.setValueAtTime(0.065, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.16);
        } else {
          // buzzer
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(145, now);
          osc.frequency.linearRampToValueAtTime(115, now + 0.42);
          gain.gain.setValueAtTime(0.075, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.45);
        }
      } catch {
        // Ignore audio errors
      }
    },
    [],
  );

  const simRef = useRef({
    score: 0,
    streak: 0,
    maxStreak: 0,
    shotsTaken: 0,
    makes: 0,
    timeLeft: ROUND_SECONDS,
    hoopX: BASE_HOOP_X,
    hoopY: BASE_HOOP_Y,
    hoopPhase: 0,
    netSwing: 0,
    netRipple: 0,
    spawnX: 112,
    spawnY: 312,
    ballX: 112,
    ballY: 312,
    ballVx: 0,
    ballVy: 0,
    ballRot: 0,
    ballSpin: 0,
    prevBallY: 312,
    inFlight: false,
    isMoneyBall: false,
    touchedRim: false,
    touchedBoard: false,
    scoredThisShot: false,
    resetDelay: 0,
    // Drag aiming
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
    dragCurrX: 0,
    dragCurrY: 0,
    aimVx: 480,
    aimVy: -620,
    // Keyboard fallback aiming
    kbAngleDeg: 54,
    kbCharging: false,
    kbPower: 0.35,
    kbChargeDir: 1,
    callouts: [] as FloatingCallout[],
    particles: [] as Particle[],
    nextId: 1,
    runEnded: false,
  });

  const pickNextSpawn = useCallback(() => {
    const s = simRef.current;
    const minX = 72;
    const maxX = 216;
    const nextX = Math.round(minX + Math.random() * (maxX - minX));
    const nextY = Math.round(272 + Math.random() * 64);
    s.spawnX = nextX;
    s.spawnY = nextY;
  }, []);

  const resetBallToHand = useCallback(() => {
    const s = simRef.current;
    s.ballX = s.spawnX;
    s.ballY = s.spawnY;
    s.prevBallY = s.spawnY;
    s.ballVx = 0;
    s.ballVy = 0;
    s.ballSpin = 0;
    s.inFlight = false;
    s.touchedRim = false;
    s.touchedBoard = false;
    s.scoredThisShot = false;
    s.resetDelay = 0;
    s.isMoneyBall = (s.shotsTaken + 1) % 5 === 0;
  }, []);

  const finishRun = useCallback(async () => {
    const s = simRef.current;
    if (s.runEnded) return;
    s.runEnded = true;
    s.isDragging = false;
    s.kbCharging = false;
    playSfx('buzzer');
    setPhaseSync('GAME_OVER');
    setSavingReward(true);
    try {
      const res = await onRunCompleteRef.current(s.score, makeRunId(), {
        maxStreak: s.maxStreak,
      });
      setLastResult(res);
    } finally {
      setSavingReward(false);
    }
  }, [playSfx, setPhaseSync]);

  const startNewGame = useCallback(() => {
    const s = simRef.current;
    s.score = 0;
    s.streak = 0;
    s.maxStreak = 0;
    s.shotsTaken = 0;
    s.makes = 0;
    s.timeLeft = ROUND_SECONDS;
    s.hoopX = BASE_HOOP_X;
    s.hoopY = BASE_HOOP_Y;
    s.hoopPhase = 0;
    s.netSwing = 0;
    s.netRipple = 0;
    s.spawnX = 112;
    s.spawnY = 312;
    s.callouts = [];
    s.particles = [];
    s.runEnded = false;
    s.isDragging = false;
    s.kbCharging = false;
    s.kbPower = 0.35;
    resetBallToHand();

    setScore(0);
    setStreak(0);
    setMaxStreak(0);
    setTimeLeft(ROUND_SECONDS);
    setMakesCount(0);
    setShotsCount(0);
    setLastResult(null);
    setPhaseSync('PLAYING');
  }, [resetBallToHand, setPhaseSync]);

  const launchBall = useCallback(
    (vx: number, vy: number) => {
      const s = simRef.current;
      if (phaseRef.current !== 'PLAYING' || s.inFlight || s.runEnded) return;
      s.ballVx = clamp(vx, 160, 820);
      s.ballVy = clamp(vy, -940, -210);
      s.ballSpin = (s.ballVx / 480) * 6.5;
      s.inFlight = true;
      s.touchedRim = false;
      s.touchedBoard = false;
      s.scoredThisShot = false;
      s.resetDelay = 0;
      s.shotsTaken += 1;
      setShotsCount(s.shotsTaken);
      playSfx('shoot');
    },
    [playSfx],
  );

  const computeDragAim = useCallback(
    (startX: number, startY: number, currX: number, currY: number) => {
      const dx = currX - startX;
      const dy = currY - startY;
      // Support both natural forward flick (up & right) AND pull-back slingshot (down & left)
      const isSlingshot = dy > 14 && dx < -10;
      const rawDx = isSlingshot ? -dx : dx;
      const rawDy = isSlingshot ? -dy : dy;
      const dist = Math.hypot(rawDx, rawDy);
      if (dist < 10) return null;
      const powerScale = clamp(dist, 24, 185) / 185;
      const unitX = rawDx / dist;
      const unitY = rawDy / dist;
      const speed = 420 + powerScale * 590;
      return {
        vx: clamp(unitX * speed * 0.96, 170, 800),
        vy: clamp(unitY * speed * 1.12, -920, -220),
        dist,
      };
    },
    [],
  );

  // Keyboard controls for desktop accessibility
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'PLAYING') return;
      const s = simRef.current;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        s.kbAngleDeg = clamp(s.kbAngleDeg + 3, 28, 76);
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        s.kbAngleDeg = clamp(s.kbAngleDeg - 3, 28, 76);
      } else if (e.key === ' ' && !s.inFlight && !s.kbCharging) {
        e.preventDefault();
        s.kbCharging = true;
        s.kbPower = 0.35;
        s.kbChargeDir = 1;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const s = simRef.current;
      if (e.key === ' ' && s.kbCharging && phaseRef.current === 'PLAYING') {
        e.preventDefault();
        s.kbCharging = false;
        const rad = (s.kbAngleDeg * Math.PI) / 180;
        const speed = 520 + s.kbPower * 460;
        launchBall(Math.cos(rad) * speed, -Math.sin(rad) * speed);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [launchBall]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const spawnBurst = (
      x: number,
      y: number,
      colors: string[],
      count: number,
    ) => {
      const s = simRef.current;
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 65 + Math.random() * 170;
        s.particles.push({
          x,
          y,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd - 45,
          size: 2.5 + Math.random() * 3.5,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 0.48 + Math.random() * 0.25,
        });
      }
    };

    const addCallout = (x: number, y: number, text: string, color: string) => {
      const s = simRef.current;
      s.callouts.push({
        id: s.nextId++,
        x,
        y,
        text,
        color,
        life: 0,
        maxLife: 0.95,
      });
    };

    const collideCircle = (
      cx: number,
      cy: number,
      cr: number,
      restitution: number,
      onHit: () => void,
    ) => {
      const s = simRef.current;
      const dx = s.ballX - cx;
      const dy = s.ballY - cy;
      const dist = Math.hypot(dx, dy);
      const minDist = BALL_R + cr;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        s.ballX = cx + nx * minDist;
        s.ballY = cy + ny * minDist;
        const vn = s.ballVx * nx + s.ballVy * ny;
        if (vn < 0) {
          s.ballVx -= (1 + restitution) * vn * nx;
          s.ballVy -= (1 + restitution) * vn * ny;
          s.ballSpin = -s.ballSpin * 0.7;
          onHit();
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const s = simRef.current;

      // Update particles & callouts even after game over
      s.particles = s.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        return p.life < p.maxLife;
      });
      s.callouts = s.callouts.filter((c) => {
        c.life += dt;
        c.y -= 36 * dt;
        return c.life < c.maxLife;
      });
      s.netSwing *= Math.pow(0.04, dt);
      s.netRipple = Math.max(0, s.netRipple - dt * 2.2);

      if (phaseRef.current === 'PLAYING' && !s.runEnded) {
        // Countdown
        s.timeLeft = Math.max(0, s.timeLeft - dt);
        const roundedSec = Math.ceil(s.timeLeft);
        setTimeLeft((prev) => (prev === roundedSec ? prev : roundedSec));

        if (s.timeLeft <= 0 && !s.inFlight) {
          void finishRun();
        }

        // Dynamic oscillating hoop at 10+ score
        if (s.score >= 10) {
          s.hoopPhase += dt * (1.2 + Math.min(1.6, (s.score - 10) * 0.05));
          s.hoopY = BASE_HOOP_Y + Math.sin(s.hoopPhase) * 26;
        } else {
          s.hoopY = BASE_HOOP_Y;
        }

        // Keyboard charging bar
        if (s.kbCharging && !s.inFlight) {
          s.kbPower += s.kbChargeDir * dt * 1.15;
          if (s.kbPower >= 1) {
            s.kbPower = 1;
            s.kbChargeDir = -1;
          } else if (s.kbPower <= 0.25) {
            s.kbPower = 0.25;
            s.kbChargeDir = 1;
          }
        }

        // Fire particles while in flight on streak >= 2
        if (s.inFlight && s.streak >= 2 && Math.random() < 0.65) {
          s.particles.push({
            x: s.ballX + (Math.random() - 0.5) * 8,
            y: s.ballY + (Math.random() - 0.5) * 8,
            vx: -s.ballVx * 0.15 + (Math.random() - 0.5) * 30,
            vy: -s.ballVy * 0.15 - 20,
            size: 3 + Math.random() * 4,
            color: Math.random() > 0.4 ? '#f97316' : '#facc15',
            life: 0,
            maxLife: 0.26,
          });
        }

        // Ball flight physics
        if (s.inFlight) {
          s.prevBallY = s.ballY;
          s.ballVy += GRAVITY * dt;
          s.ballX += s.ballVx * dt;
          s.ballY += s.ballVy * dt;
          s.ballRot += s.ballSpin * dt;

          // Backboard collider
          const boardTop = s.hoopY + BACKBOARD_TOP_OFFSET;
          const boardBottom = boardTop + BACKBOARD_H;
          if (
            s.ballY + BALL_R > boardTop &&
            s.ballY - BALL_R < boardBottom &&
            s.ballX + BALL_R > BACKBOARD_X &&
            s.ballX - BALL_R < BACKBOARD_X + 10
          ) {
            if (s.ballVx > 0) {
              s.ballX = BACKBOARD_X - BALL_R;
              s.ballVx = -s.ballVx * 0.68;
              s.touchedBoard = true;
              playSfx('board');
            } else {
              s.ballX = BACKBOARD_X + 10 + BALL_R;
              s.ballVx = -s.ballVx * 0.68;
            }
          }

          // Front & back rim lip colliders
          const leftRimX = s.hoopX - HOOP_OPENING_R;
          const rightRimX = s.hoopX + HOOP_OPENING_R;
          collideCircle(leftRimX, s.hoopY, RIM_RADIUS, 0.58, () => {
            s.touchedRim = true;
            playSfx('rim');
          });
          collideCircle(rightRimX, s.hoopY, RIM_RADIUS, 0.58, () => {
            s.touchedRim = true;
            playSfx('rim');
          });

          // Basket detection: crossing hoopY downward cleanly between left & right rim
          if (
            !s.scoredThisShot &&
            s.ballVy > 0 &&
            s.prevBallY <= s.hoopY &&
            s.ballY > s.hoopY &&
            s.ballX > leftRimX + 4 &&
            s.ballX < rightRimX - 4
          ) {
            s.scoredThisShot = true;
            s.makes += 1;
            s.streak += 1;
            if (s.streak > s.maxStreak) s.maxStreak = s.streak;

            const isSwish = !s.touchedRim && !s.touchedBoard;
            const isBank = s.touchedBoard && !s.touchedRim;
            const mult = s.streak >= 5 ? 3 : s.streak >= 2 ? 2 : 1;
            const basePts = s.isMoneyBall ? 2 : 1;
            const bonus = isSwish ? 1 : 0;
            const pts = (basePts + bonus) * mult;

            s.score += pts;
            s.netSwing = clamp(s.ballVx * 0.03, -8, 8);
            s.netRipple = 1;

            if (isSwish) {
              s.timeLeft = Math.min(ROUND_SECONDS + 10, s.timeLeft + 2);
              playSfx('swish');
              addCallout(
                s.hoopX,
                s.hoopY - 26,
                `SWISH! +${pts} (+2s)`,
                '#fde047',
              );
              spawnBurst(
                s.hoopX,
                s.hoopY + 14,
                ['#fde047', '#f97316', '#38bdf8', '#ffffff'],
                18,
              );
            } else if (isBank) {
              playSfx('score');
              addCallout(s.hoopX, s.hoopY - 24, `BANK! +${pts}`, '#38bdf8');
              spawnBurst(s.hoopX, s.hoopY + 12, ['#38bdf8', '#fb923c'], 12);
            } else {
              playSfx('score');
              addCallout(
                s.hoopX,
                s.hoopY - 24,
                s.isMoneyBall ? `MONEY! +${pts}` : `+${pts}`,
                s.isMoneyBall ? '#facc15' : '#4ade80',
              );
              spawnBurst(s.hoopX, s.hoopY + 12, ['#4ade80', '#fb923c'], 10);
            }

            setScore(s.score);
            setStreak(s.streak);
            setMaxStreak(s.maxStreak);
            setMakesCount(s.makes);
            s.resetDelay = 0.38;
          }

          // Floor bounce
          if (s.ballY + BALL_R >= FLOOR_Y) {
            s.ballY = FLOOR_Y - BALL_R;
            s.ballVy = -Math.abs(s.ballVy) * 0.56;
            s.ballVx *= 0.82;
            s.ballSpin *= 0.78;
            if (s.resetDelay <= 0) {
              s.resetDelay = 0.42;
              if (!s.scoredThisShot) {
                s.streak = 0;
                setStreak(0);
              }
            }
          }

          // Out of bounds right/left
          if (s.ballX > CANVAS_W + 40 || s.ballX < -40 || s.ballY > CANVAS_H + 40) {
            if (!s.scoredThisShot) {
              s.streak = 0;
              setStreak(0);
            }
            if (s.timeLeft <= 0) {
              s.inFlight = false;
              void finishRun();
            } else {
              if (s.scoredThisShot) pickNextSpawn();
              resetBallToHand();
            }
          } else if (s.resetDelay > 0) {
            s.resetDelay -= dt;
            if (s.resetDelay <= 0) {
              if (s.timeLeft <= 0) {
                s.inFlight = false;
                void finishRun();
              } else {
                if (s.scoredThisShot) pickNextSpawn();
                resetBallToHand();
              }
            }
          }
        }
      }

      // Render Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Arena backdrop gradient
          const bg = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
          bg.addColorStop(0, '#090b14');
          bg.addColorStop(0.6, '#131624');
          bg.addColorStop(1, '#1d1614');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

          // Subtle arena spotlights
          const spot = ctx.createRadialGradient(
            s.hoopX - 20,
            70,
            10,
            s.hoopX - 20,
            150,
            240,
          );
          spot.addColorStop(0, 'rgba(251, 146, 60, 0.14)');
          spot.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.fillStyle = spot;
          ctx.fillRect(0, 0, CANVAS_W, FLOOR_Y);

          // Backstage shot-clock / score marquee on wall
          ctx.fillStyle = 'rgba(255,255,255,0.035)';
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(195, 24, 150, 44, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = s.timeLeft <= 10 ? '#f87171' : '#f8fafc';
          ctx.font = 'bold 20px ui-monospace, SFMono-Regular, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${Math.ceil(s.timeLeft).toString().padStart(2, '0')}s`,
            270,
            52,
          );

          // Hardwood floor
          const wood = ctx.createLinearGradient(0, FLOOR_Y, 0, CANVAS_H);
          wood.addColorStop(0, '#7c4a24');
          wood.addColorStop(1, '#4c2b12');
          ctx.fillStyle = wood;
          ctx.fillRect(0, FLOOR_Y, CANVAS_W, CANVAS_H - FLOOR_Y);

          // Court top baseline
          ctx.fillStyle = '#fb923c';
          ctx.fillRect(0, FLOOR_Y, CANVAS_W, 3);

          // Court plank seams
          ctx.strokeStyle = 'rgba(0,0,0,0.22)';
          ctx.lineWidth = 1;
          for (let px = 30; px < CANVAS_W; px += 48) {
            ctx.beginPath();
            ctx.moveTo(px, FLOOR_Y + 3);
            ctx.lineTo(px - 18, CANVAS_H);
            ctx.stroke();
          }

          // Hoop stanchion / pole
          ctx.fillStyle = '#334155';
          ctx.fillRect(BACKBOARD_X + 18, s.hoopY - 22, 12, FLOOR_Y - (s.hoopY - 22));
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(BACKBOARD_X + 10, FLOOR_Y - 12, 28, 12);

          // Glass Backboard
          const boardTop = s.hoopY + BACKBOARD_TOP_OFFSET;
          ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(BACKBOARD_X, boardTop, 10, BACKBOARD_H, 3);
          ctx.fill();
          ctx.stroke();

          // Orange shooter's square stripe on backboard edge
          ctx.fillStyle = '#f97316';
          ctx.fillRect(BACKBOARD_X - 1, s.hoopY - 26, 4, 24);

          // Back Rim Arm
          ctx.fillStyle = '#ea580c';
          ctx.fillRect(s.hoopX + HOOP_OPENING_R, s.hoopY - 2.5, BACKBOARD_X - (s.hoopX + HOOP_OPENING_R), 5);

          // Woven Net (behind ball if scored/behind rim)
          const leftRimX = s.hoopX - HOOP_OPENING_R;
          const rightRimX = s.hoopX + HOOP_OPENING_R;
          const netDepth = 36 + s.netRipple * 8;
          const swingX = s.netSwing * 2.2;
          ctx.strokeStyle =
            s.netRipple > 0.25
              ? 'rgba(253, 224, 71, 0.92)'
              : 'rgba(241, 245, 249, 0.78)';
          ctx.lineWidth = 1.6;
          const topPts = 6;
          for (let i = 0; i <= topPts; i += 1) {
            const t = i / topPts;
            const tx = leftRimX + t * (HOOP_OPENING_R * 2);
            const bx =
              leftRimX + 9 + t * (HOOP_OPENING_R * 2 - 18) + swingX;
            ctx.beginPath();
            ctx.moveTo(tx, s.hoopY + 2);
            ctx.quadraticCurveTo(
              (tx + bx) / 2 + swingX * 0.4,
              s.hoopY + netDepth * 0.55,
              bx,
              s.hoopY + netDepth,
            );
            ctx.stroke();
          }
          // Horizontal net rings
          for (let r = 1; r <= 2; r += 1) {
            const frac = r / 3;
            const yRing = s.hoopY + netDepth * frac;
            const inset = 9 * frac;
            ctx.beginPath();
            ctx.moveTo(leftRimX + inset + swingX * frac, yRing);
            ctx.lineTo(rightRimX - inset + swingX * frac, yRing);
            ctx.stroke();
          }

          // Parabolic trajectory preview when aiming
          if (phaseRef.current === 'PLAYING' && !s.inFlight) {
            let previewVx: number | null = null;
            let previewVy: number | null = null;

            if (s.isDragging) {
              const aim = computeDragAim(
                s.dragStartX,
                s.dragStartY,
                s.dragCurrX,
                s.dragCurrY,
              );
              if (aim) {
                previewVx = aim.vx;
                previewVy = aim.vy;
              }
            } else {
              // Show subtle short angle guide for keyboard players
              const rad = (s.kbAngleDeg * Math.PI) / 180;
              const spd = 520 + (s.kbCharging ? s.kbPower : 0.52) * 460;
              previewVx = Math.cos(rad) * spd;
              previewVy = -Math.sin(rad) * spd;
            }

            if (previewVx !== null && previewVy !== null) {
              const dots = s.isDragging || s.kbCharging ? 13 : 6;
              for (let i = 1; i <= dots; i += 1) {
                const t = i * 0.055;
                const px = s.ballX + previewVx * t;
                const py = s.ballY + previewVy * t + 0.5 * GRAVITY * t * t;
                if (py > FLOOR_Y) break;
                const alpha = (1 - i / (dots + 2)) * (s.isDragging || s.kbCharging ? 0.85 : 0.32);
                ctx.fillStyle = s.isMoneyBall
                  ? `rgba(250, 204, 21, ${alpha})`
                  : `rgba(255, 255, 255, ${alpha})`;
                ctx.beginPath();
                ctx.arc(px, py, s.isDragging || s.kbCharging ? 3.2 : 2.3, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          }

          // Ball shadow on court
          const heightFactor = clamp(1 - (FLOOR_Y - s.ballY) / 300, 0.25, 1);
          ctx.fillStyle = `rgba(0,0,0,${0.36 * heightFactor})`;
          ctx.beginPath();
          ctx.ellipse(
            s.ballX,
            FLOOR_Y + 4,
            BALL_R * (1.15 - (1 - heightFactor) * 0.45),
            4,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          // Particles behind ball
          for (const p of s.particles) {
            const a = clamp(1 - p.life / p.maxLife, 0, 1);
            ctx.globalAlpha = a;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;

          // Basketball Sprite
          ctx.save();
          ctx.translate(s.ballX, s.ballY);
          ctx.rotate(s.ballRot);

          if (s.streak >= 2) {
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 14;
          }

          const ballGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, BALL_R);
          if (s.isMoneyBall) {
            ballGrad.addColorStop(0, '#fef08a');
            ballGrad.addColorStop(0.55, '#eab308');
            ballGrad.addColorStop(1, '#a16207');
          } else {
            ballGrad.addColorStop(0, '#fb923c');
            ballGrad.addColorStop(0.6, '#ea580c');
            ballGrad.addColorStop(1, '#9a3412');
          }
          ctx.fillStyle = ballGrad;
          ctx.beginPath();
          ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Seams
          ctx.strokeStyle = s.isMoneyBall ? '#713f12' : '#431407';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, BALL_R - 0.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(-BALL_R + 1, 0);
          ctx.lineTo(BALL_R - 1, 0);
          ctx.moveTo(0, -BALL_R + 1);
          ctx.lineTo(0, BALL_R - 1);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(-BALL_R * 0.72, 0, BALL_R * 0.7, -0.9, 0.9);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(BALL_R * 0.72, 0, BALL_R * 0.7, Math.PI - 0.9, Math.PI + 0.9);
          ctx.stroke();
          ctx.restore();

          // Front Rim Bar (drawn over ball so swishes pass inside)
          ctx.strokeStyle = '#f97316';
          ctx.lineWidth = 5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(leftRimX, s.hoopY);
          ctx.lineTo(rightRimX, s.hoopY);
          ctx.stroke();

          // Rim edge highlight dots
          ctx.fillStyle = '#fdba74';
          ctx.beginPath();
          ctx.arc(leftRimX, s.hoopY, 2.5, 0, Math.PI * 2);
          ctx.arc(rightRimX, s.hoopY, 2.5, 0, Math.PI * 2);
          ctx.fill();

          // Money Ball badge above ball
          if (phaseRef.current === 'PLAYING' && !s.inFlight && s.isMoneyBall) {
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 10px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('2x MONEY BALL', s.ballX, s.ballY - 22);
          }

          // Keyboard power meter bar when charging
          if (phaseRef.current === 'PLAYING' && s.kbCharging) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(s.ballX - 26, s.ballY + 22, 52, 7);
            ctx.fillStyle = s.kbPower > 0.75 ? '#f97316' : '#4ade80';
            ctx.fillRect(s.ballX - 25, s.ballY + 23, 50 * s.kbPower, 5);
          }

          // Floating Callouts
          for (const c of s.callouts) {
            const alpha = clamp(1 - c.life / c.maxLife, 0, 1);
            ctx.globalAlpha = alpha;
            ctx.font = 'bold 14px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = c.color;
            ctx.fillText(c.text, c.x, c.y);
          }
          ctx.globalAlpha = 1;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [computeDragAim, finishRun, pickNextSpawn, playSfx, resetBallToHand]);

  const toCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CANVAS_W,
      y: ((e.clientY - rect.top) / rect.height) * CANVAS_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phaseRef.current !== 'PLAYING') return;
    const s = simRef.current;
    if (s.inFlight || s.runEnded) return;
    const pt = toCanvasCoords(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    s.isDragging = true;
    s.dragStartX = pt.x;
    s.dragStartY = pt.y;
    s.dragCurrX = pt.x;
    s.dragCurrY = pt.y;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.isDragging || phaseRef.current !== 'PLAYING') return;
    const pt = toCanvasCoords(e);
    s.dragCurrX = pt.x;
    s.dragCurrY = pt.y;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.isDragging) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const pt = toCanvasCoords(e);
    s.isDragging = false;
    const aim = computeDragAim(s.dragStartX, s.dragStartY, pt.x, pt.y);
    if (aim) {
      launchBall(aim.vx, aim.vy);
    }
  };

  const effectiveBest = Math.max(bestScore, score);
  const accuracyPct =
    shotsCount > 0 ? Math.round((makesCount / shotsCount) * 100) : 0;
  const multiplier = streak >= 5 ? 3 : streak >= 2 ? 2 : 1;

  return (
    <div className="space-y-4">
      {/* HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-white/50">
              Score
            </div>
            <div className="text-sm font-bold text-white tabular-nums">
              {score}
            </div>
          </div>

          <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-white/50">
              Time
            </div>
            <div
              className={`text-sm font-bold tabular-nums ${
                timeLeft <= 10 ? 'text-rose-300' : 'text-white'
              }`}
            >
              {timeLeft}s
            </div>
          </div>

          <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-white/50">
              Streak
            </div>
            <div className="text-sm font-bold text-orange-300 tabular-nums inline-flex items-center gap-1">
              {streak >= 2 && <Flame className="w-3.5 h-3.5 text-orange-400" />}
              <span>
                {streak} {multiplier > 1 ? `(${multiplier}x)` : ''}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wider text-white/50">
              Best
            </div>
            <div className="text-sm font-bold text-amber-200 tabular-nums">
              {effectiveBest}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={startNewGame}
          className="h-9 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New Shootout</span>
        </button>
      </div>

      {/* Court Canvas Container */}
      <div className="relative mx-auto w-full max-w-[600px] aspect-[540/420] rounded-2xl overflow-hidden border border-white/15 bg-[#090b14] shadow-xl touch-none select-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-black/72 backdrop-blur-[2px] flex items-center justify-center p-5 text-center">
            <div className="rounded-2xl mac-glass border border-white/20 p-5 max-w-xs w-full space-y-4">
              <div className="space-y-1.5">
                <h3
                  className="text-xl font-extrabold text-orange-300"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  BASKETBALL SHOOTOUT
                </h3>
                <p className="text-xs text-white/70">
                  Drag toward the hoop to aim and release. Clean swishes earn{' '}
                  <span className="text-amber-200 font-semibold">+2s</span>{' '}
                  clutch time, and streaks multiply points!
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2">
                  <div className="text-white/50">Best Score</div>
                  <div className="font-bold text-amber-200 tabular-nums">
                    {bestScore} pts
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-2">
                  <div className="text-white/50">Best Streak</div>
                  <div className="font-bold text-orange-300 tabular-nums">
                    {bestStreak} makes
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={startNewGame}
                className="w-full h-10 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-white/90 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Tip Off (60s)</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="w-full max-w-xs rounded-2xl mac-glass border border-white/20 p-4 space-y-3 text-center">
              <div className="inline-flex items-center gap-1.5 text-amber-300">
                <Trophy className="w-4 h-4" />
                <h3 className="text-base font-bold text-white">Buzzer!</h3>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2">
                  <div className="text-[10px] text-white/55">Score</div>
                  <div className="text-sm font-bold text-white tabular-nums">
                    {score}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2">
                  <div className="text-[10px] text-white/55">Streak</div>
                  <div className="text-sm font-bold text-orange-300 tabular-nums">
                    {maxStreak}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2">
                  <div className="text-[10px] text-white/55">Accuracy</div>
                  <div className="text-sm font-bold text-emerald-300 tabular-nums">
                    {accuracyPct}%
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 px-3 py-2 flex flex-col items-center justify-center gap-1 text-xs">
                <div className="flex items-center gap-2">
                  <img
                    src="/stars.png"
                    alt=""
                    className="w-4 h-4 object-contain shrink-0"
                  />
                  {savingReward ? (
                    <span className="text-amber-100/80">
                      Crediting Stars &amp; XP...
                    </span>
                  ) : lastResult && lastResult.starsEarned > 0 ? (
                    <span className="text-amber-100 font-semibold tabular-nums">
                      +{lastResult.starsEarned.toLocaleString()} Stars
                      {lastResult.xpEarned
                        ? ` · +${lastResult.xpEarned} XP`
                        : ''}
                    </span>
                  ) : (
                    <span className="text-white/75 tabular-nums">
                      +{lastResult?.xpEarned ?? 5} XP · +1 Star per{' '}
                      {BASKETBALL_POINTS_PER_STAR} pts
                    </span>
                  )}
                </div>
                {lastResult?.leveledUp && (
                  <span className="text-[11px] font-semibold text-emerald-300">
                    Level Up! Reached Level {lastResult.newLevel}
                  </span>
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
        Drag toward the hoop (or hold Space &amp; release, Up/Down to aim) · +1
        Star per {BASKETBALL_POINTS_PER_STAR} pts + streak bonus
      </p>
    </div>
  );
}
