import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ChevronDown, ChevronLeft, ChevronRight, Globe, Plus, Sparkles, Trash2, UserX, X } from 'lucide-react';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import {
  removeMediaFromRegistryAndCloudinary,
  uploadMediaToCloudinary,
} from '../lib/cloudinary';
import {
  deletePersonalServer,
  isServerOwner,
  isTalkyHqServer,
  saveServerAutoMod,
  saveServerCustomEmojis,
  saveServerItems,
  saveServerOnboarding,
  saveServerRoles,
  type ServerProfile,
  updateServerSettings,
} from '../lib/servers';
import {
  canAccessServerSettings,
  canKickMembers,
  canManageAutoMod,
  canManageBots,
  canManageChannels,
  canManageEmojis,
  canManageOnboarding,
  canManageRoles,
  canManageServer,
  canManageServerTheme,
  getMemberRoles,
} from '../lib/roles';
import { deleteBotAccount, removeBotFromServer } from '../lib/bots';
import { isAdminUser } from '../lib/badges';
import { AvatarMedia } from './ProfileMedia';
import {
  buildServerNameTextPresentation,
  DEFAULT_SERVER_TEXT_STYLE,
  DEFAULT_SERVER_THEME,
  hexToRgba,
  SERVER_FONTS,
  SERVER_THEME_PRESETS,
  TEXT_STYLE_PRESETS,
  type BannerHeightPreset,
  type ChannelRowStyle,
  type ServerBackgroundEffect,
  type ServerChannelItem,
  type ServerRailStyle,
  type ServerSidebarItem,
  type ServerThemeConfig,
} from '../lib/serverStyles';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import {
  MediaCropModal,
  type CropApplyResult,
  type CropKind,
} from './MediaCropModal';
import { ImageSearchModal } from './ImageSearchModal';
import {
  ChannelRowView,
  DividerRowView,
  duplicateSidebarItemInList,
  reorderSidebarItems,
  type DropPosition,
} from './ServerSidebarItemView';
import { ChannelDividerModal } from './ChannelDividerModal';
import { RolesSettingsTab } from './RolesSettingsTab';
import { AutoModSettingsTab } from './AutoModSettingsTab';
import { OnboardingSettingsTab } from './OnboardingSettingsTab';
import { ServerOnboardingModal } from './ServerOnboardingModal';
import { ServerEmojisSettingsTab } from './ServerEmojisSettingsTab';
import { ServerBoostContent } from './ServerBoostModal';
import { getServerBoostCount, getServerBoostPerks, MAX_SERVER_BOOSTS } from '../lib/serverBoosts';
import {
  DEFAULT_SERVER_GUILD_TAG,
  DISCORD_GUILD_ICON_PRESETS,
  MAX_GUILD_TAG_LENGTH,
  normalizeGuildTag,
  sanitizeGuildTagText,
  type ServerGuildTag,
} from '../lib/guildTags';
import { GuildTagInline, BotBadgeInline } from './BadgeStrip';
import { LobbySettingsTab } from './LobbySettingsTab';
import { normalizeServerLobby } from '../lib/lobby';

interface ServerSettingsPageProps {
  user: UserProfile;
  server: ServerProfile;
  members: UserProfile[];
  initialTab?: ServerSettingsTab | null;
  onUserUpdated?: (updated: UserProfile) => void;
  onServerUpdated: (updated: ServerProfile) => void;
  onServerDeleted?: (serverId: string) => void;
  onClose: () => void;
}

export type ServerSettingsTab =
  | 'overview'
  | 'lobby'
  | 'boosts'
  | 'guild-tag'
  | 'name-style'
  | 'theme'
  | 'channels'
  | 'emojis'
  | 'roles'
  | 'bots'
  | 'onboarding'
  | 'automod';

interface PendingCrop {
  kind: CropKind;
  src: string;
  isGif: boolean;
  fileName: string;
}

export function ServerSettingsPage({
  user,
  server,
  members,
  initialTab,
  onUserUpdated,
  onServerUpdated,
  onServerDeleted,
  onClose,
}: ServerSettingsPageProps) {
  const [activeTab, setActiveTab] = useState<ServerSettingsTab>(initialTab || 'overview');
  const [mobileShowNav, setMobileShowNav] = useState(!initialTab);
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const iconInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const guildIconInputRef = useRef<HTMLInputElement>(null);
  const serverBgInputRef = useRef<HTMLInputElement>(null);
  const [guildIconFilter, setGuildIconFilter] = useState<'all' | 'discord-guilds' | 'discord-badges'>('all');
  const draftRef = useRef<ServerProfile>(draft);
  draftRef.current = draft;
  const savingRef = useRef(false);
  const hasUnsavedChangesRef = useRef(false);

  const pendingUploadsRef = useRef<{
    'server-icon'?: { previewUrl: string; promise: Promise<string> };
    banner?: { previewUrl: string; promise: Promise<string> };
    'guild-icon'?: { previewUrl: string; promise: Promise<string> };
    'server-bg'?: { previewUrl: string; promise: Promise<string> };
  }>({});
  const uploadedEmojiUrlsRef = useRef<Set<string>>(new Set());

  const owner = isServerOwner(user, server);
  const canEditOverview = canManageServer(user, server);
  const canEditTheme = canManageServerTheme(user, server);
  const canEditChannels = canManageChannels(user, server);
  const canEditEmojis = owner || canManageEmojis(user, server);
  const canEditRoles = canManageRoles(user, server);
  const canEditBots =
    owner ||
    isAdminUser(user) ||
    canManageBots(user, server) ||
    canKickMembers(user, server);
  const canEditOnboarding = canManageOnboarding(user, server);
  const canEditAutoMod = canManageAutoMod(user, server);
  const canEditServer = canAccessServerSettings(user, server);
  const [previewOnboardingOpen, setPreviewOnboardingOpen] = useState(false);
  const [botActionBusyId, setBotActionBusyId] = useState<string | null>(null);
  const [botActionStatus, setBotActionStatus] = useState<{
    ok: boolean;
    msg: string;
  } | null>(null);

  const serverBots = useMemo(
    () =>
      members
        .filter((m) => Boolean(m.isBot))
        .sort((a, b) =>
          (a.displayName || a.username).localeCompare(b.displayName || b.username),
        ),
    [members],
  );

  const allowedTabs = useMemo<ServerSettingsTab[]>(() => {
    const tabs: ServerSettingsTab[] = [];
    if (canEditOverview) tabs.push('overview');
    if (canEditTheme) tabs.push('lobby', 'guild-tag', 'name-style', 'theme');
    if (canEditServer) tabs.push('boosts');
    if (canEditChannels) tabs.push('channels');
    if (canEditEmojis) tabs.push('emojis');
    if (canEditRoles) tabs.push('roles');
    if (canEditBots) tabs.push('bots');
    if (canEditOnboarding) tabs.push('onboarding');
    if (canEditAutoMod) tabs.push('automod');
    return tabs;
  }, [canEditOverview, canEditTheme, canEditServer, canEditChannels, canEditEmojis, canEditRoles, canEditBots, canEditOnboarding, canEditAutoMod]);

  useEffect(() => {
    if (initialTab && allowedTabs.includes(initialTab)) {
      setActiveTab(initialTab);
      setMobileShowNav(false);
    }
  }, [initialTab, allowedTabs]);

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(activeTab)) {
      setActiveTab(allowedTabs[0]);
    }
  }, [allowedTabs, activeTab, server.id]);

  function revokeBlobUrl(url: string | null | undefined) {
    if (url && url.startsWith('blob:')) {
      URL.revokeObjectURL(url);
    }
  }

  useEffect(() => {
    return () => {
      revokeBlobUrl(pendingUploadsRef.current['server-icon']?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current.banner?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current['guild-icon']?.previewUrl);
      revokeBlobUrl(pendingUploadsRef.current['server-bg']?.previewUrl);
      for (const url of uploadedEmojiUrlsRef.current) {
        removeMediaFromRegistryAndCloudinary(url).catch(() => {});
      }
      uploadedEmojiUrlsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const serverChanged = draftRef.current.id !== server.id;
    if (serverChanged || (!savingRef.current && !hasUnsavedChangesRef.current)) {
      setDraft(server);
    }
  }, [server]);

  const [serverImageSearchKind, setServerImageSearchKind] = useState<
    'server-icon' | 'banner' | 'badge' | 'server-bg' | null
  >(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !pendingCrop && !itemModal && !serverImageSearchKind) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, pendingCrop, itemModal, serverImageSearchKind]);

  const hasUnsavedChanges = useMemo(() => {
    return (
      draft.name !== server.name ||
      draft.description !== server.description ||
      Boolean(draft.isPrivate) !== Boolean(server.isPrivate) ||
      draft.iconUrl !== server.iconUrl ||
      draft.bannerUrl !== server.bannerUrl ||
      JSON.stringify(normalizeGuildTag(draft.guildTag)) !==
        JSON.stringify(normalizeGuildTag(server.guildTag)) ||
      JSON.stringify(draft.iconCrop) !== JSON.stringify(server.iconCrop) ||
      JSON.stringify(draft.bannerCrop) !== JSON.stringify(server.bannerCrop) ||
      JSON.stringify(draft.nameStyle) !== JSON.stringify(server.nameStyle) ||
      JSON.stringify(draft.theme) !== JSON.stringify(server.theme) ||
      JSON.stringify(normalizeServerLobby(draft.lobby)) !==
        JSON.stringify(normalizeServerLobby(server.lobby)) ||
      JSON.stringify(draft.items) !== JSON.stringify(server.items) ||
      JSON.stringify(draft.customEmojis || []) !== JSON.stringify(server.customEmojis || []) ||
      JSON.stringify(draft.roles) !== JSON.stringify(server.roles) ||
      JSON.stringify(draft.memberRoles) !== JSON.stringify(server.memberRoles) ||
      JSON.stringify(draft.autoMod) !== JSON.stringify(server.autoMod) ||
      JSON.stringify(draft.onboarding) !== JSON.stringify(server.onboarding)
    );
  }, [draft, server]);
  hasUnsavedChangesRef.current = hasUnsavedChanges;

  function handleFilePicked(
    kind: 'server-icon' | 'banner' | 'badge' | 'server-bg',
    file: File | undefined,
  ) {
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
    kind: 'server-icon' | 'banner' | 'badge' | 'server-bg',
    result: CropApplyResult,
    fileName: string,
  ) {
    const refKey = kind === 'badge' ? 'guild-icon' : kind;
    const prevPending = pendingUploadsRef.current[refKey];
    if (prevPending) {
      revokeBlobUrl(prevPending.previewUrl);
      prevPending.promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }

    if (kind === 'server-bg') {
      setDraft((prev) => ({
        ...prev,
        theme: {
          ...prev.theme,
          backgroundUrl: result.previewUrl,
        },
      }));

      const uploadPromise = uploadMediaToCloudinary(
        result.blob,
        'server-bg',
        result.isGif,
        fileName,
      ).then((cloudUrl) => {
        const preload = new Image();
        preload.referrerPolicy = 'no-referrer';
        const commitUrl = () => {
          setDraft((prev) => {
            if (prev.theme.backgroundUrl !== result.previewUrl) return prev;
            return {
              ...prev,
              theme: { ...prev.theme, backgroundUrl: cloudUrl },
            };
          });
          revokeBlobUrl(result.previewUrl);
        };
        preload.onload = commitUrl;
        preload.onerror = commitUrl;
        preload.src = cloudUrl;
        return cloudUrl;
      });

      uploadPromise.catch((err) => {
        const currentPending = pendingUploadsRef.current['server-bg'];
        if (currentPending?.promise !== uploadPromise) return;
        delete pendingUploadsRef.current['server-bg'];
        revokeBlobUrl(result.previewUrl);
        setDraft((prev) => {
          if (prev.theme.backgroundUrl !== result.previewUrl) return prev;
          return {
            ...prev,
            theme: { ...prev.theme, backgroundUrl: server.theme.backgroundUrl ?? null },
          };
        });
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Could not upload server background. Please try again.',
        );
      });

      pendingUploadsRef.current['server-bg'] = {
        previewUrl: result.previewUrl,
        promise: uploadPromise,
      };
      return;
    }

    if (kind === 'badge') {
      setDraft((prev) => ({
        ...prev,
        guildTag: {
          enabled: prev.guildTag?.enabled ?? true,
          tag: prev.guildTag?.tag ?? '',
          iconUrl: result.previewUrl,
        },
      }));

      const uploadPromise = uploadMediaToCloudinary(
        result.blob,
        'badge',
        result.isGif,
        fileName,
      ).then((cloudUrl) => {
        setDraft((prev) => {
          if (prev.guildTag?.iconUrl !== result.previewUrl) return prev;
          return {
            ...prev,
            guildTag: {
              enabled: prev.guildTag?.enabled ?? true,
              tag: prev.guildTag?.tag ?? '',
              iconUrl: cloudUrl,
            },
          };
        });
        revokeBlobUrl(result.previewUrl);
        return cloudUrl;
      });

      uploadPromise.catch((err) => {
        const currentPending = pendingUploadsRef.current['guild-icon'];
        if (currentPending?.promise !== uploadPromise) return;
        delete pendingUploadsRef.current['guild-icon'];
        revokeBlobUrl(result.previewUrl);
        setDraft((prev) => {
          if (prev.guildTag?.iconUrl !== result.previewUrl) return prev;
          return {
            ...prev,
            guildTag: prev.guildTag
              ? { ...prev.guildTag, iconUrl: server.guildTag?.iconUrl ?? null }
              : null,
          };
        });
        setSaveError(
          err instanceof Error
            ? err.message
            : 'Could not upload guild icon to Cloudinary. Please try again.',
        );
      });

      pendingUploadsRef.current['guild-icon'] = {
        previewUrl: result.previewUrl,
        promise: uploadPromise,
      };
      return;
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

    uploadPromise.catch((err) => {
      const currentPending = pendingUploadsRef.current[kind];
      if (currentPending?.promise !== uploadPromise) return;
      delete pendingUploadsRef.current[kind];
      revokeBlobUrl(result.previewUrl);
      setDraft((prev) => {
        if (prev[urlField] !== result.previewUrl) return prev;
        return {
          ...prev,
          [urlField]: server[urlField] ?? null,
        };
      });
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not upload image to Cloudinary. Please try again.',
      );
    });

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
    if (pendingUploadsRef.current['guild-icon']) {
      revokeBlobUrl(pendingUploadsRef.current['guild-icon'].previewUrl);
      pendingUploadsRef.current['guild-icon'].promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    if (pendingUploadsRef.current['server-bg']) {
      revokeBlobUrl(pendingUploadsRef.current['server-bg'].previewUrl);
      pendingUploadsRef.current['server-bg'].promise
        .then((oldUrl) => removeMediaFromRegistryAndCloudinary(oldUrl))
        .catch(() => {});
    }
    for (const url of uploadedEmojiUrlsRef.current) {
      removeMediaFromRegistryAndCloudinary(url).catch(() => {});
    }
    uploadedEmojiUrlsRef.current.clear();
    pendingUploadsRef.current = {};
    setDraft(server);
    setSaveError('');
  }

  async function handleSave() {
    if (saving || savingRef.current || !canEditServer) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');

    try {
      const serverSnapshot = server;
      const draftSnapshot = draftRef.current;

      let resolvedIconUrl = draftSnapshot.iconUrl;
      let resolvedBannerUrl = draftSnapshot.bannerUrl;
      let resolvedGuildIconUrl = draftSnapshot.guildTag?.iconUrl ?? null;
      let resolvedServerBgUrl = draftSnapshot.theme.backgroundUrl ?? null;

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

      const pendingGuildIcon = pendingUploadsRef.current['guild-icon'];
      if (
        pendingGuildIcon &&
        resolvedGuildIconUrl &&
        resolvedGuildIconUrl === pendingGuildIcon.previewUrl
      ) {
        resolvedGuildIconUrl = await pendingGuildIcon.promise;
      }

      const pendingServerBg = pendingUploadsRef.current['server-bg'];
      if (
        pendingServerBg &&
        resolvedServerBgUrl &&
        resolvedServerBgUrl === pendingServerBg.previewUrl
      ) {
        resolvedServerBgUrl = await pendingServerBg.promise;
      }

      if (
        resolvedIconUrl?.startsWith('blob:') ||
        resolvedBannerUrl?.startsWith('blob:') ||
        resolvedGuildIconUrl?.startsWith('blob:') ||
        resolvedServerBgUrl?.startsWith('blob:')
      ) {
        throw new Error(
          'Media upload did not complete. Please re-upload your image and try again.',
        );
      }

      let finalServer: ServerProfile = draftSnapshot;

      if (canEditOverview || canEditTheme) {
        const nextServer: ServerProfile = {
          ...draftSnapshot,
          name:
            draftSnapshot.name.trim() ||
            (isTalkyHqServer(serverSnapshot) ? 'Talky HQ' : 'My Server'),
          description: draftSnapshot.description.trim(),
          iconUrl: resolvedIconUrl,
          bannerUrl: resolvedBannerUrl,
          theme: {
            ...draftSnapshot.theme,
            backgroundUrl: resolvedServerBgUrl,
          },
          guildTag: draftSnapshot.guildTag
            ? {
                ...draftSnapshot.guildTag,
                iconUrl: resolvedGuildIconUrl,
              }
            : null,
        };

        const res = await updateServerSettings(user, nextServer);
        if (!res.ok || !res.server) {
          setSaveError(res.error || 'Could not save server settings.');
          return;
        }
        finalServer = res.server;
      }

      if (
        canEditChannels &&
        JSON.stringify(draftSnapshot.items) !== JSON.stringify(serverSnapshot.items)
      ) {
        const itemsRes = await saveServerItems(user, finalServer, draftSnapshot.items);
        if (!itemsRes.ok) {
          setSaveError(itemsRes.error || 'Could not save channels & dividers.');
          return;
        }
        if (itemsRes.items) {
          finalServer = { ...finalServer, items: itemsRes.items };
        }
      }

      if (
        canEditRoles &&
        (JSON.stringify(draftSnapshot.roles) !== JSON.stringify(serverSnapshot.roles) ||
          JSON.stringify(draftSnapshot.memberRoles) !==
            JSON.stringify(serverSnapshot.memberRoles))
      ) {
        const rolesRes = await saveServerRoles(
          user,
          finalServer,
          draftSnapshot.roles,
          draftSnapshot.memberRoles,
        );
        if (!rolesRes.ok) {
          setSaveError(rolesRes.error || 'Could not save server roles.');
          return;
        }
        finalServer = {
          ...finalServer,
          roles: rolesRes.roles ?? finalServer.roles,
          memberRoles: rolesRes.memberRoles ?? finalServer.memberRoles,
        };
      }

      if (
        canEditOnboarding &&
        JSON.stringify(draftSnapshot.onboarding) !==
          JSON.stringify(serverSnapshot.onboarding)
      ) {
        const onboardingRes = await saveServerOnboarding(
          user,
          finalServer,
          draftSnapshot.onboarding,
        );
        if (!onboardingRes.ok) {
          setSaveError(onboardingRes.error || 'Could not save onboarding setup.');
          return;
        }
        finalServer = {
          ...finalServer,
          onboarding: onboardingRes.onboarding ?? finalServer.onboarding,
        };
      }

      if (
        canEditEmojis &&
        JSON.stringify(draftSnapshot.customEmojis || []) !==
          JSON.stringify(serverSnapshot.customEmojis || [])
      ) {
        const emojisRes = await saveServerCustomEmojis(
          user,
          finalServer,
          draftSnapshot.customEmojis || [],
        );
        if (!emojisRes.ok) {
          setSaveError(emojisRes.error || 'Could not save server emojis.');
          return;
        }
        finalServer = {
          ...finalServer,
          customEmojis: emojisRes.customEmojis ?? finalServer.customEmojis,
        };
      }

      if (
        canEditAutoMod &&
        JSON.stringify(draftSnapshot.autoMod) !==
          JSON.stringify(serverSnapshot.autoMod)
      ) {
        const autoModRes = await saveServerAutoMod(
          user,
          finalServer,
          draftSnapshot.autoMod,
        );
        if (!autoModRes.ok) {
          setSaveError(autoModRes.error || 'Could not save AutoMod configuration.');
          return;
        }
        finalServer = {
          ...finalServer,
          autoMod: autoModRes.autoMod ?? finalServer.autoMod,
        };
      }

      uploadedEmojiUrlsRef.current.clear();
      pendingUploadsRef.current = {};
      hasUnsavedChangesRef.current = false;
      setDraft(finalServer);
      onServerUpdated(finalServer);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not save server settings.';
      setSaveError(msg);
    } finally {
      savingRef.current = false;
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

  const draftBoostPerks = getServerBoostPerks(draft);
  const draftBoostCount = getServerBoostCount(draft);

  const serverTabLabel: Record<ServerSettingsTab, string> = {
    overview: 'Overview',
    lobby: 'Lobby',
    boosts: 'Server Boosts',
    'guild-tag': 'Guild Tag',
    'name-style': 'Server Name',
    theme: 'Appearance & Theme',
    channels: 'Channels & Dividers',
    emojis: 'Server Emojis',
    roles: 'Roles',
    bots: 'Bots',
    onboarding: 'Onboarding',
    automod: 'AutoMod',
  };

  function selectServerTab(tab: ServerSettingsTab) {
    setActiveTab(tab);
    setMobileShowNav(false);
  }

  return (
    <div className="h-dvh w-full overflow-hidden flex flex-col md:flex-row discord-glass-backdrop select-none">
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
      <input
        ref={guildIconInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('badge', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={serverBgInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handleFilePicked('server-bg', e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      {/* Left Navigation Sidebar (Full-screen menu on mobile when mobileShowNav === true) */}
      <aside
        className={`${
          mobileShowNav ? 'flex flex-1 min-h-0' : 'hidden md:flex'
        } md:flex-none md:w-[232px] lg:w-[260px] shrink-0 h-full discord-glass-sidebar flex-col md:flex-row md:justify-end overflow-y-auto overflow-x-hidden`}
      >
        <div className="md:hidden min-h-13 shrink-0 px-4 pt-[env(safe-area-inset-top)] flex items-center justify-between discord-glass-header sticky top-0 z-10">
          <span
            className="text-base font-bold text-white truncate"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {draft.name || 'Server Settings'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Server Settings"
            className="w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="w-full md:max-w-[208px] py-5 md:py-12 px-4 md:px-3 space-y-4 md:space-y-0.5">
          {/* Mobile Server Summary Card */}
          <div className="md:hidden rounded-2xl border border-white/[0.09] bg-white/[0.03] p-3.5 flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-black/50 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
              {draft.iconUrl ? (
                <img
                  src={draft.iconUrl}
                  alt={draft.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-sm font-bold text-white/90">
                  {draft.name
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('') || 'S'}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {draft.name || 'My Server'}
              </p>
              <p className="text-xs text-white/50 truncate">
                {draft.isPrivate ? 'Private Server' : 'Public Server'} · {members.length} {members.length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>

          {(canEditOverview || canEditTheme) && (
            <div className="space-y-1.5 md:space-y-0.5">
              <p className="px-1 md:px-2.5 pb-1 md:pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45 truncate">
                {draft.name || 'Server Settings'}
              </p>
              <div className="rounded-2xl md:rounded-none border border-white/[0.08] md:border-0 bg-white/[0.025] md:bg-transparent divide-y divide-white/[0.06] md:divide-y-0 overflow-hidden md:overflow-visible md:space-y-0.5">
                {canEditOverview && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('overview')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'overview'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>Overview</span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditTheme && (
                  <>
                    <button
                      type="button"
                      onClick={() => selectServerTab('guild-tag')}
                      className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                        activeTab === 'guild-tag'
                          ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>Guild Tag</span>
                        {draft.guildTag?.enabled && draft.guildTag.tag && (
                          <span className="px-1.5 py-[1px] rounded bg-white/[0.12] border border-white/15 text-[10px] font-bold uppercase text-white/85">
                            {draft.guildTag.tag}
                          </span>
                        )}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectServerTab('name-style')}
                      className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                        activeTab === 'name-style'
                          ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Server Name</span>
                      <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectServerTab('theme')}
                      className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                        activeTab === 'theme'
                          ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span>Appearance &amp; Theme</span>
                      <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectServerTab('lobby')}
                      className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                        activeTab === 'lobby'
                          ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>Lobby</span>
                        {draft.lobby?.enabled && (
                          <span className="px-1.5 py-[1px] rounded bg-emerald-400/15 border border-emerald-400/30 text-[10px] font-bold uppercase text-emerald-300">
                            On
                          </span>
                        )}
                      </span>
                      <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {(canEditChannels || canEditRoles || canEditEmojis || canEditServer) && (
            <div className={canEditOverview || canEditTheme ? 'md:border-t md:border-white/[0.08] md:pt-3 md:mt-3 space-y-1.5 md:space-y-0.5' : 'space-y-1.5 md:space-y-0.5'}>
              <p className="px-1 md:px-2.5 pb-1 md:pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
                Channels &amp; Boosts
              </p>
              <div className="rounded-2xl md:rounded-none border border-white/[0.08] md:border-0 bg-white/[0.025] md:bg-transparent divide-y divide-white/[0.06] md:divide-y-0 overflow-hidden md:overflow-visible md:space-y-0.5">
                {canEditChannels && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('channels')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'channels'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>Channels &amp; Dividers</span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditServer && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('boosts')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'boosts'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>Server Boosts</span>
                      <span className="text-[11px] font-mono text-white/55 tabular-nums">
                        {draftBoostCount}/{MAX_SERVER_BOOSTS}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditEmojis && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('emojis')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'emojis'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>Emojis</span>
                      <span className="text-[11px] font-mono text-white/45 tabular-nums">
                        {(draft.customEmojis || []).length}/{draftBoostPerks.emojiLimit}
                      </span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditRoles && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('roles')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'roles'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>Roles</span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
              </div>
            </div>
          )}

          {(canEditOnboarding || canEditAutoMod || canEditBots) && (
            <div className={(canEditOverview || canEditChannels || canEditRoles || owner) ? 'md:border-t md:border-white/[0.08] md:pt-3 md:mt-3 space-y-1.5 md:space-y-0.5 pb-8 md:pb-0' : 'space-y-1.5 md:space-y-0.5 pb-8 md:pb-0'}>
              <p className="px-1 md:px-2.5 pb-1 md:pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/45">
                Community &amp; Moderation
              </p>
              <div className="rounded-2xl md:rounded-none border border-white/[0.08] md:border-0 bg-white/[0.025] md:bg-transparent divide-y divide-white/[0.06] md:divide-y-0 overflow-hidden md:overflow-visible md:space-y-0.5">
                {canEditBots && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('bots')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'bots'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>Bots</span>
                      {serverBots.length > 0 && (
                        <span className="text-[11px] font-mono text-white/50 tabular-nums">
                          {serverBots.length}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditOnboarding && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('onboarding')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'onboarding'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>Onboarding</span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
                {canEditAutoMod && (
                  <button
                    type="button"
                    onClick={() => selectServerTab('automod')}
                    className={`w-full text-left min-h-[48px] md:min-h-0 px-3.5 py-2.5 md:px-2.5 md:py-1.5 rounded-none md:rounded-[6px] text-[15px] md:text-[14px] flex items-center justify-between transition-colors cursor-pointer ${
                      activeTab === 'automod'
                        ? 'font-semibold text-white bg-white/[0.11] md:bg-white/[0.13] md:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                        : 'font-medium text-white/75 md:text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span>AutoMod</span>
                    <ChevronRight className="w-4 h-4 text-white/35 md:hidden" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Pane */}
      <main
        className={`${
          mobileShowNav ? 'hidden md:block' : 'flex-1 min-h-0 flex flex-col md:block'
        } md:flex-1 h-full overflow-y-auto overflow-x-hidden discord-glass-chat relative`}
      >
        {/* Mobile Active Section Top Bar */}
        <div className="md:hidden sticky top-0 z-20 min-h-13 px-3 pt-[env(safe-area-inset-top)] discord-glass-header flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileShowNav(true)}
            className="h-10 px-2 -ml-1 rounded-xl flex items-center gap-1 text-sm font-semibold text-white/85 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
            <span>Settings</span>
          </button>
          <span className="text-sm font-bold text-white truncate">
            {serverTabLabel[activeTab]}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Server Settings"
            className="w-10 h-10 -mr-1.5 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className={`mx-auto flex items-start justify-between px-4 sm:px-10 py-6 md:py-10 pb-32 gap-8 ${
            activeTab === 'lobby'
              ? 'max-w-[1280px]'
              : activeTab === 'theme' ||
                  activeTab === 'roles' ||
                  activeTab === 'onboarding' ||
                  activeTab === 'automod'
                ? 'max-w-[1140px]'
                : 'max-w-[920px]'
          }`}
        >
          <div
            className={`flex-1 min-w-0 ${
              activeTab === 'lobby'
                ? 'max-w-[1180px]'
                : activeTab === 'theme' ||
                    activeTab === 'roles' ||
                    activeTab === 'onboarding' ||
                    activeTab === 'automod'
                  ? 'max-w-[1000px]'
                  : 'max-w-[780px]'
            }`}
          >
            {!canEditServer || !allowedTabs.includes(activeTab) ? (
              <div className="mac-glass rounded-xl p-6 text-sm text-white/75">
                {!canEditServer
                  ? 'You do not have permission to modify server settings.'
                  : 'You do not have permission to modify this section of server settings.'}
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
                        <span className="text-2xl font-bold text-white/90 tracking-tight select-none">
                          {draft.name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((w) => w[0]?.toUpperCase() || '')
                            .join('') || 'S'}
                        </span>
                      )}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-[10px] font-bold uppercase tracking-wider text-white">
                        <Camera className="w-4 h-4 mb-0.5" />
                        <span>Change</span>
                      </div>
                    </button>

                    <div className="flex flex-col items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => iconInputRef.current?.click()}
                        className="mac-glass-button glass-sheen-layer h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap w-full sm:w-auto"
                      >
                        Upload Icon
                      </button>
                      <button
                        type="button"
                        onClick={() => setServerImageSearchKind('server-icon')}
                        className="h-10 sm:h-8 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white/85 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-300" />
                        <span>Search Google</span>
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
                          className="h-9 sm:h-7 px-3 rounded-lg text-xs font-medium text-white/55 hover:text-white transition-colors cursor-pointer"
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
                        className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors"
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
                          className="w-full p-3 pb-7 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 transition-colors resize-none"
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
                        className="mac-glass-button glass-sheen-layer h-10 sm:h-9 px-4 rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                      >
                        Upload Banner
                      </button>
                      <button
                        type="button"
                        onClick={() => setServerImageSearchKind('banner')}
                        className="h-10 sm:h-9 px-3.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-300" />
                        <span>Search Google</span>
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
                          className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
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
                      className="group relative w-full max-w-[240px] h-[135px] rounded-xl overflow-hidden mac-glass-subtle text-left cursor-pointer"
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
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0c0c0c] via-[#0c0c0c]/45 to-transparent" />
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
                        <Camera className="w-3.5 h-3.5" />
                        <span>Change Banner</span>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Server Visibility */}
                {!isTalkyHqServer(server) && (
                  <div className="border-t border-white/10 pt-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-white/75">
                        Server Visibility
                      </p>
                      <p className="text-xs text-white/50 mt-0.5">
                        {draft.isPrivate
                          ? 'Private — hidden from the Global Server List.'
                          : 'Public — anyone can discover and join from the Global Server List.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 discord-glass-input p-1 rounded-lg w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, isPrivate: false }))}
                        className={`flex-1 sm:flex-initial h-9 sm:h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          !draft.isPrivate
                            ? 'bg-white/[0.18] text-white border border-white/25'
                            : 'text-white/55 hover:text-white'
                        }`}
                      >
                        Public
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, isPrivate: true }))}
                        className={`flex-1 sm:flex-initial h-9 sm:h-7 px-3 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                          draft.isPrivate
                            ? 'bg-white/[0.18] text-white border border-white/25'
                            : 'text-white/55 hover:text-white'
                        }`}
                      >
                        Private
                      </button>
                    </div>
                  </div>
                )}

                {/* Danger Zone for server owners */}
                {Boolean(server.id) && isServerOwner(user, server) && (
                  <div className="border-t border-white/10 pt-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-rose-300/90">
                        Delete Server
                      </p>
                      <p className="text-xs text-white/50 mt-0.5">
                        Permanently removes this server and all of its messages.
                      </p>
                    </div>
                    {confirmDelete ? (
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="h-10 sm:h-8 px-3 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={async () => {
                            if (deleting) return;
                            setDeleting(true);
                            const res = await deletePersonalServer(user, server);
                            setDeleting(false);
                            if (!res.ok) {
                              setSaveError(res.error || 'Could not delete server.');
                              setConfirmDelete(false);
                              return;
                            }
                            onServerDeleted?.(server.id);
                          }}
                          className="flex-1 sm:flex-initial h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold text-white bg-rose-600/85 hover:bg-rose-500 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {deleting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="h-10 sm:h-9 px-4 rounded-lg text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 transition-colors cursor-pointer"
                      >
                        Delete Server
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : activeTab === 'guild-tag' ? (
              (() => {
                const currentGuildTag: ServerGuildTag = draft.guildTag ?? {
                  ...DEFAULT_SERVER_GUILD_TAG,
                };
                const setGuildTagDraft = (patch: Partial<ServerGuildTag>) => {
                  setDraft((prev) => {
                    const base: ServerGuildTag = prev.guildTag ?? {
                      ...DEFAULT_SERVER_GUILD_TAG,
                    };
                    return {
                      ...prev,
                      guildTag: {
                        ...base,
                        ...patch,
                      },
                    };
                  });
                };
                const filteredPresets =
                  guildIconFilter === 'all'
                    ? DISCORD_GUILD_ICON_PRESETS
                    : DISCORD_GUILD_ICON_PRESETS.filter((p) => p.category === guildIconFilter);
                const previewTagText =
                  currentGuildTag.tag.trim() ||
                  sanitizeGuildTagText(draft.name || 'TAG').toUpperCase() ||
                  'TAG';

                return (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h1
                          className="text-[18px] font-bold uppercase tracking-wide text-white"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          Server Guild Tag
                        </h1>
                        <p className="text-xs text-white/50 mt-0.5">
                          Let members rep a 5-character tag and crest icon next to their name across Talky.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setGuildTagDraft({
                            enabled: !currentGuildTag.enabled,
                          })
                        }
                        className={`h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          currentGuildTag.enabled
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                            : 'bg-white/[0.06] border-white/15 text-white/65 hover:text-white'
                        }`}
                      >
                        {currentGuildTag.enabled ? 'Enabled' : 'Disabled'}
                      </button>
                    </div>

                    {/* Live Chat & Profile Tag Preview */}
                    <div className="rounded-xl mac-glass-subtle border border-white/10 p-4 space-y-2.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                        Live Preview
                      </p>
                      <div className="flex items-center gap-2.5 flex-wrap rounded-lg bg-black/45 border border-white/10 px-3.5 py-3">
                        <div className="w-8 h-8 rounded-full bg-white/10 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                          <img
                            src={user.avatarUrl || '/logo.png?v=5'}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-sm font-semibold text-white">
                          {user.displayName || user.username}
                        </span>
                        <GuildTagInline
                          guildTag={{
                            serverId: draft.id,
                            serverName: draft.name.trim() || 'Server',
                            tag: previewTagText,
                            iconUrl: currentGuildTag.iconUrl,
                          }}
                        />
                        <span className="text-[11px] text-white/40 ml-1">
                          {currentGuildTag.enabled && currentGuildTag.tag.trim()
                            ? 'Active — members can equip this in Profile Settings'
                            : 'Enable and enter a tag to let members equip it'}
                        </span>
                      </div>
                    </div>

                    {/* Tag Text (Max 5 Characters) + Custom Upload */}
                    <div className="rounded-xl mac-glass-subtle border border-white/10 p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-[220px_1fr] gap-4 items-start">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label
                              htmlFor="server-guild-tag-text"
                              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                            >
                              Tag Text
                            </label>
                            <span className="text-[11px] text-white/45 tabular-nums">
                              {currentGuildTag.tag.length}/{MAX_GUILD_TAG_LENGTH}
                            </span>
                          </div>
                          <input
                            id="server-guild-tag-text"
                            type="text"
                            maxLength={MAX_GUILD_TAG_LENGTH}
                            value={currentGuildTag.tag}
                            onChange={(e) => {
                              const nextText = sanitizeGuildTagText(e.target.value);
                              setGuildTagDraft({
                                tag: nextText,
                                enabled:
                                  nextText.length > 0 && !currentGuildTag.tag
                                    ? true
                                    : currentGuildTag.enabled,
                              });
                            }}
                            placeholder="TALKY"
                            className="w-full h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm font-bold uppercase tracking-wider text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 transition-colors"
                          />
                          <p className="text-[11px] text-white/45">
                            Up to {MAX_GUILD_TAG_LENGTH} characters (no spaces).
                          </p>
                        </div>

                        <div className="space-y-2">
                          <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
                            Selected Guild Icon
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <div className="w-11 h-11 rounded-xl bg-black/45 border border-white/15 flex items-center justify-center overflow-hidden shrink-0">
                              {currentGuildTag.iconUrl ? (
                                <img
                                  src={currentGuildTag.iconUrl}
                                  alt="Guild icon"
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 object-contain"
                                />
                              ) : (
                                <span className="text-[10px] text-white/35">None</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => guildIconInputRef.current?.click()}
                              className="mac-glass-button glass-sheen-layer h-10 sm:h-9 px-3.5 rounded-lg text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                            >
                              Upload Custom Icon
                            </button>
                            <button
                              type="button"
                              onClick={() => setServerImageSearchKind('badge')}
                              className="h-10 sm:h-9 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Globe className="w-3.5 h-3.5 text-sky-300" />
                              <span>Search Google</span>
                            </button>
                            {currentGuildTag.iconUrl && (
                              <button
                                type="button"
                                onClick={() => setGuildTagDraft({ iconUrl: null })}
                                className="h-10 sm:h-9 px-3 rounded-lg text-xs font-medium text-white/65 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                              >
                                Clear Icon
                              </button>
                            )}
                          </div>
                          <div className="pt-1">
                            <label
                              htmlFor="server-guild-icon-url"
                              className="block text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1"
                            >
                              Or Paste Discord / Image URL
                            </label>
                            <input
                              id="server-guild-icon-url"
                              type="url"
                              value={currentGuildTag.iconUrl ?? ''}
                              onChange={(e) =>
                                setGuildTagDraft({
                                  iconUrl: e.target.value.trim() || null,
                                })
                              }
                              placeholder="https://cdn.discordapp.com/..."
                              className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-white/45 transition-colors"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Online Discord Guild Icons Picker */}
                    <div className="rounded-xl mac-glass-subtle border border-white/10 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div>
                          <h2 className="text-xs font-bold uppercase tracking-wider text-white/80">
                            Online Discord Guild Icons
                          </h2>
                          <p className="text-[11px] text-white/45 mt-0.5">
                            Pick any official Discord guild crest or badge icon from online sources.
                          </p>
                        </div>
                        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 sm:p-0.5 rounded-lg bg-black/40 border border-white/10 w-full sm:w-fit">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'discord-guilds', label: 'Guild Crests' },
                              { id: 'discord-badges', label: 'Badges' },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setGuildIconFilter(tab.id)}
                              className={`min-h-[34px] sm:min-h-0 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                                guildIconFilter === tab.id
                                  ? 'bg-white text-black'
                                  : 'text-white/60 hover:text-white'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2 max-h-[260px] overflow-y-auto pr-1">
                        {filteredPresets.map((preset) => {
                          const selected = currentGuildTag.iconUrl === preset.url;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              title={preset.label}
                              aria-label={preset.label}
                              onClick={() => setGuildTagDraft({ iconUrl: preset.url })}
                              className={`aspect-square rounded-lg border flex items-center justify-center p-2 transition-all cursor-pointer ${
                                selected
                                  ? 'bg-white/[0.18] border-white ring-1 ring-white/60 scale-[1.04]'
                                  : 'bg-black/35 border-white/10 hover:bg-white/[0.08] hover:border-white/30'
                              }`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                className="w-6 h-6 object-contain pointer-events-none select-none"
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()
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
                    className="h-9 sm:h-8 px-3 rounded-lg text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
                  >
                    Reset Style
                  </button>
                </div>

                {/* Minimalistic Live Header Preview */}
                <div className="rounded-xl mac-glass-subtle overflow-hidden">
                  <div className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-white/[0.08] border border-white/12 overflow-hidden flex items-center justify-center shrink-0">
                        {draft.iconUrl ? (
                          <img
                            src={draft.iconUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-xs font-bold text-white/90 tracking-tight select-none">
                            {draft.name
                              .trim()
                              .split(/\s+/)
                              .slice(0, 2)
                              .map((w) => w[0]?.toUpperCase() || '')
                              .join('') || 'S'}
                          </span>
                        )}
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
                      className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/40 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Presets
                    </span>
                    <div className="flex flex-wrap gap-2 sm:gap-1.5">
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
                          className="min-h-[38px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg bg-black/35 border border-white/12 hover:border-white/35 text-xs font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Minimalistic Font Grid */}
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                    Font ({SERVER_FONTS.length} Fonts)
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
                          className={`min-h-[44px] sm:min-h-0 px-3 py-2.5 rounded-lg border text-sm text-center truncate transition-colors cursor-pointer ${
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

                  {/* Letter Spacing, Case & Italic */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <CustomSlider
                      label="Letter Spacing"
                      min={-2}
                      max={8}
                      step={0.5}
                      unit="px"
                      value={draft.nameStyle.letterSpacing ?? 0}
                      onChange={(val) =>
                        setDraft((prev) => ({
                          ...prev,
                          nameStyle: {
                            ...prev.nameStyle,
                            letterSpacing: val,
                          },
                        }))
                      }
                    />

                    <div className="space-y-1">
                      <span className="block text-[11px] text-white/55">Text Case</span>
                      <select
                        value={draft.nameStyle.textTransform || 'none'}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: {
                              ...prev.nameStyle,
                              textTransform: e.target.value as ServerProfile['nameStyle']['textTransform'],
                            },
                          }))
                        }
                        className="w-full h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white cursor-pointer"
                      >
                        <option value="none" className="bg-[#111111]">Normal</option>
                        <option value="uppercase" className="bg-[#111111]">UPPERCASE</option>
                        <option value="lowercase" className="bg-[#111111]">lowercase</option>
                        <option value="capitalize" className="bg-[#111111]">Capitalize</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <span className="block text-[11px] text-white/55">Slant</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: {
                              ...prev.nameStyle,
                              italic: !prev.nameStyle.italic,
                            },
                          }))
                        }
                        className={`w-full h-11 sm:h-9 rounded-lg border text-xs font-serif italic cursor-pointer transition-colors ${
                          draft.nameStyle.italic
                            ? 'bg-white/[0.12] border-white/45 text-white'
                            : 'bg-black/30 border-white/15 text-white/60 hover:text-white'
                        }`}
                      >
                        {draft.nameStyle.italic ? 'Italic: On' : 'Italic: Off'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Fill & Glow Two-Column Minimal Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                  <div className="rounded-xl mac-glass-subtle p-4 space-y-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                        Color Fill
                      </span>
                      <div className="flex items-center gap-1 discord-glass-input p-0.5 rounded-lg">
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
                                ? 'bg-white/[0.18] text-white border border-white/25'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {modeOpt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <CustomColorPicker
                        label={draft.nameStyle.fillMode === 'gradient' ? 'Start' : 'Color'}
                        value={draft.nameStyle.colorStart}
                        onChange={(hex) =>
                          setDraft((prev) => ({
                            ...prev,
                            nameStyle: { ...prev.nameStyle, colorStart: hex },
                          }))
                        }
                      />

                      {draft.nameStyle.fillMode === 'gradient' && (
                        <>
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-white/65">Mid</span>
                              {draft.nameStyle.colorMid && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      nameStyle: { ...prev.nameStyle, colorMid: '' },
                                    }))
                                  }
                                  className="text-[10px] text-white/45 hover:text-white cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                            <CustomColorPicker
                              ariaLabel="Mid gradient color"
                              value={draft.nameStyle.colorMid || draft.nameStyle.colorStart}
                              onChange={(hex) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  nameStyle: { ...prev.nameStyle, colorMid: hex },
                                }))
                              }
                            />
                          </div>

                          <CustomColorPicker
                            label="End"
                            align="right"
                            value={draft.nameStyle.colorEnd}
                            onChange={(hex) =>
                              setDraft((prev) => ({
                                ...prev,
                                nameStyle: { ...prev.nameStyle, colorEnd: hex },
                              }))
                            }
                          />
                        </>
                      )}
                    </div>

                    {draft.nameStyle.fillMode === 'gradient' && (
                      <div className="space-y-2.5 pt-1">
                        <CustomSlider
                          label="Angle"
                          min={0}
                          max={360}
                          unit="°"
                          value={draft.nameStyle.gradientAngle}
                          onChange={(val) =>
                            setDraft((prev) => ({
                              ...prev,
                              nameStyle: { ...prev.nameStyle, gradientAngle: val },
                            }))
                          }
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
                                ? 'bg-white/[0.18] text-white border border-white/25'
                                : 'bg-white/10 text-white/55'
                            }`}
                          >
                            {draft.nameStyle.animated ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl mac-glass-subtle p-4 space-y-3.5">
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
                            ? 'bg-white/[0.18] text-white border border-white/25'
                            : 'bg-white/10 text-white/55'
                        }`}
                      >
                        {draft.nameStyle.glowEnabled ? 'On' : 'Off'}
                      </button>
                    </div>

                    <CustomColorPicker
                      label="Glow Color"
                      align="right"
                      value={draft.nameStyle.glowColor}
                      onChange={(hex) =>
                        setDraft((prev) => ({
                          ...prev,
                          nameStyle: { ...prev.nameStyle, glowColor: hex },
                        }))
                      }
                    />

                    <CustomSlider
                      label="Intensity"
                      min={0}
                      max={32}
                      unit="px"
                      value={draft.nameStyle.glowIntensity}
                      onChange={(val) =>
                        setDraft((prev) => ({
                          ...prev,
                          nameStyle: {
                            ...prev.nameStyle,
                            glowEnabled: true,
                            glowIntensity: val,
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              </div>
            ) : activeTab === 'theme' ? (
              /* Clean, Organized Server Appearance & Theme with Right Live Preview */
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h1
                      className="text-[18px] font-bold uppercase tracking-wide text-white"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      Appearance & Theme
                    </h1>
                    <p className="text-xs text-white/50 mt-0.5">
                      Colors, backdrop effect, channel rows, and banner framing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        theme: { ...DEFAULT_SERVER_THEME },
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-8 items-start">
                  {/* Left Column: Organized Controls */}
                  <div className="space-y-6 min-w-0">
                    {/* Theme Presets (including Christmas presets) */}
                    <div className="border-t border-white/10 pt-5 space-y-3">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Theme Presets
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {SERVER_THEME_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  ...preset.theme,
                                },
                                nameStyle: preset.nameStyle
                                  ? {
                                      ...prev.nameStyle,
                                      ...preset.nameStyle,
                                    }
                                  : prev.nameStyle,
                              }))
                            }
                            className="p-2.5 rounded-xl bg-black/35 border border-white/12 hover:border-white/35 text-left transition-colors cursor-pointer space-y-1"
                          >
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor:
                                    preset.theme.accentColor || '#ffffff',
                                }}
                              />
                              <span className="text-xs font-semibold text-white truncate">
                                {preset.name}
                              </span>
                            </div>
                            <p className="text-[11px] text-white/50 line-clamp-2 leading-snug">
                              {preset.description}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Colors & Glass Opacity */}
                    <div className="border-t border-white/10 pt-5 space-y-4">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Colors & Opacity
                      </span>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <CustomColorPicker
                          label="Accent"
                          value={draft.theme.accentColor}
                          onChange={(hex) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, accentColor: hex },
                            }))
                          }
                        />
                        <CustomColorPicker
                          label="Sidebar"
                          value={draft.theme.sidebarColor}
                          onChange={(hex) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, sidebarColor: hex },
                            }))
                          }
                        />
                        <CustomColorPicker
                          label="Chat"
                          value={draft.theme.chatColor}
                          onChange={(hex) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, chatColor: hex },
                            }))
                          }
                        />
                        <CustomColorPicker
                          label="Members"
                          align="right"
                          value={draft.theme.memberListColor}
                          onChange={(hex) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, memberListColor: hex },
                            }))
                          }
                        />
                      </div>

                      <div className="max-w-md pt-1">
                        <CustomSlider
                          label="Surface Opacity"
                          min={45}
                          max={98}
                          value={Math.round(draft.theme.surfaceOpacity * 100)}
                          displayValue={`${Math.round(draft.theme.surfaceOpacity * 100)}%`}
                          onChange={(val) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, surfaceOpacity: val / 100 },
                            }))
                          }
                        />
                      </div>
                    </div>

                    {/* Server Custom Background Image / GIF */}
                    <div className="border-t border-white/10 pt-5 space-y-3.5">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Server Background
                      </span>

                      <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-16 h-10 rounded-md border border-white/12 bg-black/55 overflow-hidden shrink-0"
                              style={
                                draft.theme.backgroundUrl
                                  ? {
                                      backgroundImage: `url("${draft.theme.backgroundUrl}")`,
                                      backgroundSize: 'cover',
                                      backgroundPosition: 'center',
                                    }
                                  : undefined
                              }
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white">
                                Chat Wallpaper
                              </p>
                              <p className="text-[11px] text-white/45 truncate">
                                Displayed behind chat messages across this server
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => serverBgInputRef.current?.click()}
                              className="h-10 sm:h-8 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white cursor-pointer"
                            >
                              Upload
                            </button>
                            <button
                              type="button"
                              onClick={() => setServerImageSearchKind('server-bg')}
                              className="h-10 sm:h-8 px-3.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Globe className="w-3.5 h-3.5 text-white/65" />
                              <span>Search</span>
                            </button>
                            {draft.theme.backgroundUrl && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) => ({
                                    ...prev,
                                    theme: { ...prev.theme, backgroundUrl: null },
                                  }))
                                }
                                className="h-10 sm:h-8 px-3 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="server-bg-url"
                            className="block text-[11px] text-white/55"
                          >
                            Or paste image / GIF URL
                          </label>
                          <input
                            id="server-bg-url"
                            type="url"
                            value={draft.theme.backgroundUrl ?? ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  backgroundUrl: e.target.value.trim() || null,
                                },
                              }))
                            }
                            placeholder="https://..."
                            className="w-full h-11 sm:h-9 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                          />
                        </div>

                        {draft.theme.backgroundUrl && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                            <CustomSlider
                              label="Background Opacity"
                              min={8}
                              max={85}
                              unit="%"
                              value={Math.round((draft.theme.backgroundOpacity ?? 0.34) * 100)}
                              onChange={(val) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  theme: {
                                    ...prev.theme,
                                    backgroundOpacity: Number((val / 100).toFixed(2)),
                                  },
                                }))
                              }
                            />
                            <CustomSlider
                              label="Background Blur"
                              min={0}
                              max={24}
                              unit="px"
                              value={draft.theme.backgroundBlur ?? 0}
                              onChange={(val) =>
                                setDraft((prev) => ({
                                  ...prev,
                                  theme: { ...prev.theme, backgroundBlur: val },
                                }))
                              }
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Background Effect with Visual Previews */}
                    <div className="border-t border-white/10 pt-5 space-y-4">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Background Effect
                      </span>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {(
                          [
                            { id: 'none', label: 'None' },
                            { id: 'snowflakes', label: 'Snowflakes' },
                            { id: 'aurora', label: 'Aurora' },
                            { id: 'spotlight', label: 'Spotlight' },
                            { id: 'grid', label: 'Grid' },
                            { id: 'stars', label: 'Stars' },
                            { id: 'scanlines', label: 'Scanlines' },
                          ] as Array<{ id: ServerBackgroundEffect; label: string }>
                        ).map((eff) => {
                          const active = draft.theme.backgroundEffect === eff.id;
                          return (
                            <button
                              key={eff.id}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  theme: { ...prev.theme, backgroundEffect: eff.id },
                                }))
                              }
                              className={`group rounded-lg border overflow-hidden text-left cursor-pointer transition-colors ${
                                active
                                  ? 'border-white/55 bg-white/[0.08]'
                                  : 'border-white/12 bg-black/35 hover:border-white/30'
                              }`}
                            >
                              <div
                                className="h-11 w-full relative overflow-hidden border-b border-white/10"
                                style={{ backgroundColor: draft.theme.chatColor }}
                              >
                                {eff.id === 'snowflakes' && (
                                  <div
                                    className="absolute inset-0 server-bg-snowflakes"
                                    style={{ opacity: 0.9 }}
                                  />
                                )}
                                {eff.id === 'aurora' && (
                                  <div
                                    className="absolute inset-0"
                                    style={{
                                      opacity: 0.75,
                                      background: `radial-gradient(circle at 22% 24%, ${draft.theme.backgroundEffectColor}, transparent 65%), radial-gradient(circle at 80% 85%, ${draft.theme.accentColor}, transparent 65%)`,
                                    }}
                                  />
                                )}
                                {eff.id === 'spotlight' && (
                                  <div
                                    className="absolute inset-0"
                                    style={{
                                      opacity: 0.8,
                                      background: `radial-gradient(circle at 50% 0%, ${draft.theme.backgroundEffectColor}, transparent 75%)`,
                                    }}
                                  />
                                )}
                                {eff.id === 'grid' && (
                                  <div
                                    className="absolute inset-0 server-bg-grid"
                                    style={{ opacity: 0.65 }}
                                  />
                                )}
                                {eff.id === 'stars' && (
                                  <div
                                    className="absolute inset-0 server-bg-stars"
                                    style={{ opacity: 0.85 }}
                                  />
                                )}
                                {eff.id === 'scanlines' && (
                                  <div
                                    className="absolute inset-0 server-bg-scanlines"
                                    style={{ opacity: 0.75 }}
                                  />
                                )}
                              </div>
                              <div className="px-2 py-1.5 text-[11px] font-medium text-center truncate text-white/80 group-hover:text-white">
                                {eff.label}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {draft.theme.backgroundEffect !== 'none' && (
                        <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4 items-end pt-1 max-w-lg">
                          <CustomColorPicker
                            label="Effect Color"
                            value={draft.theme.backgroundEffectColor}
                            onChange={(hex) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  backgroundEffectColor: hex,
                                },
                              }))
                            }
                          />

                          <CustomSlider
                            label="Effect Strength"
                            min={5}
                            max={60}
                            value={Math.round(draft.theme.backgroundPatternOpacity * 100)}
                            displayValue={`${Math.round(draft.theme.backgroundPatternOpacity * 100)}%`}
                            onChange={(val) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  backgroundPatternOpacity: val / 100,
                                },
                              }))
                            }
                          />
                        </div>
                      )}
                    </div>

                    {/* Layout & Banner */}
                    <div className="border-t border-white/10 pt-5 space-y-4">
                      <span className="block text-[11px] font-bold uppercase tracking-wider text-white/65">
                        Layout & Banner
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                          <label
                            htmlFor="theme-channel-row"
                            className="block text-xs text-white/65"
                          >
                            Channel Row Style
                          </label>
                          <select
                            id="theme-channel-row"
                            value={draft.theme.channelRowStyle}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  channelRowStyle: e.target.value as ChannelRowStyle,
                                },
                              }))
                            }
                            className="w-full h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white cursor-pointer"
                          >
                            <option value="classic" className="bg-[#111111]">Classic</option>
                            <option value="pill" className="bg-[#111111]">Pill</option>
                            <option value="glass" className="bg-[#111111]">Glass</option>
                            <option value="left-accent" className="bg-[#111111]">Left Accent</option>
                            <option value="minimal" className="bg-[#111111]">Minimal</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="theme-rail-style"
                            className="block text-xs text-white/65"
                          >
                            Server Icon Shape
                          </label>
                          <select
                            id="theme-rail-style"
                            value={draft.theme.railStyle}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  railStyle: e.target.value as ServerRailStyle,
                                },
                              }))
                            }
                            className="w-full h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white cursor-pointer"
                          >
                            <option value="default" className="bg-[#111111]">Default</option>
                            <option value="ring" className="bg-[#111111]">Accent Ring</option>
                            <option value="glow" className="bg-[#111111]">Accent Glow</option>
                            <option value="square" className="bg-[#111111]">Square</option>
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="theme-banner-height"
                            className="block text-xs text-white/65"
                          >
                            Banner Height
                          </label>
                          <select
                            id="theme-banner-height"
                            value={draft.theme.bannerHeight}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  bannerHeight: e.target.value as BannerHeightPreset,
                                },
                              }))
                            }
                            className="w-full h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white cursor-pointer"
                          >
                            <option value="compact" className="bg-[#111111]">Compact</option>
                            <option value="standard" className="bg-[#111111]">Standard</option>
                            <option value="tall" className="bg-[#111111]">Tall</option>
                          </select>
                        </div>
                      </div>

                      <div className="max-w-md pt-1">
                        <CustomSlider
                          label="Banner Blur"
                          min={0}
                          max={16}
                          unit="px"
                          value={draft.theme.bannerBlur}
                          onChange={(val) =>
                            setDraft((prev) => ({
                              ...prev,
                              theme: { ...prev.theme, bannerBlur: val },
                            }))
                          }
                        />
                      </div>

                      <div className="divide-y divide-white/[0.07] max-w-md pt-1">
                        <div className="flex items-center justify-between py-3 sm:py-2.5">
                          <span className="text-sm sm:text-xs text-white/80">Compact Channel List</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  compactMode: !prev.theme.compactMode,
                                },
                              }))
                            }
                            className={`min-h-[36px] sm:min-h-0 px-3.5 py-1.5 sm:px-3 sm:py-1 rounded-md text-xs font-semibold cursor-pointer ${
                              draft.theme.compactMode
                                ? 'bg-white/[0.18] text-white border border-white/25'
                                : 'bg-white/10 text-white/55'
                            }`}
                          >
                            {draft.theme.compactMode ? 'On' : 'Off'}
                          </button>
                        </div>

                        <div className="flex items-center justify-between py-3 sm:py-2.5">
                          <span className="text-sm sm:text-xs text-white/80">Show Description Card</span>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  showDescriptionBanner: !prev.theme.showDescriptionBanner,
                                },
                              }))
                            }
                            className={`min-h-[36px] sm:min-h-0 px-3.5 py-1.5 sm:px-3 sm:py-1 rounded-md text-xs font-semibold cursor-pointer ${
                              draft.theme.showDescriptionBanner
                                ? 'bg-white/[0.18] text-white border border-white/25'
                                : 'bg-white/10 text-white/55'
                            }`}
                          >
                            {draft.theme.showDescriptionBanner ? 'On' : 'Off'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Sticky Live Preview */}
                  <div className="xl:sticky xl:top-8 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/50">
                      Live Preview
                    </p>

                    <div className="rounded-xl border border-white/15 overflow-hidden shadow-2xl h-[360px] flex discord-glass-backdrop">
                      {/* Mini Server Rail */}
                      <div className="w-11 shrink-0 bg-black/55 border-r border-white/10 py-3 flex flex-col items-center gap-2">
                        <div
                          className={`w-7 h-7 overflow-hidden flex items-center justify-center border bg-white/[0.12] ${
                            draft.theme.railStyle === 'square' ? 'rounded-md' : 'rounded-xl'
                          }`}
                          style={{
                            borderColor:
                              draft.theme.railStyle === 'ring' ||
                              draft.theme.railStyle === 'glow'
                                ? draft.theme.accentColor
                                : 'rgba(255,255,255,0.22)',
                            boxShadow:
                              draft.theme.railStyle === 'glow'
                                ? `0 0 12px ${hexToRgba(draft.theme.accentColor, 0.55)}`
                                : undefined,
                          }}
                        >
                          {draft.iconUrl ? (
                            <img
                              src={draft.iconUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[11px] font-bold text-white/90 tracking-tight select-none">
                              {draft.name
                                .trim()
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((w) => w[0]?.toUpperCase() || '')
                                .join('') || 'S'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Sidebar Preview */}
                      <div
                        className="w-[130px] sm:w-[155px] shrink-0 h-full border-r border-white/10 flex flex-col overflow-hidden"
                        style={{
                          backgroundColor: hexToRgba(
                            draft.theme.sidebarColor,
                            draft.theme.surfaceOpacity,
                          ),
                        }}
                      >
                        <div
                          className={`relative shrink-0 overflow-hidden border-b border-white/10 ${
                            draft.theme.bannerHeight === 'compact'
                              ? 'h-12'
                              : draft.theme.bannerHeight === 'tall'
                                ? 'h-24'
                                : 'h-16'
                          }`}
                        >
                          {draft.bannerUrl && (
                            <img
                              src={draft.bannerUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                              style={{
                                filter:
                                  draft.theme.bannerBlur > 0
                                    ? `blur(${draft.theme.bannerBlur}px)`
                                    : undefined,
                                transform:
                                  draft.theme.bannerBlur > 0 ? 'scale(1.08)' : undefined,
                              }}
                            />
                          )}
                          <div className="absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-black/75 to-transparent px-2.5 flex items-center justify-between">
                            <span
                              className={`text-xs font-bold truncate ${namePresentation.className}`}
                              style={namePresentation.style}
                            >
                              {draft.name.trim() || 'Talky HQ'}
                            </span>
                            <ChevronDown className="w-3 h-3 text-white/70 shrink-0" />
                          </div>
                        </div>

                        {draft.theme.showDescriptionBanner && draft.description.trim() && (
                          <div className="px-2.5 py-1.5 border-b border-white/[0.08] bg-black/25 text-[10px] text-white/60 line-clamp-2">
                            {draft.description}
                          </div>
                        )}

                        <div className="flex-1 overflow-y-auto py-1.5 space-y-0.5 pointer-events-none">
                          {(() => {
                            const previewItems = draft.items.slice(0, 6);
                            const firstChannelId = previewItems.find(
                              (it) => it.type === 'channel',
                            )?.id;
                            return previewItems.map((item) =>
                              item.type === 'divider' ? (
                                <DividerRowView key={item.id} item={item} />
                              ) : (
                                <ChannelRowView
                                  key={item.id}
                                  item={item}
                                  active={item.id === firstChannelId}
                                  rowStyle={draft.theme.channelRowStyle}
                                  accentColor={draft.theme.accentColor}
                                  compact={draft.theme.compactMode}
                                />
                              ),
                            );
                          })()}
                        </div>
                      </div>

                      {/* Chat Area Preview */}
                      <div
                        className="flex-1 h-full relative flex flex-col justify-between overflow-hidden"
                        style={{
                          backgroundColor: hexToRgba(
                            draft.theme.chatColor,
                            draft.theme.backgroundUrl
                              ? Math.min(0.62, draft.theme.surfaceOpacity * 0.65)
                              : draft.theme.surfaceOpacity,
                          ),
                        }}
                      >
                        {draft.theme.backgroundUrl && (
                          <img
                            src={draft.theme.backgroundUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            draggable={false}
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                            style={{
                              opacity: draft.theme.backgroundOpacity ?? 0.34,
                              filter:
                                (draft.theme.backgroundBlur ?? 0) > 0
                                  ? `blur(${draft.theme.backgroundBlur}px)`
                                  : undefined,
                            }}
                          />
                        )}
                        {draft.theme.backgroundEffect === 'snowflakes' && (
                          <div
                            className="pointer-events-none absolute inset-0 server-bg-snowflakes"
                            style={{ opacity: draft.theme.backgroundPatternOpacity }}
                          />
                        )}
                        {draft.theme.backgroundEffect === 'grid' && (
                          <div
                            className="pointer-events-none absolute inset-0 server-bg-grid"
                            style={{ opacity: draft.theme.backgroundPatternOpacity }}
                          />
                        )}
                        {draft.theme.backgroundEffect === 'stars' && (
                          <div
                            className="pointer-events-none absolute inset-0 server-bg-stars"
                            style={{ opacity: draft.theme.backgroundPatternOpacity }}
                          />
                        )}
                        {draft.theme.backgroundEffect === 'scanlines' && (
                          <div
                            className="pointer-events-none absolute inset-0 server-bg-scanlines"
                            style={{ opacity: draft.theme.backgroundPatternOpacity }}
                          />
                        )}
                        {(draft.theme.backgroundEffect === 'aurora' ||
                          draft.theme.backgroundEffect === 'spotlight') && (
                          <div
                            className="pointer-events-none absolute inset-0"
                            style={{
                              opacity: draft.theme.backgroundPatternOpacity,
                              background:
                                draft.theme.backgroundEffect === 'aurora'
                                  ? `radial-gradient(circle at 20% 20%, ${draft.theme.backgroundEffectColor}, transparent 55%), radial-gradient(circle at 80% 80%, ${draft.theme.accentColor}, transparent 60%)`
                                  : `radial-gradient(circle at 50% 0%, ${draft.theme.backgroundEffectColor}, transparent 65%)`,
                            }}
                          />
                        )}

                        <div className="relative z-10 h-10 px-3 border-b border-white/10 flex items-center gap-1.5 bg-black/15">
                          <span style={{ color: draft.theme.accentColor }} className="text-xs font-bold">
                            #
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            general
                          </span>
                        </div>

                        <div className="relative z-10 flex-1 p-3 space-y-2.5">
                          <div className="flex items-start gap-2">
                            <span
                              className="w-5 h-5 rounded-full shrink-0 mt-0.5"
                              style={{ backgroundColor: draft.theme.accentColor }}
                            />
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="h-2 w-16 rounded bg-white/75" />
                              <div className="h-2 w-24 rounded bg-white/30" />
                            </div>
                          </div>
                        </div>

                        <div className="relative z-10 p-2.5 pt-0">
                          <div className="h-7 rounded-md bg-black/35 border border-white/12 px-2.5 flex items-center text-[10px] text-white/40">
                            Message #general
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : activeTab === 'lobby' ? (
              <LobbySettingsTab
                user={user}
                server={draft}
                members={members}
                onChangeLobby={(nextLobby) =>
                  setDraft((prev) => ({
                    ...prev,
                    lobby: nextLobby,
                  }))
                }
              />
            ) : activeTab === 'channels' ? (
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

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setItemModal({ mode: 'channel', item: null })}
                      className="flex-1 sm:flex-initial mac-glass-button glass-sheen-layer h-10 sm:h-9 px-3.5 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Channel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemModal({ mode: 'divider', item: null })}
                      className="flex-1 sm:flex-initial mac-glass-button glass-sheen-layer h-10 sm:h-9 px-3.5 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Add Divider</span>
                    </button>
                  </div>
                </div>

                {/* Live Interactive 240px Sidebar Builder Preview */}
                <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-6 items-start">
                  <div className="w-full max-w-[280px] md:w-[260px] mx-auto md:mx-0 rounded-2xl mac-glass-subtle overflow-hidden shadow-2xl">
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
                              onDuplicate={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  items: duplicateSidebarItemInList(prev.items, item.id).nextItems,
                                }))
                              }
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
                              rowStyle={draft.theme.channelRowStyle}
                              accentColor={draft.theme.accentColor}
                              compact={draft.theme.compactMode}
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
                              onDuplicate={() =>
                                setDraft((prev) => ({
                                  ...prev,
                                  items: duplicateSidebarItemInList(prev.items, item.id).nextItems,
                                }))
                              }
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
                      <span className="text-white font-medium">edit</span>,{' '}
                      <span className="text-white font-medium">duplicate</span>, or{' '}
                      <span className="text-white font-medium">delete</span>.
                    </p>
                    <p>
                      Click any divider to{' '}
                      <span className="text-white font-medium">collapse or expand</span> its channels. Dividers support 11 styles, section icons, custom fonts, gradients, glow, and blank labels.
                    </p>
                  </div>
                </div>
              </div>
            ) : activeTab === 'boosts' ? (
              <ServerBoostContent
                user={user}
                server={draft}
                onUserUpdated={onUserUpdated}
                onServerUpdated={(updated) => {
                  setDraft((prev) => ({
                    ...prev,
                    boostCount: updated.boostCount,
                    boosters: updated.boosters,
                  }));
                  onServerUpdated(updated);
                }}
              />
            ) : activeTab === 'emojis' ? (
              <ServerEmojisSettingsTab
                serverName={draft.name || server.name}
                userId={user.id}
                emojis={draft.customEmojis || []}
                isOwner={owner}
                maxEmojis={draftBoostPerks.emojiLimit}
                boostLevel={draftBoostCount}
                onOpenBoosts={() => selectServerTab('boosts')}
                onChangeEmojis={(nextEmojis) =>
                  setDraft((prev) => ({
                    ...prev,
                    customEmojis: nextEmojis,
                  }))
                }
                onTrackUploadedUrl={(url) => {
                  uploadedEmojiUrlsRef.current.add(url);
                }}
                onDiscardUploadedUrl={(url) => {
                  if (uploadedEmojiUrlsRef.current.has(url)) {
                    uploadedEmojiUrlsRef.current.delete(url);
                    removeMediaFromRegistryAndCloudinary(url).catch(() => {});
                  }
                }}
              />
            ) : activeTab === 'roles' ? (
              <RolesSettingsTab
                server={draft}
                roles={draft.roles}
                memberRoles={draft.memberRoles}
                members={members}
                currentUser={user}
                isOwner={owner}
                accentColor={draft.theme.accentColor}
                onChangeRoles={(nextRoles, nextMemberRoles) =>
                  setDraft((prev) => ({
                    ...prev,
                    roles: nextRoles,
                    memberRoles:
                      nextMemberRoles !== undefined ? nextMemberRoles : prev.memberRoles,
                  }))
                }
              />
            ) : activeTab === 'bots' ? (
              <div className="space-y-6">
                <div>
                  <h1
                    className="text-[18px] font-bold uppercase tracking-wide text-white"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Server Bots
                  </h1>
                  <p className="mt-1 text-xs text-white/60">
                    Manage bots connected to <span className="text-white/85 font-semibold">{draft.name || server.name}</span>. Kick bots from this server or delete bots you own. Bots are restricted from assigning or creating staff roles.
                  </p>
                </div>

                {botActionStatus && (
                  <div
                    className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
                      botActionStatus.ok
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                    }`}
                  >
                    {botActionStatus.msg}
                  </div>
                )}

                {serverBots.length === 0 ? (
                  <div className="mac-glass rounded-xl p-6 text-center space-y-1.5">
                    <p className="text-sm font-semibold text-white/85">No bots in this server</p>
                    <p className="text-xs text-white/50">
                      Server owners can add their own bots from User Settings &rarr; Bot Studio.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {serverBots.map((bot) => {
                      const botRoles = getMemberRoles(draft, bot.id);
                      const canDeleteBot =
                        bot.botOwnerId === user.id || isAdminUser(user);
                      const busy = botActionBusyId === bot.id;

                      return (
                        <div
                          key={bot.id}
                          className="mac-glass rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/10"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <AvatarMedia
                              avatarUrl={bot.avatarUrl}
                              avatarColor={bot.avatarColor}
                              avatarCrop={bot.avatarCrop}
                              sizeClass="w-10 h-10 shrink-0"
                              logoClass="w-6 h-6"
                            />
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-sm font-bold text-white truncate">
                                  {bot.displayName || bot.username}
                                </span>
                                <BotBadgeInline isBot />
                              </div>
                              <p className="text-xs text-white/50 truncate">
                                @{bot.username}
                              </p>
                              {botRoles.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-1">
                                  {botRoles.map((role) => (
                                    <span
                                      key={role.id}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-white/[0.06] border border-white/12 text-white/80"
                                    >
                                      <span
                                        className="w-1.5 h-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: role.colorStart || '#a1a1aa' }}
                                      />
                                      {role.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                            <button
                              type="button"
                              disabled={Boolean(botActionBusyId)}
                              onClick={async () => {
                                setBotActionStatus(null);
                                setBotActionBusyId(bot.id);
                                const res = await removeBotFromServer({
                                  owner: user,
                                  bot,
                                  serverId: server.id,
                                });
                                setBotActionBusyId(null);
                                if (!res.ok) {
                                  setBotActionStatus({
                                    ok: false,
                                    msg: res.error || 'Could not kick bot from server.',
                                  });
                                  return;
                                }
                                setBotActionStatus({
                                  ok: true,
                                  msg: `Kicked ${bot.displayName || bot.username} from the server.`,
                                });
                              }}
                              className="h-8 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs font-semibold text-amber-200 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              <span>{busy ? 'Working...' : 'Kick Bot'}</span>
                            </button>

                            {canDeleteBot && (
                              <button
                                type="button"
                                disabled={Boolean(botActionBusyId)}
                                onClick={async () => {
                                  setBotActionStatus(null);
                                  setBotActionBusyId(bot.id);
                                  const res = await deleteBotAccount({
                                    owner: user,
                                    bot,
                                  });
                                  setBotActionBusyId(null);
                                  if (!res.ok) {
                                    setBotActionStatus({
                                      ok: false,
                                      msg: res.error || 'Could not delete bot.',
                                    });
                                    return;
                                  }
                                  setBotActionStatus({
                                    ok: true,
                                    msg: `Deleted bot ${bot.displayName || bot.username} completely.`,
                                  });
                                }}
                                className="h-8 px-3 rounded-lg bg-rose-500/18 hover:bg-rose-600 border border-rose-400/40 text-xs font-semibold text-rose-100 inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{busy ? 'Deleting...' : 'Delete Bot'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : activeTab === 'onboarding' ? (
              <OnboardingSettingsTab
                serverName={draft.name || server.name}
                items={draft.items}
                roles={draft.roles}
                onboarding={draft.onboarding}
                accentColor={draft.theme.accentColor}
                onChangeOnboarding={(nextOnboarding) =>
                  setDraft((prev) => ({
                    ...prev,
                    onboarding: nextOnboarding,
                  }))
                }
                onPreviewOnboarding={() => setPreviewOnboardingOpen(true)}
              />
            ) : activeTab === 'automod' ? (
              <AutoModSettingsTab
                serverName={draft.name || server.name}
                autoMod={draft.autoMod}
                onChangeAutoMod={(nextAutoMod) =>
                  setDraft((prev) => ({
                    ...prev,
                    autoMod: nextAutoMod,
                  }))
                }
              />
            ) : null}
          </div>

          {/* Sticky ESC Close Button (Desktop) */}
          <div className="hidden md:flex sticky top-10 shrink-0 flex-col items-center gap-1 pt-0.5">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Server Settings"
              className="w-9 h-9 rounded-full border-2 border-white/35 hover:border-white/80 text-white/70 hover:text-white discord-glass-input flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <span className="text-[11px] font-bold tracking-wider text-white/50">ESC</span>
          </div>
        </div>

      </main>

      {/* Centered Floating Unsaved Changes Bar portaled to body so it always stays at the bottom */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {hasUnsavedChanges && canEditServer && (
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] sm:bottom-5 inset-x-0 z-40 px-3 sm:px-4 flex justify-center pointer-events-none"
              >
                <div className="pointer-events-auto discord-glass-popover w-full max-w-[660px] rounded-xl px-4 py-3 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-white">
                      Careful — you have unsaved changes!
                    </p>
                    {saveError && (
                      <p className="text-xs font-medium text-rose-300">{saveError}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto sm:ml-auto">
                    <button
                      type="button"
                      onClick={handleReset}
                      className="h-10 sm:h-8 px-3 rounded-lg text-xs font-medium text-white/75 hover:text-white hover:underline cursor-pointer whitespace-nowrap"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="h-10 sm:h-8 px-4 rounded-lg text-xs font-semibold text-black bg-white hover:bg-white/90 border border-white transition-colors shadow-sm cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {pendingCrop && (
        <MediaCropModal
          kind={pendingCrop.kind}
          src={pendingCrop.src}
          isGif={pendingCrop.isGif}
          onCancel={() => setPendingCrop(null)}
          onApply={(result) => {
            const cropKind: 'server-icon' | 'banner' | 'badge' | 'server-bg' =
              pendingCrop.kind === 'server-icon'
                ? 'server-icon'
                : pendingCrop.kind === 'badge'
                  ? 'badge'
                  : pendingCrop.kind === 'server-bg'
                    ? 'server-bg'
                    : 'banner';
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
          roles={draft.roles}
          members={members}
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
      <AnimatePresence>
        {previewOnboardingOpen && (
          <ServerOnboardingModal
            server={draft}
            previewMode
            onSkip={() => setPreviewOnboardingOpen(false)}
            onComplete={() => setPreviewOnboardingOpen(false)}
          />
        )}
      </AnimatePresence>

      <ImageSearchModal
        open={Boolean(serverImageSearchKind)}
        title={
          serverImageSearchKind === 'banner'
            ? 'Search Server Banner'
            : serverImageSearchKind === 'badge'
              ? 'Search Guild Tag Icon'
              : serverImageSearchKind === 'server-bg'
                ? 'Search Server Background'
                : 'Search Server Icon'
        }
        onSelectFile={(file) => {
          if (!serverImageSearchKind) return;
          handleFilePicked(serverImageSearchKind, file);
        }}
        onClose={() => setServerImageSearchKind(null)}
      />
    </div>
  );
}
