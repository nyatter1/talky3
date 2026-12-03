import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Image as ImageIcon, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { type MediaCrop } from '../lib/storage';
import {
  compressGifFromUrl,
  compressStaticCropToBlob,
  dataUrlToBlob,
  type MediaKind,
} from '../lib/mediaCompression';

export type CropKind = MediaKind;

export interface CropApplyResult {
  previewUrl: string;
  blob: Blob;
  isGif: boolean;
  crop: MediaCrop;
}

interface MediaCropModalProps {
  kind: CropKind;
  src: string;
  isGif: boolean;
  onCancel: () => void;
  onApply: (result: CropApplyResult) => void;
}

export function MediaCropModal({
  kind,
  src,
  isGif,
  onCancel,
  onApply,
}: MediaCropModalProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [applying, setApplying] = useState(false);

  const viewportRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
  } | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  function clampOffset(nextX: number, nextY: number, currentScale: number) {
    const maxPan = Math.max(18, (currentScale - 1) * 50 + 18);
    return {
      x: Math.max(-maxPan, Math.min(maxPan, nextX)),
      y: Math.max(-maxPan, Math.min(maxPan, nextY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      startX: offset.x,
      startY: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || !dragStartRef.current || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const dxPercent = ((e.clientX - dragStartRef.current.pointerX) / rect.width) * 100;
    const dyPercent = ((e.clientY - dragStartRef.current.pointerY) / rect.height) * 100;
    setOffset(
      clampOffset(
        dragStartRef.current.startX + dxPercent,
        dragStartRef.current.startY + dyPercent,
        scale,
      ),
    );
  }

  function handlePointerUp() {
    setDragging(false);
    dragStartRef.current = null;
  }

  function handleScaleChange(nextScale: number) {
    setScale(nextScale);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextScale));
  }

  async function handleApply() {
    if (applying) return;
    setApplying(true);

    try {
      if (isGif) {
        const compressedGif = await compressGifFromUrl(src, kind);
        const previewUrl = URL.createObjectURL(compressedGif);
        onApply({
          previewUrl,
          blob: compressedGif,
          isGif: true,
          crop: { scale, x: offset.x, y: offset.y },
        });
        return;
      }

      const img = imgRef.current;
      if (img && img.naturalWidth && img.naturalHeight) {
        const compressedBlob = await compressStaticCropToBlob({
          img,
          kind,
          scale,
          offsetX: offset.x,
          offsetY: offset.y,
        });
        const previewUrl = URL.createObjectURL(compressedBlob);
        onApply({
          previewUrl,
          blob: compressedBlob,
          isGif: false,
          crop: { scale: 1, x: 0, y: 0 },
        });
        return;
      }

      const fallbackBlob = await dataUrlToBlob(src);
      const previewUrl = URL.createObjectURL(fallbackBlob);
      onApply({
        previewUrl,
        blob: fallbackBlob,
        isGif: false,
        crop: { scale, x: offset.x, y: offset.y },
      });
    } catch {
      const fallbackBlob = await dataUrlToBlob(src);
      onApply({
        previewUrl: src,
        blob: fallbackBlob,
        isGif,
        crop: { scale, x: offset.x, y: offset.y },
      });
    } finally {
      setApplying(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.11, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="mac-glass w-full max-w-[460px] max-h-[92dvh] overflow-y-auto rounded-2xl"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2
              id="crop-modal-title"
              className="text-base font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Edit{' '}
              {kind === 'avatar'
                ? 'Avatar'
                : kind === 'server-icon'
                  ? 'Server Icon'
                  : kind === 'profile-bg'
                    ? 'Profile Backdrop'
                    : kind === 'server-bg'
                      ? 'Server Background'
                      : 'Banner'}
            </h2>
            {isGif && (
              <span className="text-[11px] font-semibold text-white/60">
                · Animated GIF
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close image editor"
            className="p-1.5 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="p-3.5 sm:p-5 space-y-4 sm:space-y-5">
          <div className="flex justify-center">
            <div
              ref={viewportRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className={`relative overflow-hidden bg-black/60 border border-white/15 select-none touch-none ${
                dragging ? 'cursor-grabbing' : 'cursor-grab'
              } ${
                kind === 'avatar' || kind === 'server-icon'
                  ? 'w-[min(280px,calc(100vw-4.5rem))] h-[min(280px,calc(100vw-4.5rem))] rounded-xl'
                  : kind === 'profile-bg'
                    ? 'w-[min(260px,calc(100vw-4.5rem))] h-[min(288px,calc(100vw-3rem))] rounded-xl'
                    : kind === 'server-bg'
                      ? 'w-full aspect-[16/10] rounded-xl'
                      : 'w-full h-[145px] sm:h-[160px] rounded-xl'
              }`}
            >
              <img
                ref={imgRef}
                src={src}
                alt="Crop preview"
                referrerPolicy="no-referrer"
                draggable={false}
                className="w-full h-full object-cover pointer-events-none"
                style={{
                  transform: `translate(${offset.x}%, ${offset.y}%) scale(${scale})`,
                  transformOrigin: 'center center',
                }}
              />

              {/* Circular mask overlay for avatar & server-icon cropper like Discord */}
              {(kind === 'avatar' || kind === 'server-icon') && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    boxShadow: 'inset 0 0 0 9999px rgba(5, 5, 5, 0.65)',
                    borderRadius: '50%',
                    margin: '12px',
                    outline: '2px solid rgba(255, 255, 255, 0.75)',
                  }}
                />
              )}

              {(kind === 'banner' || kind === 'profile-bg' || kind === 'server-bg') && (
                <div className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-white/65 rounded-xl" />
              )}
            </div>
          </div>

          <p className="text-center text-xs text-white/50">
            Drag to reposition and use the slider to resize
          </p>

          {/* Discord-style Zoom Slider */}
          <div className="flex items-center gap-3 px-1">
            <ZoomOut className="w-4 h-4 text-white/55 shrink-0" />
            <input
              type="range"
              min={1}
              max={3}
              step={0.01}
              value={scale}
              onChange={(e) => handleScaleChange(parseFloat(e.target.value))}
              aria-label="Zoom"
              className="w-full accent-white cursor-pointer"
            />
            <ZoomIn className="w-5 h-5 text-white/75 shrink-0" />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-3.5 bg-black/25 border-t border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setScale(1);
              setOffset({ x: 0, y: 0 });
            }}
            className="flex items-center gap-1.5 text-xs font-medium text-white/65 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-sm font-medium text-white/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              disabled={applying}
              className="mac-glass-button glass-sheen-layer px-5 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{applying ? 'Applying...' : 'Apply'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
