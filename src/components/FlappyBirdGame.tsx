import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Moon, Pause, Play, RotateCcw, Sun } from 'lucide-react';
import {
  FLAPPY_REVIVE_COST_STARS,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

type GamePhase =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'REVIVE_COUNTDOWN'
  | 'GAME_OVER';
type BirdColor = 'yellow' | 'blue' | 'red';
type BackdropTheme = 'day' | 'night';

interface PipePair {
  x: number;
  gapTop: number;
  scored: boolean;
}

interface FlappyBirdGameProps {
  bestScore: number;
  userStars: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
  onReviveWithStars: () => Promise<{ ok: boolean; error?: string }>;
}

const CANVAS_W = 288;
const CANVAS_H = 512;
const GROUND_Y = 400;
const BIRD_X = 64;
const BIRD_W = 34;
const BIRD_H = 24;
const PIPE_W = 52;
const PIPE_H = 320;
const PIPE_GAP = 108;
const PIPE_SPACING = 152;
const PIPE_SPEED = 2.05;
const GRAVITY = 0.36;
const FLAP_VELOCITY = -6.2;
const MAX_FALL_SPEED = 9.2;

const SPRITE_PATHS = {
  bgDay: '/games/flappybird/sprites/background-day.png',
  bgNight: '/games/flappybird/sprites/background-night.png',
  base: '/games/flappybird/sprites/base.png',
  pipeGreen: '/games/flappybird/sprites/pipe-green.png',
  pipeRed: '/games/flappybird/sprites/pipe-red.png',
  message: '/games/flappybird/sprites/message.png',
  gameover: '/games/flappybird/sprites/gameover.png',
  yellow: [
    '/games/flappybird/sprites/yellowbird-upflap.png',
    '/games/flappybird/sprites/yellowbird-midflap.png',
    '/games/flappybird/sprites/yellowbird-downflap.png',
  ],
  blue: [
    '/games/flappybird/sprites/bluebird-upflap.png',
    '/games/flappybird/sprites/bluebird-midflap.png',
    '/games/flappybird/sprites/bluebird-downflap.png',
  ],
  red: [
    '/games/flappybird/sprites/redbird-upflap.png',
    '/games/flappybird/sprites/redbird-midflap.png',
    '/games/flappybird/sprites/redbird-downflap.png',
  ],
  digits: Array.from(
    { length: 10 },
    (_, i) => `/games/flappybird/sprites/${i}.png`,
  ),
};

const AUDIO_PATHS = {
  wing: '/games/flappybird/audio/wing.wav',
  point: '/games/flappybird/audio/point.wav',
  hit: '/games/flappybird/audio/hit.wav',
  die: '/games/flappybird/audio/die.wav',
  swoosh: '/games/flappybird/audio/swoosh.wav',
};

function makeRunId(): string {
  return `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function FlappyBirdGame({
  bestScore,
  userStars,
  muted,
  onRunComplete,
  onReviveWithStars,
}: FlappyBirdGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [score, setScore] = useState(0);
  const [birdColor, setBirdColor] = useState<BirdColor>('yellow');
  const [backdrop, setBackdrop] = useState<BackdropTheme>('day');
  const [lastResult, setLastResult] = useState<RecordMinigameRunResult | null>(
    null,
  );
  const [savingReward, setSavingReward] = useState(false);
  const [reviving, setReviving] = useState(false);
  const [reviveError, setReviveError] = useState<string | null>(null);
  const [countdownValue, setCountdownValue] = useState<number>(0);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const pendingRunSaveRef = useRef<Promise<void> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const birdColorRef = useRef<BirdColor>('yellow');
  const backdropRef = useRef<BackdropTheme>('day');
  const mutedRef = useRef(muted);
  const onRunCompleteRef = useRef(onRunComplete);

  birdColorRef.current = birdColor;
  backdropRef.current = backdrop;
  mutedRef.current = muted;
  onRunCompleteRef.current = onRunComplete;

  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  const playSound = useCallback((name: keyof typeof AUDIO_PATHS) => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const audio = new Audio(AUDIO_PATHS[name]);
      audio.volume = name === 'wing' ? 0.45 : 0.6;
      void audio.play().catch(() => {});
    } catch {
      // Ignore audio autoplay blocks
    }
  }, []);

  const playCountdownBeep = useCallback((stepNum: number) => {
    if (mutedRef.current || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(stepNum <= 0 ? 784 : 523.25, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // Ignore Web Audio restrictions
    }
  }, []);

  // Mutable simulation state inside RAF loop
  const simRef = useRef({
    birdY: 238,
    deathBirdY: 238,
    reviveSpotY: 238,
    birdVy: 0,
    birdRot: 0,
    wingTick: 0,
    bobTick: 0,
    groundX: 0,
    pipes: [] as PipePair[],
    score: 0,
    dying: false,
    runId: makeRunId(),
    reportedGameOver: false,
    gameOverAt: 0,
    segmentIndex: 0,
    creditedPipes: 0,
    pbBonusClaimed: false,
    invincibleUntil: 0,
    revivesUsed: 0,
    countdownStartedAt: 0,
    lastCountdownNum: 0,
  });

  const setPhaseSync = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const finishRun = useCallback((finalScore: number, runId: string) => {
    const sim = simRef.current;
    const mySegIdx = sim.segmentIndex;
    const segRunId = `${runId}_s${mySegIdx}`;
    const alreadyCreditedPipes = sim.creditedPipes;
    const pbBonusClaimed = sim.pbBonusClaimed;
    const isReviveContinuation = mySegIdx > 0;
    sim.creditedPipes = finalScore;

    setSavingReward(true);
    const savePromise = onRunCompleteRef
      .current(finalScore, segRunId, {
        alreadyCreditedPipes,
        pbBonusClaimed,
        isReviveContinuation,
      })
      .then((res) => {
        if (res && simRef.current.runId === runId) {
          if (res.newBestBonus > 0) {
            simRef.current.pbBonusClaimed = true;
          }
          if (
            simRef.current.segmentIndex === mySegIdx &&
            phaseRef.current === 'GAME_OVER'
          ) {
            setLastResult(res);
          }
        }
      })
      .finally(() => {
        if (
          simRef.current.runId === runId &&
          simRef.current.segmentIndex === mySegIdx
        ) {
          setSavingReward(false);
        }
        if (pendingRunSaveRef.current === savePromise) {
          pendingRunSaveRef.current = null;
        }
      });

    pendingRunSaveRef.current = savePromise;
  }, []);

  const resetToTitle = useCallback(() => {
    simRef.current = {
      birdY: 238,
      deathBirdY: 238,
      reviveSpotY: 238,
      birdVy: 0,
      birdRot: 0,
      wingTick: 0,
      bobTick: 0,
      groundX: 0,
      pipes: [],
      score: 0,
      dying: false,
      runId: makeRunId(),
      reportedGameOver: false,
      gameOverAt: 0,
      segmentIndex: 0,
      creditedPipes: 0,
      pbBonusClaimed: false,
      invincibleUntil: 0,
      revivesUsed: 0,
      countdownStartedAt: 0,
      lastCountdownNum: 0,
    };
    setScore(0);
    setCountdownValue(0);
    setLastResult(null);
    setSavingReward(false);
    setReviving(false);
    setReviveError(null);
    setPhaseSync('TITLE_MENU');
    playSound('swoosh');
  }, [playSound, setPhaseSync]);

  const startFreshRunAndFlap = useCallback(() => {
    simRef.current = {
      birdY: 238,
      deathBirdY: 238,
      reviveSpotY: 238,
      birdVy: FLAP_VELOCITY,
      birdRot: -25,
      wingTick: 0,
      bobTick: 0,
      groundX: simRef.current.groundX,
      pipes: [
        {
          x: CANVAS_W + 90,
          gapTop: 92 + Math.random() * (GROUND_Y - PIPE_GAP - 165),
          scored: false,
        },
      ],
      score: 0,
      dying: false,
      runId: makeRunId(),
      reportedGameOver: false,
      gameOverAt: 0,
      segmentIndex: 0,
      creditedPipes: 0,
      pbBonusClaimed: false,
      invincibleUntil: 0,
      revivesUsed: 0,
      countdownStartedAt: 0,
      lastCountdownNum: 0,
    };
    setScore(0);
    setCountdownValue(0);
    setLastResult(null);
    setSavingReward(false);
    setReviving(false);
    setReviveError(null);
    setPhaseSync('PLAYING');
    playSound('wing');
  }, [playSound, setPhaseSync]);

  const handleRevive = useCallback(async () => {
    if (reviving || phaseRef.current !== 'GAME_OVER') return;
    setReviving(true);
    setReviveError(null);
    try {
      // Wait for the just-finished death reward transaction before deducting revive cost
      if (pendingRunSaveRef.current) {
        await pendingRunSaveRef.current.catch(() => {});
      }

      const res = await onReviveWithStars();
      if (!res.ok) {
        setReviveError(res.error || 'Could not revive right now.');
        return;
      }

      const sim = simRef.current;
      // Restore bird right back to the exact spot where it died
      let reviveY = Math.min(
        GROUND_Y - BIRD_H - 32,
        Math.max(18, sim.deathBirdY),
      );

      // If death happened while horizontally overlapping a pipe, nudge just inside that pipe's gap nearest to deathBirdY
      const overlappingPipe = sim.pipes.find(
        (p) => p.x + PIPE_W > BIRD_X + 2 && p.x < BIRD_X + BIRD_W - 2,
      );
      if (overlappingPipe) {
        const minSafeY = overlappingPipe.gapTop + 6;
        const maxSafeY = overlappingPipe.gapTop + PIPE_GAP - BIRD_H - 6;
        if (maxSafeY >= minSafeY) {
          reviveY = Math.min(Math.max(reviveY, minSafeY), maxSafeY);
        }
      }

      if (sim.pipes.length === 0) {
        sim.pipes.push({
          x: CANVAS_W + 40,
          gapTop: 92 + Math.random() * (GROUND_Y - PIPE_GAP - 165),
          scored: false,
        });
      }

      sim.birdY = reviveY;
      sim.reviveSpotY = reviveY;
      sim.birdVy = 0;
      sim.birdRot = 0;
      sim.bobTick = 0;
      sim.dying = false;
      sim.reportedGameOver = false;
      sim.segmentIndex += 1;
      sim.revivesUsed += 1;
      sim.countdownStartedAt = performance.now();
      sim.lastCountdownNum = 3;
      sim.invincibleUntil = 0;

      setScore(sim.score);
      setLastResult(null);
      setReviveError(null);
      setCountdownValue(3);
      setPhaseSync('REVIVE_COUNTDOWN');
      playSound('swoosh');
      playCountdownBeep(3);
    } finally {
      setReviving(false);
    }
  }, [onReviveWithStars, playCountdownBeep, playSound, reviving, setPhaseSync]);

  const triggerFlap = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'TITLE_MENU') {
      startFreshRunAndFlap();
      return;
    }
    if (current === 'PAUSED') {
      setPhaseSync('PLAYING');
      return;
    }
    if (current === 'PLAYING' && !simRef.current.dying) {
      simRef.current.birdVy = FLAP_VELOCITY;
      simRef.current.birdRot = -25;
      playSound('wing');
    }
  }, [playSound, setPhaseSync, startFreshRunAndFlap]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING' && !simRef.current.dying) {
      setPhaseSync('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      setPhaseSync('PLAYING');
    }
  }, [setPhaseSync]);

  // Preload all sprites once
  useEffect(() => {
    const allPaths = [
      SPRITE_PATHS.bgDay,
      SPRITE_PATHS.bgNight,
      SPRITE_PATHS.base,
      SPRITE_PATHS.pipeGreen,
      SPRITE_PATHS.pipeRed,
      SPRITE_PATHS.message,
      SPRITE_PATHS.gameover,
      ...SPRITE_PATHS.yellow,
      ...SPRITE_PATHS.blue,
      ...SPRITE_PATHS.red,
      ...SPRITE_PATHS.digits,
    ];
    for (const src of allPaths) {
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
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (phaseRef.current === 'REVIVE_COUNTDOWN') {
          e.preventDefault();
          return;
        }
        if (phaseRef.current === 'GAME_OVER') {
          if (target && target.tagName === 'BUTTON') {
            return;
          }
          e.preventDefault();
          if (performance.now() - simRef.current.gameOverAt > 450) {
            startFreshRunAndFlap();
          }
        } else {
          e.preventDefault();
          triggerFlap();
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
  }, [startFreshRunAndFlap, togglePause, triggerFlap]);

  // Main animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const drawDigitScore = (
      ctx: CanvasRenderingContext2D,
      value: number,
      y: number,
    ) => {
      const str = String(Math.max(0, Math.floor(value)));
      const digitImgs = str.split('').map((ch) => {
        const idx = Number(ch);
        return imagesRef.current[SPRITE_PATHS.digits[idx] ?? SPRITE_PATHS.digits[0]];
      });
      const totalWidth = digitImgs.reduce(
        (acc, img) => acc + (img?.naturalWidth ? img.naturalWidth : 24),
        0,
      );
      let cursorX = Math.round((CANVAS_W - totalWidth) / 2);
      for (let i = 0; i < digitImgs.length; i += 1) {
        const img = digitImgs[i];
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, cursorX, y);
          cursorX += img.naturalWidth;
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 28px monospace';
          ctx.fillText(str[i], cursorX + 4, y + 28);
          cursorX += 24;
        }
      }
    };

    const stepFrame = (now: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const step = dtSec * 60;
      const sim = simRef.current;
      const curPhase = phaseRef.current;

      if (curPhase === 'TITLE_MENU') {
        sim.groundX = (sim.groundX - PIPE_SPEED * step) % 48;
        sim.wingTick += 0.16 * step;
        sim.bobTick += 0.08 * step;
        sim.birdY = 238 + Math.sin(sim.bobTick) * 6;
        sim.birdRot = 0;
      } else if (curPhase === 'REVIVE_COUNTDOWN') {
        sim.wingTick += 0.16 * step;
        sim.bobTick += 0.1 * step;
        sim.birdY = sim.reviveSpotY + Math.sin(sim.bobTick) * 2;
        sim.birdRot = 0;
        const elapsed = now - sim.countdownStartedAt;
        const stepMs = 800;
        if (elapsed < stepMs * 3) {
          const nextNum = 3 - Math.floor(elapsed / stepMs);
          if (nextNum !== sim.lastCountdownNum) {
            sim.lastCountdownNum = nextNum;
            setCountdownValue(nextNum);
            playCountdownBeep(nextNum);
          }
        } else {
          sim.birdY = sim.reviveSpotY;
          sim.birdVy = FLAP_VELOCITY * 0.72;
          sim.birdRot = -18;
          sim.invincibleUntil = now + 1500;
          sim.lastCountdownNum = 0;
          setCountdownValue(0);
          setPhaseSync('PLAYING');
          playCountdownBeep(0);
          playSound('wing');
        }
      } else if (curPhase === 'PLAYING') {
        if (!sim.dying) {
          sim.groundX = (sim.groundX - PIPE_SPEED * step) % 48;
          sim.wingTick += 0.24 * step;
        }

        sim.birdVy = Math.min(MAX_FALL_SPEED, sim.birdVy + GRAVITY * step);
        sim.birdY += sim.birdVy * step;

        if (sim.birdY < 0) {
          sim.birdY = 0;
          sim.birdVy = 0;
        }

        if (sim.birdVy < 1.5 && !sim.dying) {
          sim.birdRot = Math.max(-25, sim.birdRot - 4 * step);
        } else {
          sim.birdRot = Math.min(82, sim.birdRot + 3.4 * step);
        }

        if (!sim.dying) {
          // Move and spawn pipes
          for (const pipe of sim.pipes) {
            pipe.x -= PIPE_SPEED * step;
            if (!pipe.scored && pipe.x + PIPE_W < BIRD_X) {
              pipe.scored = true;
              sim.score += 1;
              setScore(sim.score);
              playSound('point');
            }
          }

          sim.pipes = sim.pipes.filter((p) => p.x + PIPE_W > -12);

          const lastPipe = sim.pipes[sim.pipes.length - 1];
          if (!lastPipe || lastPipe.x <= CANVAS_W - PIPE_SPACING) {
            const minGapTop = 62;
            const maxGapTop = GROUND_Y - PIPE_GAP - 62;
            const gapTop = minGapTop + Math.random() * (maxGapTop - minGapTop);
            sim.pipes.push({
              x: lastPipe ? Math.max(CANVAS_W + 16, lastPipe.x + PIPE_SPACING) : CANVAS_W + 60,
              gapTop,
              scored: false,
            });
          }

          // Check pipe collisions (forgiving 3px inset; skipped during revive shield)
          if (now >= sim.invincibleUntil) {
            const bx1 = BIRD_X + 4;
            const by1 = sim.birdY + 3;
            const bx2 = BIRD_X + BIRD_W - 4;
            const by2 = sim.birdY + BIRD_H - 3;

            for (const pipe of sim.pipes) {
              const px1 = pipe.x + 2;
              const px2 = pipe.x + PIPE_W - 2;
              if (bx2 > px1 && bx1 < px2) {
                if (by1 < pipe.gapTop || by2 > pipe.gapTop + PIPE_GAP) {
                  sim.deathBirdY = sim.birdY;
                  sim.dying = true;
                  sim.birdVy = Math.max(0, sim.birdVy);
                  playSound('hit');
                  setTimeout(() => playSound('die'), 140);
                  break;
                }
              }
            }
          }
        }

        // Ground collision
        if (sim.birdY + BIRD_H >= GROUND_Y) {
          if (!sim.dying) {
            sim.deathBirdY = GROUND_Y - BIRD_H - 36;
            playSound('hit');
          }
          sim.birdY = GROUND_Y - BIRD_H;
          sim.dying = false;
          if (!sim.reportedGameOver) {
            sim.reportedGameOver = true;
            sim.gameOverAt = now;
            setPhaseSync('GAME_OVER');
            finishRun(sim.score, sim.runId);
          }
        }
      }

      // Render canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

        const bgSrc =
          backdropRef.current === 'night'
            ? SPRITE_PATHS.bgNight
            : SPRITE_PATHS.bgDay;
        const bgImg = imagesRef.current[bgSrc];
        if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
          ctx.drawImage(bgImg, 0, 0, CANVAS_W, CANVAS_H);
        } else {
          ctx.fillStyle =
            backdropRef.current === 'night' ? '#0b1829' : '#4ec0ca';
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }

        // Draw pipes
        const pipeSrc =
          backdropRef.current === 'night'
            ? SPRITE_PATHS.pipeRed
            : SPRITE_PATHS.pipeGreen;
        const pipeImg = imagesRef.current[pipeSrc];
        for (const pipe of sim.pipes) {
          const topPipeY = pipe.gapTop - PIPE_H;
          const bottomPipeY = pipe.gapTop + PIPE_GAP;
          if (pipeImg && pipeImg.complete && pipeImg.naturalWidth > 0) {
            // Top pipe flipped upside down
            ctx.save();
            ctx.translate(pipe.x + PIPE_W / 2, pipe.gapTop);
            ctx.scale(1, -1);
            ctx.drawImage(pipeImg, -PIPE_W / 2, 0, PIPE_W, PIPE_H);
            ctx.restore();

            // Bottom pipe
            ctx.drawImage(pipeImg, pipe.x, bottomPipeY, PIPE_W, PIPE_H);
          } else {
            ctx.fillStyle = '#73bf2e';
            ctx.fillRect(pipe.x, topPipeY, PIPE_W, PIPE_H);
            ctx.fillRect(pipe.x, bottomPipeY, PIPE_W, PIPE_H);
          }
        }

        // Draw scrolling base floor
        const baseImg = imagesRef.current[SPRITE_PATHS.base];
        if (baseImg && baseImg.complete && baseImg.naturalWidth > 0) {
          ctx.drawImage(baseImg, sim.groundX, GROUND_Y);
          ctx.drawImage(baseImg, sim.groundX + baseImg.naturalWidth, GROUND_Y);
        } else {
          ctx.fillStyle = '#ded895';
          ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
        }

        // Draw bird sprite with wing cycle and tilt
        const birdFrames = SPRITE_PATHS[birdColorRef.current];
        const frameSeq = [0, 1, 2, 1];
        const frameIdx =
          curPhase === 'GAME_OVER' || sim.dying
            ? 1
            : frameSeq[Math.floor(sim.wingTick) % frameSeq.length];
        const birdImg = imagesRef.current[birdFrames[frameIdx]];

        const isShielded =
          curPhase === 'REVIVE_COUNTDOWN' ||
          (curPhase === 'PLAYING' && now < sim.invincibleUntil);
        ctx.save();
        ctx.translate(BIRD_X + BIRD_W / 2, sim.birdY + BIRD_H / 2);
        if (isShielded) {
          const pulse = 0.45 + 0.35 * Math.sin(now * 0.02);
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${pulse.toFixed(2)})`;
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.rotate((sim.birdRot * Math.PI) / 180);
        if (birdImg && birdImg.complete && birdImg.naturalWidth > 0) {
          ctx.drawImage(birdImg, -BIRD_W / 2, -BIRD_H / 2, BIRD_W, BIRD_H);
        } else {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-BIRD_W / 2, -BIRD_H / 2, BIRD_W, BIRD_H);
        }
        ctx.restore();

        // Title overlay sprite
        if (curPhase === 'TITLE_MENU') {
          const msgImg = imagesRef.current[SPRITE_PATHS.message];
          if (msgImg && msgImg.complete && msgImg.naturalWidth > 0) {
            ctx.drawImage(
              msgImg,
              Math.round((CANVAS_W - msgImg.naturalWidth) / 2),
              76,
            );
          }
        }

        // Score HUD during play / pause / countdown / game over
        if (curPhase !== 'TITLE_MENU') {
          drawDigitScore(ctx, sim.score, 34);
        }

        // Game Over banner sprite
        if (curPhase === 'GAME_OVER') {
          const goImg = imagesRef.current[SPRITE_PATHS.gameover];
          if (goImg && goImg.complete && goImg.naturalWidth > 0) {
            ctx.drawImage(
              goImg,
              Math.round((CANVAS_W - goImg.naturalWidth) / 2),
              112,
            );
          }
        }
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    rafId = window.requestAnimationFrame(stepFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [finishRun, playCountdownBeep, playSound, setPhaseSync]);

  const effectiveBest = Math.max(
    bestScore,
    lastResult?.updatedBestScore ?? 0,
    score,
  );

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Compact top control strip */}
      <div className="w-full max-w-[420px] flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-3 text-xs text-white/75 tabular-nums">
          <span>
            Score <strong className="text-white font-semibold">{score}</strong>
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
          {/* Bird color picker */}
          <div
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10"
            role="group"
            aria-label="Bird color"
          >
            {(
              [
                { id: 'yellow', dot: 'bg-amber-400', label: 'Yellow bird' },
                { id: 'blue', dot: 'bg-sky-400', label: 'Blue bird' },
                { id: 'red', dot: 'bg-rose-400', label: 'Red bird' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.label}
                aria-label={opt.label}
                onClick={() => setBirdColor(opt.id)}
                className={`w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                  birdColor === opt.id
                    ? 'bg-white/20 ring-1 ring-white/50'
                    : 'hover:bg-white/10 opacity-65 hover:opacity-100'
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
              </button>
            ))}
          </div>

          {/* Day / Night toggle */}
          <button
            type="button"
            onClick={() =>
              setBackdrop((prev) => (prev === 'day' ? 'night' : 'day'))
            }
            title={
              backdrop === 'day' ? 'Switch to Night sky' : 'Switch to Day sky'
            }
            className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/80 hover:text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
          >
            {backdrop === 'day' ? (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-sky-300" />
            )}
            <span>{backdrop === 'day' ? 'Day' : 'Night'}</span>
          </button>

          {/* Pause / Resume button */}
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

      {/* Playable Game Stage */}
      <div className="relative w-full max-w-[360px] aspect-[9/16] rounded-2xl overflow-hidden border border-white/15 bg-black shadow-2xl select-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={(e) => {
            e.preventDefault();
            if (phase !== 'GAME_OVER' && phase !== 'REVIVE_COUNTDOWN') {
              triggerFlap();
            }
          }}
          className="w-full h-full block touch-manipulation cursor-pointer [image-rendering:pixelated]"
        />

        {phase === 'REVIVE_COUNTDOWN' && (
          <div className="pointer-events-none absolute inset-x-4 bottom-3 flex flex-col items-center justify-end text-center">
            <div className="rounded-2xl mac-glass border border-amber-300/35 bg-black/60 px-4 py-2.5 shadow-2xl space-y-0.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/90">
                Reviving at Score {score}
              </div>
              <div className="text-4xl font-black text-white tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(250,204,21,0.45)]">
                {countdownValue > 0 ? countdownValue : 1}
              </div>
              <div className="text-[10px] text-white/75">
                Get ready to flap!
              </div>
            </div>
          </div>
        )}

        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-5 text-center">
            <h3 className="text-lg font-bold text-white">Paused</h3>
            <p className="text-xs text-white/65">
              Press Space or click Resume to keep flying.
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
                onClick={resetToTitle}
                className="h-9 px-3.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        )}

        {phase === 'GAME_OVER' && (
          <div className="absolute inset-x-4 bottom-8 rounded-2xl mac-glass border border-white/20 p-4 shadow-2xl space-y-3 text-center">
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-3">
                <div className="text-[11px] text-white/55">Score</div>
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
                  Clear pipes to earn +5 Stars each
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleRevive()}
              disabled={reviving || userStars < FLAPPY_REVIVE_COST_STARS}
              className={`w-full h-10 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 transition-all whitespace-nowrap ${
                userStars >= FLAPPY_REVIVE_COST_STARS
                  ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-black border-amber-200 hover:brightness-105 cursor-pointer shadow-lg'
                  : 'bg-white/[0.04] text-white/40 border-white/10 cursor-not-allowed'
              }`}
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
              <span>
                {reviving
                  ? 'Reviving...'
                  : `Revive for ${FLAPPY_REVIVE_COST_STARS} Stars`}
              </span>
            </button>

            <p className="text-[10px] text-white/50">
              {reviveError ? (
                <span className="text-rose-300">{reviveError}</span>
              ) : userStars >= FLAPPY_REVIVE_COST_STARS ? (
                <span>100 ⭐ revive fee goes to developer@gmail.com</span>
              ) : (
                <span>
                  Need {FLAPPY_REVIVE_COST_STARS - userStars} more ⭐ to revive
                </span>
              )}
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={startFreshRunAndFlap}
                className="flex-1 h-9 rounded-xl bg-white text-black text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/90 transition-colors whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={resetToTitle}
                className="h-9 px-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-xs font-medium text-white/85 whitespace-nowrap cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-white/50 text-center">
        Tap, click, or press Space / Up Arrow to flap · Press P to pause
      </p>
    </div>
  );
}
