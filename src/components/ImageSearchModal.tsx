import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Globe, Loader2, Search, X } from 'lucide-react';

export interface WebImageSearchResult {
  id: string;
  url: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  title: string;
  source: string;
}

interface ImageSearchModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  initialQuery?: string;
  quickQueries?: string[];
  onSelectFile: (file: File) => void;
  onClose: () => void;
}

function mimeToExt(mime: string): string {
  const lower = mime.toLowerCase();
  if (lower.includes('gif')) return 'gif';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('png')) return 'png';
  return 'jpg';
}

export function ImageSearchModal({
  open,
  title = 'Search Google Images',
  subtitle = 'Search any image on the web and click to crop or apply.',
  initialQuery = '',
  quickQueries = [
    'cyberpunk avatar',
    'minimalist dark banner',
    'neon bot icon',
    'anime aesthetic',
    'abstract 3d glass',
  ],
  onSelectFile,
  onClose,
}: ImageSearchModalProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<WebImageSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [hasSearched, setHasSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setPickingId(null);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  async function runSearch(searchTerm: string) {
    const clean = searchTerm.trim();
    if (!clean) return;
    setSearching(true);
    setError('');
    setHasSearched(true);
    try {
      const res = await fetch(`/api/image-search?q=${encodeURIComponent(clean)}`);
      const data = (await res.json()) as {
        results?: WebImageSearchResult[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Could not search images.');
      }
      setResults(data.results || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image search failed.');
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  async function handlePickImage(item: WebImageSearchResult) {
    if (pickingId) return;
    setPickingId(item.id);
    setError('');
    try {
      const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(
        item.url,
      )}&fallback=${encodeURIComponent(item.thumbnailUrl)}`;
      const res = await fetch(proxyUrl);
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Could not download selected image.');
      }
      const blob = await res.blob();
      const mimeType =
        blob.type && blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
      const ext = mimeToExt(mimeType);
      const safeSlug = (query.trim() || 'google-image')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 32);
      const file = new File([blob], `${safeSlug}-${Date.now()}.${ext}`, {
        type: mimeType,
      });
      onSelectFile(file);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load that image. Try picking another result.',
      );
    } finally {
      setPickingId(null);
    }
  }

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="image-search-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="discord-glass-popover w-full max-w-3xl max-h-[85dvh] rounded-2xl border border-white/18 flex flex-col overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                  <Globe className="w-4 h-4 text-sky-300" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-white truncate">{title}</h2>
                  <p className="text-[11px] text-white/50 truncate">{subtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close image search"
                className="w-8 h-8 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.08] flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="px-4 sm:px-5 py-3 border-b border-white/10 space-y-2.5 shrink-0 bg-black/25"
            >
              <div className="flex items-center gap-2">
                <div className="flex-1 h-10 rounded-xl discord-glass-input px-3 flex items-center gap-2 focus-within:border-white/50 transition-colors">
                  <Search className="w-4 h-4 text-white/45 shrink-0" />
                  <input
                    ref={inputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Google Images (e.g. neon cyberpunk robot, dark clouds banner)..."
                    className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search query"
                      className="text-white/45 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={searching || !query.trim()}
                  className="mac-glass-button glass-sheen-layer h-10 px-4 rounded-xl text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer inline-flex items-center gap-1.5"
                >
                  {searching ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Searching</span>
                    </>
                  ) : (
                    <span>Search</span>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 mr-1">
                  Try:
                </span>
                {quickQueries.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setQuery(chip);
                      void runSearch(chip);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/10 text-[11px] font-medium text-white/75 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </form>

            {error && (
              <div className="mx-4 sm:mx-5 mt-3 rounded-xl bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200 shrink-0">
                {error}
              </div>
            )}

            {/* Results Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5">
              {searching ? (
                <div className="h-56 flex flex-col items-center justify-center gap-2.5 text-white/60">
                  <Loader2 className="w-6 h-6 animate-spin text-white/75" />
                  <p className="text-xs font-medium">Searching Google Images...</p>
                </div>
              ) : results.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {results.map((item) => {
                    const isPicking = pickingId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={Boolean(pickingId)}
                        onClick={() => void handlePickImage(item)}
                        className="group relative aspect-square rounded-xl overflow-hidden bg-black/50 border border-white/12 hover:border-white/55 transition-colors cursor-pointer disabled:opacity-60 text-left"
                      >
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          onError={(e) => {
                            const target = e.currentTarget;
                            if (
                              !target.dataset.fallbackTried &&
                              item.url &&
                              item.url !== item.thumbnailUrl
                            ) {
                              target.dataset.fallbackTried = '1';
                              target.src = item.url;
                            } else if (!target.dataset.proxyTried) {
                              target.dataset.proxyTried = '1';
                              target.src = `/api/proxy-image?url=${encodeURIComponent(
                                item.thumbnailUrl || item.url,
                              )}`;
                            }
                          }}
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/55 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                          <p className="text-[10px] font-semibold text-white truncate">
                            {item.source}
                          </p>
                          <p className="text-[9px] text-white/65 truncate">
                            Click to select
                          </p>
                        </div>
                        {isPicking && (
                          <div className="absolute inset-0 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-1.5 text-white">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span className="text-[10px] font-semibold">Loading...</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : hasSearched ? (
                <div className="h-48 flex flex-col items-center justify-center text-center gap-1.5 text-white/55">
                  <p className="text-sm font-semibold text-white/80">No images found</p>
                  <p className="text-xs text-white/45">
                    Try another search phrase above.
                  </p>
                </div>
              ) : (
                <div className="h-48 flex flex-col items-center justify-center text-center gap-2 text-white/50">
                  <Globe className="w-8 h-8 text-white/25" />
                  <p className="text-xs">
                    Enter a search term above or pick a quick suggestion to browse images.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
