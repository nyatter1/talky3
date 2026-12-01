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
  opacity: number;
  crystal: boolean;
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
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas || !ctx) return;
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener('resize', resize);

    const isBlizzard = snowMode === 'blizzard';
    const isSmallScreen = width < 768;
    const baseCount = isBlizzard
      ? isSmallScreen
        ? 95
        : 155
      : isSmallScreen
        ? 42
        : 72;

    function createFlake(randomY: boolean): Flake {
      const crystal = Math.random() < 0.22;
      const radius = isBlizzard
        ? 1.1 + Math.random() * 2.9
        : 1.0 + Math.random() * 2.4;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -10 - Math.random() * 40,
        radius,
        speedY: (isBlizzard ? 1.05 : 0.48) + radius * (isBlizzard ? 0.62 : 0.34),
        speedX: isBlizzard ? -0.45 + Math.random() * 0.9 : -0.18 + Math.random() * 0.36,
        phase: Math.random() * Math.PI * 2,
        swayAmp: isBlizzard ? 1.15 : 0.52,
        swaySpeed: 0.008 + Math.random() * 0.012,
        opacity: 0.28 + Math.random() * 0.56,
        crystal,
      };
    }

    const flakes: Flake[] = Array.from({ length: baseCount }, () => createFlake(true));

    let rafId = 0;
    let lastTime = performance.now();

    function drawCrystal(x: number, y: number, r: number, opacity: number) {
      if (!ctx) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.strokeStyle = `rgba(226, 244, 255, ${opacity})`;
      ctx.lineWidth = 0.85;
      for (let i = 0; i < 3; i += 1) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
      }
      ctx.restore();
    }

    function frame(now: number) {
      if (!ctx) return;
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

        if (f.crystal && f.radius > 2.05) {
          drawCrystal(f.x, f.y, f.radius * 1.65, f.opacity * 0.88);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(235, 248, 255, ${f.opacity})`;
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(frame);
    }

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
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
