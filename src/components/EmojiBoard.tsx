import { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Flag,
  Heart,
  Leaf,
  Lightbulb,
  Plane,
  Search,
  Smile,
  Sparkles,
  Trophy,
  Utensils,
  X,
} from 'lucide-react';
import {
  EMOJI_CATALOG,
  EMOJI_CATEGORIES,
  SKIN_TONES,
  applySkinTone,
  loadRecentEmojis,
  loadSavedSkinTone,
  recordRecentEmoji,
  saveSkinTone,
  searchCustomEmojis,
  searchEmojis,
  type EmojiCategoryId,
  type EmojiEntry,
  type ServerCustomEmoji,
} from '../lib/emojis';
import { CustomEmojiImg, TwemojiImg } from './Twemoji';

type EmojiBoardTabId = `server:${string}` | EmojiCategoryId;

interface CustomServerEmojiGroup {
  key: string;
  tabId: `server:${string}`;
  label: string;
  iconUrl: string | null;
  emojis: ServerCustomEmoji[];
}

interface EmojiBoardProps {
  onSelect: (emojiChar: string) => void;
  customEmojis?: ServerCustomEmoji[];
  serverName?: string;
  onSelectCustomEmoji?: (emoji: ServerCustomEmoji) => void;
  title?: string;
  className?: string;
}

function renderCategoryIcon(id: EmojiCategoryId, className = 'w-4 h-4') {
  switch (id) {
    case 'recent':
      return <Clock className={className} />;
    case 'smileys':
      return <Smile className={className} />;
    case 'nature':
      return <Leaf className={className} />;
    case 'food':
      return <Utensils className={className} />;
    case 'activity':
      return <Trophy className={className} />;
    case 'travel':
      return <Plane className={className} />;
    case 'objects':
      return <Lightbulb className={className} />;
    case 'symbols':
      return <Heart className={className} />;
    case 'flags':
      return <Flag className={className} />;
  }
}

export function EmojiBoard({
  onSelect,
  customEmojis,
  serverName,
  onSelectCustomEmoji,
  title,
  className = '',
}: EmojiBoardProps) {
  const hasServerEmojis = Boolean(
    customEmojis && customEmojis.length > 0 && onSelectCustomEmoji,
  );

  const customServerGroups = useMemo<CustomServerEmojiGroup[]>(() => {
    if (!hasServerEmojis || !customEmojis) return [];
    const groups: CustomServerEmojiGroup[] = [];
    const byKey = new Map<string, CustomServerEmojiGroup>();
    for (const emoji of customEmojis) {
      const key = emoji.serverId || '__default__';
      let group = byKey.get(key);
      if (!group) {
        const label =
          emoji.serverName ||
          (serverName ? `${serverName} Emojis` : 'Server Emojis');
        group = {
          key,
          tabId: `server:${key}`,
          label,
          iconUrl: emoji.serverIconUrl ?? null,
          emojis: [],
        };
        byKey.set(key, group);
        groups.push(group);
      }
      group.emojis.push(emoji);
    }
    return groups;
  }, [hasServerEmojis, customEmojis, serverName]);

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<EmojiBoardTabId>(() =>
    customServerGroups[0]?.tabId ?? 'recent',
  );
  const [skinTone, setSkinTone] = useState<number>(() => loadSavedSkinTone());
  const [tonePickerOpen, setTonePickerOpen] = useState(false);
  const [recentChars, setRecentChars] = useState<string[]>(() => loadRecentEmojis());
  const [hoveredItem, setHoveredItem] = useState<
    | { kind: 'standard'; entry: EmojiEntry }
    | { kind: 'custom'; emoji: ServerCustomEmoji }
    | null
  >(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const charToEntry = useMemo(() => {
    const map = new Map<string, EmojiEntry>();
    for (const item of EMOJI_CATALOG) {
      map.set(item.char, item);
    }
    return map;
  }, []);

  const recentEntries = useMemo(() => {
    return recentChars.map((ch) => {
      const known = charToEntry.get(ch);
      if (known) return known;
      return {
        char: ch,
        name: 'emoji',
        category: 'smileys' as const,
      };
    });
  }, [recentChars, charToEntry]);

  const groupedSections = useMemo(() => {
    const sections: { id: EmojiCategoryId; label: string; items: EmojiEntry[] }[] = [];
    if (recentEntries.length > 0) {
      sections.push({
        id: 'recent',
        label: 'Frequently Used',
        items: recentEntries,
      });
    }
    for (const cat of EMOJI_CATEGORIES) {
      if (cat.id === 'recent') continue;
      const items = EMOJI_CATALOG.filter((e) => e.category === cat.id);
      if (items.length > 0) {
        sections.push({
          id: cat.id,
          label: cat.label,
          items,
        });
      }
    }
    return sections;
  }, [recentEntries]);

  const customSearchResults = useMemo(() => {
    const q = search.trim();
    if (!q || !hasServerEmojis) return [];
    return searchCustomEmojis(q, customEmojis, 24);
  }, [search, hasServerEmojis, customEmojis]);

  const searchResults = useMemo(() => {
    const q = search.trim();
    if (!q) return null;
    return searchEmojis(q, 120);
  }, [search]);

  const previewTarget = useMemo(() => {
    if (hoveredItem) {
      if (hoveredItem.kind === 'standard') return hoveredItem;
      if (customEmojis?.some((ce) => ce.id === hoveredItem.emoji.id)) {
        return hoveredItem;
      }
    }
    if (searchResults !== null) {
      if (customSearchResults[0]) {
        return { kind: 'custom' as const, emoji: customSearchResults[0] };
      }
      if (searchResults[0]) {
        return { kind: 'standard' as const, entry: searchResults[0] };
      }
    }
    if (hasServerEmojis && customEmojis?.[0]) {
      return { kind: 'custom' as const, emoji: customEmojis[0] };
    }
    const fallback = recentEntries[0] ?? EMOJI_CATALOG[0];
    return fallback ? { kind: 'standard' as const, entry: fallback } : null;
  }, [
    hoveredItem,
    searchResults,
    customSearchResults,
    hasServerEmojis,
    customEmojis,
    recentEntries,
  ]);

  function handlePickEmoji(entry: EmojiEntry) {
    const resolved = applySkinTone(entry, skinTone);
    const updated = recordRecentEmoji(resolved);
    setRecentChars(updated);
    onSelect(resolved);
  }

  function handleJumpToCategory(catId: EmojiBoardTabId) {
    setSearch('');
    setActiveCategory(catId);
    requestAnimationFrame(() => {
      const target = sectionRefs.current[catId];
      if (target && scrollRef.current) {
        scrollRef.current.scrollTo({
          top: target.offsetTop - 4,
          behavior: 'smooth',
        });
      }
    });
  }

  const totalSearchCount =
    (customSearchResults?.length || 0) + (searchResults?.length || 0);

  return (
    <div
      data-reaction-picker="true"
      className={`w-[min(368px,calc(100vw-1.5rem))] h-[380px] sm:h-[400px] rounded-xl bg-[#0e0e0f] border border-white/15 shadow-2xl flex flex-col overflow-hidden select-none ${className}`}
    >
      {/* Top Search + Skin Tone Bar */}
      <div className="px-2.5 py-2 border-b border-white/[0.08] flex items-center gap-2 shrink-0 bg-[#141416]">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-white/45 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={title || 'Find the perfect emoji'}
            aria-label="Search emojis"
            className="w-full h-9 md:h-8 rounded-lg bg-black/55 border border-white/12 pl-8 pr-7 text-[16px] md:text-[13px] text-white placeholder:text-white/40 focus:outline-none focus:border-white/35"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-white/50 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Skin Tone Switcher */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setTonePickerOpen((v) => !v)}
            title="Select skin tone"
            aria-label="Select skin tone"
            className="h-9 w-9 md:h-8 md:w-8 rounded-lg bg-black/45 border border-white/12 hover:border-white/30 flex items-center justify-center transition-colors cursor-pointer"
          >
            <span
              className="w-4 h-4 rounded-full border border-white/25"
              style={{ backgroundColor: SKIN_TONES[skinTone]?.swatch || '#FFCC4D' }}
            />
          </button>

          {tonePickerOpen && (
            <div className="absolute right-0 top-10 z-30 p-1.5 rounded-lg bg-[#151517] border border-white/20 shadow-xl flex items-center gap-1">
              {SKIN_TONES.map((tone) => (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() => {
                    setSkinTone(tone.id);
                    saveSkinTone(tone.id);
                    setTonePickerOpen(false);
                  }}
                  title={tone.label}
                  aria-label={tone.label}
                  className={`w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/[0.1] cursor-pointer ${
                    skinTone === tone.id ? 'ring-2 ring-white bg-white/[0.12]' : ''
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full border border-white/20"
                    style={{ backgroundColor: tone.swatch }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Split: Left Category Rail + Scrollable Grid */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Category Rail */}
        <div
          aria-label="Emoji categories"
          className="w-10 shrink-0 border-r border-white/[0.08] bg-[#0a0a0b] py-1.5 flex flex-col items-center gap-1 overflow-y-auto no-scrollbar"
        >
          {customServerGroups.map((group) => {
            const isActive = !searchResults && activeCategory === group.tabId;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => handleJumpToCategory(group.tabId)}
                title={group.label}
                aria-label={`${group.label} emojis`}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white/[0.18] text-white ring-1 ring-white/30'
                    : 'text-white/60 hover:text-white/95 hover:bg-white/[0.08]'
                }`}
              >
                {group.iconUrl ? (
                  <img
                    src={group.iconUrl}
                    alt={group.label}
                    className="w-5 h-5 rounded-md object-cover"
                  />
                ) : customServerGroups.length === 1 && !group.emojis[0]?.serverName ? (
                  <Sparkles className="w-4 h-4" />
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-tight">
                    {group.label.slice(0, 2)}
                  </span>
                )}
              </button>
            );
          })}
          {EMOJI_CATEGORIES.map((cat) => {
            const isActive = !searchResults && activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleJumpToCategory(cat.id)}
                title={cat.label}
                aria-label={cat.label}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white/[0.15] text-white'
                    : 'text-white/45 hover:text-white/90 hover:bg-white/[0.08]'
                }`}
              >
                {renderCategoryIcon(cat.id, 'w-4 h-4')}
              </button>
            );
          })}
        </div>

        {/* Emoji Grid */}
        <div
          ref={scrollRef}
          onScroll={() => {
            if (searchResults || !scrollRef.current) return;
            const top = scrollRef.current.scrollTop;
            const orderedIds: EmojiBoardTabId[] = [
              ...customServerGroups.map((g) => g.tabId),
              ...groupedSections.map((s) => s.id),
            ];
            let current: EmojiBoardTabId = orderedIds[0] || 'recent';
            for (const secId of orderedIds) {
              const el = sectionRefs.current[secId];
              if (el && el.offsetTop - 24 <= top) {
                current = secId;
              }
            }
            if (current !== activeCategory) {
              setActiveCategory(current);
            }
          }}
          className="flex-1 min-w-0 overflow-y-auto px-2 py-2 space-y-3"
        >
          {searchResults ? (
            totalSearchCount === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4">
                <p className="text-xs font-semibold text-white/75">No matching emojis</p>
                <p className="text-[11px] text-white/45 mt-1">
                  Try another keyword like fire, laugh, heart, or star.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {customSearchResults.length > 0 && onSelectCustomEmoji && (
                  <div>
                    <p className="px-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/55">
                      {customServerGroups.length > 1
                        ? 'Server Emojis'
                        : serverName
                          ? `${serverName} Emojis`
                          : 'Server Emojis'}{' '}
                      ({customSearchResults.length})
                    </p>
                    <div className="grid grid-cols-7 sm:grid-cols-8 gap-0.5">
                      {customSearchResults.map((emoji) => (
                        <button
                          key={emoji.id}
                          type="button"
                          onMouseEnter={() => setHoveredItem({ kind: 'custom', emoji })}
                          onClick={() => onSelectCustomEmoji(emoji)}
                          title={
                            emoji.serverName
                              ? `:${emoji.name}: (${emoji.serverName})`
                              : `:${emoji.name}:`
                          }
                          aria-label={emoji.name}
                          className="h-9 w-full rounded-lg hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <CustomEmojiImg name={emoji.name} url={emoji.url} className="w-6 h-6" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div>
                    <p className="px-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
                      Search Results ({searchResults.length})
                    </p>
                    <div className="grid grid-cols-7 sm:grid-cols-8 gap-0.5">
                      {searchResults.map((entry) => {
                        const char = applySkinTone(entry, skinTone);
                        return (
                          <button
                            key={`${entry.name}_${entry.char}`}
                            type="button"
                            onMouseEnter={() =>
                              setHoveredItem({ kind: 'standard', entry })
                            }
                            onClick={() => handlePickEmoji(entry)}
                            title={`:${entry.name}:`}
                            aria-label={entry.name}
                            className="h-9 w-full rounded-lg hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <TwemojiImg emoji={char} className="w-6 h-6" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )
          ) : (
            <>
              {customServerGroups.length > 0 &&
                onSelectCustomEmoji &&
                customServerGroups.map((group) => (
                  <div
                    key={group.key}
                    ref={(el) => {
                      sectionRefs.current[group.tabId] = el;
                    }}
                  >
                    <p className="sticky top-0 z-10 bg-[#0e0e0f] px-1 py-1 text-[11px] font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5 truncate">
                      {group.iconUrl && (
                        <img
                          src={group.iconUrl}
                          alt=""
                          className="w-3.5 h-3.5 rounded object-cover shrink-0"
                        />
                      )}
                      <span className="truncate">{group.label}</span>
                    </p>
                    <div className="grid grid-cols-7 sm:grid-cols-8 gap-0.5 mt-0.5">
                      {group.emojis.map((emoji) => (
                        <button
                          key={emoji.id}
                          type="button"
                          onMouseEnter={() => setHoveredItem({ kind: 'custom', emoji })}
                          onClick={() => onSelectCustomEmoji(emoji)}
                          title={`:${emoji.name}:`}
                          aria-label={emoji.name}
                          className="h-9 w-full rounded-lg hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <CustomEmojiImg name={emoji.name} url={emoji.url} className="w-6 h-6" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}

              {groupedSections.map((section) => (
                <div
                  key={section.id}
                  ref={(el) => {
                    sectionRefs.current[section.id] = el;
                  }}
                >
                  <p className="sticky top-0 z-10 bg-[#0e0e0f] px-1 py-1 text-[11px] font-bold uppercase tracking-wider text-white/50">
                    {section.label}
                  </p>
                  <div className="grid grid-cols-7 sm:grid-cols-8 gap-0.5 mt-0.5">
                    {section.items.map((entry, idx) => {
                      const char = applySkinTone(entry, skinTone);
                      return (
                        <button
                          key={`${section.id}_${entry.name}_${idx}`}
                          type="button"
                          onMouseEnter={() =>
                            setHoveredItem({ kind: 'standard', entry })
                          }
                          onClick={() => handlePickEmoji(entry)}
                          title={`:${entry.name}:`}
                          aria-label={entry.name}
                          className="h-9 w-full rounded-lg hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <TwemojiImg emoji={char} className="w-6 h-6" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Bottom Preview Bar (like Discord) */}
      <div className="h-10 px-3 border-t border-white/[0.08] bg-[#0a0a0b] flex items-center gap-2.5 shrink-0">
        {previewTarget?.kind === 'custom' ? (
          <>
            <CustomEmojiImg
              name={previewTarget.emoji.name}
              url={previewTarget.emoji.url}
              className="w-5 h-5 shrink-0"
            />
            <span className="text-xs font-mono text-white/80 truncate">
              :{previewTarget.emoji.name}:
            </span>
            <span className="ml-auto text-[10px] font-semibold uppercase tracking-wider text-white/40 shrink-0 max-w-[130px] truncate">
              {previewTarget.emoji.serverName || serverName || 'Server'}
            </span>
          </>
        ) : previewTarget?.kind === 'standard' ? (
          <>
            <TwemojiImg
              emoji={applySkinTone(previewTarget.entry, skinTone)}
              className="w-5 h-5 shrink-0"
            />
            <span className="text-xs font-mono text-white/75 truncate">
              :{previewTarget.entry.name}:
            </span>
          </>
        ) : (
          <span className="text-xs text-white/45">Pick an emoji</span>
        )}
      </div>
    </div>
  );
}

interface EmojiAutocompletePopupProps {
  query: string;
  results: EmojiEntry[];
  customResults?: ServerCustomEmoji[];
  selectedIndex: number;
  onHoverIndex: (idx: number) => void;
  onSelect: (entry: EmojiEntry) => void;
  onSelectCustom?: (emoji: ServerCustomEmoji) => void;
}

export function EmojiAutocompletePopup({
  query,
  results,
  customResults = [],
  selectedIndex,
  onHoverIndex,
  onSelect,
  onSelectCustom,
}: EmojiAutocompletePopupProps) {
  const total = customResults.length + results.length;
  if (total === 0) return null;

  return (
    <div
      data-reaction-picker="true"
      className="mb-1.5 rounded-xl bg-[#0e0e0f] border border-white/15 shadow-2xl overflow-hidden"
    >
      <div className="px-3 py-1.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] text-white/50">
        <span className="font-semibold uppercase tracking-wider">
          {query ? `Emojis matching :${query}` : 'Quick Emojis'}
        </span>
        <span className="hidden sm:inline text-white/35">Tab or Enter to insert</span>
      </div>
      <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
        {customResults.map((emoji, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={`custom_${emoji.id}`}
              type="button"
              onMouseEnter={() => onHoverIndex(idx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectCustom?.(emoji);
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                active ? 'bg-white/[0.14] text-white' : 'text-white/80 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CustomEmojiImg name={emoji.name} url={emoji.url} className="w-5 h-5 shrink-0" />
                <span className="text-xs font-mono truncate">:{emoji.name}:</span>
              </div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-white/40 shrink-0 max-w-[120px] truncate">
                {emoji.serverName || 'Server'}
              </span>
            </button>
          );
        })}

        {results.map((entry, idx) => {
          const combinedIdx = customResults.length + idx;
          const active = combinedIdx === selectedIndex;
          return (
            <button
              key={`${entry.name}_${entry.char}`}
              type="button"
              onMouseEnter={() => onHoverIndex(combinedIdx)}
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(entry);
              }}
              className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                active ? 'bg-white/[0.14] text-white' : 'text-white/80 hover:bg-white/[0.07]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <TwemojiImg emoji={entry.char} className="w-5 h-5 shrink-0" />
                <span className="text-xs font-mono truncate">:{entry.name}:</span>
              </div>
              {entry.aliases && entry.aliases.length > 0 && (
                <span className="text-[11px] font-mono text-white/35 truncate shrink-0">
                  :{entry.aliases[0]}:
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
