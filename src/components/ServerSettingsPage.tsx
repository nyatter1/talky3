import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ChevronDown, Plus, Sparkles, X } from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import {
  removeMediaFromRegistryAndCloudinary,
  uploadMediaToCloudinary,
} from '../lib/cloudinary';
import {
  isServerOwner,
  saveServerItems,
  type ServerProfile,
  updateServerSettings,
} from '../lib/servers';
import {
  buildServerNameTextPresentation,
  DEFAULT_SERVER_TEXT_STYLE,
  SERVER_FONTS,
  TEXT_STYLE_PRESETS,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import {
  MediaCropModal,
  type CropApplyResult,
  type CropKind,
} from './MediaCropModal';
import {
  ChannelRowView,
  DividerRowView,
  reorderSidebarItems,
  type DropPosition,
} from './ServerSidebarItemView';
import { ChannelDividerModal } from './ChannelDividerModal';

interface ServerSettingsPageProps {
  user: UserProfile;
  server: ServerProfile;
  onServerUpdated: (updated: ServerProfile) => void;
  onClose: () => void;
}

type ServerSettingsTab = 'overview' | 'name-style' | 'channels';

interface PendingCrop {
  kind: CropKind;
  src: string;
  isGif: boolean;
  fileName: string;
}

export function ServerSettingsPage({
  user,
  server,
  onServerUpdated,
  onClose,
}: ServerSettingsPageProps) {
  const [activeTab, setActiveTab] = useState<ServerSettingsTab>('overview');
  const [draft, setDraft] = useState<ServerProfile>(server);
  const [pendingCrop, setPendingCrop] = useState<PendingCrop | null>(null);
  const [itemModal, setItemModal] = useState<{
    mode: 'channel' | 'divider';
    item: ServerSidebarItem | null;
  } | null>(null);
  const [collapsedDividerIds, setCollapsedDividerIds] = useState<Record<string, boolean>>(
    {},
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<{
    id: string;
    position: DropPosition;
  } | null>(null);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const iconInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<ServerProfile>(draft);
  draftRef.current = draft;

  const pendingUploadsRef = useRef<{
    'server-icon'?: { previewUrl: string; promise: Promise<string> };
    banner?: { previewUrl: string; promise: Promise<string> };
  }>({});

  const owner = isServerOwner(user, server);

  function revokeBlobUrl(url: string | null | undefined) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  useEffect(() => {
    return () => {
      revokeBlobUrl(pendingUploadsRef.current['server-icon']?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current.banner?.previewUrl);
    };
  }, []);

  useEffect(() => {
    setDraft(server);
  }, [server]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pendingCrop && !itemModal) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pendingCrop, itemModal]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      draft.name !== server.name ||
      draft.description !== server.description ||
      draft.iconUrl !== server.iconUrl ||
      draft.bannerUrl !== server.bannerUrl ||
      JSON.stringify(draft.iconCrop) !== JSON.stringify(server.iconCrop) ||
      JSON.stringify(draft.bannerCrop) !== JSON.stringify(server.bannerCrop) ||
      JSON.stringify(draft.nameStyle) !== JSON.stringify(server.nameStyle) ||
      JSON.stringify(draft.items) !== JSON.stringify(server.items)
    );
  }, [draft, server]);

  function handleFilePicked(kind: 'server-icon' | 'banner', file: File | undefined) {
    if (!file) return;
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setSaveError('Please select a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setSaveError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingCrop({
          kind,
          src: reader.result,
          isGif,
          fileName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  function startBackgroundUpload(
    kind: 'server-icon' | 'banner',
    result: CropApplyResult,
    fileName: string,
  ) {
    const prevPending = pendingUploadsRef.current[kind];
    if (prevPending) {
      revokeBlobUrl(prevPending.previewUrl);
      prevPending.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }

    const urlField = kind === 'server-icon' ? 'iconUrl' : 'bannerUrl';
    const cropField = kind === 'server-icon' ? 'iconCrop' : 'bannerCrop';

    setDraft((prev) => ({
      ...prev,
      [urlField]: result.previewUrl,
      [cropField]: result.crop,
    }));

    const uploadPromise = uploadMediaToCloudinary(
      result.blob,
      kind,
      result.isGif,
      fileName,
    ).then((cloudUrl) => {
      const preload = new Image();
      preload.referrerPolicy = 'no-referrer';
      preload.onload = () => {
        setDraft((prev) => {
          if (prev[urlField] !== result.previewUrl) return prev;
          return {
            ...prev,
            [urlField]: cloudUrl,
          };
        });
        revokeBlobUrl(result.previewUrl);
      };
      preload.onerror = () => {
        setDraft((prev) => {
          if (prev[urlField] !== result.previewUrl) return prev;
          return {
            ...prev,
            [urlField]: cloudUrl,
          };
        });
        revokeBlobUrl(result.previewUrl);
      };
      preload.src = cloudUrl;
      return cloudUrl;
    });

    uploadPromise.catch(() => {});

    pendingUploadsRef.current[kind] = {
      previewUrl: result.previewUrl,
      promise: uploadPromise,
    };
  }

  function handleReset() {
    if (pendingUploadsRef.current['server-icon']) {
      revokeBlobUrl(pendingUploadsRef.current['server-icon'].previewUrl);
      pendingUploadsRef.current['server-icon'].promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    if (pendingUploadsRef.current.banner) {
      revokeBlobUrl(pendingUploadsRef.current.banner.previewUrl);
      pendingUploadsRef.current.banner.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    pendingUploadsRef.current = {};
    setDraft(server);
    setSaveError('');
  }

  async function handleSave() {
    if (saving || !owner) return;
    setSaving(true);
    setSaveError('');

    try {
      let resolvedIconUrl = draftRef.current.iconUrl;
      let resolvedBannerUrl = draftRef.current.bannerUrl;

      const pendingIcon = pendingUploadsRef.current['server-icon'];
      if (pendingIcon && resolvedIconUrl && resolvedIconUrl === pendingIcon.previewUrl) {
        resolvedIconUrl = await pendingIcon.promise;
      }

      const pendingBanner = pendingUploadsRef.current.banner;
      if (
        pendingBanner &&
        resolvedBannerUrl &&
        resolvedBannerUrl === pendingBanner.previewUrl
      ) {
        resolvedBannerUrl = await pendingBanner.promise;
      }

      const nextServer: ServerProfile = {
        ...draftRef.current,
        name: draftRef.current.name.trim() || 'Talky HQ',
        description: draftRef.current.description.trim(),
        iconUrl: resolvedIconUrl,
        bannerUrl: resolvedBannerUrl,
      };

      const res = await updateServerSettings(user, nextServer);
      if (!res.ok || !res.server) {
        setSaveError(res.error || 'Could not save server settings.');
        return;
      }

      let finalServer = res.server;
      if (JSON.stringify(draftRef.current.items) !== JSON.stringify(server.items)) {
        const itemsRes = await saveServerItems(user, finalServer, draftRef.current.items);
        if (!itemsRes.ok) {
          setSaveError(itemsRes.error || 'Could not save channels & dividers.');
          return;
        }
        if (itemsRes.items) {
          finalServer = { ...finalServer, items: itemsRes.items };
        }
      }

      pendingUploadsRef.current = {};
      setDraft(finalServer);
      onServerUpdated(finalServer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save server settings.';
      setSaveError(msg);
    } finally {
      setSaving(false);
    }
  }

  function handlePreviewDragStart(e: React.DragEvent<HTMLDivElement>, id: string) {
    setDraggingId(id);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', id);
  }

  function handlePreviewDragOver(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!draggingId || draggingId === id) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position: DropPosition =
      e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
    setDragOver((prev) =>
      prev && prev.id === id && prev.position === position ? prev : { id, position },
    );
  }

  function handlePreviewDragLeave(e: React.DragEvent<HTMLDivElement>, id: string) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOver((prev) => (prev?.id === id ? null : prev));
    }
  }

  function handlePreviewDrop(e: React.DragEvent<HTMLDivElement>, targetId: string) {
    e.preventDefault();
    const sourceId = draggingId || e.dataTransfer.getData('text/plain');
    const rect = e.currentTarget.getBoundingClientRect();
    const fallbackPosition: DropPosition =
      e.clientY - rect.top < rect.height / 2 ? 'before' : 'after';
    const position = dragOver?.id === targetId ? dragOver.position : fallbackPosition;

    setDraggingId(null);
    setDragOver(null);

    if (!sourceId || sourceId === targetId) return;

    setDraft((prev) => {
      const nextItems = reorderSidebarItems(prev.items, sourceId, targetId, position);
      if (nextItems === prev.items) return prev;
      return {
        ...prev,
        items: nextItems,
      };
    });

    const targetItem = draft.items.find((it) => it.id === targetId);
    if (targetItem?.type === 'divider' && position === 'after') {
      setCollapsedDividerIds((prev) => ({ ...prev, [targetId]: false }));
    }
  }

  function handlePreviewDragEnd() {
    setDraggingId(null);
    setDragOver(null);
  }

  const dividerHiddenCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    let currentDividerId: string | null = null;
    for (const item of draft.items) {
      if (item.type === 'divider') {
        currentDividerId = item.id;
        counts[currentDividerId] = 0;
      } else if (currentDividerId) {
        counts[currentDividerId] = (counts[currentDividerId] || 0) + 1;
      }
    }
    return counts;
  }, [draft.items]);

  const renderedPreviewItems = useMemo(() => {
    const output: ServerSidebarItem[] = [];
    let currentDividerCollapsed = false;
    for (const item of draft.items) {
      if (item.type === 'divider') {
        currentDividerCollapsed = Boolean(collapsedDividerIds[item.id]);
        output.push(item);
      } else if (!currentDividerCollapsed) {
        output.push(item);
      }
    }
    return output;
  }, [draft.items, collapsedDividerIds]);

  const namePresentation = buildServerNameTextPresentation(draft.nameStyle);

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#080808]/90 backdrop-blur-2xl select-none">
      {/* Hidden file inputs */}
      <input
        ref={iconInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('server-icon', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('banner', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      {/* Left Navigation Sidebar */}
      <aside className="w-[200px] sm:w-[230px] lg:w-[260px] shrink-0 h-full bg-[#0e0e0e]/92 backdrop-blur-2xl border-r border-white/[0.08] flex justify-end">
        <div className="w-full max-w-[210px] py-10 px-4 space-y-1">
          <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-white/45 truncate">
            {draft.name || 'Talky HQ'}
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`w-full text-left px-2 py-1.5 text-[15px] bg-transparent transition-colors cursor-pointer ${
              activeTab === 'overview'
                ? 'font-semibold text-white'
                : 'font-medium text-white/45 hover:text-white/80'
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('name-style')}
            className={`w-full text-left px-2 py-1.5 text-[15px] bg-transparent transition-colors cursor-pointer ${
              activeTab === 'name-style'
                ? 'font-semibold text-white'
                : 'font-medium text-white/45 hover:text-white/80'
            }`}
          >
            Server Name
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('channels')}
            className={`w-full text-left px-2 py-1.5 text-[15px] bg-transparent transition-colors cursor-pointer ${
              activeTab === 'channels'
                ? 'font-semibold text-white'
                : 'font-medium text-white/45 hover:text-white/80'
            }`}
          >
            Channels & Dividers
          </button>
        </div>
      </aside>

      {/* Main Content Pane */}
      <main className="flex-1 h-full overflow-y-auto bg-[#161616]/80 backdrop-blur-2xl relative">
        <div className="max-w-[920px] mx-auto flex items-start justify-between px-6 sm:px-10 py-10 pb-24 gap-8">
          <div className="flex-1 max-w-[780px]">
            {!owner ? (
              <div className="mac-glass rounded-xl p-6 text-sm text-white/75">
                Only the server owner ({server.ownerEmail}) can modify server settings.
              </div>
            ) : activeTab === 'overview' ? (
              <div className="space-y-8">
                <div>
                  <h1
                    className="text-[18px] font-bold uppercase tracking-wide text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Server Overview
                  </h1>
                </div>

                {/* Server Icon + Name & Description */}
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-7 items-start">
                  <div className="flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => iconInputRef.current?.click()}
                      className="group relative w-24 h-24 rounded-full bg-black/50 border border-white/15 overflow-hidden flex items-center justify-center cursor-pointer shadow-xl"
                      title="Upload server icon"
                    >
                      {draft.iconUrl ? (
                        <img
                          src={draft.iconUrl}
                          alt={draft.name}
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-cover pointer-events-none"
                          style={{
                            transform: `translate(${draft.iconCrop.x}%, ${draft.iconCrop.y}%) scale(${draft.iconCrop.scale})`,
                            transformOrigin: 'center center',
                          }}
                        />
                      ) : (
                        <img
                          src="/logo.png"
                          alt=""
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-14 h-14 object-contain pointer-events-none"
                        />
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-bold uppercase tracking-wider text-white">
                        <Camera className="w-4 h-4 mb-0.5" />
                        <span>Change</span>
                      </div>
                    </button>

                    <div className="flex flex-col items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => iconInputRef.current?.click()}
                        className="mac-glass-button glass-sheen-layer px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      >
                        Upload Icon
                      </button>
                      {draft.iconUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              iconUrl: null,
                              iconCrop: { ...DEFAULT_CROP },
                            }))
                          }
                          className="text-xs font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
                        >
                          Remove Icon
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="server-name"
                        className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                      >
                        Server Name
                      </label>
                      <input
                        id="server-name"
                        type="text"
                        maxLength={64}
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                        placeholder="Talky HQ"
                        className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="server-description"
                        className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                      >
                        Server Description
                      </label>
                      <div className="relative">
                        <textarea
                          id="server-description"
                          rows={3}
                          maxLength={240}
                          value={draft.description}
                          onChange={(e) =>
                            setDraft({ ...draft, description: e.target.value })
                          }
                          placeholder="Tell members what this server is about."
                          className="w-full p-3 pb-7 rounded-lg bg-black/35 border border-white/15 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors resize-none"
                        />
                        <span className="absolute right-3 bottom-2 text-[11px] text-white/45 tabular-nums">
                          {240 - draft.description.length}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Server Banner Section + Live Styled Sidebar Preview */}
                <div className="border-t border-white/10 pt-6 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-6 items-start">
                  <div className="space-y-2.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                      Server Banner
                    </span>
                    <p className="text-xs text-white/55 leading-relaxed">
                      Displayed underneath the server header in the left sidebar.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => bannerInputRef.current?.click()}
                        className="mac-glass-button glass-sheen-layer px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer"
                      >
                        Upload Banner
                      </button>
                      {draft.bannerUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              bannerUrl: null,
                              bannerCrop: { ...DEFAULT_CROP },
                            }))
                          }
                          className="px-3 py-2 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                        >
                          Remove Banner
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live 240px Sidebar Banner Preview */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                      Sidebar Preview
                    </p>
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      className="group relative w-[240px] h-[135px] rounded-xl overflow-hidden bg-[#131313] border border-white/15 text-left cursor-pointer"
                      title="Click to upload server banner"
                    >
                      {draft.bannerUrl ? (
                        <img
                          src={draft.bannerUrl}
                          alt="Server banner preview"
                          referrerPolicy="no-referrer"
                          draggable={false}
                          className="w-full h-full object-cover pointer-events-none"
                          style={{
                            transform: `translate(${draft.bannerCrop.x}%, ${draft.bannerCrop.y}%) scale(${draft.bannerCrop.scale})`,
                            transformOrigin: 'center center',
                          }}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-white/[0.06] via-transparent to-black/40" />
                      )}
                      <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 flex items-center justify-between">
                        <span
                          className={`text-[15px] font-bold truncate ${namePresentation.className}`}
                          style={namePresentation.style}
                        >
                          {draft.name.trim() || 'Talky HQ'}
                        </span>
                        <ChevronDown className="w-4 h-4 text-white/80 shrink-0" />
                      </div>
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#131313] via-[#131313]/45 to-transparent" />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Change Banner</span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            ) : activeTab === 'name-style' ? (
              /* Dedicated Minimalistic Server Name Studio Section */
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Server Name
                    </h1>
                    <p className="text-xs text-white/50 mt-0.5">
                      Customize font, gradient, shimmer, and glow.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        nameStyle: { ...DEFAULT_SERVER_TEXT_STYLE },
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    Reset Style
                  </button>
                </div>

                {/* Minimalistic Live Header Preview */}
                <div className="rounded-xl bg-[#111214] border border-white/12 overflow-hidden">
                  <div className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-white/[0.08] border border-white/12 overflow-hidden flex items-center justify-center shrink-0">
                        <img
                          src={draft.iconUrl || '/logo.png'}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span
                        className={`text-[20px] font-bold tracking-tight truncate ${namePresentation.className}`}
                        style={namePresentation.style}
                      >
                        {draft.name.trim() || 'Talky HQ'}
                      </span>
                    </div>
                    <ChevronDown className="w-4 h-4 text-white/50 shrink-0" />
                  </div>
                </div>

                {/* Name Input & Quick Presets */}
                <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-5 items-start">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="server-name-style-input"
                      className="block text-[11px] font-bold uppercase tracking-wider text-white/60"
                    >
                      Display Text
                    </label>
                    <input
                      id="server-name-style-input"
                      type="text"
                      maxLength={64}
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder="Talky HQ"
                      className="w-full h-10 px-3 rounded-lg bg-black/35 border border-white/12 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Presets
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {TEXT_STYLE_PRESETS.map((preset) => (
                        <button
                          key={preset.name}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              nameStyle: {
                                ...prev.nameStyle,
                                ...preset.style,
                              },
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/12 hover:border-white/35 text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Minimalistic Font Grid */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Font
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {SERVER_FONTS.map((f) => {
                      const active = draft.nameStyle.font === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              nameStyle: { ...prev.nameStyle, font: f.id },
                            }))
                          }
                          className={`px-3 py-2.5 rounded-lg border text-sm text-center truncate transition-colors cursor-pointer ${
                            active
                              ? 'bg-white/[0.12] border-white/50 text-white'
                              : 'bg-black/30 border-white/10 text-white/65 hover:text-white hover:border-white/25'
                          }`}
                          style={{ fontFamily: f.fontFamily }}
                        >
                          {f.label.split(' ')[0]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Fill & Glow Two-Column Minimal Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                  <div className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Color Fill
                      </span>
                      <div className="flex items-center gap-1 bg-black/45 p-0.5 rounded-lg border border-white/10">
                        {(['solid', 'gradient'] as const).map((modeOpt) => (
                          <button
                            key={modeOpt}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                nameStyle: { ...prev.nameStyle, fillMode: modeOpt },
                              }))
                            }
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer transition-colors ${
                              draft.nameStyle.fillMode === modeOpt
                                ? 'bg-neutral-600 text-white'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {modeOpt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <span className="text-[11px] text-white/50">
                          {draft.nameStyle.fillMode === 'gradient' ? 'Start' : 'Color'}
                        </span>
                        <input
                          type="color"
                          value={draft.nameStyle.colorStart}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              nameStyle: {
                                ...prev.nameStyle,
                                colorStart: e.target.value,
                              },
                            }))
                          }
                          className="w-full h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer p-0.5"
                        />
                      </div>

                      {draft.nameStyle.fillMode === 'gradient' && (
                        <div className="space-y-1">
                          <span className="text-[11px] text-white/50">End</span>
                          <input
                            type="color"
                            value={draft.nameStyle.colorEnd}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                nameStyle: {
                                  ...prev.nameStyle,
                                  colorEnd: e.target.value,
                                },
                              }))
                            }
                            className="w-full h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer p-0.5"
                          />
                        </div>
                      )}
                    </div>

                    {draft.nameStyle.fillMode === 'gradient' && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between text-[11px] text-white/55">
                          <span>Angle</span>
                          <span className="tabular-nums">
                            {draft.nameStyle.gradientAngle}°
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={draft.nameStyle.gradientAngle}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              nameStyle: {
                                ...prev.nameStyle,
                                gradientAngle: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full accent-white cursor-pointer"
                        />

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-xs text-white/70 font-medium">
                            Shimmer Motion
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                nameStyle: {
                                  ...prev.nameStyle,
                                  animated: !prev.nameStyle.animated,
                                },
                              }))
                            }
                            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                              draft.nameStyle.animated
                                ? 'bg-neutral-600 text-white'
                                : 'bg-white/10 text-white/55'
                            }`}
                          >
                            {draft.nameStyle.animated ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-black/25 border border-white/10 p-4 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Glow
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: {
                              ...prev.nameStyle,
                              glowEnabled: !prev.nameStyle.glowEnabled,
                            },
                          }))
                        }
                        className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                          draft.nameStyle.glowEnabled
                            ? 'bg-neutral-600 text-white'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        {draft.nameStyle.glowEnabled ? 'On' : 'Off'}
                      </button>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-white/50">Glow Color</span>
                      <input
                        type="color"
                        value={draft.nameStyle.glowColor}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: {
                              ...prev.nameStyle,
                              glowColor: e.target.value,
                            },
                          }))
                        }
                        className="w-full h-9 rounded-lg bg-transparent border border-white/15 cursor-pointer p-0.5"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-white/55">
                        <span>Intensity</span>
                        <span className="tabular-nums">
                          {draft.nameStyle.glowIntensity}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={draft.nameStyle.glowIntensity}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: {
                              ...prev.nameStyle,
                              glowEnabled: true,
                              glowIntensity: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-white cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Channels & Dividers Builder Tab */
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Channels & Custom Dividers
                    </h1>
                    <p className="text-xs text-white/55 mt-1">
                      Build your server sidebar with custom channels, glowing dividers, fonts, and gradients.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setItemModal({ mode: 'channel', item: null })}
                      className="mac-glass-button glass-sheen-layer px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Channel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemModal({ mode: 'divider', item: null })}
                      className="mac-glass-button glass-sheen-layer px-3.5 py-2 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Add Divider</span>
                    </button>
                  </div>
                </div>

                {/* Live Interactive 240px Sidebar Builder Preview */}
                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-start">
                  <div className="w-[260px] rounded-2xl bg-[#131313] border border-white/15 overflow-hidden shadow-2xl">
                    <div className="h-12 px-4 border-b border-white/10 flex items-center justify-between">
                      <span
                        className={`text-[15px] font-bold truncate ${namePresentation.className}`}
                        style={namePresentation.style}
                      >
                        {draft.name.trim() || 'Talky HQ'}
                      </span>
                      <ChevronDown className="w-4 h-4 text-white/75 shrink-0" />
                    </div>
                    <div className="py-2 min-h-[260px] max-h-[460px] overflow-y-auto space-y-0.5">
                      {draft.items.length === 0 ? (
                        <p className="text-xs text-white/40 text-center py-10 px-4">
                          No channels or dividers yet.
                        </p>
                      ) : (
                        renderedPreviewItems.map((item) =>
                          item.type === 'divider' ? (
                            <DividerRowView
                              key={item.id}
                              item={item}
                              collapsed={Boolean(collapsedDividerIds[item.id])}
                              hiddenCount={dividerHiddenCounts[item.id] ?? 0}
                              onToggleCollapse={() =>
                                setCollapsedDividerIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              editable
                              isDragging={draggingId === item.id}
                              dropIndicator={
                                dragOver?.id === item.id ? dragOver.position : null
                              }
                              onDragStart={(e) => handlePreviewDragStart(e, item.id)}
                              onDragOver={(e) => handlePreviewDragOver(e, item.id)}
                              onDragLeave={(e) => handlePreviewDragLeave(e, item.id)}
                              onDrop={(e) => handlePreviewDrop(e, item.id)}
                              onDragEnd={handlePreviewDragEnd}
                              onEdit={() => setItemModal({ mode: 'divider', item })}
                              onDelete={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  items: prev.items
                                    .filter((it) => it.id !== item.id)
                                    .map((it, i) => ({ ...it, order: i })),
                                }))
                              }
                            />
                          ) : (
                            <ChannelRowView
                              key={item.id}
                              item={item}
                              editable
                              isDragging={draggingId === item.id}
                              dropIndicator={
                                dragOver?.id === item.id ? dragOver.position : null
                              }
                              onDragStart={(e) => handlePreviewDragStart(e, item.id)}
                              onDragOver={(e) => handlePreviewDragOver(e, item.id)}
                              onDragLeave={(e) => handlePreviewDragLeave(e, item.id)}
                              onDrop={(e) => handlePreviewDrop(e, item.id)}
                              onDragEnd={handlePreviewDragEnd}
                              onEdit={() => setItemModal({ mode: 'channel', item })}
                              onDelete={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  items: prev.items
                                    .filter((it) => it.id !== item.id)
                                    .map((it, i) => ({ ...it, order: i })),
                                }))
                              }
                            />
                          ),
                        )
                      )}
                    </div>
                  </div>

                  <div className="mac-glass-subtle rounded-xl p-5 space-y-3 text-xs text-white/65 leading-relaxed">
                    <p className="text-sm font-semibold text-white">
                      Customization Tips
                    </p>
                    <p>
                      Drag and drop any channel or divider in the left preview to{' '}
                      <span className="text-white font-medium">reorder or group into dividers</span>. Hover to{' '}
                      <span className="text-white font-medium">edit</span> or{' '}
                      <span className="text-white font-medium">delete</span>.
                    </p>
                    <p>
                      Click any divider to{' '}
                      <span className="text-white font-medium">collapse or expand</span> its channels. Dividers support 5 styles, custom fonts, gradients, glow, and blank labels.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky ESC Close Button */}
          <div className="sticky top-10 shrink-0 flex flex-col items-center gap-1 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Server Settings"
              className="w-9 h-9 rounded-full border-2 border-white/35 hover:border-white/80 text-white/70 hover:text-white bg-black/30 backdrop-blur-xl flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold tracking-wider text-white/50">ESC</span>
          </div>
        </div>

        {/* Classic Discord Centered Floating Unsaved Changes Bar */}
        <AnimatePresence>
          {hasUnsavedChanges && owner && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
              className="fixed bottom-5 inset-x-0 z-40 px-4 flex justify-center pointer-events-none"
            >
              <div className="pointer-events-auto mac-glass w-full max-w-[660px] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border border-white/20 shadow-2xl">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium text-white">
                    Careful — you have unsaved changes!
                  </p>
                  {saveError && (
                    <p className="text-xs font-medium text-rose-300">{saveError}</p>
                  )}
                </div>

                <div className="flex items-center gap-2.5 ml-auto">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/75 hover:text-white hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving}
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-neutral-600 hover:bg-neutral-500 border border-white/15 transition-colors shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {pendingCrop && (
        <MediaCropModal
          kind={pendingCrop.kind}
          src={pendingCrop.src}
          isGif={pendingCrop.isGif}
          onCancel={() => setPendingCrop(null)}
          onApply={(result) => {
            const cropKind = pendingCrop.kind === 'server-icon' ? 'server-icon' : 'banner';
            const fileName = pendingCrop.fileName;
            setPendingCrop(null);
            startBackgroundUpload(cropKind, result, fileName);
          }}
        />
      )}

      {itemModal && (
        <ChannelDividerModal
          initialItem={itemModal.item}
          initialMode={itemModal.mode}
          onCancel={() => setItemModal(null)}
          onSave={(savedItem) => {
            setDraft((prev) => {
              const exists = prev.items.some((it) => it.id === savedItem.id);
              const nextItems = exists
                ? prev.items.map((it) => (it.id === savedItem.id ? savedItem : it))
                : [...prev.items, { ...savedItem, order: prev.items.length }];
              return {
                ...prev,
                items: nextItems.map((it, idx) => ({ ...it, order: idx })),
              };
            });
            setItemModal(null);
          }}
        />
      )}
    </div>
  );
}
