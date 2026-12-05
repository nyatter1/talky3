import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Film,
  Mic,
  Music,
  Pause,
  Play,
  Star,
  X,
  ZoomIn,
} from 'lucide-react';
import { optimizeCloudinaryUrlForDisplay } from '../lib/cloudinary';
import {
  gifAttachmentToFavoriteInput,
  isGifAttachment,
  isGifFavorited,
  subscribeToFavoriteGifs,
  toggleFavoriteGif,
  type FavoriteGifItem,
} from '../lib/favoriteGifs';
import { type MessageAttachment } from '../lib/messages';

function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDurationSec(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function buildSeededBars(seedStr: string, count = 30): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i += 1) {
    hash ^= (i + 1) * 2654435761;
    hash = Math.imul(hash, 1597334677);
    const norm = ((hash >>> 0) % 100) / 100;
    bars.push(0.24 + norm * 0.72);
  }
  return bars;
}

function VoiceAndAudioPlayerCard({ aud }: { aud: MessageAttachment }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  const isVoiceNote =
    aud.fileName.toLowerCase().startsWith('voice-note-') ||
    aud.fileName.toLowerCase().includes('voicenote');

  const bars = useMemo(
    () => buildSeededBars(`${aud.id}:${aud.fileName}`, 32),
    [aud.id, aud.fileName],
  );

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = speed;
  }, [speed]);

  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
    } else {
      void el.play().catch(() => {});
    }
  }

  function handleSeekClick(e: React.MouseEvent<HTMLDivElement>) {
    const el = audioRef.current;
    if (!el || !duration || !Number.isFinite(duration)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(ratio * duration);
  }

  return (
    <div
      className={`rounded-xl overflow-hidden border p-3 max-w-[380px] space-y-2 ${
        isVoiceNote
          ? 'border-sky-400/25 bg-gradient-to-br from-sky-500/[0.08] via-white/[0.04] to-black/50'
          : 'border-white/15 bg-white/[0.04]'
      }`}
    >
      <audio
        ref={audioRef}
        src={aud.url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) setDuration(dur);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0 && dur !== duration) {
            setDuration(dur);
          }
        }}
        className="hidden"
      />

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? 'Pause voice note' : 'Play voice note'}
          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
            isVoiceNote
              ? 'bg-sky-400 text-black hover:bg-sky-300'
              : 'bg-white text-black hover:bg-neutral-200'
          }`}
        >
          {playing ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-white/90 truncate">
              {isVoiceNote ? (
                <>
                  <Mic className="w-3 h-3 text-sky-300 shrink-0" />
                  <span>Voice Note</span>
                </>
              ) : (
                <>
                  <Music className="w-3 h-3 text-white/75 shrink-0" />
                  <span className="truncate">{aud.fileName}</span>
                </>
              )}
            </span>
            <span className="text-[10px] font-mono text-white/55 tabular-nums shrink-0">
              {formatDurationSec(currentTime)}
              {duration > 0 ? ` / ${formatDurationSec(duration)}` : ''}
            </span>
          </div>

          {/* Clickable Waveform Bars */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Seek audio"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(currentTime)}
            onClick={handleSeekClick}
            className="h-7 flex items-center gap-[2px] cursor-pointer select-none"
          >
            {bars.map((amp, i) => {
              const barPct = (i + 0.5) / bars.length;
              const filled = barPct <= progress;
              return (
                <span
                  key={i}
                  style={{ height: `${Math.round(amp * 100)}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    filled
                      ? isVoiceNote
                        ? 'bg-sky-300'
                        : 'bg-white'
                      : 'bg-white/25 hover:bg-white/40'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))
          }
          title="Playback speed"
          className="h-7 px-1.5 rounded-md bg-white/[0.08] hover:bg-white/[0.15] border border-white/12 text-[10px] font-mono font-bold text-white/85 shrink-0 cursor-pointer transition-colors"
        >
          {speed}x
        </button>

        <a
          href={aud.url}
          download={aud.fileName}
          aria-label={`Download ${aud.fileName}`}
          className="w-7 h-7 rounded-md bg-white/[0.07] hover:bg-white/[0.15] border border-white/12 text-white/75 hover:text-white flex items-center justify-center shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
        </a>
      </div>

      {!isVoiceNote && aud.size > 0 && (
        <p className="text-[10px] text-white/45 tabular-nums">
          {formatFileSize(aud.size)}
        </p>
      )}
    </div>
  );
}

interface ChatMediaGalleryProps {
  attachments: MessageAttachment[];
  userId?: string;
}

export const ChatMediaGallery = memo(function ChatMediaGallery({
  attachments,
  userId,
}: ChatMediaGalleryProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<FavoriteGifItem[]>([]);

  const images = attachments.filter((a) => a.kind === 'image');
  const videos = attachments.filter((a) => a.kind === 'video');
  const audio = attachments.filter((a) => a.kind === 'audio');
  const hasGifs = useMemo(() => images.some((img) => isGifAttachment(img)), [images]);

  useEffect(() => {
    if (!hasGifs) return;
    return subscribeToFavoriteGifs(userId, setFavorites);
  }, [hasGifs, userId]);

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
    lightboxIdx !== null && images[lightboxIdx] ? images[lightboxIdx] : null;

  return (
    <div className="mt-1.5 space-y-2">
      {/* Images */}
      {images.length > 0 && (
        <div
          className={
            images.length === 1
              ? 'inline-block max-w-full'
              : 'grid grid-cols-2 gap-1.5 max-w-[520px]'
          }
        >
          {images.map((img, idx) => {
            const isGif = isGifAttachment(img);
            const favorited = isGif && isGifFavorited(favorites, img.url);
            return (
              <div
                key={img.id}
                className={`group/img relative overflow-hidden rounded-xl border border-white/15 bg-black/40 ${
                  images.length === 1
                    ? 'max-w-[440px] max-h-[340px]'
                    : 'aspect-[4/3] w-full'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className={`text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-white/60 block ${
                    images.length === 1 ? 'max-w-full max-h-[340px]' : 'w-full h-full'
                  }`}
                >
                  <img
                    src={optimizeCloudinaryUrlForDisplay(
                      img.url,
                      images.length === 1 ? 'chat-image' : 'gallery',
                    )}
                    alt={img.fileName}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    decoding="async"
                    className={
                      images.length === 1
                        ? 'max-w-full max-h-[340px] w-auto h-auto object-contain block'
                        : 'w-full h-full object-cover'
                    }
                  />
                </button>
                {isGif && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleFavoriteGif(userId, gifAttachmentToFavoriteInput(img));
                    }}
                    title={favorited ? 'Remove GIF from favorites' : 'Favorite GIF'}
                    aria-label={favorited ? 'Remove GIF from favorites' : 'Favorite GIF'}
                    className={`absolute top-2 left-2 w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      favorited
                        ? 'opacity-100 bg-black/80 border-amber-300/50 text-amber-300 hover:bg-black'
                        : 'opacity-85 sm:opacity-0 sm:group-hover/img:opacity-100 focus:opacity-100 bg-black/70 border-white/15 text-white/80 hover:text-amber-200'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${favorited ? 'fill-amber-300 text-amber-300' : ''}`}
                    />
                  </button>
                )}
                <span className="pointer-events-none absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/70 border border-white/15 text-white opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                  <ZoomIn className="w-3.5 h-3.5" />
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Videos */}
      {videos.map((vid) => (
        <div
          key={vid.id}
          className="rounded-xl overflow-hidden border border-white/15 bg-black/60 max-w-[480px]"
        >
          <video
            src={optimizeCloudinaryUrlForDisplay(vid.url, 'video')}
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

      {/* Voice Notes & Audio */}
      {audio.map((aud) => (
        <VoiceAndAudioPlayerCard key={aud.id} aud={aud} />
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
                {isGifAttachment(activeLightbox) && (() => {
                  const favorited = isGifFavorited(favorites, activeLightbox.url);
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        void toggleFavoriteGif(
                          userId,
                          gifAttachmentToFavoriteInput(activeLightbox),
                        )
                      }
                      aria-label={favorited ? 'Remove GIF from favorites' : 'Favorite GIF'}
                      className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        favorited
                          ? 'bg-amber-400/20 border-amber-300/50 text-amber-200 hover:bg-amber-400/30'
                          : 'bg-white/10 hover:bg-white/20 border-transparent text-white'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${favorited ? 'fill-amber-300 text-amber-300' : ''}`}
                      />
                      <span className="hidden sm:inline">
                        {favorited ? 'Favorited' : 'Favorite'}
                      </span>
                    </button>
                  );
                })()}
                <a
                  href={activeLightbox.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open original image"
                  className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Original</span>
                </a>
                <a
                  href={activeLightbox.url}
                  download={activeLightbox.fileName}
                  aria-label="Download image"
                  className="h-9 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-white inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close lightbox"
                  className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex-1 min-h-0 w-full max-w-5xl flex items-center justify-center"
            >
              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i === null ? null : (i - 1 + images.length) % images.length,
                    )
                  }
                  aria-label="Previous image"
                  className="absolute left-1 sm:left-2 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}

              <img
                src={activeLightbox.url}
                alt={activeLightbox.fileName}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-full object-contain rounded-lg shadow-2xl select-none"
              />

              {images.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((i) =>
                      i === null ? null : (i + 1) % images.length,
                    )
                  }
                  aria-label="Next image"
                  className="absolute right-1 sm:right-2 z-10 w-10 h-10 rounded-full bg-black/75 hover:bg-black text-white border border-white/20 flex items-center justify-center cursor-pointer"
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
});
