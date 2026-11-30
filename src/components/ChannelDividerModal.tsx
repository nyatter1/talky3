import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Hash,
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
  type ChannelKind,
  type DividerStyleType,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { ChannelRowView, DividerRowView } from './ServerSidebarItemView';

interface ChannelDividerModalProps {
  initialItem: ServerSidebarItem | null;
  initialMode: 'channel' | 'divider';
  onCancel: () => void;
  onSave: (item: ServerSidebarItem) => Promise<void> | void;
}

const DIVIDER_STYLES: Array<{ id: DividerStyleType; label: string }> = [
  { id: 'classic', label: 'Classic' },
  { id: 'line', label: 'Line Rule' },
  { id: 'gradient-line', label: 'Gradient Glow' },
  { id: 'pill', label: 'Glass Pill' },
  { id: 'minimal-dots', label: 'Ornamental' },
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

        // Boom: show uploaded emoji preview immediately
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
        setError('Could not process emoji image.');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleConfirm() {
    if (saving) return;
    setSaving(true);
    setError('');

    try {
      if (mode === 'channel') {
        let finalEmojiUrl = emojiUrlRef.current;
        const pending = pendingEmojiUploadRef.current;
        if (pending && finalEmojiUrl === pending.previewUrl) {
          finalEmojiUrl = await pending.promise;
        }

        await onSave({
          ...channelDraft,
          name: channelDraft.name.trim() || 'new-channel',
          emojiUrl: finalEmojiUrl,
        });
      } else {
        await onSave(dividerDraft);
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
        className="mac-glass w-full max-w-[820px] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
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
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-start">
          {/* Left Column: Live Sidebar Preview */}
          <div className="space-y-2.5 md:sticky md:top-0">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/55">
              Live Preview
            </span>

            <div className="w-full rounded-xl bg-[#131313] border border-white/15 overflow-hidden shadow-2xl">
              <div className="h-10 px-3.5 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-semibold text-white/75">Talky HQ</span>
              </div>

              <div className="py-3 px-1 space-y-1 min-h-[150px]">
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
                ? 'Leave the custom emoji empty to use the standard # icon.'
                : 'Click the divider above to test collapsing its channels.'}
            </p>
          </div>

          {/* Right Column: Settings */}
          <div className="space-y-4">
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

                {/* Channel Name */}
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

                {/* Upload Channel Emoji (or # if blank) */}
                <div className="space-y-2 rounded-xl bg-black/30 border border-white/10 p-3.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Channel Emoji (Optional)
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-11 h-11 rounded-lg bg-black/45 border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                      {channelDraft.emojiUrl ? (
                        <img
                          src={channelDraft.emojiUrl}
                          alt="Channel emoji"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-7 h-7 object-contain"
                        />
                      ) : channelDraft.kind === 'announcement' ? (
                        <Megaphone className="w-5 h-5 text-white/55" />
                      ) : (
                        <Hash className="w-5 h-5 text-white/55" />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => emojiInputRef.current?.click()}
                        className="mac-glass-button glass-sheen-layer px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>
                          {channelDraft.emojiUrl ? 'Change Emoji' : 'Upload Emoji'}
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
                          className="px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                        >
                          Reset to #
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-white/45">
                    PNG, JPG, WEBP, or GIF. Defaults to # if left blank.
                  </p>
                </div>

                {/* Topic */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="ch-topic"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Channel Topic (Optional)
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

                {/* Font + Custom Color */}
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
                      Text Color
                    </span>
                    <div className="flex items-center gap-2 h-10">
                      <input
                        type="color"
                        value={channelDraft.color || '#ffffff'}
                        onChange={(e) =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            color: e.target.value,
                          }))
                        }
                        aria-label="Channel text color"
                        className="w-10 h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer p-0.5"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({ ...prev, color: '' }))
                        }
                        className="px-3 h-10 rounded-lg bg-black/35 border border-white/15 text-xs text-white/70 hover:text-white cursor-pointer"
                      >
                        Default
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Divider Style */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Divider Style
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

                {/* Font + Uppercase */}
                <div className="grid grid-cols-[1fr_auto] gap-3 items-end">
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
                    className={`h-10 px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      dividerDraft.uppercase
                        ? 'bg-white/[0.14] border-white/45 text-white'
                        : 'bg-black/35 border-white/15 text-white/60 hover:text-white'
                    }`}
                  >
                    UPPERCASE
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

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      {dividerDraft.fillMode === 'gradient' ? 'Start' : 'Text'}
                    </span>
                    <input
                      type="color"
                      value={dividerDraft.colorStart}
                      onChange={(e) =>
                        setDividerDraft((prev) => ({
                          ...prev,
                          colorStart: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer p-0.5"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      End / Accent
                    </span>
                    <input
                      type="color"
                      value={dividerDraft.colorEnd}
                      onChange={(e) =>
                        setDividerDraft((prev) => ({
                          ...prev,
                          colorEnd: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer p-0.5"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Line Color
                    </span>
                    <input
                      type="color"
                      value={dividerDraft.lineColor}
                      onChange={(e) =>
                        setDividerDraft((prev) => ({
                          ...prev,
                          lineColor: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-lg bg-transparent border border-white/20 cursor-pointer p-0.5"
                    />
                  </div>
                </div>

                {/* Glow Controls */}
                <div className="rounded-xl bg-black/30 border border-white/10 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <Sparkles className="w-3.5 h-3.5 text-white/75" />
                      <span>Divider Text & Line Glow</span>
                    </div>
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
                      {dividerDraft.glowEnabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {dividerDraft.glowEnabled && (
                    <div className="grid grid-cols-[44px_1fr] gap-3 items-center">
                      <input
                        type="color"
                        value={dividerDraft.glowColor}
                        onChange={(e) =>
                          setDividerDraft((prev) => ({
                            ...prev,
                            glowColor: e.target.value,
                          }))
                        }
                        aria-label="Divider glow color"
                        className="w-11 h-9 rounded-lg bg-transparent border border-white/20 cursor-pointer p-0.5"
                      />
                      <input
                        type="range"
                        min={2}
                        max={28}
                        value={dividerDraft.glowIntensity}
                        onChange={(e) =>
                          setDividerDraft((prev) => ({
                            ...prev,
                            glowIntensity: Number(e.target.value),
                          }))
                        }
                        className="w-full accent-white cursor-pointer"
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
