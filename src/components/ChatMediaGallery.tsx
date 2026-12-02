import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Music,
  X,
  ZoomIn,
} from 'lucide-react';
import { type MessageAttachment } from '../lib/messages';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatMediaGalleryProps {
  attachments: MessageAttachment[];
}

export function ChatMediaGallery({ attachments }: ChatMediaGalleryProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const images = attachments.filter((a) => a.kind === 'image');
  const videos = attachments.filter((a) => a.kind === 'video');
  const audio = attachments.filter((a) => a.kind === 'audio');

  useEffect(() => {
    if (lightboxIdx === null) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setLightboxIdx((i) => (i === null ? null : (i + 1) % images.length));
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setLightboxIdx((i) =>
          i === null ? null : (i - 1 + images.length) % images.length,
        );
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIdx, images.length]);

  const activeLightbox =
    lightboxIdx !== null ? images[lightboxIdx] ?? null : null;

  return (
    <div className="mt-2 space-y-2 max-w-[520px]">
      {/* Images: Single hero or Discord-style Multi-Image Grid */}
      {images.length === 1 && (
        <button
          type="button"
          onClick={() => setLightboxIdx(0)}
          className="group/img relative block rounded-xl overflow-hidden border border-white/15 bg-black/40 hover:border-white/35 transition-colors cursor-zoom-in max-w-full"
        >
          <img
            src={images[0].url}
            alt={images[0].fileName}
            loading="lazy"
            className="max-w-full max-h-[360px] object-contain block"
          />
          <span className="opacity-0 group-hover/img:opacity-100 transition-opacity absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/75 border border-white/25 text-white flex items-center justify-center">
            <ZoomIn className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {images.length > 1 && (
        <div
          className={`grid gap-1.5 ${
            images.length === 3
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2'
          }`}
        >
          {images.map((img, idx) => {
            const spanTwo = images.length === 3 && idx === 0;
            return (
              <button
                key={img.id}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className={`group/img relative rounded-xl overflow-hidden border border-white/15 bg-black/45 hover:border-white/35 transition-colors cursor-zoom-in ${
                  spanTwo ? 'col-span-2 sm:col-span-1 aspect-video sm:aspect-square' : 'aspect-square'
                }`}
              >
                <img
                  src={img.url}
                  alt={img.fileName}
                  loading="lazy"
                  className="w-full h-full object-cover block"
                />
                <span className="opacity-0 group-hover/img:opacity-100 transition-opacity absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/75 border border-white/25 text-white flex items-center justify-center">
                  <ZoomIn className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Videos */}
      {videos.map((vid) => (
        <div
          key={vid.id}
          className="rounded-xl overflow-hidden border border-white/15 bg-black/65 max-w-[460px]"
        >
          <video
            src={vid.url}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[340px] bg-black block"
          />
          <div className="px-3 py-1.5 bg-white/[0.04] border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px] text-white/60">
            <div className="flex items-center gap-1.5 min-w-0">
              <Film className="w-3.5 h-3.5 text-white/75 shrink-0" />
              <span className="truncate">{vid.fileName}</span>
            </div>
            {vid.size > 0 && (
              <span className="shrink-0 tabular-nums text-white/45">
                {formatFileSize(vid.size)}
              </span>
            )}
          </div>
        </div>
      ))}

      {/* Audio / Music */}
      {audio.map((aud) => (
        <div
          key={aud.id}
          className="rounded-xl overflow-hidden border border-white/15 bg-white/[0.04] p-3 max-w-[420px] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/[0.08] border border-white/15 flex items-center justify-center shrink-0 text-white">
                <Music className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {aud.fileName}
                </p>
                <p className="text-[11px] text-white/45 tabular-nums">
                  {aud.size > 0 ? formatFileSize(aud.size) : 'Audio'}
                </p>
              </div>
            </div>
            <a
              href={aud.url}
              download={aud.fileName}
              aria-label={`Download ${aud.fileName}`}
              className="w-8 h-8 rounded-lg bg-white/[0.07] hover:bg-white/[0.15] border border-white/15 text-white/75 hover:text-white flex items-center justify-center shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
            </a>
          </div>
          <audio
            src={aud.url}
            controls
            preload="metadata"
            className="w-full h-9 block accent-white"
          />
        </div>
      ))}

      {/* Portaled Image Lightbox */}
      {activeLightbox &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-[95] bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-5xl flex items-center justify-between gap-2 sm:gap-3 pb-3 shrink-0"
            >
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-medium text-white truncate">
                  {activeLightbox.fileName}
                </p>
                {images.length > 1 && (
                  <p className="text-[11px] sm:text-xs text-white/55 tabular-nums">
                    {(lightboxIdx ?? 0) + 1} of {images.length}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <a
                  href={activeLightbox.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open original image"
                  className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open Original</span>
                </a>
                <a
                  href={activeLightbox.url}
                  download={activeLightbox.fileName}
                  aria-label="Download image"
                  className="h-9 sm:h-8 px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Save</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close image preview"
                  className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/35 text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center">
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((i) =>
                      i === null ? 0 : (i - 1 + images.length) % images.length,
                    );
                  }}
                  aria-label="Previous image"
                  className="absolute left-2 sm:left-4 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activeLightbox.url}
                alt={activeLightbox.fileName}
                onClick={(e) => e.stopPropagation()}
                className="max-w-full max-h-[78dvh] object-contain rounded-xl shadow-2xl"
              />

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxIdx((i) =>
                      i === null ? 0 : (i + 1) % images.length,
                    );
                  }}
                  aria-label="Next image"
                  className="absolute right-2 sm:right-4 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black/90 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
