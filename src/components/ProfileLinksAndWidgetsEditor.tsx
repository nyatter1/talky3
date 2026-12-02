import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Link2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MAX_PROFILE_LINKS,
  MAX_PROFILE_WIDGETS,
  PROFILE_LINK_PLATFORMS,
  PROFILE_WIDGET_TYPES,
  detectLinkPlatform,
  normalizeHttpUrl,
  type ProfileLinkItem,
  type ProfileLinkPlatform,
  type ProfileWidgetItem,
  type ProfileWidgetType,
} from '../lib/profileExtras';

interface ProfileLinksAndWidgetsEditorProps {
  links: ProfileLinkItem[];
  widgets: ProfileWidgetItem[];
  onChangeLinks: (next: ProfileLinkItem[]) => void;
  onChangeWidgets: (next: ProfileWidgetItem[]) => void;
}

const WIDGET_ACCENT_SWATCHES = [
  '#ffffff',
  '#1DB954',
  '#38bdf8',
  '#a78bfa',
  '#f472b6',
  '#fbbf24',
  '#fb7185',
];

export function ProfileLinksAndWidgetsEditor({
  links,
  widgets,
  onChangeLinks,
  onChangeWidgets,
}: ProfileLinksAndWidgetsEditorProps) {
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkPlatform, setNewLinkPlatform] =
    useState<ProfileLinkPlatform>('website');
  const [platformManuallyPicked, setPlatformManuallyPicked] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});

  function handleUrlChange(val: string) {
    setNewLinkUrl(val);
    setLinkError('');
    if (!platformManuallyPicked && val.trim()) {
      const detected = detectLinkPlatform(val);
      setNewLinkPlatform(detected);
      if (!newLinkLabel.trim()) {
        const platLabel =
          PROFILE_LINK_PLATFORMS.find((p) => p.id === detected)?.label ?? '';
        if (detected !== 'website' && platLabel) {
          setNewLinkLabel(platLabel);
        }
      }
    }
  }

  function handleAddLink() {
    if (links.length >= MAX_PROFILE_LINKS) {
      setLinkError(`You can add up to ${MAX_PROFILE_LINKS} profile links.`);
      return;
    }
    const normalizedUrl = normalizeHttpUrl(newLinkUrl);
    if (!normalizedUrl) {
      setLinkError('Enter a valid website URL (for example https://youtube.com/@name).');
      return;
    }

    const fallbackHost = new URL(normalizedUrl).hostname.replace(/^www\./, '');
    const cleanLabel = (newLinkLabel.trim() || fallbackHost).slice(0, 28);
    const item: ProfileLinkItem = {
      id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label: cleanLabel,
      url: normalizedUrl.slice(0, 240),
      platform: newLinkPlatform,
    };

    onChangeLinks([...links, item]);
    setNewLinkUrl('');
    setNewLinkLabel('');
    setNewLinkPlatform('website');
    setPlatformManuallyPicked(false);
    setLinkError('');
  }

  function moveLink(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= links.length) return;
    const copy = [...links];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeLinks(copy);
  }

  function removeLink(id: string) {
    onChangeLinks(links.filter((l) => l.id !== id));
  }

  function handleAddWidget(type: ProfileWidgetType) {
    if (widgets.length >= MAX_PROFILE_WIDGETS) return;
    const id = `wdg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let created: ProfileWidgetItem;
    if (type === 'favorites') {
      created = {
        id,
        type: 'favorites',
        title: 'Favorites',
        tags: ['Music', 'Gaming'],
        accentColor: '#38bdf8',
        visible: true,
      };
    } else if (type === 'stats') {
      created = {
        id,
        type: 'stats',
        title: 'Info & Specs',
        rows: [
          { label: 'Timezone', value: 'UTC' },
          { label: 'Main Game', value: 'Valorant' },
        ],
        accentColor: '#a78bfa',
        visible: true,
      };
    } else if (type === 'progress') {
      created = {
        id,
        type: 'progress',
        title: 'Current Goal',
        progressLabel: 'Milestone',
        progressCurrent: 45,
        progressMax: 100,
        accentColor: '#1DB954',
        visible: true,
      };
    } else {
      created = {
        id,
        type: 'note',
        title: 'Quick Note',
        content: 'Currently vibing on Talky.',
        accentColor: '#ffffff',
        visible: true,
      };
    }
    onChangeWidgets([...widgets, created]);
  }

  function updateWidget(id: string, patch: Partial<ProfileWidgetItem>) {
    onChangeWidgets(
      widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    );
  }

  function moveWidget(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= widgets.length) return;
    const copy = [...widgets];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeWidgets(copy);
  }

  function removeWidget(id: string) {
    onChangeWidgets(widgets.filter((w) => w.id !== id));
  }

  function addTagToWidget(widget: ProfileWidgetItem) {
    const raw = (tagDrafts[widget.id] ?? '').trim();
    if (!raw) return;
    const pieces = raw
      .split(',')
      .map((s) => s.trim().slice(0, 24))
      .filter(Boolean);
    if (pieces.length === 0) return;
    const existing = widget.tags ?? [];
    const merged = [...existing];
    for (const p of pieces) {
      if (merged.length >= 6) break;
      if (!merged.includes(p)) merged.push(p);
    }
    updateWidget(widget.id, { tags: merged });
    setTagDrafts((prev) => ({ ...prev, [widget.id]: '' }));
  }

  return (
    <div className="space-y-4">
      {/* Profile Links Builder */}
      <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/85 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5" />
              <span>Profile Links</span>
            </h2>
            <p className="text-[11px] text-white/45 mt-0.5">
              Add clickable links to your socials, portfolio, YouTube, or music.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-white/55 tabular-nums">
            {links.length} / {MAX_PROFILE_LINKS}
          </span>
        </div>

        <div className="rounded-lg bg-black/35 border border-white/10 p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
            <input
              type="url"
              value={newLinkUrl}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://youtube.com/@handle or website.com"
              className="w-full h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
            <select
              value={newLinkPlatform}
              onChange={(e) => {
                setPlatformManuallyPicked(true);
                setNewLinkPlatform(e.target.value as ProfileLinkPlatform);
              }}
              aria-label="Link platform"
              className="w-full h-9 px-2.5 rounded-lg discord-glass-input text-xs text-white bg-[#0d0d0d] focus:outline-none focus:border-white/45 cursor-pointer"
            >
              {PROFILE_LINK_PLATFORMS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#111111] text-white">
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              maxLength={28}
              value={newLinkLabel}
              onChange={(e) => setNewLinkLabel(e.target.value)}
              placeholder="Display label (e.g. My YouTube)"
              className="flex-1 min-w-[160px] h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
            />
            <button
              type="button"
              disabled={links.length >= MAX_PROFILE_LINKS}
              onClick={handleAddLink}
              className="h-9 px-3.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Link</span>
            </button>
          </div>

          {linkError && (
            <p className="text-[11px] font-medium text-rose-300">{linkError}</p>
          )}
        </div>

        {links.length === 0 ? (
          <p className="text-xs text-white/45">
            No profile links yet. Add one above to display it on your profile card.
          </p>
        ) : (
          <div className="space-y-2">
            {links.map((lnk, idx) => (
              <div
                key={lnk.id}
                className="rounded-lg bg-black/35 border border-white/10 p-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-[120px_1fr] gap-2">
                  <input
                    type="text"
                    maxLength={28}
                    value={lnk.label}
                    onChange={(e) =>
                      onChangeLinks(
                        links.map((item) =>
                          item.id === lnk.id
                            ? { ...item, label: e.target.value.slice(0, 28) }
                            : item,
                        ),
                      )
                    }
                    aria-label="Link label"
                    className="h-8 px-2.5 rounded-md discord-glass-input text-xs font-semibold text-white focus:outline-none focus:border-white/45"
                  />
                  <input
                    type="text"
                    value={lnk.url}
                    onChange={(e) =>
                      onChangeLinks(
                        links.map((item) =>
                          item.id === lnk.id
                            ? { ...item, url: e.target.value.slice(0, 240) }
                            : item,
                        ),
                      )
                    }
                    aria-label="Link URL"
                    className="h-8 px-2.5 rounded-md discord-glass-input text-xs text-white/75 focus:outline-none focus:border-white/45"
                  />
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveLink(idx, -1)}
                    aria-label="Move link up"
                    className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/70 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === links.length - 1}
                    onClick={() => moveLink(idx, 1)}
                    aria-label="Move link down"
                    className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/70 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeLink(lnk.id)}
                    aria-label="Delete link"
                    className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-white/60 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Custom Profile Widgets Builder */}
      <div className="mac-glass-subtle rounded-xl border border-white/10 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/85 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Custom Widgets</span>
            </h2>
            <p className="text-[11px] text-white/45 mt-0.5">
              Add custom blocks to your profile card like favorite tags, notes, stats, or goal bars.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-white/55 tabular-nums">
            {widgets.length} / {MAX_PROFILE_WIDGETS}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PROFILE_WIDGET_TYPES.map((wt) => (
            <button
              key={wt.id}
              type="button"
              disabled={widgets.length >= MAX_PROFILE_WIDGETS}
              title={wt.description}
              onClick={() => handleAddWidget(wt.id)}
              className="px-2.5 py-2 rounded-lg bg-black/35 hover:bg-white/[0.1] border border-white/12 hover:border-white/30 text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed space-y-0.5"
            >
              <span className="text-[11px] font-bold text-white flex items-center gap-1">
                <Plus className="w-3 h-3 shrink-0" />
                <span className="truncate">{wt.label}</span>
              </span>
              <span className="block text-[10px] text-white/45 line-clamp-2 leading-tight">
                {wt.description}
              </span>
            </button>
          ))}
        </div>

        {widgets.length === 0 ? (
          <p className="text-xs text-white/45">
            No custom widgets yet. Pick any widget type above to build one.
          </p>
        ) : (
          <div className="space-y-3">
            {widgets.map((widget, idx) => {
              const isVisible = widget.visible !== false;
              const accent = widget.accentColor || '#ffffff';

              return (
                <div
                  key={widget.id}
                  className="rounded-lg bg-black/40 border border-white/12 p-3 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="px-1.5 py-0.5 rounded bg-white/[0.08] border border-white/12 text-[10px] font-bold uppercase tracking-wider text-white/75 shrink-0">
                        {widget.type}
                      </span>
                      <input
                        type="text"
                        maxLength={32}
                        value={widget.title}
                        onChange={(e) =>
                          updateWidget(widget.id, {
                            title: e.target.value.slice(0, 32),
                          })
                        }
                        placeholder="Widget title"
                        className="flex-1 min-w-[120px] h-8 px-2.5 rounded-md discord-glass-input text-xs font-semibold text-white focus:outline-none focus:border-white/45"
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateWidget(widget.id, { visible: !isVisible })
                        }
                        title={isVisible ? 'Hide on profile' : 'Show on profile'}
                        aria-label={isVisible ? 'Hide widget' : 'Show widget'}
                        className={`w-7 h-7 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
                          isVisible
                            ? 'bg-white/[0.08] border-white/20 text-white'
                            : 'bg-black/40 border-white/10 text-white/40'
                        }`}
                      >
                        {isVisible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(idx, -1)}
                        aria-label="Move widget up"
                        className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/70 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === widgets.length - 1}
                        onClick={() => moveWidget(idx, 1)}
                        aria-label="Move widget down"
                        className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/70 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeWidget(widget.id)}
                        aria-label="Remove widget"
                        className="w-7 h-7 rounded-md bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/35 text-white/60 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Accent Color */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/45 mr-1">
                      Accent:
                    </span>
                    {WIDGET_ACCENT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          updateWidget(widget.id, { accentColor: hex })
                        }
                        aria-label={`Select accent color ${hex}`}
                        className={`w-4 h-4 rounded-full border cursor-pointer transition-transform hover:scale-110 ${
                          accent.toLowerCase() === hex.toLowerCase()
                            ? 'ring-2 ring-white ring-offset-1 ring-offset-[#111111] border-white'
                            : 'border-white/25'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>

                  {widget.type === 'note' && (
                    <textarea
                      rows={2}
                      maxLength={160}
                      value={widget.content ?? ''}
                      onChange={(e) =>
                        updateWidget(widget.id, {
                          content: e.target.value.slice(0, 160),
                        })
                      }
                      placeholder="Write a short note, quote, or status box..."
                      className="w-full p-2.5 rounded-md discord-glass-input text-xs text-white placeholder:text-white/35 resize-none focus:outline-none focus:border-white/45"
                    />
                  )}

                  {widget.type === 'favorites' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(widget.tags ?? []).map((tag, tagIdx) => (
                          <span
                            key={`${widget.id}_tag_${tagIdx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.08] border border-white/15 text-[11px] font-medium text-white"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              onClick={() =>
                                updateWidget(widget.id, {
                                  tags: (widget.tags ?? []).filter(
                                    (_, i) => i !== tagIdx,
                                  ),
                                })
                              }
                              aria-label={`Remove tag ${tag}`}
                              className="text-white/50 hover:text-white cursor-pointer"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      {(widget.tags?.length ?? 0) < 6 && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={40}
                            value={tagDrafts[widget.id] ?? ''}
                            onChange={(e) =>
                              setTagDrafts((prev) => ({
                                ...prev,
                                [widget.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addTagToWidget(widget);
                              }
                            }}
                            placeholder="Add tag (e.g. Valorant, Lo-fi)"
                            className="flex-1 h-8 px-2.5 rounded-md discord-glass-input text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                          />
                          <button
                            type="button"
                            onClick={() => addTagToWidget(widget)}
                            className="h-8 px-3 rounded-md bg-white/[0.1] hover:bg-white/[0.18] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {widget.type === 'stats' && (
                    <div className="space-y-2">
                      {(widget.rows ?? []).map((row, rIdx) => (
                        <div
                          key={`${widget.id}_row_${rIdx}`}
                          className="grid grid-cols-[1fr_1fr_auto] gap-1.5 items-center"
                        >
                          <input
                            type="text"
                            maxLength={24}
                            value={row.label}
                            onChange={(e) =>
                              updateWidget(widget.id, {
                                rows: (widget.rows ?? []).map((r, i) =>
                                  i === rIdx
                                    ? { ...r, label: e.target.value.slice(0, 24) }
                                    : r,
                                ),
                              })
                            }
                            placeholder="Label"
                            className="h-8 px-2 rounded-md discord-glass-input text-xs text-white/80 focus:outline-none focus:border-white/45"
                          />
                          <input
                            type="text"
                            maxLength={32}
                            value={row.value}
                            onChange={(e) =>
                              updateWidget(widget.id, {
                                rows: (widget.rows ?? []).map((r, i) =>
                                  i === rIdx
                                    ? { ...r, value: e.target.value.slice(0, 32) }
                                    : r,
                                ),
                              })
                            }
                            placeholder="Value"
                            className="h-8 px-2 rounded-md discord-glass-input text-xs text-white focus:outline-none focus:border-white/45"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateWidget(widget.id, {
                                rows: (widget.rows ?? []).filter(
                                  (_, i) => i !== rIdx,
                                ),
                              })
                            }
                            aria-label="Remove stat row"
                            className="w-7 h-8 rounded-md bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-white/60 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      {(widget.rows?.length ?? 0) < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateWidget(widget.id, {
                              rows: [
                                ...(widget.rows ?? []),
                                { label: 'Stat', value: 'Value' },
                              ],
                            })
                          }
                          className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-semibold text-white/80 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Row</span>
                        </button>
                      )}
                    </div>
                  )}

                  {widget.type === 'progress' && (
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_80px_80px] gap-2">
                      <input
                        type="text"
                        maxLength={32}
                        value={widget.progressLabel ?? ''}
                        onChange={(e) =>
                          updateWidget(widget.id, {
                            progressLabel: e.target.value.slice(0, 32),
                          })
                        }
                        placeholder="Progress label"
                        className="h-8 px-2.5 rounded-md discord-glass-input text-xs text-white focus:outline-none focus:border-white/45"
                      />
                      <input
                        type="number"
                        min={0}
                        value={widget.progressCurrent ?? 0}
                        onChange={(e) =>
                          updateWidget(widget.id, {
                            progressCurrent: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label="Current progress"
                        className="h-8 px-2 rounded-md discord-glass-input text-xs text-white tabular-nums focus:outline-none focus:border-white/45"
                      />
                      <input
                        type="number"
                        min={1}
                        value={widget.progressMax ?? 100}
                        onChange={(e) =>
                          updateWidget(widget.id, {
                            progressMax: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        aria-label="Max progress"
                        className="h-8 px-2 rounded-md discord-glass-input text-xs text-white tabular-nums focus:outline-none focus:border-white/45"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
