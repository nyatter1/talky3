import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, Sparkles, Star, X } from 'lucide-react';
import { searchGifs } from '../lib/mediaSearch';
import {
  isGifFavorited,
  subscribeToFavoriteGifs,
  toggleFavoriteGif,
  type FavoriteGifItem,
} from '../lib/favoriteGifs';

export interface KlipyGifResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width?: number;
  height?: number;
}

interface GifPickerProps {
  userId?: string;
  onSelectGif: (gif: KlipyGifResult) => void;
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

export function GifPicker({ userId, onSelectGif, onClose }: GifPickerProps) {
  const [activeTab, setActiveTab] = useState<'browse' | 'favorites'>('browse');
  const [query, setQuery] = useState('');
  const [gifs, setGifs] = useState<KlipyGifResult[]>([]);
  const [favorites, setFavorites] = useState<FavoriteGifItem[]>([]);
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
    return subscribeToFavoriteGifs(userId, setFavorites);
  }, [userId]);

  useEffect(() => {
    if (activeTab !== 'browse') return;
    let cancelled = false;
    const clean = query.trim();
    setLoading(true);
    setError('');

    const timer = window.setTimeout(
      async () => {
        try {
          const results = await searchGifs(clean, 24);
          if (!cancelled) {
            setGifs(results);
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
  }, [query, activeTab]);

  const filteredFavorites = useMemo(() => {
    const clean = query.trim().toLowerCase();
    if (!clean) return favorites;
    return favorites.filter((item) => item.title.toLowerCase().includes(clean));
  }, [favorites, query]);

  const displayedGifs = activeTab === 'favorites' ? filteredFavorites : gifs;

  function handleToggleFavorite(gif: KlipyGifResult) {
    void toggleFavoriteGif(userId, gif);
  }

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
              placeholder={
                activeTab === 'favorites'
                  ? 'Filter favorite GIFs...'
                  : 'Search KLIPY...'
              }
              aria-label={
                activeTab === 'favorites' ? 'Filter favorite GIFs' : 'Search KLIPY'
              }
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
          <button
            type="button"
            onClick={() => {
              setActiveTab('favorites');
              setQuery('');
            }}
            className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1 ${
              activeTab === 'favorites'
                ? 'bg-amber-300 text-black'
                : 'bg-white/[0.06] hover:bg-white/[0.13] text-white/80 hover:text-white'
            }`}
          >
            <Star
              className={`w-2.5 h-2.5 ${
                activeTab === 'favorites'
                  ? 'fill-black text-black'
                  : favorites.length > 0
                    ? 'fill-amber-300 text-amber-300'
                    : 'text-white/70'
              }`}
            />
            <span>Favorites</span>
            {favorites.length > 0 && (
              <span
                className={`text-[9px] tabular-nums ${
                  activeTab === 'favorites' ? 'text-black/75' : 'text-white/50'
                }`}
              >
                {favorites.length}
              </span>
            )}
          </button>

          {QUICK_CATEGORIES.map((cat) => {
            const active =
              activeTab === 'browse' &&
              ((cat === 'trending' && !query.trim()) ||
                query.trim().toLowerCase() === cat);
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveTab('browse');
                  setQuery(cat === 'trending' ? '' : cat);
                }}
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
        {activeTab === 'browse' && loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2 text-white/55">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-xs">Loading GIFs from KLIPY...</span>
          </div>
        ) : activeTab === 'browse' && error ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-1.5">
            <p className="text-xs font-medium text-rose-300">{error}</p>
            <p className="text-[11px] text-white/45">
              Try another keyword or retry in a moment.
            </p>
          </div>
        ) : displayedGifs.length === 0 ? (
          activeTab === 'favorites' ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-2 text-white/55">
              <Star className="w-6 h-6 text-amber-300/60" />
              {favorites.length === 0 ? (
                <>
                  <p className="text-xs font-medium text-white/80">No favorite GIFs yet</p>
                  <p className="text-[11px] text-white/45 max-w-[230px]">
                    Tap the star on any GIF in KLIPY or in chat to save it here for quick access.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('browse')}
                    className="mt-1 px-3 py-1.5 rounded-lg bg-white text-black text-[11px] font-semibold hover:bg-white/90 transition-colors cursor-pointer"
                  >
                    Browse GIFs
                  </button>
                </>
              ) : (
                <>
                  <p className="text-xs">No favorite GIFs match &ldquo;{query}&rdquo;.</p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('browse')}
                    className="mt-1 px-3 py-1.5 rounded-lg bg-white/[0.1] hover:bg-white/[0.18] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    Search KLIPY for &ldquo;{query}&rdquo;
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-1.5 text-white/50">
              <Sparkles className="w-6 h-6 text-white/30" />
              <p className="text-xs">No GIFs found for &ldquo;{query}&rdquo;.</p>
            </div>
          )
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {displayedGifs.map((gif) => {
              const favorited = isGifFavorited(favorites, gif.url);
              return (
                <div
                  key={`${gif.id}_${gif.url}`}
                  className="group relative aspect-[4/3] rounded-xl overflow-hidden bg-black/60 border border-white/10 hover:border-white/55 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectGif(gif)}
                    title={gif.title}
                    className="w-full h-full block cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
                  >
                    <img
                      src={gif.previewUrl}
                      alt={gif.title}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-150 group-hover:scale-105"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleToggleFavorite(gif);
                    }}
                    title={favorited ? 'Remove from favorites' : 'Add to favorites'}
                    aria-label={favorited ? 'Remove GIF from favorites' : 'Favorite GIF'}
                    className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      favorited
                        ? 'opacity-100 bg-black/80 border-amber-300/50 text-amber-300 hover:bg-black'
                        : 'opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 bg-black/70 border-white/20 text-white/80 hover:text-amber-200 hover:border-white/40'
                    }`}
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${favorited ? 'fill-amber-300 text-amber-300' : ''}`}
                    />
                  </button>

                  <span className="pointer-events-none absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/70 text-[8.5px] font-extrabold uppercase tracking-wider text-white/80 opacity-0 group-hover:opacity-100 transition-opacity">
                    GIF
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Attribution */}
      <div className="px-3 py-1.5 border-t border-white/10 bg-black/40 flex items-center justify-between text-[10px] text-white/45 shrink-0">
        <span>
          {activeTab === 'favorites'
            ? `${favorites.length} favorite GIF${favorites.length === 1 ? '' : 's'}`
            : 'Powered by KLIPY'}
        </span>
        <span>Click GIF to send • Star to save</span>
      </div>
    </div>
  );
}
