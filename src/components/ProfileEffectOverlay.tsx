import { useEffect, useState } from 'react';
import { type RawEffectLayer, type RawProfileEffectProduct } from '../lib/profileEffects';

interface ProfileEffectOverlayProps {
  effect: RawProfileEffectProduct | null;
}

interface ActiveLayer {
  key: string;
  src: string;
  zIndex: number;
  left: number;
  top: number;
}

function pickSource(layer: RawEffectLayer): string {
  if (layer.randomizedSources && layer.randomizedSources.length > 0) {
    const idx = Math.floor(Math.random() * layer.randomizedSources.length);
    const chosen = layer.randomizedSources[idx];
    if (typeof chosen === 'string') return chosen || layer.src;
    if (chosen && typeof chosen === 'object' && 'src' in chosen) {
      return chosen.src || layer.src;
    }
  }
  return layer.src;
}

export function ProfileEffectOverlay({ effect }: ProfileEffectOverlayProps) {
  const [activeLayers, setActiveLayers] = useState<ActiveLayer[]>([]);

  useEffect(() => {
    const layers = effect?.items?.[0]?.effects ?? [];
    if (!effect || layers.length === 0) {
      setActiveLayers([]);
      return;
    }

    let cancelled = false;
    const timeouts = new Set<number>();

    // Preload all layer sources for crisp playback
    for (const layer of layers) {
      const pre = new Image();
      pre.referrerPolicy = 'no-referrer';
      pre.src = layer.src;
    }

    const hasAnyLoopingLayer = layers.some((l) => l.loop);
    const maxEnd = Math.max(...layers.map((l) => (l.start || 0) + (l.duration || 3000)));

    function mountLayer(layer: RawEffectLayer, instanceKey: string, bustNonce: string) {
      if (cancelled) return;
      const srcBase = pickSource(layer);
      const isLocalOrData =
        srcBase.startsWith('blob:') ||
        srcBase.startsWith('data:') ||
        srcBase.includes('res.cloudinary.com');
      const src = isLocalOrData
        ? srcBase
        : `${srcBase}${srcBase.includes('?') ? '&' : '?'}t=${bustNonce}`;
      setActiveLayers((prev) => [
        ...prev.filter((item) => item.key !== instanceKey),
        {
          key: instanceKey,
          src,
          zIndex: layer.zIndex || 100,
          left: layer.position?.x ?? 0,
          top: layer.position?.y ?? 0,
        },
      ]);
    }

    function unmountLayer(instanceKey: string) {
      if (cancelled) return;
      setActiveLayers((prev) => prev.filter((item) => item.key !== instanceKey));
    }

    function scheduleLater(fn: () => void, ms: number) {
      const id = window.setTimeout(() => {
        timeouts.delete(id);
        if (!cancelled) fn();
      }, Math.max(0, ms));
      timeouts.add(id);
    }

    function runCycle(cycleNum: number) {
      if (cancelled) return;
      setActiveLayers([]);

      layers.forEach((layer, idx) => {
        const baseKey = `${effect!.sku_id}_c${cycleNum}_l${idx}`;

        const startLoop = (iteration: number) => {
          const iterKey = `${baseKey}_i${iteration}`;
          const nonce = `${cycleNum}_${idx}_${iteration}_${Date.now()}`;
          mountLayer(layer, iterKey, nonce);

          const duration = layer.duration || 3000;
          const loopDelay = layer.loopDelay ?? 0;

          if (layer.loop) {
            if (loopDelay === 0) {
              // Stays mounted and loops natively
              return;
            }
            scheduleLater(() => {
              unmountLayer(iterKey);
              scheduleLater(() => {
                startLoop(iteration + 1);
              }, loopDelay);
            }, duration);
          } else {
            scheduleLater(() => {
              unmountLayer(iterKey);
            }, duration);
          }
        };

        scheduleLater(() => {
          startLoop(0);
        }, layer.start || 0);
      });

      // If no layer loops natively, continuously replay the entire effect on loop
      if (!hasAnyLoopingLayer) {
        scheduleLater(() => {
          runCycle(cycleNum + 1);
        }, maxEnd + 800);
      }
    }

    runCycle(0);

    return () => {
      cancelled = true;
      timeouts.forEach((id) => window.clearTimeout(id));
      timeouts.clear();
      setActiveLayers([]);
    };
  }, [effect]);

  if (!effect) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-xl"
      aria-hidden="true"
    >
      {activeLayers.map((layer) => {
        const clean = layer.src.split('?')[0].toLowerCase();
        const isVideo =
          clean.endsWith('.webm') ||
          clean.endsWith('.mp4') ||
          layer.src.includes('/video/upload/');
        if (isVideo) {
          return (
            <video
              key={layer.key}
              src={layer.src}
              autoPlay
              loop
              muted
              playsInline
              disablePictureInPicture
              className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              style={{ zIndex: layer.zIndex }}
            />
          );
        }
        return (
          <img
            key={layer.key}
            src={layer.src}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            className="absolute w-full h-auto pointer-events-none select-none"
            style={{
              left: `${layer.left}px`,
              top: `${layer.top}px`,
              zIndex: layer.zIndex,
            }}
          />
        );
      })}
    </div>
  );
}
