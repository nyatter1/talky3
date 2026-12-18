import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Eye, Import, Pencil, Plus, RotateCcw, Share2, Trash2 } from 'lucide-react';
import { CustomColorPicker } from './CustomControls';
import {
  DEFAULT_SITE_THEME_ID,
  PRESET_SITE_THEMES,
  applySiteTheme,
  buildCustomThemeTokens,
  deleteCustomSiteTheme,
  exportThemeCode,
  findSiteThemeById,
  importThemeCode,
  loadSiteThemeState,
  saveCustomSiteTheme,
  setActiveSiteThemeId,
  subscribeToSiteTheme,
  type SiteTheme,
  type SiteThemeBase,
} from '../lib/siteThemes';

const DEFAULT_BUILDER_BASE: SiteThemeBase = {
  bg: '#070910',
  sidebar: '#0e1422',
  chat: '#0a0f1c',
  card: '#141d30',
  accent: '#38bdf8',
};

function MiniAppPreview({
  tokens,
  className = '',
}: {
  tokens: {
    bg: string;
    rail: string;
    sidebar: string;
    chat: string;
    card: string;
    accent: string;
    border: string;
  };
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg overflow-hidden border flex h-20 select-none ${className}`}
      style={{
        backgroundColor: tokens.bg,
        borderColor: tokens.border || 'rgba(255,255,255,0.1)',
      }}
    >
      <div
        className="w-5 shrink-0 flex flex-col items-center gap-1.5 py-2 border-r"
        style={{
          backgroundColor: tokens.rail,
          borderColor: tokens.border || 'rgba(255,255,255,0.06)',
        }}
      >
        <span
          className="w-2.5 h-2.5 rounded-[4px]"
          style={{ backgroundColor: tokens.accent }}
        />
        <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
        <span className="w-2.5 h-2.5 rounded-full bg-white/10" />
      </div>

      <div
        className="w-12 shrink-0 flex flex-col gap-1.5 p-1.5 border-r"
        style={{
          backgroundColor: tokens.sidebar,
          borderColor: tokens.border || 'rgba(255,255,255,0.06)',
        }}
      >
        <span className="h-2 w-full rounded bg-white/15" />
        <span
          className="h-2 w-4/5 rounded"
          style={{ backgroundColor: tokens.accent, opacity: 0.7 }}
        />
        <span className="h-1.5 w-3/4 rounded bg-white/10" />
        <span className="h-1.5 w-2/3 rounded bg-white/10" />
      </div>

      <div
        className="flex-1 min-w-0 flex flex-col justify-between p-1.5"
        style={{ backgroundColor: tokens.chat }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-1">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: tokens.accent }}
            />
            <span className="h-1.5 w-10 rounded bg-white/25" />
          </div>
          <div className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full shrink-0 bg-white/20" />
            <span className="h-1.5 w-14 rounded bg-white/12" />
          </div>
        </div>
        <div
          className="h-3.5 w-full rounded border"
          style={{
            backgroundColor: tokens.card,
            borderColor: tokens.border || 'rgba(255,255,255,0.08)',
          }}
        />
      </div>
    </div>
  );
}

export function SiteThemesTab() {
  const [storeState, setStoreState] = useState(() => loadSiteThemeState());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [builderName, setBuilderName] = useState('My Theme');
  const [builderBase, setBuilderBase] = useState<SiteThemeBase>(DEFAULT_BUILDER_BASE);
  const [previewingLive, setPreviewingLive] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [shareCodeInput, setShareCodeInput] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    return subscribeToSiteTheme((_theme, nextState) => {
      setStoreState(nextState);
    });
  }, []);

  useEffect(() => {
    return () => {
      const latest = loadSiteThemeState();
      applySiteTheme(findSiteThemeById(latest.activeThemeId, latest.customThemes));
    };
  }, []);

  const draftTokens = useMemo(
    () => buildCustomThemeTokens(builderBase),
    [builderBase],
  );

  const parsedImport = useMemo(() => {
    if (!shareCodeInput.trim()) return null;
    return importThemeCode(shareCodeInput);
  }, [shareCodeInput]);

  function showNotice(msg: string) {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 2600);
  }

  async function handleCopyShareCode(theme: { name: string; base: SiteThemeBase }) {
    const code = exportThemeCode(theme);
    try {
      await navigator.clipboard.writeText(code);
      showNotice(`Copied share code for "${theme.name}"`);
    } catch {
      setShareCodeInput(code);
      showNotice(`Share code ready for "${theme.name}" below`);
    }
  }

  function handleImportApply() {
    setImportError('');
    const result = importThemeCode(shareCodeInput);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    const { state, theme } = saveCustomSiteTheme(
      { name: result.name, base: result.base },
      true,
    );
    setStoreState(state);
    setShareCodeInput('');
    setPreviewingLive(false);
    showNotice(`Imported and applied "${theme.name}"`);
  }

  function handleSelectTheme(id: string) {
    setPreviewingLive(false);
    const next = setActiveSiteThemeId(id);
    setStoreState(next);
  }

  function handlePreviewLive() {
    if (previewingLive) {
      setPreviewingLive(false);
      const active = findSiteThemeById(storeState.activeThemeId, storeState.customThemes);
      applySiteTheme(active);
      return;
    }
    setPreviewingLive(true);
    applySiteTheme({
      id: editingId ?? 'live-preview',
      name: builderName.trim() || 'Preview',
      description: 'Live preview',
      isCustom: true,
      base: builderBase,
      tokens: draftTokens,
    });
  }

  function updateBuilderColor(key: keyof SiteThemeBase, hex: string) {
    const nextBase = { ...builderBase, [key]: hex };
    setBuilderBase(nextBase);
    if (previewingLive) {
      applySiteTheme({
        id: editingId ?? 'live-preview',
        name: builderName.trim() || 'Preview',
        description: 'Live preview',
        isCustom: true,
        base: nextBase,
        tokens: buildCustomThemeTokens(nextBase),
      });
    }
  }

  function handleSaveCustom() {
    const { state, theme } = saveCustomSiteTheme(
      {
        id: editingId ?? undefined,
        name: builderName.trim() || 'My Theme',
        base: builderBase,
      },
      true,
    );
    setStoreState(state);
    setEditingId(null);
    setPreviewingLive(false);
    showNotice(editingId ? `Updated "${theme.name}"` : `Saved "${theme.name}"`);
  }

  function handleEditCustom(theme: SiteTheme) {
    setEditingId(theme.id);
    setBuilderName(theme.name);
    setBuilderBase({ ...theme.base });
    setPreviewingLive(false);
    document
      .getElementById('custom-theme-builder')
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function handleDuplicateTheme(theme: SiteTheme) {
    const { state, theme: created } = saveCustomSiteTheme(
      {
        name: `${theme.name} Copy`.slice(0, 32),
        base: { ...theme.base },
      },
      false,
    );
    setStoreState(state);
    handleEditCustom(created);
    showNotice(`Duplicated "${theme.name}"`);
  }

  function handleDeleteCustom(id: string, name: string) {
    const next = deleteCustomSiteTheme(id);
    setStoreState(next);
    if (editingId === id) {
      setEditingId(null);
      setPreviewingLive(false);
    }
    showNotice(`Deleted "${name}"`);
  }

  function handleCancelEdit() {
    setEditingId(null);
    setPreviewingLive(false);
    setBuilderName('My Theme');
    setBuilderBase(DEFAULT_BUILDER_BASE);
    const active = findSiteThemeById(storeState.activeThemeId, storeState.customThemes);
    applySiteTheme(active);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2
            className="text-[18px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Site Themes
          </h2>
          <p className="text-xs text-white/55">
            Changes the whole site. Servers with their own custom theme keep their look.
          </p>
        </div>

        {storeState.activeThemeId !== DEFAULT_SITE_THEME_ID && (
          <button
            type="button"
            onClick={() => handleSelectTheme(DEFAULT_SITE_THEME_ID)}
            className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs text-white/90 flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Import Shareable Theme Code */}
      <section className="rounded-xl border border-white/[0.09] bg-white/[0.02] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white">Import a Share Code</h3>
            <p className="text-[11px] text-white/45 mt-0.5">
              Paste a <code className="text-white/75">TALKY-THEME:...</code> code from a friend to apply their look.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const active = findSiteThemeById(storeState.activeThemeId, storeState.customThemes);
              void handleCopyShareCode(active);
            }}
            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Share Current Theme</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={shareCodeInput}
            onChange={(e) => {
              setShareCodeInput(e.target.value);
              if (importError) setImportError('');
            }}
            placeholder="TALKY-THEME:eyJ2Ijox..."
            className="flex-1 min-w-0 h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-white/45"
          />
          <button
            type="button"
            onClick={handleImportApply}
            disabled={!shareCodeInput.trim()}
            className="h-10 sm:h-9 px-4 rounded-lg bg-white text-black hover:bg-white/90 disabled:opacity-40 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Import className="w-3.5 h-3.5" />
            <span>Import &amp; Apply</span>
          </button>
        </div>

        {importError && (
          <p className="text-xs text-rose-300">{importError}</p>
        )}

        {parsedImport && parsedImport.ok && (
          <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3">
            <MiniAppPreview
              tokens={buildCustomThemeTokens(parsedImport.base)}
              className="w-full sm:w-52 h-16"
            />
            <div className="min-w-0 text-xs text-white/75">
              <p className="font-semibold text-white truncate">{parsedImport.name}</p>
              <p className="text-[11px] text-white/45">
                Valid theme code · ready to save &amp; apply
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Curated Presets */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium text-white/50">Built-in Themes</h3>
          <span className="text-[11px] text-white/40 tabular-nums">
            {PRESET_SITE_THEMES.length} themes
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PRESET_SITE_THEMES.map((theme) => {
            const active = storeState.activeThemeId === theme.id && !previewingLive;
            return (
              <div
                key={theme.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectTheme(theme.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectTheme(theme.id);
                  }
                }}
                className={`group rounded-xl border p-2.5 text-left transition-colors cursor-pointer flex flex-col gap-2.5 ${
                  active
                    ? 'border-white/55 bg-white/[0.09]'
                    : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                }`}
              >
                <MiniAppPreview tokens={theme.tokens} />

                <div className="flex items-start justify-between gap-2 px-0.5">
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-white truncate">
                      {theme.name}
                    </span>
                    <p className="text-[11px] text-white/45 leading-snug mt-0.5 line-clamp-1">
                      {theme.description}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title={`Copy share code for ${theme.name}`}
                      aria-label={`Copy share code for ${theme.name}`}
                      onClick={() => void handleCopyShareCode(theme)}
                      className="w-6 h-6 rounded-md opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center transition-opacity cursor-pointer"
                    >
                      <Share2 className="w-3 h-3" />
                    </button>
                    {active ? (
                      <span className="w-5 h-5 rounded-full bg-white text-black flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" />
                      </span>
                    ) : (
                      <button
                        type="button"
                        title={`Remix ${theme.name}`}
                        aria-label={`Remix ${theme.name}`}
                        onClick={() => {
                          setEditingId(null);
                          setBuilderName(`${theme.name} Remix`.slice(0, 32));
                          setBuilderBase({ ...theme.base });
                          setPreviewingLive(false);
                          document
                            .getElementById('custom-theme-builder')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        }}
                        className="w-6 h-6 rounded-md opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center transition-opacity cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved Custom Themes */}
      {storeState.customThemes.length > 0 && (
        <section className="space-y-3 border-t border-white/[0.07] pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-white/50">Your Custom Themes</h3>
            <span className="text-[11px] text-white/40 tabular-nums">
              {storeState.customThemes.length} saved
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {storeState.customThemes.map((theme) => {
              const active = storeState.activeThemeId === theme.id && !previewingLive;
              return (
                <div
                  key={theme.id}
                  onClick={() => handleSelectTheme(theme.id)}
                  className={`rounded-xl border p-2.5 transition-colors cursor-pointer space-y-2.5 ${
                    active
                      ? 'border-white/55 bg-white/[0.09]'
                      : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20'
                  }`}
                >
                  <MiniAppPreview tokens={theme.tokens} />

                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <div className="min-w-0 flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-white truncate">
                        {theme.name}
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </div>

                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => void handleCopyShareCode(theme)}
                        title="Copy share code"
                        aria-label={`Copy share code for ${theme.name}`}
                        className="w-7 h-7 rounded-md hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditCustom(theme)}
                        title="Edit theme"
                        aria-label={`Edit ${theme.name}`}
                        className="w-7 h-7 rounded-md hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicateTheme(theme)}
                        title="Duplicate theme"
                        aria-label={`Duplicate ${theme.name}`}
                        className="w-7 h-7 rounded-md hover:bg-white/10 text-white/60 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(theme.id, theme.name)}
                        title="Delete theme"
                        aria-label={`Delete ${theme.name}`}
                        className="w-7 h-7 rounded-md hover:bg-rose-500/20 text-white/55 hover:text-rose-300 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Custom Theme Builder */}
      <section
        id="custom-theme-builder"
        className="rounded-xl border border-white/10 bg-white/[0.025] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">
              {editingId ? 'Edit Custom Theme' : 'Custom Theme Builder'}
            </h3>
            <p className="text-xs text-white/45 mt-0.5">
              Pick 5 colors, save locally, and share the code with anyone.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void handleCopyShareCode({
                  name: builderName.trim() || 'My Theme',
                  base: builderBase,
                })
              }
              className="h-9 sm:h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Copy Code</span>
            </button>
            <button
              type="button"
              onClick={handlePreviewLive}
              className={`h-9 sm:h-8 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewingLive
                  ? 'bg-white text-black border-white'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/12 text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{previewingLive ? 'Stop Preview' : 'Preview Live'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_240px] gap-4 items-start">
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="custom-theme-name"
                className="block text-xs font-medium text-white/65"
              >
                Theme Name
              </label>
              <input
                id="custom-theme-name"
                type="text"
                maxLength={32}
                value={builderName}
                onChange={(e) => setBuilderName(e.target.value)}
                placeholder="Midnight Rose"
                className="w-full h-10 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <CustomColorPicker
                label="Background"
                value={builderBase.bg}
                onChange={(hex) => updateBuilderColor('bg', hex)}
              />
              <CustomColorPicker
                label="Sidebar"
                value={builderBase.sidebar}
                onChange={(hex) => updateBuilderColor('sidebar', hex)}
              />
              <CustomColorPicker
                label="Chat Surface"
                value={builderBase.chat}
                onChange={(hex) => updateBuilderColor('chat', hex)}
              />
              <CustomColorPicker
                label="Card / Input"
                value={builderBase.card}
                onChange={(hex) => updateBuilderColor('card', hex)}
              />
              <CustomColorPicker
                label="Accent"
                value={builderBase.accent}
                onChange={(hex) => updateBuilderColor('accent', hex)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-medium text-white/45">
              Live Snapshot
            </span>
            <MiniAppPreview tokens={draftTokens} className="h-28" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/[0.07]">
          {(editingId || previewingLive) && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="h-9 sm:h-8 px-3.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/80 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveCustom}
            className="h-9 sm:h-8 px-4 rounded-lg bg-white text-black hover:bg-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{editingId ? 'Save Changes' : 'Save Custom Theme'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
