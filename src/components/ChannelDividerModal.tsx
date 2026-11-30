import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Hash,
  Lock,
  Megaphone,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  createDefaultChannelItem,
  createDefaultDividerItem,
} from '../lib/servers';
import {
  removeMediaFromRegistryAndCloudinary,
  uploadMediaToCloudinary,
} from '../lib/cloudinary';
import {
  compressChannelEmojiImage,
  compressGifFromUrl,
} from '../lib/mediaCompression';
import {
  SERVER_FONTS,
  TEXT_STYLE_PRESETS,
  type ChannelBorderStyle,
  type ChannelIconType,
  type ChannelKind,
  type DividerIconType,
  type DividerStyleType,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { ChannelRowView, DividerRowView } from './ServerSidebarItemView';
import { CustomColorPicker, CustomSlider } from './CustomControls';

interface ChannelDividerModalProps {
  initialItem: ServerSidebarItem | null;
  initialMode: 'channel' | 'divider';
  onCancel: () => void;
  onSave: (item: ServerSidebarItem) => Promise<void> | void;
}

const DIVIDER_STYLES: Array<{ id: DividerStyleType; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'line', label: 'Line Rule' },
  { id: 'double-line', label: 'Double Line' },
  { id: 'dashed', label: 'Dashed Rule' },
  { id: 'gradient-line', label: 'Gradient Glow' },
  { id: 'pill', label: 'Glass Pill' },
  { id: 'minimal-dots', label: 'Ornamental' },
  { id: 'fade-banner', label: 'Fade Banner' },
  { id: 'brackets', label: '[ Brackets ]' },
  { id: 'neon-bar', label: 'Neon Bar' },
  { id: 'chevron-ribbon', label: '» Ribbon «' },
];

const CHANNEL_ICON_OPTIONS: Array<{ id: ChannelIconType; label: string }> = [
  { id: 'default', label: 'Default #' },
  { id: 'dot', label: 'Dot' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'star', label: 'Star' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'shield', label: 'Shield' },
  { id: 'flame', label: 'Flame' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'compass', label: 'Compass' },
  { id: 'lock', label: 'Lock' },
  { id: 'none', label: 'None' },
];

const DIVIDER_ICON_OPTIONS: Array<{ id: DividerIconType; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'sparkles', label: 'Sparkles' },
  { id: 'star', label: 'Star' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'shield', label: 'Shield' },
  { id: 'flame', label: 'Flame' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'crown', label: 'Crown' },
];

const BORDER_STYLE_OPTIONS: Array<{ id: ChannelBorderStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'subtle', label: 'Subtle' },
  { id: 'solid', label: 'Solid' },
  { id: 'glow', label: 'Glow' },
  { id: 'left-bar', label: 'Left Bar' },
];

export function ChannelDividerModal({
  initialItem,
  initialMode,
  onCancel,
  onSave,
}: ChannelDividerModalProps) {
  const mode = initialItem ? initialItem.type : initialMode;
  const isEditing = Boolean(initialItem);

  const [channelDraft, setChannelDraft] = useState<ServerChannelItem>(() =>
    initialItem && initialItem.type === 'channel'
      ? initialItem
      : createDefaultChannelItem(0, { name: '' }),
  );

  const [dividerDraft, setDividerDraft] = useState<ServerDividerItem>(() =>
    initialItem && initialItem.type === 'divider'
      ? initialItem
      : createDefaultDividerItem(0, { label: 'New Section' }),
  );

  const [previewCollapsed, setPreviewCollapsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const emojiInputRef = useRef<HTMLInputElement>(null);
  const emojiUrlRef = useRef<string | null>(channelDraft.emojiUrl);
  emojiUrlRef.current = channelDraft.emojiUrl;

  const pendingEmojiUploadRef = useRef<{
    previewUrl: string;
    promise: Promise<string>;
  } | null>(null);

  function revokeBlob(url: string | null | undefined) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  useEffect(() => {
    return () => {
      revokeBlob(pendingEmojiUploadRef.current?.previewUrl);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCancel();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onCancel]);

  async function handleEmojiFilePicked(file: File | undefined) {
    if (!file) return;
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setError('Please select a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setError('');

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      try {
        const blob = isGif
          ? await compressGifFromUrl(reader.result, 'channel-emoji')
          : await compressChannelEmojiImage(reader.result);

        const prevPending = pendingEmojiUploadRef.current;
        if (prevPending) {
          revokeBlob(prevPending.previewUrl);
          prevPending.promise
            .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
            .catch(() => {});
        }

        const previewUrl = URL.createObjectURL(blob);

        setChannelDraft((prev) => ({ ...prev, emojiUrl: previewUrl }));

        const uploadPromise = uploadMediaToCloudinary(
          blob,
          'channel-emoji',
          isGif,
          file.name,
        ).then((cloudUrl) => {
          const preload = new Image();
          preload.referrerPolicy = 'no-referrer';
          preload.onload = () => {
            setChannelDraft((prev) =>
              prev.emojiUrl === previewUrl ? { ...prev, emojiUrl: cloudUrl } : prev,
            );
            revokeBlob(previewUrl);
          };
          preload.onerror = () => {
            setChannelDraft((prev) =>
              prev.emojiUrl === previewUrl ? { ...prev, emojiUrl: cloudUrl } : prev,
            );
            revokeBlob(previewUrl);
          };
          preload.src = cloudUrl;
          return cloudUrl;
        });

        uploadPromise.catch(() => {});
        pendingEmojiUploadRef.current = { previewUrl, promise: uploadPromise };
      } catch {
        setError('Could not process that emoji image.');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleConfirm() {
    if (saving) return;
    setError('');
    setSaving(true);
    try {
      if (mode === 'channel') {
        const cleanName = channelDraft.name.trim();
        if (!cleanName) {
          setError('Please enter a channel name.');
          setSaving(false);
          return;
        }

        let resolvedEmojiUrl = channelDraft.emojiUrl;
        const pending = pendingEmojiUploadRef.current;
        if (pending && resolvedEmojiUrl && resolvedEmojiUrl === pending.previewUrl) {
          resolvedEmojiUrl = await pending.promise;
        }

        await onSave(
          createDefaultChannelItem(channelDraft.order, {
            ...channelDraft,
            name: cleanName,
            topic: channelDraft.topic.trim(),
            emojiUrl: resolvedEmojiUrl,
          }),
        );
      } else {
        await onSave(
          createDefaultDividerItem(dividerDraft.order, {
            ...dividerDraft,
            label: dividerDraft.label.trim(),
          }),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }

  const previewChannel: ServerChannelItem = {
    ...channelDraft,
    name: channelDraft.name.trim() || 'new-channel',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="mac-glass w-full max-w-[920px] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <input
          ref={emojiInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,.gif"
          className="hidden"
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => {
            handleEmojiFilePicked(e.target.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between shrink-0">
          <h2
            className="text-base font-bold text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {isEditing
              ? mode === 'channel'
                ? 'Edit Channel'
                : 'Edit Divider'
              : mode === 'channel'
                ? 'Create Channel'
                : 'Create Custom Divider'}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Column Organized Body: Left = Live Preview, Right = Settings */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-[270px_1fr] gap-6 items-start">
          {/* Left Column: Live Sidebar Preview */}
          <div className="space-y-2.5 md:sticky md:top-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/55">
              Live Preview
            </span>

            <div className="w-full rounded-xl bg-[#131313] border border-white/15 overflow-hidden shadow-2xl">
              <div className="h-10 px-3.5 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/75">Server Preview</span>
              </div>

              <div className="py-3 px-1 space-y-1 min-h-[160px]">
                {mode === 'channel' ? (
                  <>
                    <div className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-white/40">
                      Preview Section
                    </div>
                    <ChannelRowView item={previewChannel} active />
                    <div className="opacity-40 pointer-events-none">
                      <ChannelRowView
                        item={createDefaultChannelItem(1, { name: 'other-channel' })}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <DividerRowView
                      item={dividerDraft}
                      collapsed={previewCollapsed}
                      hiddenCount={2}
                      onToggleCollapse={() => setPreviewCollapsed((c) => !c)}
                    />
                    {!previewCollapsed && (
                      <div className="opacity-65 pointer-events-none space-y-0.5">
                        <ChannelRowView
                          item={createDefaultChannelItem(1, { name: 'general' })}
                        />
                        <ChannelRowView
                          item={createDefaultChannelItem(2, { name: 'lounge' })}
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <p className="text-[11px] text-white/45 leading-relaxed">
              {mode === 'channel'
                ? 'Combine gradients, custom icons, badges, row tints, borders, and read-only locks.'
                : 'Click the divider above to test collapsing its channels.'}
            </p>
          </div>

          {/* Right Column: Settings */}
          <div className="space-y-5">
            {mode === 'channel' ? (
              <>
                {/* Channel Type */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Channel Type
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'text', label: 'Text', icon: Hash },
                        { id: 'announcement', label: 'Updates', icon: Megaphone },
                      ] as Array<{ id: ChannelKind; label: string; icon: typeof Hash }>
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = channelDraft.kind === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setChannelDraft((prev) => ({ ...prev, kind: opt.id }))
                          }
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.14] border-white/45 text-white'
                              : 'bg-black/35 border-white/10 text-white/60 hover:text-white hover:border-white/25'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Channel Name + Prefix Symbol */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="ch-name"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Channel Name
                    </label>
                    <input
                      id="ch-name"
                      type="text"
                      maxLength={48}
                      value={channelDraft.name}
                      onChange={(e) =>
                        setChannelDraft((prev) => ({ ...prev, name: e.target.value }))
                      }
                      placeholder="new-channel"
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="ch-prefix"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Prefix
                    </label>
                    <input
                      id="ch-prefix"
                      type="text"
                      maxLength={6}
                      value={channelDraft.prefixSymbol || ''}
                      onChange={(e) =>
                        setChannelDraft((prev) => ({
                          ...prev,
                          prefixSymbol: e.target.value,
                        }))
                      }
                      placeholder="» or ⚡"
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                    />
                  </div>
                </div>

                {/* Channel Icon Style, Color, or Uploaded Emoji */}
                <div className="space-y-3 rounded-xl bg-black/30 border border-white/10 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Channel Icon & Custom Emoji
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-white/50">Icon Color</span>
                      <div className="w-28">
                        <CustomColorPicker
                          ariaLabel="Channel icon color"
                          align="right"
                          value={channelDraft.iconColor || '#a3a3a3'}
                          onChange={(hex) =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              iconColor: hex,
                            }))
                          }
                        />
                      </div>
                      {channelDraft.iconColor && (
                        <button
                          type="button"
                          onClick={() =>
                            setChannelDraft((prev) => ({ ...prev, iconColor: '' }))
                          }
                          className="text-[11px] text-white/55 hover:text-white cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {CHANNEL_ICON_OPTIONS.map((opt) => {
                      const active = (channelDraft.iconStyle || 'default') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              iconStyle: opt.id,
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.15] border-white/50 text-white'
                              : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => emojiInputRef.current?.click()}
                      className="mac-glass-button glass-sheen-layer px-3 py-1.5 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {channelDraft.emojiUrl ? 'Change Custom Image' : 'Upload Image / GIF'}
                      </span>
                    </button>

                    {channelDraft.emojiUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const pending = pendingEmojiUploadRef.current;
                          if (pending) {
                            revokeBlob(pending.previewUrl);
                            pending.promise
                              .then((oldUrl) =>
                                removeMediaFromRegistryAndCloudinary(oldUrl),
                              )
                              .catch(() => {});
                          }
                          pendingEmojiUploadRef.current = null;
                          setChannelDraft((prev) => ({ ...prev, emojiUrl: null }));
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                      >
                        Remove Custom Image
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick Style Presets for Channel Name */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Text Color & Gradient Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TEXT_STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            fillMode: preset.style.fillMode || 'solid',
                            color: preset.style.colorStart || '#ffffff',
                            colorMid: preset.style.colorMid || '',
                            colorEnd: preset.style.colorEnd || '#a3a3a3',
                            gradientAngle: preset.style.gradientAngle ?? 90,
                            animated: Boolean(preset.style.animated),
                            glowEnabled: Boolean(preset.style.glowEnabled),
                            glowColor: preset.style.glowColor || '#ffffff',
                            glowIntensity: preset.style.glowIntensity ?? 10,
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 hover:border-white/35 text-[11px] font-medium text-white/85 cursor-pointer transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Channel Typography: Font, Case, Tracking, Italic */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="ch-font"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Channel Font
                    </label>
                    <select
                      id="ch-font"
                      value={channelDraft.font}
                      onChange={(e) =>
                        setChannelDraft((prev) => ({ ...prev, font: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[#0d0e10] border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 cursor-pointer"
                    >
                      {SERVER_FONTS.map((f) => (
                        <option key={f.id} value={f.id} className="bg-[#111111]">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Text Case & Style
                    </span>
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Text transform"
                        value={channelDraft.textTransform || 'none'}
                        onChange={(e) =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            textTransform: e.target.value as ServerChannelItem['textTransform'],
                          }))
                        }
                        className="flex-1 h-10 px-2.5 rounded-lg bg-[#0d0e10] border border-white/15 text-xs text-white focus:outline-none focus:border-white/45 cursor-pointer"
                      >
                        <option value="none" className="bg-[#111]">Normal</option>
                        <option value="uppercase" className="bg-[#111]">UPPERCASE</option>
                        <option value="lowercase" className="bg-[#111]">lowercase</option>
                        <option value="capitalize" className="bg-[#111]">Capitalize</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({ ...prev, italic: !prev.italic }))
                        }
                        className={`h-10 px-3 rounded-lg border text-xs font-serif italic cursor-pointer transition-colors ${
                          channelDraft.italic
                            ? 'bg-white/[0.14] border-white/45 text-white'
                            : 'bg-black/35 border-white/15 text-white/60 hover:text-white'
                        }`}
                      >
                        Italic
                      </button>
                    </div>
                  </div>
                </div>

                {/* Channel Color Fill (Solid / 2-or-3 Stop Gradient) & Outer Glow */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Color Fill
                      </span>
                      <div className="flex items-center gap-1 bg-black/45 p-0.5 rounded-lg border border-white/10">
                        {(['solid', 'gradient'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() =>
                              setChannelDraft((prev) => ({
                                ...prev,
                                fillMode: m,
                                color: prev.color || '#ffffff',
                                colorEnd: prev.colorEnd || '#38bdf8',
                              }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                              (channelDraft.fillMode || 'solid') === m
                                ? 'bg-neutral-600 text-white'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                      <CustomColorPicker
                        label={channelDraft.fillMode === 'gradient' ? 'Start' : 'Color'}
                        value={channelDraft.color || '#ffffff'}
                        onChange={(hex) =>
                          setChannelDraft((prev) => ({ ...prev, color: hex }))
                        }
                      />

                      {channelDraft.fillMode === 'gradient' && (
                        <>
                          <CustomColorPicker
                            label="Mid (Opt)"
                            value={channelDraft.colorMid || channelDraft.color || '#a5f3fc'}
                            onChange={(hex) =>
                              setChannelDraft((prev) => ({ ...prev, colorMid: hex }))
                            }
                          />
                          <CustomColorPicker
                            label="End"
                            align="right"
                            value={channelDraft.colorEnd || '#a3a3a3'}
                            onChange={(hex) =>
                              setChannelDraft((prev) => ({ ...prev, colorEnd: hex }))
                            }
                          />
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            fillMode: 'solid',
                            color: '',
                            colorMid: '',
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg bg-black/40 border border-white/15 text-[11px] text-white/65 hover:text-white cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>

                    {channelDraft.fillMode === 'gradient' && (
                      <div className="space-y-2 pt-1">
                        <CustomSlider
                          label="Angle"
                          min={0}
                          max={360}
                          unit="°"
                          value={channelDraft.gradientAngle ?? 90}
                          onChange={(val) =>
                            setChannelDraft((prev) => ({ ...prev, gradientAngle: val }))
                          }
                        />
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-white/70">Shimmer Motion</span>
                          <button
                            type="button"
                            onClick={() =>
                              setChannelDraft((prev) => ({
                                ...prev,
                                animated: !prev.animated,
                              }))
                            }
                            className={`px-2.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                              channelDraft.animated
                                ? 'bg-neutral-600 text-white'
                                : 'bg-white/10 text-white/55'
                            }`}
                          >
                            {channelDraft.animated ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Outer Glow + Letter Spacing */}
                  <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Text Glow
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            glowEnabled: !prev.glowEnabled,
                          }))
                        }
                        className={`px-2.5 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                          channelDraft.glowEnabled
                            ? 'bg-neutral-600 text-white'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        {channelDraft.glowEnabled ? 'On' : 'Off'}
                      </button>
                    </div>

                    <CustomColorPicker
                      label="Glow Color"
                      align="right"
                      value={channelDraft.glowColor || channelDraft.color || '#ffffff'}
                      onChange={(hex) =>
                        setChannelDraft((prev) => ({
                          ...prev,
                          glowEnabled: true,
                          glowColor: hex,
                        }))
                      }
                    />

                    <CustomSlider
                      label="Glow Strength"
                      min={2}
                      max={28}
                      unit="px"
                      value={channelDraft.glowIntensity ?? 10}
                      onChange={(val) =>
                        setChannelDraft((prev) => ({
                          ...prev,
                          glowEnabled: true,
                          glowIntensity: val,
                        }))
                      }
                    />

                    <div className="pt-1 border-t border-white/[0.08]">
                      <CustomSlider
                        label="Letter Spacing"
                        min={-1}
                        max={6}
                        step={0.5}
                        unit="px"
                        value={channelDraft.letterSpacing ?? 0}
                        onChange={(val) =>
                          setChannelDraft((prev) => ({ ...prev, letterSpacing: val }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* Row Highlight, Border & Badge */}
                <div className="rounded-xl bg-black/30 border border-white/10 p-3.5 space-y-3">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Row Card, Border & Right Badge
                  </span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] text-white/55">Border Style</span>
                      <select
                        value={channelDraft.borderStyle || 'none'}
                        onChange={(e) =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            borderStyle: e.target.value as ChannelBorderStyle,
                          }))
                        }
                        className="w-full h-9 px-2.5 rounded-lg bg-[#0d0e10] border border-white/15 text-xs text-white cursor-pointer"
                      >
                        {BORDER_STYLE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id} className="bg-[#111]">
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] text-white/55">Row Tint & Border</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <CustomColorPicker
                          ariaLabel="Row background tint"
                          value={channelDraft.rowBgColor || '#ffffff'}
                          onChange={(hex) =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              rowBgColor: hex,
                              rowBgOpacity: prev.rowBgOpacity ?? 0.14,
                            }))
                          }
                        />
                        <CustomColorPicker
                          ariaLabel="Border accent color"
                          align="right"
                          value={channelDraft.borderColor || '#ffffff'}
                          onChange={(hex) =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              borderColor: hex,
                            }))
                          }
                        />
                      </div>
                      {(channelDraft.rowBgColor || channelDraft.borderColor) && (
                        <button
                          type="button"
                          onClick={() =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              rowBgColor: '',
                              borderColor: '',
                              borderStyle: 'none',
                            }))
                          }
                          className="text-[11px] text-white/55 hover:text-white cursor-pointer"
                        >
                          Clear Tint & Border
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-[11px] text-white/55">Right Badge (e.g. NEW)</span>
                      <div className="grid grid-cols-[1fr_104px] gap-1.5 items-center">
                        <input
                          type="text"
                          maxLength={10}
                          value={channelDraft.badgeText || ''}
                          onChange={(e) =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              badgeText: e.target.value,
                            }))
                          }
                          placeholder="NEW"
                          className="h-9 px-2.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/30"
                        />
                        <CustomColorPicker
                          ariaLabel="Badge color"
                          align="right"
                          value={channelDraft.badgeColor || '#38bdf8'}
                          onChange={(hex) =>
                            setChannelDraft((prev) => ({
                              ...prev,
                              badgeColor: hex,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Topic, Custom Welcome Message & Read-only Lock */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="ch-topic"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Channel Topic (Header)
                    </label>
                    <input
                      id="ch-topic"
                      type="text"
                      maxLength={120}
                      value={channelDraft.topic}
                      onChange={(e) =>
                        setChannelDraft((prev) => ({ ...prev, topic: e.target.value }))
                      }
                      placeholder="Share what happens in this channel"
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="ch-welcome"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Custom Welcome Banner Message (Optional)
                    </label>
                    <input
                      id="ch-welcome"
                      type="text"
                      maxLength={240}
                      value={channelDraft.welcomeMessage || ''}
                      onChange={(e) =>
                        setChannelDraft((prev) => ({
                          ...prev,
                          welcomeMessage: e.target.value,
                        }))
                      }
                      placeholder="Shown at the top of this channel's chat history."
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-black/30 border border-white/10 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-white/65" />
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Read-Only Channel (Owner Only)
                        </p>
                        <p className="text-[11px] text-white/45">
                          Only the server owner can post messages here.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setChannelDraft((prev) => ({ ...prev, locked: !prev.locked }))
                      }
                      className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                        channelDraft.locked
                          ? 'bg-neutral-600 text-white'
                          : 'bg-white/10 text-white/55'
                      }`}
                    >
                      {channelDraft.locked ? 'Locked' : 'Open'}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Divider Style (11 styles) */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Divider Style (11 Presets)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {DIVIDER_STYLES.map((styleOpt) => {
                      const active = dividerDraft.dividerStyle === styleOpt.id;
                      return (
                        <button
                          key={styleOpt.id}
                          type="button"
                          onClick={() =>
                            setDividerDraft((prev) => ({
                              ...prev,
                              dividerStyle: styleOpt.id,
                            }))
                          }
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.15] border-white/50 text-white'
                              : 'bg-black/35 border-white/10 text-white/60 hover:text-white hover:border-white/25'
                          }`}
                        >
                          {styleOpt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Label & Alignment */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="div-label"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Label (Leave blank for line only)
                    </label>
                    <input
                      id="div-label"
                      type="text"
                      maxLength={40}
                      value={dividerDraft.label}
                      onChange={(e) =>
                        setDividerDraft((prev) => ({ ...prev, label: e.target.value }))
                      }
                      placeholder="e.g. Community or leave blank"
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                    />
                  </div>

                  <div className="flex items-center gap-1 h-10 bg-black/35 border border-white/15 rounded-lg p-1">
                    {(
                      [
                        { id: 'left', icon: AlignLeft },
                        { id: 'center', icon: AlignCenter },
                        { id: 'right', icon: AlignRight },
                      ] as const
                    ).map((al) => {
                      const Icon = al.icon;
                      const active = dividerDraft.align === al.id;
                      return (
                        <button
                          key={al.id}
                          type="button"
                          onClick={() =>
                            setDividerDraft((prev) => ({ ...prev, align: al.id }))
                          }
                          aria-label={`Align ${al.id}`}
                          className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Divider Icon & Section Spacing */}
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Section Icon
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {DIVIDER_ICON_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setDividerDraft((prev) => ({ ...prev, icon: opt.id }))
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                            (dividerDraft.icon || 'none') === opt.id
                              ? 'bg-white/[0.15] border-white/45 text-white'
                              : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Top Spacing
                    </span>
                    <div className="flex items-center gap-1 bg-black/35 border border-white/15 rounded-lg p-1">
                      {(['compact', 'normal', 'spacious'] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() =>
                            setDividerDraft((prev) => ({ ...prev, spacingTop: sp }))
                          }
                          className={`px-2 py-1 rounded text-[11px] font-medium capitalize cursor-pointer ${
                            (dividerDraft.spacingTop || 'normal') === sp
                              ? 'bg-white/20 text-white'
                              : 'text-white/50 hover:text-white'
                          }`}
                        >
                          {sp}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Font + Uppercase + Show Count */}
                <div className="grid grid-cols-[1fr_auto_auto] gap-2.5 items-end">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="div-font"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                    >
                      Divider Font
                    </label>
                    <select
                      id="div-font"
                      value={dividerDraft.font}
                      onChange={(e) =>
                        setDividerDraft((prev) => ({ ...prev, font: e.target.value }))
                      }
                      className="w-full h-10 px-3 rounded-lg bg-[#0d0e10] border border-white/15 text-sm text-white focus:outline-none focus:border-white/45 cursor-pointer"
                    >
                      {SERVER_FONTS.map((f) => (
                        <option key={f.id} value={f.id} className="bg-[#111111]">
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setDividerDraft((prev) => ({
                        ...prev,
                        uppercase: !prev.uppercase,
                      }))
                    }
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      dividerDraft.uppercase
                        ? 'bg-white/[0.14] border-white/45 text-white'
                        : 'bg-black/35 border-white/15 text-white/60 hover:text-white'
                    }`}
                  >
                    CAPS
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDividerDraft((prev) => ({
                        ...prev,
                        showCount: !prev.showCount,
                      }))
                    }
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      dividerDraft.showCount
                        ? 'bg-white/[0.14] border-white/45 text-white'
                        : 'bg-black/35 border-white/15 text-white/60 hover:text-white'
                    }`}
                  >
                    Count
                  </button>
                </div>

                {/* Quick Style Presets */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Color & Glow Presets
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TEXT_STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          setDividerDraft((prev) => ({
                            ...prev,
                            fillMode: preset.style.fillMode || prev.fillMode,
                            colorStart: preset.style.colorStart || prev.colorStart,
                            colorEnd: preset.style.colorEnd || prev.colorEnd,
                            lineColor: preset.style.colorStart || prev.lineColor,
                            animated: preset.style.animated ?? prev.animated,
                            glowEnabled:
                              preset.style.glowEnabled ?? prev.glowEnabled,
                            glowColor: preset.style.glowColor || prev.glowColor,
                            glowIntensity:
                              preset.style.glowIntensity ?? prev.glowIntensity,
                          }))
                        }
                        className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/15 hover:border-white/35 text-[11px] font-medium text-white/85 cursor-pointer transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Fill Mode & Pickers */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Text Mode
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDividerDraft((prev) => ({
                          ...prev,
                          fillMode: prev.fillMode === 'solid' ? 'gradient' : 'solid',
                        }))
                      }
                      className="w-full h-10 px-2.5 rounded-lg bg-black/35 border border-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      {dividerDraft.fillMode === 'gradient' ? 'Gradient' : 'Solid'}
                    </button>
                  </div>

                  <CustomColorPicker
                    label={dividerDraft.fillMode === 'gradient' ? 'Start' : 'Text'}
                    value={dividerDraft.colorStart}
                    onChange={(hex) =>
                      setDividerDraft((prev) => ({ ...prev, colorStart: hex }))
                    }
                  />

                  <CustomColorPicker
                    label="End / Accent"
                    value={dividerDraft.colorEnd}
                    onChange={(hex) =>
                      setDividerDraft((prev) => ({ ...prev, colorEnd: hex }))
                    }
                  />

                  <CustomColorPicker
                    label="Line Color"
                    align="right"
                    value={dividerDraft.lineColor}
                    onChange={(hex) =>
                      setDividerDraft((prev) => ({ ...prev, lineColor: hex }))
                    }
                  />
                </div>

                {/* Line Thickness, Opacity, Tracking & Shimmer */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-black/30 border border-white/10 p-3">
                  <CustomSlider
                    label="Line Thickness"
                    min={1}
                    max={4}
                    unit="px"
                    value={dividerDraft.lineThickness ?? 1}
                    onChange={(val) =>
                      setDividerDraft((prev) => ({ ...prev, lineThickness: val }))
                    }
                  />

                  <CustomSlider
                    label="Line Opacity"
                    min={15}
                    max={100}
                    value={Math.round((dividerDraft.lineOpacity ?? 0.5) * 100)}
                    displayValue={`${Math.round((dividerDraft.lineOpacity ?? 0.5) * 100)}%`}
                    onChange={(val) =>
                      setDividerDraft((prev) => ({ ...prev, lineOpacity: val / 100 }))
                    }
                  />

                  <CustomSlider
                    label="Tracking"
                    min={0}
                    max={8}
                    unit="px"
                    value={dividerDraft.letterSpacing ?? 0}
                    onChange={(val) =>
                      setDividerDraft((prev) => ({ ...prev, letterSpacing: val }))
                    }
                  />
                </div>

                {/* Glow & Shimmer Controls */}
                <div className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Sparkles className="w-3.5 h-3.5 text-white/75" />
                      <span>Divider Glow & Motion</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setDividerDraft((prev) => ({
                            ...prev,
                            animated: !prev.animated,
                          }))
                        }
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                          dividerDraft.animated
                            ? 'bg-neutral-600 text-white'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        Shimmer: {dividerDraft.animated ? 'On' : 'Off'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDividerDraft((prev) => ({
                            ...prev,
                            glowEnabled: !prev.glowEnabled,
                          }))
                        }
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                          dividerDraft.glowEnabled
                            ? 'bg-neutral-600 text-white'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        Glow: {dividerDraft.glowEnabled ? 'On' : 'Off'}
                      </button>
                    </div>
                  </div>

                  {dividerDraft.glowEnabled && (
                    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-3 items-end">
                      <CustomColorPicker
                        label="Glow Color"
                        value={dividerDraft.glowColor}
                        onChange={(hex) =>
                          setDividerDraft((prev) => ({ ...prev, glowColor: hex }))
                        }
                      />
                      <CustomSlider
                        label="Glow Intensity"
                        min={2}
                        max={28}
                        unit="px"
                        value={dividerDraft.glowIntensity}
                        onChange={(val) =>
                          setDividerDraft((prev) => ({ ...prev, glowIntensity: val }))
                        }
                      />
                    </div>
                  )}
                </div>
              </>
            )}

            {error && (
              <p role="alert" className="text-xs font-medium text-rose-300">
                {error}
              </p>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-black/30 border-t border-white/10 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving}
            className="px-5 py-2 rounded-lg text-sm font-semibold text-white bg-neutral-600 hover:bg-neutral-500 border border-white/15 transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEditing ? 'Save Item' : 'Create'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
