import { useEffect, useRef, useState } from 'react';
import { Loader2, Search, Sparkles, X } from 'lucide-react';

export interface GiphyGifResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
}

interface GifPickerProps {
  onSelectGif: (gif: GiphyGifResult) => void;
  onClose: () => void;
}

const QUICK_CATEGORIES = [
  'trending',
  'happy',
  'cat',
  'anime',
  'laugh',
  'mind blown',
  'thumbs up',
];

export function GifPicker({ onSelectGif, onClose }: GifPickerProps) {
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<GiphyGifResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const clean = query.trim();
    setLoading(true);
    setError('');

    const timer = window.setTimeout(
      async () => {
        try {
          const endpoint =
            clean && clean.toLowerCase() !== 'trending'
              ? `/api/giphy/search?q=${encodeURIComponent(clean)}&limit=24`
              : '/api/giphy/trending?limit=24';
          const res = await fetch(endpoint);
          const data = (await res.json()) as {
            results?: GiphyGifResult[];
            error?: string;
          };
          if (!res.ok) {
            throw new Error(data.error || 'Could not load GIFs.');
          }
          if (!cancelled) {
            setGifs(data.results || []);
          }
        } catch (err) {
          if (!cancelled) {
            setError(err instanceof Error ? err.message : 'Failed to load GIFs.');
            setGifs([]);
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }
      },
      clean ? 280 : 0,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div
      data-gif-picker="true"
      className="discord-glass-popover w-[min(370px,calc(100vw-1rem))] h-[400px] rounded-2xl border border-white/18 flex flex-col overflow-hidden shadow-2xl"
    >
      {/* Header + Search */}
      <div className="p-3 border-b border-white/10 space-y-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-9 rounded-xl bg-black/55 border border-white/15 focus-within:border-white/45 px-2.5 flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-white/45 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search GIPHY..."
              aria-label="Search GIPHY"
              className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear GIF search"
                className="text-white/45 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GIF picker"
            className="w-8 h-8 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_CATEGORIES.map((cat) => {
            const active =
              (cat === 'trending' && !query.trim()) ||
              query.trim().toLowerCase() === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setQuery(cat === 'trending' ? '' : cat)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-white text-black'
                    : 'bg-white/[0.06] hover:bg-white/[0.13] text-white/70 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* GIF Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-white/55">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs">Loading GIFs from GIPHY...</span>
          </div>
        ) : error ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-1.5">
            <p className="text-xs font-medium text-rose-300">{error}</p>
            <p className="text-[11px] text-white/45">
              Try another keyword or retry in a moment.
            </p>
          </div>
        ) : gifs.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-1.5 text-white/50">
            <Sparkles className="w-6 h-6 text-white/30" />
            <p className="text-xs">No GIFs found for &ldquo;{query}&rdquo;.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                onClick={() => onSelectGif(gif)}
                title={gif.title}
                className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-black/60 border border-white/10 hover:border-white/55 transition-colors cursor-pointer"
              >
                <img
                  src={gif.previewUrl}
                  alt={gif.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-105"
                />
                <span className="pointer-events-none absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/70 text-[8.5px] font-extrabold uppercase tracking-wider text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">
                  GIF
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer Attribution */}
      <div className="px-3 py-1.5 border-t border-white/10 bg-black/40 flex items-center justify-between text-[10px] text-white/45 shrink-0">
        <span>Powered by GIPHY</span>
        <span>Click any GIF to send</span>
      </div>
    </div>
  );
}
