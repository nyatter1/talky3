import { useEffect, useRef, useState } from 'react';

const SPRITE_SRC = '/assets/aistudio/image_2a8b72b1.png';

// Exact zero-content gutter coordinates measured on 1238x1271 sheet:
// Top-left -> top-right -> mid-left -> mid-right -> bottom-left -> bottom-right
const SPRITE_CELLS: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 610, 379],
  [610, 0, 628, 379],
  [0, 379, 610, 459],
  [610, 379, 628, 459],
  [0, 838, 610, 433],
  [610, 838, 628, 433],
];

let cachedFramesPromise: Promise<HTMLCanvasElement[]> | null = null;

function loadSlicedSpriteFrames(): Promise<HTMLCanvasElement[]> {
  if (cachedFramesPromise) return cachedFramesPromise;
  cachedFramesPromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const frames: HTMLCanvasElement[] = SPRITE_CELLS.map(([sx, sy, sw, sh]) => {
          const canvas = document.createElement('canvas');
          canvas.width = sw;
          canvas.height = sh;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return canvas;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
          const imageData = ctx.getImageData(0, 0, sw, sh);
          const data = imageData.data;
          // Remove pure/near-white studio background while keeping black silhouette + red glitch pixels intact
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const minC = Math.min(r, g, b);
            const maxC = Math.max(r, g, b);
            const sat = maxC - minC;
            const redness = r - Math.max(g, b);
            if (redness <= 22 && minC > 205 && sat < 35) {
              const alpha = Math.max(0, Math.min(255, ((242 - minC) / 37) * 255));
              data[i + 3] = alpha < 12 ? 0 : Math.round(alpha);
            }
          }
          ctx.putImageData(imageData, 0, 0);
          return canvas;
        });
        resolve(frames);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = reject;
    img.src = SPRITE_SRC;
  });
  return cachedFramesPromise;
}

export type ForgottenStageMode =
  | 'approach'
  | 'corrupt'
  | 'screen'
  | 'blocking'
  | 'core'
  | 'fading';

interface ForgottenSpriteStageProps {
  mode: ForgottenStageMode;
  /** 0 -> 1 progression within the current mode */
  progress: number;
  className?: string;
}

export function ForgottenSpriteStage({
  mode,
  progress,
  className = '',
}: ForgottenSpriteStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const framesRef = useRef<HTMLCanvasElement[] | null>(null);
  const [framesReady, setFramesReady] = useState(false);

  const propsRef = useRef({ mode, progress });
  propsRef.current = { mode, progress };

  useEffect(() => {
    let active = true;
    loadSlicedSpriteFrames()
      .then((frames) => {
        if (!active) return;
        framesRef.current = frames;
        setFramesReady(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!framesReady) return;
    const canvas = canvasRef.current;
    const frames = framesRef.current;
    if (!canvas || !frames || frames.length < 6) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (
      frameIdx: number,
      w: number,
      h: number,
      alpha: number,
      scaleMul: number,
      offsetY: number,
      offsetX = 0,
    ) => {
      const f = frames[Math.max(0, Math.min(frames.length - 1, frameIdx))];
      if (!f || alpha <= 0.01) return;
      const baseScale = Math.min((w * 0.72) / f.width, (h * 0.76) / f.height);
      const dw = f.width * baseScale * scaleMul;
      const dh = f.height * baseScale * scaleMul;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.drawImage(f, (w - dw) / 2 + offsetX, (h - dh) / 2 + offsetY, dw, dh);
      ctx.restore();
    };

    const drawGlowingRedEyes = (
      cx: number,
      cy: number,
      eyeScale: number,
      alpha: number,
    ) => {
      if (alpha <= 0.01) return;
      const spread = 22 * eyeScale;
      const eyeW = 14 * eyeScale;
      const eyeH = 6.5 * eyeScale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      // Ambient crimson eye glow in the darkness
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 120 * eyeScale);
      grad.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
      grad.addColorStop(0.5, 'rgba(153, 27, 27, 0.12)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - 140 * eyeScale, cy - 140 * eyeScale, 280 * eyeScale, 280 * eyeScale);

      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 18 * eyeScale;
      ctx.fillStyle = '#ff2424';

      // Left slanted eye
      ctx.beginPath();
      ctx.moveTo(cx - spread - eyeW, cy - eyeH * 0.45);
      ctx.lineTo(cx - spread + eyeW * 0.65, cy + eyeH * 0.15);
      ctx.lineTo(cx - spread + eyeW * 0.35, cy + eyeH * 0.65);
      ctx.lineTo(cx - spread - eyeW * 0.75, cy + eyeH * 0.35);
      ctx.closePath();
      ctx.fill();

      // Right slanted eye
      ctx.beginPath();
      ctx.moveTo(cx + spread + eyeW, cy - eyeH * 0.45);
      ctx.lineTo(cx + spread - eyeW * 0.65, cy + eyeH * 0.15);
      ctx.lineTo(cx + spread - eyeW * 0.35, cy + eyeH * 0.65);
      ctx.lineTo(cx + spread + eyeW * 0.75, cy + eyeH * 0.35);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    };

    const render = (now: number) => {
      rafId = window.requestAnimationFrame(render);
      const { mode: curMode, progress: rawProg } = propsRef.current;
      const p = Math.max(0, Math.min(1, rawProg));
      const t = (now - startMs) * 0.001;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      const targetW = Math.floor(w * dpr);
      const targetH = Math.floor(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const bobY = Math.sin(t * 2.4) * 4;
      const eyeCenterX = w / 2;
      const eyeCenterY = h * 0.41 + bobY * 0.5;

      if (curMode === 'approach') {
        // Two glowing red eyes start tiny in the distance and slowly grow larger as he walks closer
        const eyeGrowth = 0.24 + Math.pow(p, 1.15) * 1.18;
        const eyeFade = p < 0.06 ? p / 0.06 : 1;
        drawGlowingRedEyes(eyeCenterX, eyeCenterY, eyeGrowth, eyeFade * 0.92);

        // Progress smoothly through frames 0 -> 1 -> 2 -> 3 -> 4 -> 5 (top-left across, down)
        // First ~12% shows faint eyes in the dark before silhouette steps forward cleanly
        if (p > 0.08) {
          const walkP = (p - 0.08) / 0.92;
          const pos = Math.min(5, walkP * 5.15);
          const idxA = Math.floor(pos);
          const idxB = Math.min(5, idxA + 1);
          const blend = pos - idxA;
          const spriteAlpha = Math.min(1, (p - 0.08) / 0.14);
          const walkScale = 0.72 + walkP * 0.36;
          drawFrame(idxA, w, h, spriteAlpha * (1 - blend), walkScale, bobY - h * 0.03);
          if (idxB !== idxA) {
            drawFrame(idxB, w, h, spriteAlpha * blend, walkScale, bobY - h * 0.03);
          }
        }
      } else if (curMode === 'corrupt') {
        const glitchX = Math.sin(t * 37) * 3;
        drawGlowingRedEyes(eyeCenterX + glitchX, eyeCenterY, 1.4, 0.85);
        drawFrame(5, w, h, 0.96, 1.06, -h * 0.03, glitchX);
      } else if (curMode === 'screen') {
        drawGlowingRedEyes(eyeCenterX, h * 0.44, 0.95, 0.7);
        drawFrame(4, w, h, 0.92, 0.98, 0);
      } else if (curMode === 'blocking') {
        drawGlowingRedEyes(eyeCenterX, h * 0.42, 1.25, 0.8);
        drawFrame(4, w, h, 0.95, 1.02, -h * 0.02 + bobY * 0.3);
      } else if (curMode === 'core') {
        drawGlowingRedEyes(eyeCenterX, h * 0.42, 1.05, 0.65);
        drawFrame(3, w, h, 0.92, 0.92, -h * 0.02 + bobY * 0.3);
      } else if (curMode === 'fading') {
        const fadeAlpha = Math.max(0, 0.82 * (1 - p));
        drawGlowingRedEyes(eyeCenterX, h * 0.42, 0.85 * (1 - p * 0.35), fadeAlpha * 0.5);
        drawFrame(2, w, h, fadeAlpha, 0.86 - p * 0.08, p * 14);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [framesReady]);

  return (
    <canvas
      ref={canvasRef}
      className={`w-full h-full pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}

export function ForgottenEyesPortrait({
  variant = 'forgotten',
  size = 52,
}: {
  variant?: 'forgotten' | 'unknown' | 'system';
  size?: number;
}) {
  if (variant === 'system') {
    return (
      <div
        className="rounded-full border border-white/20 bg-black flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <div className="w-3 h-3 rounded-full border border-white/70" />
      </div>
    );
  }

  return (
    <div
      className="rounded-full border border-red-500/40 bg-[#050102] flex items-center justify-center shrink-0 overflow-hidden"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" fill="#050102" />
        <polygon points="15,28 28,32 26,35 17,33" fill="#ef4444" />
        <polygon points="49,28 36,32 38,35 47,33" fill="#ef4444" />
      </svg>
    </div>
  );
}
