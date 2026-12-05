import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Check,
  Clock,
  Eye,
  EyeOff,
  Hash,
  Image as ImageIcon,
  Lock,
  Megaphone,
  Minus,
  Palette,
  Search,
  Settings,
  Shield,
  Sparkles,
  Upload,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import {
  TEXT_CHANNEL_OVERWRITE_ITEMS,
  VOICE_CHANNEL_OVERWRITE_ITEMS,
  type ServerRole,
} from '../lib/roles';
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
  type ChannelPermissionKey,
  type ChannelPermissionOverwrite,
  type DividerIconType,
  type DividerStyleType,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { ChannelRowView, DividerRowView } from './ServerSidebarItemView';
import { AvatarMedia } from './ProfileMedia';
import { RoleIconGlyph } from './StatusIndicator';
import { CustomColorPicker, CustomSlider } from './CustomControls';

interface ChannelDividerModalProps {
  initialItem: ServerSidebarItem | null;
  initialMode: 'channel' | 'divider';
  roles?: ServerRole[];
  members?: UserProfile[];
  onCancel: () => void;
  onSave: (item: ServerSidebarItem) => Promise<void> | void;
}

type ChannelSection = 'overview' | 'style' | 'permissions' | 'slowmode';
type DividerSection = 'overview' | 'style';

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
  roles = [],
  members = [],
  onCancel,
  onSave,
}: ChannelDividerModalProps) {
  const mode = initialItem ? initialItem.type : initialMode;
  const isEditing = Boolean(initialItem);

  const [channelSection, setChannelSection] = useState<ChannelSection>('overview');
  const [dividerSection, setDividerSection] = useState<DividerSection>('overview');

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

  const [memberSearch, setMemberSearch] = useState('');
  const [overwriteTarget, setOverwriteTarget] = useState<{
    kind: 'role' | 'member';
    id: string;
  } | null>(() => (roles.length > 0 ? { kind: 'role', id: roles[0].id } : null));
  const [overwriteMemberSearch, setOverwriteMemberSearch] = useState('');
  const [overwritePermSearch, setOverwritePermSearch] = useState('');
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
          setChannelSection('overview');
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

  const channelTabs: Array<{ id: ChannelSection; label: string; icon: typeof Settings }> = [
    { id: 'overview', label: 'Overview', icon: Settings },
    { id: 'style', label: 'Style & Colors', icon: Palette },
    { id: 'permissions', label: 'Permissions', icon: Shield },
    { id: 'slowmode', label: 'Slowmode', icon: Clock },
  ];

  const dividerTabs: Array<{ id: DividerSection; label: string; icon: typeof Settings }> = [
    { id: 'overview', label: 'Overview', icon: Settings },
    { id: 'style', label: 'Style & Lines', icon: Palette },
  ];

  const hiddenRoleCount = (channelDraft.deniedRoleIds || []).length;
  const restrictedLabel = channelDraft.isPrivate
    ? 'Private'
    : hiddenRoleCount > 0
      ? `${hiddenRoleCount} hidden`
      : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/75"
      role="dialog"
      aria-modal="true"
      onClick={onCancel}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.11, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="discord-glass-popover w-full max-w-[980px] h-dvh sm:h-[86dvh] sm:max-h-[760px] rounded-none sm:rounded-2xl overflow-hidden flex flex-col border-0 sm:border shadow-2xl"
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

        {/* Modal Body: Left Navigation Sidebar + Main Section Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {/* Left Navigation Sidebar (Mirrors ServerSettingsPage) */}
          <aside className="w-full md:w-[250px] shrink-0 discord-glass-sidebar border-b md:border-b-0 flex flex-col justify-between px-3.5 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:p-4 gap-3 md:gap-4 overflow-y-auto">
            <div className="space-y-3 md:space-y-4">
              <div className="px-1 md:px-2 pt-0.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-white/45 truncate">
                    {isEditing
                      ? mode === 'channel'
                        ? `#${channelDraft.name || 'channel'}`
                        : dividerDraft.label || 'Divider'
                      : mode === 'channel'
                        ? 'New Channel'
                        : 'New Divider'}
                  </p>
                  <h2
                    className="text-sm font-bold text-white mt-0.5"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {mode === 'channel' ? 'Channel Settings' : 'Divider Settings'}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Close"
                  className="md:hidden w-9 h-9 rounded-full border border-white/20 text-white/75 hover:text-white bg-black/40 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mobile horizontal / Desktop vertical nav */}
              <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible no-scrollbar">
                {mode === 'channel'
                  ? channelTabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = channelSection === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setChannelSection(tab.id)}
                          className={`px-2.5 py-2 rounded-[6px] text-[13.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer shrink-0 ${
                            active
                              ? 'bg-white/[0.13] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                              : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span>{tab.label}</span>
                          </span>
                          {tab.id === 'permissions' && restrictedLabel && (
                            <span className="text-[10px] font-semibold text-white/50 tabular-nums shrink-0">
                              {restrictedLabel}
                            </span>
                          )}
                          {tab.id === 'slowmode' && (channelDraft.slowmodeSeconds || 0) > 0 && (
                            <span className="text-[10px] font-semibold text-white/85 tabular-nums shrink-0">
                              {channelDraft.slowmodeSeconds}s
                            </span>
                          )}
                        </button>
                      );
                    })
                  : dividerTabs.map((tab) => {
                      const Icon = tab.icon;
                      const active = dividerSection === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setDividerSection(tab.id)}
                          className={`px-2.5 py-2 rounded-[6px] text-[13.5px] flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                            active
                              ? 'bg-white/[0.13] font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                              : 'font-medium text-white/60 hover:text-white/90 hover:bg-white/[0.06]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
              </nav>
            </div>

            {/* Compact Live Preview anchored at bottom of left sidebar */}
            <div className="hidden md:block space-y-2 pt-3 border-t border-white/[0.08]">
              <span className="block px-1 text-[10px] font-bold uppercase tracking-wider text-white/45">
                Live Preview
              </span>
              <div className="mac-glass-subtle w-full rounded-xl border border-white/12 overflow-hidden shadow-xl">
                <div className="py-2.5 px-1 space-y-0.5">
                  {mode === 'channel' ? (
                    <>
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
            </div>
          </aside>

          {/* Right Scrollable Main Settings Pane */}
          <main className="flex-1 min-w-0 min-h-0 overflow-y-auto discord-glass-chat p-4 sm:p-8">
            <div className="max-w-[640px] mx-auto space-y-5 sm:space-y-6">
              {/* Mobile Live Preview */}
              <div className="md:hidden mac-glass-subtle rounded-xl border border-white/12 p-2">
                {mode === 'channel' ? (
                  <ChannelRowView item={previewChannel} active />
                ) : (
                  <DividerRowView
                    item={dividerDraft}
                    collapsed={previewCollapsed}
                    hiddenCount={2}
                    onToggleCollapse={() => setPreviewCollapsed((c) => !c)}
                  />
                )}
              </div>

              {/* Section Header + Close X */}
              <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h3
                    className="text-[17px] font-bold uppercase tracking-wide text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {mode === 'channel'
                      ? channelSection === 'overview'
                        ? 'Channel Overview'
                        : channelSection === 'style'
                          ? 'Style & Colors'
                          : channelSection === 'permissions'
                            ? 'Channel Permissions'
                            : 'Message Slowmode'
                      : dividerSection === 'overview'
                        ? 'Divider Overview'
                        : 'Style & Lines'}
                  </h3>
                  <p className="text-xs text-white/50 mt-0.5">
                    {mode === 'channel'
                      ? channelSection === 'overview'
                        ? 'Set the channel name, type, topic, icon, and welcome message.'
                        : channelSection === 'style'
                          ? 'Customize fonts, color gradients, text glow, borders, and badges.'
                          : channelSection === 'permissions'
                            ? 'Control who can see or post in this channel.'
                            : 'Configure a channel-specific cooldown between messages.'
                      : dividerSection === 'overview'
                        ? 'Choose a divider preset, label, alignment, and spacing.'
                        : 'Customize divider typography, colors, line weight, and glow.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Close"
                  className="hidden md:flex w-8 h-8 rounded-full discord-glass-input border text-white/70 hover:text-white items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* ACTIVE SECTION CONTENT */}
              {mode === 'channel' ? (
                channelSection === 'overview' ? (
                  <div className="space-y-5">
                    {/* Channel Type */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Channel Type
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { id: 'text', label: 'Text', icon: Hash },
                            { id: 'voice', label: 'Voice', icon: Volume2 },
                            { id: 'announcement', label: 'Updates', icon: Megaphone },
                            { id: 'media', label: 'Media', icon: ImageIcon },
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
                      {channelDraft.kind === 'voice' && (
                        <p className="text-[11px] text-white/55 pt-0.5">
                          Includes live voice, 4K 60fps screen sharing &amp; camera streaming, plus an integrated voice chat.
                        </p>
                      )}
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
                          onChange={(e) => {
                            setChannelDraft((prev) => ({ ...prev, name: e.target.value }));
                            if (error) setError('');
                          }}
                          placeholder={
                            channelDraft.kind === 'voice' ? 'voice-lounge' : 'new-channel'
                          }
                          className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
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
                          className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
                        />
                      </div>
                    </div>

                    {/* Channel Icon & Custom Emoji */}
                    <div className="space-y-3 mac-glass-subtle rounded-xl border border-white/12 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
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

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.08]">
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

                    {/* Topic & Welcome Message */}
                    <div className="space-y-3 pt-1 border-t border-white/10">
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
                          className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="ch-welcome"
                          className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                        >
                          Welcome Banner Message (Optional)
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
                          className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
                        />
                      </div>
                    </div>
                  </div>
                ) : channelSection === 'style' ? (
                  <div className="space-y-5">
                    {/* Quick Style Presets */}
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Quick Color & Gradient Presets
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

                    {/* Font, Case, Italic */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/10">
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
                          className="w-full h-10 px-3 rounded-lg discord-glass-input border text-sm text-white cursor-pointer"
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
                            className="flex-1 h-10 px-2.5 rounded-lg discord-glass-input border text-xs text-white cursor-pointer"
                          >
                            <option value="none" className="bg-[#111111]">Normal</option>
                            <option value="uppercase" className="bg-[#111111]">UPPERCASE</option>
                            <option value="lowercase" className="bg-[#111111]">lowercase</option>
                            <option value="capitalize" className="bg-[#111111]">Capitalize</option>
                          </select>
                          <button
                            type="button"
                            onClick={() =>
                              setChannelDraft((prev) => ({ ...prev, italic: !prev.italic }))
                            }
                            className={`h-10 px-3 rounded-lg border text-xs font-serif italic cursor-pointer transition-colors ${
                              channelDraft.italic
                                ? 'bg-white/[0.14] border-white/45 text-white'
                                : 'bg-white/[0.04] border-white/15 text-white/60 hover:text-white'
                            }`}
                          >
                            Italic
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Color Fill & Glow */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="mac-glass-subtle rounded-xl border border-white/12 p-3.5 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                            Color Fill
                          </span>
                          <div className="flex items-center gap-1 bg-black/35 p-0.5 rounded-lg border border-white/10">
                            {(['solid', 'gradient'] as const).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() =>
                                  setChannelDraft((prev) => ({
                                    ...prev,
                                    fillMode: m,
                                    color: prev.color || '#ffffff',
                                    colorEnd: prev.colorEnd || '#a3a3a3',
                                  }))
                                }
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                                  (channelDraft.fillMode || 'solid') === m
                                    ? 'bg-white/[0.18] border border-white/25 text-white'
                                    : 'text-white/55 hover:text-white'
                                }`}
                              >
                                {m}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 items-end">
                          <CustomColorPicker
                            label={channelDraft.fillMode === 'gradient' ? 'Start' : 'Color'}
                            value={channelDraft.color || '#ffffff'}
                            onChange={(hex) =>
                              setChannelDraft((prev) => ({ ...prev, color: hex }))
                            }
                          />

                          {channelDraft.fillMode === 'gradient' ? (
                            <CustomColorPicker
                              label="End"
                              align="right"
                              value={channelDraft.colorEnd || '#a3a3a3'}
                              onChange={(hex) =>
                                setChannelDraft((prev) => ({ ...prev, colorEnd: hex }))
                              }
                            />
                          ) : (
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
                          )}
                        </div>

                        {channelDraft.fillMode === 'gradient' && (
                          <div className="space-y-2 pt-1">
                            <CustomColorPicker
                              label="Mid Stop (Optional)"
                              value={channelDraft.colorMid || channelDraft.color || '#a5f3fc'}
                              onChange={(hex) =>
                                setChannelDraft((prev) => ({ ...prev, colorMid: hex }))
                              }
                            />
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
                                    ? 'bg-white/[0.18] border border-white/25 text-white'
                                    : 'bg-white/10 text-white/55'
                                }`}
                              >
                                {channelDraft.animated ? 'On' : 'Off'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="mac-glass-subtle rounded-xl border border-white/12 p-3.5 space-y-3">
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
                                ? 'bg-white/[0.18] border border-white/25 text-white'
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

                    {/* Row Card, Border & Right Badge */}
                    <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-3">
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
                            className="w-full h-9 px-2.5 rounded-lg discord-glass-input border text-xs text-white cursor-pointer"
                          >
                            {BORDER_STYLE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id} className="bg-[#111111]">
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
                          <span className="block text-[11px] text-white/55">Right Badge</span>
                          <div className="grid grid-cols-[1fr_92px] gap-1.5 items-center">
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
                              className="h-10 sm:h-9 px-2.5 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/30"
                            />
                            <CustomColorPicker
                              ariaLabel="Badge color"
                              align="right"
                              value={channelDraft.badgeColor || '#d4d4d8'}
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
                  </div>
                ) : channelSection === 'permissions' ? (
                  <div className="space-y-4">
                    {/* Read-Only Lock */}
                    <div className="mac-glass-subtle flex items-center justify-between rounded-xl border border-white/12 px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Lock className="w-4 h-4 text-white/65 shrink-0" />
                        <div>
                          <p className="text-xs font-semibold text-white">
                            Read-Only Channel
                          </p>
                          <p className="text-[11px] text-white/45">
                            Only Owner, Admins, and roles with Speak in Read-Only Channels can post here.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setChannelDraft((prev) => ({ ...prev, locked: !prev.locked }))
                        }
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                          channelDraft.locked
                            ? 'bg-white/[0.18] border border-white/25 text-white'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        {channelDraft.locked ? 'Locked' : 'Open'}
                      </button>
                    </div>

                    {/* Temporary Auto-Expire Channel */}
                    <div className="mac-glass-subtle rounded-xl border border-white/12 px-4 py-3 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Clock className="w-4 h-4 text-amber-300 shrink-0" />
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Temporary Auto-Expiring Channel
                            </p>
                            <p className="text-[11px] text-white/45">
                              Automatically hide &amp; delete this channel after a timer expires.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setChannelDraft((prev) => {
                              const nextTemp = !prev.isTemporary;
                              const defaultSec = prev.tempDurationSeconds || 3600;
                              return {
                                ...prev,
                                isTemporary: nextTemp,
                                tempDurationSeconds: nextTemp ? defaultSec : undefined,
                                expiresAt: nextTemp
                                  ? Date.now() + defaultSec * 1000
                                  : undefined,
                              };
                            })
                          }
                          className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors shrink-0 ${
                            channelDraft.isTemporary
                              ? 'bg-amber-400/20 border border-amber-300/40 text-amber-100'
                              : 'bg-white/10 text-white/55'
                          }`}
                        >
                          {channelDraft.isTemporary ? 'Temporary' : 'Permanent'}
                        </button>
                      </div>

                      {channelDraft.isTemporary && (
                        <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-1.5">
                          {[
                            { sec: 300, label: '5m' },
                            { sec: 900, label: '15m' },
                            { sec: 1800, label: '30m' },
                            { sec: 3600, label: '1h' },
                            { sec: 21600, label: '6h' },
                            { sec: 86400, label: '24h' },
                          ].map((preset) => {
                            const active =
                              (channelDraft.tempDurationSeconds || 3600) === preset.sec;
                            return (
                              <button
                                key={preset.sec}
                                type="button"
                                onClick={() =>
                                  setChannelDraft((prev) => ({
                                    ...prev,
                                    isTemporary: true,
                                    tempDurationSeconds: preset.sec,
                                    expiresAt: Date.now() + preset.sec * 1000,
                                  }))
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                                  active
                                    ? 'bg-amber-400/20 border-amber-300/45 text-amber-100'
                                    : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                                }`}
                              >
                                {preset.label}
                              </button>
                            );
                          })}
                          {channelDraft.expiresAt && channelDraft.expiresAt > Date.now() && (
                            <span className="ml-auto text-[11px] text-amber-200/80 tabular-nums">
                              Expires in ~{Math.max(1, Math.ceil((channelDraft.expiresAt - Date.now()) / 60000))}m
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Who Can See This Channel */}
                    <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          {channelDraft.isPrivate ? (
                            <EyeOff className="w-4 h-4 text-white/85 shrink-0" />
                          ) : (
                            <Eye className="w-4 h-4 text-white/85 shrink-0" />
                          )}
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Who Can See This Channel
                            </p>
                            <p className="text-[11px] text-white/45">
                              {channelDraft.isPrivate
                                ? 'Private — only selected roles and members can see this channel.'
                                : 'Everyone — visible to all members except blocked roles below.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 bg-black/35 p-0.5 rounded-lg border border-white/10">
                          <button
                            type="button"
                            onClick={() =>
                              setChannelDraft((prev) => ({ ...prev, isPrivate: false }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                              !channelDraft.isPrivate
                                ? 'bg-white/[0.18] border border-white/25 text-white'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            Everyone
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setChannelDraft((prev) => ({ ...prev, isPrivate: true }))
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                              channelDraft.isPrivate
                                ? 'bg-white/[0.18] border border-white/25 text-white'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            Selected Only
                          </button>
                        </div>
                      </div>

                      {channelDraft.isPrivate && (
                        <div className="space-y-4 pt-3 border-t border-white/[0.08]">
                          {/* Allowed Roles */}
                          <div className="space-y-1.5">
                            <span className="block text-[11px] font-semibold text-white/75">
                              Allowed Roles
                            </span>
                            {roles.length === 0 ? (
                              <p className="text-[11px] text-white/40">
                                No roles created yet. Create roles in Server Settings → Roles.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {roles.map((role) => {
                                  const allowed = (channelDraft.allowedRoleIds || []).includes(
                                    role.id,
                                  );
                                  return (
                                    <button
                                      key={role.id}
                                      type="button"
                                      onClick={() =>
                                        setChannelDraft((prev) => {
                                          const curr = prev.allowedRoleIds || [];
                                          const next = allowed
                                            ? curr.filter((id) => id !== role.id)
                                            : [...curr, role.id];
                                          return { ...prev, allowedRoleIds: next };
                                        })
                                      }
                                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                        allowed
                                          ? 'bg-white/[0.16] border-white/45 text-white'
                                          : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                                      }`}
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{ backgroundColor: role.colorStart }}
                                      />
                                      <RoleIconGlyph
                                        icon={role.icon}
                                        color={role.colorStart}
                                        className="w-3 h-3"
                                      />
                                      <span>{role.name}</span>
                                      {allowed && (
                                        <Check className="w-3 h-3 text-white shrink-0" />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* Allowed Members */}
                          <div className="space-y-2">
                            <span className="text-[11px] font-semibold text-white/75 flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-white/55" />
                              <span>
                                Allowed Members ({(channelDraft.allowedUserIds || []).length})
                              </span>
                            </span>
                            {members.length > 0 && (
                              <>
                                <div className="relative">
                                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    value={memberSearch}
                                    onChange={(e) => setMemberSearch(e.target.value)}
                                    placeholder="Search members who can see this channel..."
                                    className="w-full h-10 sm:h-8 pl-8 pr-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35"
                                  />
                                </div>
                                <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                                  {members
                                    .filter((m) => {
                                      const q = memberSearch.trim().toLowerCase();
                                      if (!q) return true;
                                      return (
                                        m.displayName.toLowerCase().includes(q) ||
                                        m.username.toLowerCase().includes(q)
                                      );
                                    })
                                    .map((m) => {
                                      const allowed = (
                                        channelDraft.allowedUserIds || []
                                      ).includes(m.id);
                                      return (
                                        <button
                                          key={m.id}
                                          type="button"
                                          onClick={() =>
                                            setChannelDraft((prev) => {
                                              const curr = prev.allowedUserIds || [];
                                              const next = allowed
                                                ? curr.filter((id) => id !== m.id)
                                                : [...curr, m.id];
                                              return { ...prev, allowedUserIds: next };
                                            })
                                          }
                                          className={`w-full px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                                            allowed
                                              ? 'bg-white/[0.14] border-white/40 text-white'
                                              : 'bg-black/25 border-white/[0.06] text-white/70 hover:bg-white/[0.05]'
                                          }`}
                                        >
                                          <div className="flex items-center gap-2 min-w-0">
                                            <AvatarMedia
                                              avatarUrl={m.avatarUrl}
                                              avatarColor={m.avatarColor}
                                              avatarCrop={m.avatarCrop}
                                              sizeClass="w-6 h-6"
                                              logoClass="w-4 h-4"
                                            />
                                            <span className="text-xs font-medium truncate">
                                              {m.displayName || m.username}
                                            </span>
                                            <span className="text-[11px] text-white/40 truncate">
                                              @{m.username}
                                            </span>
                                          </div>
                                          <span className="text-[11px] font-semibold shrink-0">
                                            {allowed ? 'Can See' : 'Add'}
                                          </span>
                                        </button>
                                      );
                                    })}
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Roles Who Can't See This Channel */}
                    <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-2.5">
                      <div>
                        <span className="block text-xs font-semibold text-white">
                          Roles Who Can&apos;t See This Channel
                        </span>
                        <p className="text-[11px] text-white/45 mt-0.5">
                          Assign roles to hide this channel from members holding those roles.
                        </p>
                      </div>
                      {roles.length === 0 ? (
                        <p className="text-[11px] text-white/40">
                          No roles created yet. Create roles in Server Settings → Roles.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {roles.map((role) => {
                            const denied = (channelDraft.deniedRoleIds || []).includes(
                              role.id,
                            );
                            return (
                              <button
                                key={role.id}
                                type="button"
                                onClick={() =>
                                  setChannelDraft((prev) => {
                                    const curr = prev.deniedRoleIds || [];
                                    const next = denied
                                      ? curr.filter((id) => id !== role.id)
                                      : [...curr, role.id];
                                    return { ...prev, deniedRoleIds: next };
                                  })
                                }
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  denied
                                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-100'
                                    : 'bg-black/35 border-white/10 text-white/60 hover:text-white'
                                }`}
                              >
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: role.colorStart }}
                                />
                                <RoleIconGlyph
                                  icon={role.icon}
                                  color={role.colorStart}
                                  className="w-3 h-3"
                                />
                                <span>{role.name}</span>
                                {denied && (
                                  <EyeOff className="w-3 h-3 text-rose-300 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Granular Channel Permission Overwrites (Roles & Members) */}
                    {(() => {
                      const overwriteItems =
                        channelDraft.kind === 'voice'
                          ? VOICE_CHANNEL_OVERWRITE_ITEMS
                          : TEXT_CHANNEL_OVERWRITE_ITEMS;
                      const roleOverwrites = channelDraft.roleOverwrites || {};
                      const userOverwrites = channelDraft.userOverwrites || {};

                      const activeTarget =
                        overwriteTarget &&
                        ((overwriteTarget.kind === 'role' &&
                          roles.some((r) => r.id === overwriteTarget.id)) ||
                          (overwriteTarget.kind === 'member' &&
                            members.some((m) => m.id === overwriteTarget.id)))
                          ? overwriteTarget
                          : roles.length > 0
                            ? { kind: 'role' as const, id: roles[0].id }
                            : members.length > 0
                              ? { kind: 'member' as const, id: members[0].id }
                              : null;

                      const activeMap: ChannelPermissionOverwrite = activeTarget
                        ? activeTarget.kind === 'role'
                          ? roleOverwrites[activeTarget.id] || {}
                          : userOverwrites[activeTarget.id] || {}
                        : {};

                      const setOverwriteValue = (
                        key: ChannelPermissionKey,
                        nextVal: boolean | undefined,
                      ) => {
                        if (!activeTarget) return;
                        setChannelDraft((prev) => {
                          if (activeTarget.kind === 'role') {
                            const currAll = { ...(prev.roleOverwrites || {}) };
                            const currEntry: ChannelPermissionOverwrite = {
                              ...(currAll[activeTarget.id] || {}),
                            };
                            if (typeof nextVal === 'boolean') {
                              currEntry[key] = nextVal;
                            } else {
                              delete currEntry[key];
                            }
                            if (Object.keys(currEntry).length === 0) {
                              delete currAll[activeTarget.id];
                            } else {
                              currAll[activeTarget.id] = currEntry;
                            }
                            return { ...prev, roleOverwrites: currAll };
                          }

                          const currAll = { ...(prev.userOverwrites || {}) };
                          const currEntry: ChannelPermissionOverwrite = {
                            ...(currAll[activeTarget.id] || {}),
                          };
                          if (typeof nextVal === 'boolean') {
                            currEntry[key] = nextVal;
                          } else {
                            delete currEntry[key];
                          }
                          if (Object.keys(currEntry).length === 0) {
                            delete currAll[activeTarget.id];
                          } else {
                            currAll[activeTarget.id] = currEntry;
                          }
                          return { ...prev, userOverwrites: currAll };
                        });
                      };

                      const clearActiveTargetOverwrites = () => {
                        if (!activeTarget) return;
                        setChannelDraft((prev) => {
                          if (activeTarget.kind === 'role') {
                            const nextAll = { ...(prev.roleOverwrites || {}) };
                            delete nextAll[activeTarget.id];
                            return { ...prev, roleOverwrites: nextAll };
                          }
                          const nextAll = { ...(prev.userOverwrites || {}) };
                          delete nextAll[activeTarget.id];
                          return { ...prev, userOverwrites: nextAll };
                        });
                      };

                      const filteredOverwriteMembers = members.filter((m) => {
                        const q = overwriteMemberSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          m.displayName.toLowerCase().includes(q) ||
                          m.username.toLowerCase().includes(q)
                        );
                      });

                      const selectedRole =
                        activeTarget?.kind === 'role'
                          ? roles.find((r) => r.id === activeTarget.id) || null
                          : null;
                      const selectedMember =
                        activeTarget?.kind === 'member'
                          ? members.find((m) => m.id === activeTarget.id) || null
                          : null;

                      return (
                        <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <span className="block text-xs font-semibold text-white">
                                {channelDraft.kind === 'voice'
                                  ? 'Voice & Channel Permission Overwrites'
                                  : 'Channel Permission Overwrites'}
                              </span>
                              <p className="text-[11px] text-white/45 mt-0.5">
                                Override server role defaults per role or member for this{' '}
                                {channelDraft.kind === 'voice' ? 'voice channel' : 'channel'}.
                              </p>
                            </div>
                            {activeTarget && Object.keys(activeMap).length > 0 && (
                              <button
                                type="button"
                                onClick={clearActiveTargetOverwrites}
                                className="px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-white/75 hover:text-white cursor-pointer"
                              >
                                Reset Selected
                              </button>
                            )}
                          </div>

                          {roles.length === 0 && members.length === 0 ? (
                            <p className="text-[11px] text-white/40">
                              No roles or members found to customize yet.
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {/* Role targets */}
                              {roles.length > 0 && (
                                <div className="space-y-1.5">
                                  <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">
                                    Roles
                                  </span>
                                  <div className="flex flex-wrap gap-1.5">
                                    {roles.map((role) => {
                                      const selected =
                                        activeTarget?.kind === 'role' &&
                                        activeTarget.id === role.id;
                                      const count = Object.keys(
                                        roleOverwrites[role.id] || {},
                                      ).length;
                                      return (
                                        <button
                                          key={role.id}
                                          type="button"
                                          onClick={() =>
                                            setOverwriteTarget({ kind: 'role', id: role.id })
                                          }
                                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                            selected
                                              ? 'bg-white/[0.16] border-white/45 text-white'
                                              : 'bg-black/35 border-white/10 text-white/65 hover:text-white'
                                          }`}
                                        >
                                          <span
                                            className="w-2 h-2 rounded-full shrink-0"
                                            style={{ backgroundColor: role.colorStart }}
                                          />
                                          <RoleIconGlyph
                                            icon={role.icon}
                                            color={role.colorStart}
                                            className="w-3 h-3"
                                          />
                                          <span>{role.name}</span>
                                          {count > 0 && (
                                            <span className="px-1 rounded bg-white/15 text-[9.5px] tabular-nums">
                                              {count}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Member targets */}
                              {members.length > 0 && (
                                <div className="space-y-1.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                                      Members
                                    </span>
                                    <input
                                      type="text"
                                      value={overwriteMemberSearch}
                                      onChange={(e) =>
                                        setOverwriteMemberSearch(e.target.value)
                                      }
                                      placeholder="Filter members..."
                                      className="h-7 px-2.5 rounded-md discord-glass-input border text-[11px] text-white placeholder:text-white/35 w-44"
                                    />
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-0.5">
                                    {filteredOverwriteMembers.map((m) => {
                                      const selected =
                                        activeTarget?.kind === 'member' &&
                                        activeTarget.id === m.id;
                                      const count = Object.keys(
                                        userOverwrites[m.id] || {},
                                      ).length;
                                      return (
                                        <button
                                          key={m.id}
                                          type="button"
                                          onClick={() =>
                                            setOverwriteTarget({ kind: 'member', id: m.id })
                                          }
                                          className={`px-2 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                                            selected
                                              ? 'bg-white/[0.16] border-white/45 text-white'
                                              : 'bg-black/35 border-white/10 text-white/65 hover:text-white'
                                          }`}
                                        >
                                          <AvatarMedia
                                            avatarUrl={m.avatarUrl}
                                            avatarColor={m.avatarColor}
                                            avatarCrop={m.avatarCrop}
                                            sizeClass="w-4 h-4"
                                            logoClass="w-3 h-3"
                                          />
                                          <span className="truncate max-w-[110px]">
                                            {m.displayName || m.username}
                                          </span>
                                          {count > 0 && (
                                            <span className="px-1 rounded bg-white/15 text-[9.5px] tabular-nums">
                                              {count}
                                            </span>
                                          )}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {/* Tri-state overwrite matrix */}
                              {activeTarget && (
                                <div className="pt-2 border-t border-white/[0.08] space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[11px] text-white/70">
                                      Editing permissions for{' '}
                                      <span className="font-semibold text-white">
                                        {selectedRole
                                          ? `@${selectedRole.name}`
                                          : selectedMember
                                            ? `@${selectedMember.username}`
                                            : 'Target'}
                                      </span>
                                    </p>
                                    <input
                                      type="text"
                                      value={overwritePermSearch}
                                      onChange={(e) => setOverwritePermSearch(e.target.value)}
                                      placeholder="Filter permissions..."
                                      className="h-7 px-2.5 rounded-md discord-glass-input border text-[11px] text-white placeholder:text-white/35 w-44"
                                    />
                                  </div>
                                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                                    {overwriteItems
                                      .filter((perm) => {
                                        const q = overwritePermSearch.trim().toLowerCase();
                                        if (!q) return true;
                                        return (
                                          perm.label.toLowerCase().includes(q) ||
                                          perm.description.toLowerCase().includes(q) ||
                                          perm.key.toLowerCase().includes(q)
                                        );
                                      })
                                      .map((perm) => {
                                      const val = activeMap[perm.key];
                                      return (
                                        <div
                                          key={perm.key}
                                          className="rounded-lg bg-black/30 border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-3"
                                        >
                                          <div className="min-w-0">
                                            <p className="text-xs font-medium text-white">
                                              {perm.label}
                                            </p>
                                            <p className="text-[10.5px] text-white/45 leading-snug">
                                              {perm.description}
                                            </p>
                                          </div>
                                          <div className="flex items-center gap-0.5 bg-black/45 border border-white/10 rounded-lg p-0.5 shrink-0">
                                            <button
                                              type="button"
                                              title="Deny"
                                              aria-label={`Deny ${perm.label}`}
                                              onClick={() => setOverwriteValue(perm.key, false)}
                                              className={`w-7 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                                                val === false
                                                  ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                                                  : 'text-white/45 hover:text-rose-200'
                                              }`}
                                            >
                                              <X className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              title="Inherit from Role"
                                              aria-label={`Inherit ${perm.label}`}
                                              onClick={() =>
                                                setOverwriteValue(perm.key, undefined)
                                              }
                                              className={`w-7 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                                                val === undefined
                                                  ? 'bg-white/[0.16] text-white border border-white/25'
                                                  : 'text-white/45 hover:text-white'
                                              }`}
                                            >
                                              <Minus className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                              type="button"
                                              title="Allow"
                                              aria-label={`Allow ${perm.label}`}
                                              onClick={() => setOverwriteValue(perm.key, true)}
                                              className={`w-7 h-6 rounded flex items-center justify-center transition-colors cursor-pointer ${
                                                val === true
                                                  ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/50'
                                                  : 'text-white/45 hover:text-emerald-200'
                                              }`}
                                            >
                                              <Check className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  /* Slowmode Section */
                  <div className="space-y-4">
                    <div className="mac-glass-subtle rounded-xl border border-white/12 p-4 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-white/[0.1] border border-white/25 flex items-center justify-center text-white shrink-0">
                            <Clock className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-white">
                              Channel Message Cooldown
                            </p>
                            <p className="text-[11px] text-white/45">
                              Override the server-wide slowmode for this channel only.
                            </p>
                          </div>
                        </div>
                        <span className="text-xs text-white/80 font-semibold tabular-nums">
                          {channelDraft.slowmodeSeconds
                            ? `${channelDraft.slowmodeSeconds}s`
                            : 'Server Default'}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { sec: 0, label: 'Server Default' },
                          { sec: 3, label: '3s' },
                          { sec: 5, label: '5s' },
                          { sec: 10, label: '10s' },
                          { sec: 15, label: '15s' },
                          { sec: 30, label: '30s' },
                          { sec: 60, label: '1m' },
                          { sec: 120, label: '2m' },
                        ].map((opt) => {
                          const active = (channelDraft.slowmodeSeconds || 0) === opt.sec;
                          return (
                            <button
                              key={opt.sec}
                              type="button"
                              onClick={() =>
                                setChannelDraft((prev) => ({
                                  ...prev,
                                  slowmodeSeconds: opt.sec,
                                }))
                              }
                              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                                active
                                  ? 'bg-white/[0.16] border-white/40 text-white'
                                  : 'bg-black/35 border-white/10 text-white/55 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>

                      <CustomSlider
                        label="Custom Channel Cooldown"
                        min={0}
                        max={120}
                        step={1}
                        unit="s"
                        displayValue={
                          channelDraft.slowmodeSeconds
                            ? `${channelDraft.slowmodeSeconds}s`
                            : 'Server Default'
                        }
                        value={channelDraft.slowmodeSeconds || 0}
                        onChange={(val) =>
                          setChannelDraft((prev) => ({
                            ...prev,
                            slowmodeSeconds: val,
                          }))
                        }
                      />
                    </div>
                  </div>
                )
              ) : dividerSection === 'overview' ? (
                <div className="space-y-5">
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
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end pt-2 border-t border-white/10">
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
                        className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35"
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
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-4 items-start pt-2 border-t border-white/10">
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
                </div>
              ) : (
                /* Divider Style & Lines Section */
                <div className="space-y-5">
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
                        className="w-full h-10 px-3 rounded-lg discord-glass-input border text-sm text-white cursor-pointer"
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
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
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

                  {/* Line Thickness, Opacity & Tracking */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mac-glass-subtle rounded-xl border border-white/12 p-3.5">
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
                  <div className="mac-glass-subtle rounded-xl border border-white/12 p-3.5 space-y-3">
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
                              ? 'bg-white/[0.18] border border-white/25 text-white'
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
                              ? 'bg-white/[0.18] border border-white/25 text-white'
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
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-rose-300">
                  {error}
                </p>
              )}
            </div>
          </main>
        </div>

        {/* Anchored Bottom Footer */}
        <div className="px-4 sm:px-6 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-3.5 discord-glass-dock border-t border-white/10 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 sm:py-2 rounded-lg text-sm font-medium text-white/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving}
            className="px-5 py-2.5 sm:py-2 rounded-lg text-sm font-semibold text-black bg-white hover:bg-white/90 border border-white transition-colors cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : isEditing ? 'Save Changes' : 'Create'}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
