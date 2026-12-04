import { useEffect, useRef } from 'react';
import { SNOW_EVENT_NAMES, useSnowMode } from '../lib/snowfall';

interface Flake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  speedX: number;
  phase: number;
  swayAmp: number;
  swaySpeed: number;
  opacityIdx: number;
  sizeIdx: number;
  crystal: boolean;
}

const OPACITY_STEPS = 5;
const CIRCLE_RADII = [1.2, 1.8, 2.5, 3.2];
const CRYSTAL_RADII = [3.6, 4.8, 6.0];

function buildCircleSprite(r: number, opacity: number, dpr: number): HTMLCanvasElement {
  const pad = 2;
  const logical = Math.ceil((r + pad) * 2);
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(logical * dpr));
  c.height = Math.max(2, Math.ceil(logical * dpr));
  const cctx = c.getContext('2d');
  if (cctx) {
    cctx.scale(dpr, dpr);
    cctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
    cctx.beginPath();
    cctx.arc(logical / 2, logical / 2, r, 0, Math.PI * 2);
    cctx.fill();
  }
  return c;
}

function buildCrystalSprite(r: number, opacity: number, dpr: number): HTMLCanvasElement {
  const pad = 2;
  const logical = Math.ceil((r + pad) * 2);
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.ceil(logical * dpr));
  c.height = Math.max(2, Math.ceil(logical * dpr));
  const cctx = c.getContext('2d');
  if (cctx) {
    const cx = logical / 2;
    const cy = logical / 2;
    const dx = r * 0.5;
    const dy = r * 0.8660254;
    cctx.scale(dpr, dpr);
    cctx.strokeStyle = `rgba(255, 255, 255, ${opacity})`;
    cctx.lineWidth = 0.85;
    cctx.beginPath();
    cctx.moveTo(cx - r, cy);
    cctx.lineTo(cx + r, cy);
    cctx.moveTo(cx - dx, cy - dy);
    cctx.lineTo(cx + dx, cy + dy);
    cctx.moveTo(cx - dx, cy + dy);
    cctx.lineTo(cx + dx, cy - dy);
    cctx.stroke();
  }
  return c;
}

export function SnowfallOverlay() {
  const [snowMode] = useSnowMode();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const burstRef = useRef<number>(0);

  useEffect(() => {
    function handleBurst() {
      burstRef.current = performance.now() + 2600;
    }
    window.addEventListener(SNOW_EVENT_NAMES.burst, handleBurst);
    return () => window.removeEventListener(SNOW_EVENT_NAMES.burst, handleBurst);
  }, []);

  useEffect(() => {
    if (snowMode === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) {
      return;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const circleSprites: HTMLCanvasElement[][] = [];
    const crystalSprites: HTMLCanvasElement[][] = [];

    function rebuildSprites() {
      circleSprites.length = 0;
      crystalSprites.length = 0;
      for (let oi = 0; oi < OPACITY_STEPS; oi++) {
        const op = 0.3 + (oi / (OPACITY_STEPS - 1)) * 0.52;
        circleSprites.push(CIRCLE_RADII.map((r) => buildCircleSprite(r, op, dpr)));
        crystalSprites.push(
          CRYSTAL_RADII.map((r) => buildCrystalSprite(r, op * 0.88, dpr)),
        );
      }
    }

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.25);
      const dprChanged = nextDpr !== dpr;
      dpr = nextDpr;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (dprChanged || circleSprites.length === 0) {
        rebuildSprites();
      }
    }

    resize();
    window.addEventListener('resize', resize);

    const isBlizzard = snowMode === 'blizzard';
    const isSmallScreen = width < 768;
    const baseCount = isBlizzard
      ? isSmallScreen
        ? 55
        : 88
      : isSmallScreen
        ? 24
        : 40;

    function createFlake(randomY: boolean): Flake {
      const crystal = Math.random() < 0.2;
      const radius = isBlizzard
        ? 1.1 + Math.random() * 2.7
        : 1.0 + Math.random() * 2.2;
      const useCrystal = crystal && radius > 2.05;
      const sizeIdx = useCrystal
        ? Math.min(CRYSTAL_RADII.length - 1, Math.floor(Math.random() * CRYSTAL_RADII.length))
        : Math.min(
            CIRCLE_RADII.length - 1,
            Math.max(0, Math.round(((radius - 1.0) / 2.8) * (CIRCLE_RADII.length - 1))),
          );
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10 - Math.random() * 40,
        radius,
        speedY: (isBlizzard ? 1.05 : 0.48) + radius * (isBlizzard ? 0.62 : 0.34),
        speedX: isBlizzard ? -0.45 + Math.random() * 0.9 : -0.18 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        swayAmp: isBlizzard ? 1.15 : 0.52,
        swaySpeed: 0.008 + Math.random() * 0.012,
        opacityIdx: Math.floor(Math.random() * OPACITY_STEPS),
        sizeIdx,
        crystal: useCrystal,
      };
    }

    const flakes: Flake[] = Array.from({ length: baseCount }, () => createFlake(true));

    let rafId = 0;
    let lastTime = performance.now();
    let paused = document.hidden;

    function frame(now: number) {
      if (!ctx || paused) return;
      const dt = Math.min(48, now - lastTime) / 16.67;
      lastTime = now;

      const burstActive = now < burstRef.current;
      const speedMult = burstActive ? 2.25 : 1;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.phase += f.swaySpeed * dt * speedMult;
        f.y += f.speedY * dt * speedMult;
        f.x += (f.speedX + Math.sin(f.phase) * f.swayAmp) * dt * speedMult;

        if (f.y > height + 14) {
          flakes[i] = createFlake(false);
          continue;
        }
        if (f.x > width + 14) f.x = -12;
        if (f.x < -14) f.x = width + 12;

        const sprite = f.crystal
          ? crystalSprites[f.opacityIdx]?.[f.sizeIdx]
          : circleSprites[f.opacityIdx]?.[f.sizeIdx];
        if (sprite) {
          const w = sprite.width / dpr;
          const h = sprite.height / dpr;
          ctx.drawImage(sprite, f.x - w * 0.5, f.y - h * 0.5, w, h);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    }

    function handleVisibility() {
      paused = document.hidden;
      if (paused) {
        window.cancelAnimationFrame(rafId);
      } else {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(frame);
      }
    }

    document.addEventListener('visibilitychange', handleVisibility);
    if (!paused) {
      rafId = window.requestAnimationFrame(frame);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [snowMode]);

  if (snowMode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[55]"
    />
  );
}
