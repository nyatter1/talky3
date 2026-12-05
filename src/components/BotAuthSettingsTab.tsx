import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Bot,
  Check,
  Code2,
  Download,
  FileText,
  Globe,
  Loader2,
  Play,
  Plus,
  Power,
  Save,
  Send,
  Server as ServerIcon,
  SmilePlus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AVATAR_COLORS,
  DEFAULT_CROP,
  type MediaCrop,
  type UserProfile,
} from '../lib/storage';
import type { ServerProfile } from '../lib/servers';
import {
  canInviteBotToServer,
  createBotAccount,
  deleteBotAccount,
  enforceOwnedServerBotsPolicy,
  inviteBotToServer,
  removeBotFromServer,
  subscribeToOwnerBots,
  subscribeToServersMemberIds,
  updateBotAccount,
} from '../lib/bots';
import {
  removeMediaFromRegistryAndCloudinary,
  uploadMediaToCloudinary,
} from '../lib/cloudinary';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { BotBadgeInline } from './BadgeStrip';
import { EmojiBoard } from './EmojiBoard';
import { CustomEmojiImg, TwemojiImg } from './Twemoji';
import { ImageSearchModal } from './ImageSearchModal';
import { MediaCropModal, type CropApplyResult } from './MediaCropModal';
import {
  BOT_CODE_TEMPLATES,
  DEFAULT_BOT_CODE,
  clearBotLogs,
  compileBotScript,
  fetchBotReactionRoles,
  fetchBotScript,
  postReactionRolePanel,
  saveBotReactionRoles,
  saveBotScript,
  subscribeToBotLogs,
  testRunBotCommand,
  type BotLogEntry,
  type BotReactionRoleRule,
} from '../lib/botRuntime';
import { buildCustomReactionKey, parseCustomReactionKey } from '../lib/emojis';
import type { ServerChannelItem } from '../lib/serverStyles';
import { downloadBotApiDocumentationPdf } from '../lib/botApiPdf';
import { isBotRestrictedStaffRole, isReservedStaffRoleName } from '../lib/roles';

interface BotAuthSettingsTabProps {
  user: UserProfile;
  servers: ServerProfile[];
}

interface PendingBotCrop {
  target: 'avatar' | 'banner';
  src: string;
  isGif: boolean;
  fileName: string;
}

interface DraftBotForm {
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  avatarBlob: Blob | null;
  avatarIsGif: boolean;
  avatarFileName: string;
  bannerUrl: string | null;
  bannerColor: string;
  bannerCrop: MediaCrop;
  bannerBlob: Blob | null;
  bannerIsGif: boolean;
  bannerFileName: string;
  inviteServerIds: string[];
}

function createEmptyDraftBot(): DraftBotForm {
  return {
    displayName: '',
    bio: '',
    avatarUrl: null,
    avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
    avatarCrop: { ...DEFAULT_CROP },
    avatarBlob: null,
    avatarIsGif: false,
    avatarFileName: 'bot-icon.png',
    bannerUrl: null,
    bannerColor: '#1f2937',
    bannerCrop: { ...DEFAULT_CROP },
    bannerBlob: null,
    bannerIsGif: false,
    bannerFileName: 'bot-banner.png',
    inviteServerIds: [],
  };
}

export function BotAuthSettingsTab({ user, servers }: BotAuthSettingsTabProps) {
  const [bots, setBots] = useState<UserProfile[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | 'edit-bot' | 'edit-code' | 'reaction-roles'>('list');
  const [draftForm, setDraftForm] = useState<DraftBotForm>(createEmptyDraftBot);
  const [showAdvancedCreate, setShowAdvancedCreate] = useState(false);
  const [editingBotId, setEditingBotId] = useState<string | null>(null);
  const [inviteModalBot, setInviteModalBot] = useState<UserProfile | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [pendingCrop, setPendingCrop] = useState<PendingBotCrop | null>(null);
  const [imageSearchTarget, setImageSearchTarget] = useState<'avatar' | 'banner' | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [busyServerId, setBusyServerId] = useState<string | null>(null);
  const [deletingBotId, setDeletingBotId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const [serverMemberIdsMap, setServerMemberIdsMap] = useState<Record<string, string[]>>({});
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrlsRef = useRef<string[]>([]);

  // Bot script editor state
  const [scriptCode, setScriptCode] = useState<string>(DEFAULT_BOT_CODE);
  const [scriptEnabled, setScriptEnabled] = useState<boolean>(true);
  const [loadingScript, setLoadingScript] = useState<boolean>(false);
  const [savingScript, setSavingScript] = useState<boolean>(false);
  const [runningTest, setRunningTest] = useState<boolean>(false);
  const [testInput, setTestInput] = useState<string>('/ping');
  const [testServerId, setTestServerId] = useState<string>('');
  const [botLogs, setBotLogs] = useState<BotLogEntry[]>([]);
  const [showDocs, setShowDocs] = useState<boolean>(false);

  // Reaction roles editor state
  const [rrEnabled, setRrEnabled] = useState<boolean>(true);
  const [rrMode, setRrMode] = useState<'panels' | 'all'>('panels');
  const [rrRules, setRrRules] = useState<BotReactionRoleRule[]>([]);
  const [rrPanelMessageIds, setRrPanelMessageIds] = useState<Record<string, boolean>>({});
  const [rrServerId, setRrServerId] = useState<string>('');
  const [rrChannelId, setRrChannelId] = useState<string>('');
  const [rrPanelTitle, setRrPanelTitle] = useState<string>('React below to get or remove a role:');
  const [rrLoading, setRrLoading] = useState<boolean>(false);
  const [rrSaving, setRrSaving] = useState<boolean>(false);
  const [rrPosting, setRrPosting] = useState<boolean>(false);
  const [rrEmojiPickerRuleId, setRrEmojiPickerRuleId] = useState<string | null>(null);
  const [rrCustomNewRoleIds, setRrCustomNewRoleIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    void enforceOwnedServerBotsPolicy();
  }, [user.id]);

  useEffect(() => {
    return subscribeToOwnerBots(user.id, setBots);
  }, [user.id]);

  const serverIdsKey = useMemo(() => servers.map((s) => s.id).join('|'), [servers]);
  useEffect(() => {
    return subscribeToServersMemberIds(
      servers.map((s) => s.id),
      setServerMemberIdsMap,
    );
  }, [serverIdsKey]);

  useEffect(() => {
    return () => {
      for (const u of previewObjectUrlsRef.current) {
        if (u.startsWith('blob:')) URL.revokeObjectURL(u);
      }
      previewObjectUrlsRef.current = [];
    };
  }, []);

  const editingBot = useMemo(
    () => (editingBotId ? bots.find((b) => b.id === editingBotId) ?? null : null),
    [bots, editingBotId],
  );

  const compiledPreview = useMemo(
    () => compileBotScript(scriptCode, editingBot ?? undefined),
    [scriptCode, editingBot],
  );

  const invitableServers = useMemo(
    () => servers.filter((srv) => canInviteBotToServer(user, srv)),
    [servers, user],
  );

  const selectedRrServer = useMemo(
    () =>
      invitableServers.find((s) => s.id === rrServerId) ||
      invitableServers[0] ||
      null,
    [invitableServers, rrServerId],
  );

  const selectedRrChannels = useMemo(
    () =>
      (selectedRrServer?.items || []).filter(
        (item): item is ServerChannelItem => item.type === 'channel' && item.kind !== 'voice',
      ),
    [selectedRrServer],
  );

  const selectedRrChannel = useMemo(
    () =>
      selectedRrChannels.find((ch) => ch.id === rrChannelId) ||
      selectedRrChannels[0] ||
      null,
    [selectedRrChannels, rrChannelId],
  );

  useEffect(() => {
    if ((mode !== 'edit-code' && mode !== 'reaction-roles') || !editingBotId) return;
    return subscribeToBotLogs(editingBotId, setBotLogs);
  }, [mode, editingBotId]);

  function startCreateFlow() {
    setErrorMsg('');
    setStatusMsg('');
    setEditingBotId(null);
    setDraftForm(createEmptyDraftBot());
    setShowAdvancedCreate(false);
    setMode('create');
  }

  function openEditBotProfile(bot: UserProfile) {
    setErrorMsg('');
    setStatusMsg('');
    setEditingBotId(bot.id);
    setDraftForm({
      displayName: bot.displayName || bot.username,
      bio: bot.aboutMe || '',
      avatarUrl: bot.avatarUrl,
      avatarColor: bot.avatarColor,
      avatarCrop: bot.avatarCrop,
      avatarBlob: null,
      avatarIsGif: false,
      avatarFileName: 'bot-icon.png',
      bannerUrl: bot.bannerUrl,
      bannerColor: bot.bannerColor,
      bannerCrop: bot.bannerCrop,
      bannerBlob: null,
      bannerIsGif: false,
      bannerFileName: 'bot-banner.png',
      inviteServerIds: servers
        .filter((srv) => (serverMemberIdsMap[srv.id] || []).includes(bot.id))
        .map((srv) => srv.id),
    });
    setMode('edit-bot');
  }

  function openEditBotCode(bot: UserProfile) {
    setEditingBotId(bot.id);
    setErrorMsg('');
    setStatusMsg('');
    setRrEmojiPickerRuleId(null);
    setMode('edit-code');
    setLoadingScript(true);
    const botServers = invitableServers.filter((s) =>
      (serverMemberIdsMap[s.id] || []).includes(bot.id),
    );
    setTestServerId(botServers[0]?.id || invitableServers[0]?.id || '');
    void fetchBotScript(bot.id)
      .then((rec) => {
        if (rec) {
          setScriptCode(rec.code);
          setScriptEnabled(rec.enabled);
        } else {
          setScriptCode(DEFAULT_BOT_CODE);
          setScriptEnabled(true);
        }
      })
      .finally(() => {
        setLoadingScript(false);
      });
  }

  function makeNewReactionRoleRule(existing: BotReactionRoleRule[]): BotReactionRoleRule {
    const starterEmojis = ['👍', '🎮', '🎨', '🔔', '⭐', '💬', '🎵', '🛡️'];
    const used = new Set(existing.map((r) => r.emoji));
    const nextEmoji = starterEmojis.find((e) => !used.has(e)) || '✨';
    return {
      id: `rr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      emoji: nextEmoji,
      roleName: '',
    };
  }

  function openReactionRoles(bot: UserProfile) {
    setEditingBotId(bot.id);
    setErrorMsg('');
    setStatusMsg('');
    setRrEmojiPickerRuleId(null);
    setRrCustomNewRoleIds({});
    setMode('reaction-roles');
    setRrLoading(true);

    const botServers = invitableServers.filter((s) =>
      (serverMemberIdsMap[s.id] || []).includes(bot.id),
    );
    const defaultSrv = botServers[0] || invitableServers[0] || null;
    const defaultCh =
      defaultSrv?.items.find(
        (i): i is ServerChannelItem => i.type === 'channel' && i.kind !== 'voice',
      ) || null;
    setRrServerId(defaultSrv?.id || '');
    setRrChannelId(defaultCh?.id || '');

    void fetchBotReactionRoles(bot.id)
      .then((cfg) => {
        if (cfg) {
          setRrEnabled(cfg.enabled);
          setRrMode(cfg.mode);
          setRrPanelMessageIds(cfg.panelMessageIds || {});
          setRrRules(
            cfg.rules.length > 0 ? cfg.rules : [makeNewReactionRoleRule([])],
          );
        } else {
          setRrEnabled(true);
          setRrMode('panels');
          setRrPanelMessageIds({});
          setRrRules([makeNewReactionRoleRule([])]);
        }
      })
      .finally(() => {
        setRrLoading(false);
      });
  }

  async function handleSaveReactionRoles(nextEnabled?: boolean, nextPanelIds?: Record<string, boolean>) {
    if (!editingBot || rrSaving) return;
    const enabledVal = nextEnabled !== undefined ? nextEnabled : rrEnabled;
    if (nextEnabled !== undefined) setRrEnabled(nextEnabled);
    if (nextPanelIds !== undefined) setRrPanelMessageIds(nextPanelIds);

    for (const rule of rrRules) {
      if (!rule.emoji.trim() || (!rule.roleId && !rule.roleName.trim())) continue;
      const matched = selectedRrServer?.roles.find(
        (r) =>
          (rule.roleId && r.id === rule.roleId) ||
          (rule.roleName &&
            r.name.trim().toLowerCase() === rule.roleName.trim().toLowerCase()),
      );
      if ((matched && isBotRestrictedStaffRole(matched)) || isReservedStaffRoleName(rule.roleName)) {
        setErrorMsg(
          `Bots cannot assign staff or privileged role "${matched?.name || rule.roleName}".`,
        );
        return;
      }
    }

    setRrSaving(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await saveBotReactionRoles({
        owner: user,
        bot: editingBot,
        enabled: enabledVal,
        mode: rrMode,
        rules: rrRules,
        panelMessageIds: nextPanelIds ?? rrPanelMessageIds,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not save reaction roles.');
        return;
      }
      if (res.config) {
        setRrPanelMessageIds(res.config.panelMessageIds || {});
      }
      setStatusMsg(
        enabledVal
          ? `Saved ${res.config?.rules.length ?? 0} reaction ${
              (res.config?.rules.length ?? 0) === 1 ? 'role' : 'roles'
            }.`
          : 'Reaction roles paused.',
      );
    } finally {
      setRrSaving(false);
    }
  }

  async function handlePostReactionPanel() {
    if (!editingBot || rrPosting) return;
    if (!selectedRrServer || !selectedRrChannel) {
      setErrorMsg('Choose a server and text channel first.');
      return;
    }
    const validRules = rrRules.filter(
      (r) => r.emoji.trim() && (r.roleName.trim() || r.roleId),
    );
    if (validRules.length === 0) {
      setErrorMsg('Add at least one emoji and role first.');
      return;
    }

    setRrPosting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const botInServer = (serverMemberIdsMap[selectedRrServer.id] || []).includes(
        editingBot.id,
      );
      if (!botInServer) {
        if (!canInviteBotToServer(user, selectedRrServer)) {
          setErrorMsg(`Add ${editingBot.displayName} to ${selectedRrServer.name} first.`);
          return;
        }
        const inv = await inviteBotToServer({
          owner: user,
          bot: editingBot,
          serverId: selectedRrServer.id,
        });
        if (!inv.ok) {
          setErrorMsg(inv.error || `Could not add bot to ${selectedRrServer.name}.`);
          return;
        }
      }

      const res = await postReactionRolePanel({
        owner: user,
        bot: editingBot,
        server: selectedRrServer,
        channel: selectedRrChannel,
        titleText: rrPanelTitle,
        rules: validRules,
        mode: rrMode,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not post reaction panel.');
        return;
      }
      setRrEnabled(true);
      if (res.config) {
        setRrPanelMessageIds(res.config.panelMessageIds || {});
        if (res.config.rules.length > 0) {
          setRrRules(res.config.rules);
        }
        setRrCustomNewRoleIds({});
      }
      setStatusMsg(`Posted reaction panel in #${selectedRrChannel.name}.`);
    } finally {
      setRrPosting(false);
    }
  }

  async function handleSaveBotScript(nextEnabled?: boolean) {
    if (!editingBot || savingScript) return;
    const enabledVal = nextEnabled !== undefined ? nextEnabled : scriptEnabled;
    if (nextEnabled !== undefined) setScriptEnabled(nextEnabled);
    setSavingScript(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await saveBotScript({
        owner: user,
        bot: editingBot,
        code: scriptCode,
        enabled: enabledVal,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not save bot script.');
        return;
      }
      if (res.compileError) {
        setErrorMsg(`Saved with syntax error: ${res.compileError}`);
      } else {
        setStatusMsg(
          enabledVal
            ? `Saved ${res.script?.commands.length ?? 0} commands for ${editingBot.displayName}.`
            : 'Script saved and paused.',
        );
      }
    } finally {
      setSavingScript(false);
    }
  }

  async function handleRunBotTest() {
    if (!editingBot || runningTest || !testInput.trim()) return;
    setRunningTest(true);
    setErrorMsg('');
    try {
      const targetSrv =
        invitableServers.find((s) => s.id === testServerId) || invitableServers[0] || null;
      const targetCh =
        targetSrv?.items.find(
          (i): i is ServerChannelItem => i.type === 'channel' && i.kind !== 'voice',
        ) || null;
      const res = await testRunBotCommand({
        bot: editingBot,
        code: scriptCode,
        server: targetSrv,
        channel: targetCh,
        actingUser: user,
        input: testInput,
      });
      if (!res.ok && res.error) {
        setErrorMsg(res.error);
      }
    } finally {
      setRunningTest(false);
    }
  }

  function handlePickedFile(target: 'avatar' | 'banner', file: File | undefined) {
    if (!file) return;
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setErrorMsg('Please select a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPendingCrop({
          target,
          src: reader.result,
          isGif,
          fileName: file.name,
        });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleCropApplied(result: CropApplyResult) {
    if (!pendingCrop) return;
    const { target, fileName } = pendingCrop;
    previewObjectUrlsRef.current.push(result.previewUrl);
    setPendingCrop(null);

    if (target === 'avatar') {
      setDraftForm((prev) => ({
        ...prev,
        avatarUrl: result.previewUrl,
        avatarCrop: result.crop,
        avatarBlob: result.blob,
        avatarIsGif: result.isGif,
        avatarFileName: fileName,
      }));
    } else {
      setDraftForm((prev) => ({
        ...prev,
        bannerUrl: result.previewUrl,
        bannerCrop: result.crop,
        bannerBlob: result.blob,
        bannerIsGif: result.isGif,
        bannerFileName: fileName,
      }));
    }
  }

  async function resolveFormMediaUrls(): Promise<{
    avatarUrl: string | null;
    bannerUrl: string | null;
  }> {
    let finalAvatarUrl = draftForm.avatarUrl;
    if (draftForm.avatarBlob) {
      finalAvatarUrl = await uploadMediaToCloudinary(
        draftForm.avatarBlob,
        'avatar',
        draftForm.avatarIsGif,
        draftForm.avatarFileName,
      );
    }
    let finalBannerUrl = draftForm.bannerUrl;
    if (draftForm.bannerBlob) {
      finalBannerUrl = await uploadMediaToCloudinary(
        draftForm.bannerBlob,
        'banner',
        draftForm.bannerIsGif,
        draftForm.bannerFileName,
      );
    }
    return { avatarUrl: finalAvatarUrl, bannerUrl: finalBannerUrl };
  }

  async function handleCreateSubmit() {
    if (submitting) return;
    if (!draftForm.displayName.trim()) {
      setErrorMsg('Enter a name for your bot.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const { avatarUrl, bannerUrl } = await resolveFormMediaUrls();
      const res = await createBotAccount({
        owner: user,
        displayName: draftForm.displayName,
        bio: draftForm.bio,
        avatarUrl,
        avatarColor: draftForm.avatarColor,
        avatarCrop: draftForm.avatarCrop,
        bannerUrl,
        bannerColor: draftForm.bannerColor,
        bannerCrop: draftForm.bannerCrop,
        inviteServerIds: draftForm.inviteServerIds,
      });
      if (!res.ok) {
        throw new Error(res.error || 'Could not create bot.');
      }
      setMode('list');
      setStatusMsg(`Created "${draftForm.displayName.trim()}".`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create bot.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveBotEdits() {
    if (!editingBot || submitting) return;
    if (!draftForm.displayName.trim()) {
      setErrorMsg('Bot name cannot be empty.');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const { avatarUrl, bannerUrl } = await resolveFormMediaUrls();
      if (editingBot.avatarUrl && editingBot.avatarUrl !== avatarUrl) {
        removeMediaFromRegistryAndCloudinary(editingBot.avatarUrl).catch(() => {});
      }
      if (editingBot.bannerUrl && editingBot.bannerUrl !== bannerUrl) {
        removeMediaFromRegistryAndCloudinary(editingBot.bannerUrl).catch(() => {});
      }

      const res = await updateBotAccount({
        owner: user,
        bot: editingBot,
        displayName: draftForm.displayName,
        bio: draftForm.bio,
        avatarUrl,
        avatarCrop: draftForm.avatarCrop,
        bannerUrl,
        bannerColor: draftForm.bannerColor,
        bannerCrop: draftForm.bannerCrop,
      });
      if (!res.ok) {
        throw new Error(res.error || 'Could not save bot updates.');
      }
      setStatusMsg('Bot updated.');
      setMode('list');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save bot changes.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleBotServerMembership(bot: UserProfile, serverId: string) {
    if (busyServerId) return;
    const targetServer = servers.find((s) => s.id === serverId);
    if (!targetServer) return;
    const isInServer = (serverMemberIdsMap[serverId] || []).includes(bot.id);
    setBusyServerId(serverId);
    setErrorMsg('');
    try {
      const res = isInServer
        ? await removeBotFromServer({ owner: user, bot, serverId })
        : await inviteBotToServer({ owner: user, bot, serverId });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not update server membership.');
      }
    } finally {
      setBusyServerId(null);
    }
  }

  async function handleDeleteBot(bot: UserProfile) {
    if (deletingBotId) return;
    setDeletingBotId(bot.id);
    setErrorMsg('');
    try {
      const res = await deleteBotAccount({ owner: user, bot, servers });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not delete bot.');
        return;
      }
      setConfirmDeleteId(null);
      if (editingBotId === bot.id) {
        setEditingBotId(null);
        setMode('list');
      }
      setStatusMsg(`Deleted "${bot.displayName}".`);
    } finally {
      setDeletingBotId(null);
    }
  }

  return (
    <div className="space-y-6 max-w-[740px]">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handlePickedFile('avatar', e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handlePickedFile('banner', e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-[20px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Bots
          </h1>
          <p className="mt-0.5 text-xs text-white/55">
            Create bots, add them to servers you own, and write simple commands.
          </p>
        </div>

        {mode === 'list' ? (
          <button
            type="button"
            onClick={startCreateFlow}
            className="h-10 sm:h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Bot</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setErrorMsg('');
            }}
            className="h-10 sm:h-9 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-lg bg-rose-500/12 border border-rose-400/25 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Dismiss error"
            className="text-rose-200/70 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-lg bg-white/[0.07] border border-white/15 px-3.5 py-2.5 text-xs text-white/90 flex items-center justify-between gap-2">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            aria-label="Dismiss notice"
            className="text-white/55 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* LIST MODE */}
      {mode === 'list' && (
        <div>
          {bots.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-8 flex flex-col items-center text-center space-y-3">
              <div className="w-11 h-11 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-white/70">
                <Bot className="w-5 h-5" />
              </div>
              <div className="space-y-1 max-w-xs">
                <h2 className="text-sm font-semibold text-white">No bots yet</h2>
                <p className="text-xs text-white/50">
                  Create a bot to post messages, run commands, or help moderate your servers.
                </p>
              </div>
              <button
                type="button"
                onClick={startCreateFlow}
                className="h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>New Bot</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] divide-y divide-white/[0.08]">
              {bots.map((bot) => {
                const invitedCount = servers.filter((s) =>
                  (serverMemberIdsMap[s.id] || []).includes(bot.id),
                ).length;
                const confirmingDelete = confirmDeleteId === bot.id;

                return (
                  <div
                    key={bot.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarMedia
                        avatarUrl={bot.avatarUrl}
                        avatarColor={bot.avatarColor}
                        avatarCrop={bot.avatarCrop}
                        sizeClass="w-11 h-11 shrink-0"
                        logoClass="w-6 h-6"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h3 className="text-sm font-semibold text-white truncate">
                            {bot.displayName}
                          </h3>
                          <BotBadgeInline isBot compact />
                        </div>
                        <p className="text-xs text-white/50 truncate mt-0.5 tabular-nums">
                          @{bot.username} · {invitedCount}{' '}
                          {invitedCount === 1 ? 'server' : 'servers'}
                        </p>
                        {bot.aboutMe.trim() && (
                          <p className="text-xs text-white/60 truncate mt-1 max-w-md">
                            {bot.aboutMe}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openEditBotProfile(bot)}
                        className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/90 cursor-pointer transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openReactionRoles(bot)}
                        className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/90 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <SmilePlus className="w-3.5 h-3.5 text-white/70" />
                        <span>Roles</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditBotCode(bot)}
                        className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/90 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Code2 className="w-3.5 h-3.5 text-white/70" />
                        <span>Code</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setInviteModalBot(bot)}
                        className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <ServerIcon className="w-3.5 h-3.5" />
                        <span>Invite</span>
                      </button>

                      {confirmingDelete ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingBotId === bot.id}
                            onClick={() => void handleDeleteBot(bot)}
                            className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                          >
                            {deletingBotId === bot.id ? '...' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-10 sm:h-8 px-2.5 sm:px-2 rounded-lg text-xs text-white/60 hover:text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(bot.id)}
                          aria-label={`Delete ${bot.displayName}`}
                          className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg text-white/45 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SIMPLE SINGLE-FORM CREATE MODE */}
      {mode === 'create' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-white">New Bot</h2>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="w-16 h-16 rounded-full overflow-hidden border border-white/15 bg-black/40 shrink-0 cursor-pointer hover:border-white/40 transition-colors"
                aria-label="Choose bot avatar"
              >
                <AvatarMedia
                  avatarUrl={draftForm.avatarUrl}
                  avatarColor={draftForm.avatarColor}
                  avatarCrop={draftForm.avatarCrop}
                  sizeClass="w-16 h-16"
                  logoClass="w-8 h-8"
                />
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-medium text-white cursor-pointer transition-colors"
                >
                  Upload Icon
                </button>
                <button
                  type="button"
                  onClick={() => setImageSearchTarget('avatar')}
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Globe className="w-3.5 h-3.5 text-white/65" />
                  <span>Search Web</span>
                </button>
                {draftForm.avatarUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftForm((p) => ({
                        ...p,
                        avatarUrl: null,
                        avatarBlob: null,
                        avatarCrop: { ...DEFAULT_CROP },
                      }))
                    }
                    className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="create-bot-name"
                className="block text-xs font-medium text-white/75"
              >
                Name
              </label>
              <input
                id="create-bot-name"
                type="text"
                maxLength={32}
                value={draftForm.displayName}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, displayName: e.target.value }))
                }
                placeholder="Helper Bot"
                className="w-full h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="create-bot-bio"
                className="block text-xs font-medium text-white/75"
              >
                Bio <span className="text-white/40">(optional)</span>
              </label>
              <textarea
                id="create-bot-bio"
                rows={3}
                maxLength={280}
                value={draftForm.bio}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, bio: e.target.value }))
                }
                placeholder="What does this bot do?"
                className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 resize-none"
              />
            </div>

            <div className="space-y-2 pt-2 border-t border-white/[0.08]">
              <span className="block text-xs font-medium text-white/75">
                Add to your servers
              </span>
              {invitableServers.length === 0 ? (
                <p className="text-xs text-white/50">
                  You can only add bots to servers you own. Create a server first to add this bot.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {invitableServers.map((srv) => {
                    const checked = draftForm.inviteServerIds.includes(srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() =>
                          setDraftForm((p) => ({
                            ...p,
                            inviteServerIds: checked
                              ? p.inviteServerIds.filter((id) => id !== srv.id)
                              : [...p.inviteServerIds, srv.id],
                          }))
                        }
                        className={`px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                          checked
                            ? 'bg-white/[0.12] border-white/45 text-white'
                            : 'bg-white/[0.02] border-white/10 text-white/75 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-medium truncate">{srv.name}</span>
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-white border-white text-black'
                              : 'border-white/25 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowAdvancedCreate((v) => !v)}
                className="text-xs font-medium text-white/55 hover:text-white cursor-pointer"
              >
                {showAdvancedCreate ? 'Hide banner options' : 'Add banner & color'}
              </button>

              {showAdvancedCreate && (
                <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-3">
                  <div className="rounded-lg overflow-hidden border border-white/12">
                    <BannerMedia
                      bannerUrl={draftForm.bannerUrl}
                      bannerColor={draftForm.bannerColor}
                      bannerCrop={draftForm.bannerCrop}
                      heightClass="h-24"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-medium text-white cursor-pointer"
                    >
                      Upload Banner
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageSearchTarget('banner')}
                      className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 text-white/65" />
                      <span>Search Web</span>
                    </button>
                    {draftForm.bannerUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftForm((p) => ({
                            ...p,
                            bannerUrl: null,
                            bannerBlob: null,
                            bannerCrop: { ...DEFAULT_CROP },
                          }))
                        }
                        className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 sm:gap-2 flex-wrap">
                    {AVATAR_COLORS.map((c) => {
                      const active = !draftForm.bannerUrl && draftForm.bannerColor === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Select banner color ${c}`}
                          onClick={() =>
                            setDraftForm((p) => ({
                              ...p,
                              bannerUrl: null,
                              bannerBlob: null,
                              bannerColor: c,
                            }))
                          }
                          className={`w-8 h-8 sm:w-6 sm:h-6 rounded-md cursor-pointer ${
                            active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111]' : ''
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="h-10 sm:h-9 px-3.5 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleCreateSubmit()}
              className="h-11 sm:h-9 w-full sm:w-auto px-5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Creating...</span>
                </>
              ) : (
                <span>Create Bot</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* EDIT BOT PROFILE MODE */}
      {mode === 'edit-bot' && editingBot && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Edit {editingBot.displayName}
              </h2>
              <p className="text-xs text-white/50">@{editingBot.username}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openReactionRoles(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <SmilePlus className="w-3.5 h-3.5 text-white/75" />
                <span>Reaction Roles</span>
              </button>
              <button
                type="button"
                onClick={() => openEditBotCode(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Code2 className="w-3.5 h-3.5 text-white/75" />
                <span>Edit Code</span>
              </button>
            </div>
          </div>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-bot-name"
                className="block text-xs font-medium text-white/75"
              >
                Name
              </label>
              <input
                id="edit-bot-name"
                type="text"
                maxLength={32}
                value={draftForm.displayName}
                onChange={(e) =>
                  setDraftForm((p) => ({ ...p, displayName: e.target.value }))
                }
                className="w-full h-10 px-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-white/75">Icon</span>
              <div className="flex flex-wrap items-center gap-4">
                <AvatarMedia
                  avatarUrl={draftForm.avatarUrl}
                  avatarColor={draftForm.avatarColor}
                  avatarCrop={draftForm.avatarCrop}
                  sizeClass="w-14 h-14 shrink-0"
                  logoClass="w-7 h-7"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-medium text-white cursor-pointer"
                  >
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageSearchTarget('avatar')}
                    className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5 text-white/65" />
                    <span>Search Web</span>
                  </button>
                  {draftForm.avatarUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftForm((p) => ({
                          ...p,
                          avatarUrl: null,
                          avatarBlob: null,
                          avatarCrop: { ...DEFAULT_CROP },
                        }))
                      }
                      className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
              <span className="block text-xs font-medium text-white/75">Banner</span>
              <div className="rounded-lg overflow-hidden border border-white/12">
                <BannerMedia
                  bannerUrl={draftForm.bannerUrl}
                  bannerColor={draftForm.bannerColor}
                  bannerCrop={draftForm.bannerCrop}
                  heightClass="h-24"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/12 text-xs font-medium text-white cursor-pointer"
                >
                  Upload
                </button>
                <button
                  type="button"
                  onClick={() => setImageSearchTarget('banner')}
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-white/65" />
                  <span>Search Web</span>
                </button>
                {draftForm.bannerUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftForm((p) => ({
                        ...p,
                        bannerUrl: null,
                        bannerBlob: null,
                        bannerCrop: { ...DEFAULT_CROP },
                      }))
                    }
                    className="h-10 sm:h-8 px-3 sm:px-2.5 rounded-lg text-xs text-white/55 hover:text-white cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2.5 sm:gap-2 flex-wrap">
                {AVATAR_COLORS.map((c) => {
                  const active = !draftForm.bannerUrl && draftForm.bannerColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Select banner color ${c}`}
                      onClick={() =>
                        setDraftForm((p) => ({
                          ...p,
                          bannerUrl: null,
                          bannerBlob: null,
                          bannerColor: c,
                        }))
                      }
                      className={`w-8 h-8 sm:w-6 sm:h-6 rounded-md cursor-pointer ${
                        active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#111]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-white/[0.08] pt-4">
              <label
                htmlFor="edit-bot-bio"
                className="block text-xs font-medium text-white/75"
              >
                Bio
              </label>
              <textarea
                id="edit-bot-bio"
                rows={3}
                maxLength={280}
                value={draftForm.bio}
                onChange={(e) => setDraftForm((p) => ({ ...p, bio: e.target.value }))}
                className="w-full p-3 rounded-lg discord-glass-input text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/45 resize-none"
              />
            </div>

            <div className="space-y-2 border-t border-white/[0.08] pt-4">
              <span className="block text-xs font-medium text-white/75">Servers</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {invitableServers.length === 0 ? (
                  <p className="col-span-full text-xs text-white/50">
                    You can only add bots to servers you own. Create a server first to add this bot.
                  </p>
                ) : (
                  invitableServers.map((srv) => {
                    const active = (serverMemberIdsMap[srv.id] || []).includes(editingBot.id);
                    const busy = busyServerId === srv.id;
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void handleToggleBotServerMembership(editingBot, srv.id)
                        }
                        className={`px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-white/[0.12] border-white/45 text-white'
                            : 'bg-white/[0.02] border-white/10 text-white/70 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="text-xs font-medium truncate">{srv.name}</span>
                        <span className="text-[11px] font-medium shrink-0 text-white/70">
                          {busy ? '...' : active ? 'Added' : 'Add'}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="h-10 sm:h-9 px-3.5 rounded-lg text-xs font-medium text-white/70 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveBotEdits()}
              className="h-11 sm:h-9 w-full sm:w-auto px-5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Changes</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* SIMPLE BOT SCRIPT EDITOR */}
      {mode === 'edit-code' && editingBot && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                {editingBot.displayName} — Script
              </h2>
              <p className="text-xs text-white/50 mt-0.5 tabular-nums">
                Prefix: {compiledPreview.prefix} or / · {compiledPreview.commandList.length}{' '}
                {compiledPreview.commandList.length === 1 ? 'command' : 'commands'} ·{' '}
                {scriptCode.split('\n').length} lines
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openEditBotProfile(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 cursor-pointer"
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() => openReactionRoles(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SmilePlus className="w-3.5 h-3.5 text-white/70" />
                <span>Reaction Roles</span>
              </button>
              <button
                type="button"
                disabled={savingScript}
                onClick={() => void handleSaveBotScript(!scriptEnabled)}
                className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  scriptEnabled
                    ? 'bg-white/[0.1] border-white/25 text-white'
                    : 'bg-white/[0.03] border-white/10 text-white/55 hover:text-white'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{scriptEnabled ? 'Active' : 'Paused'}</span>
              </button>
              <button
                type="button"
                disabled={savingScript || loadingScript}
                onClick={() => void handleSaveBotScript()}
                className="h-10 sm:h-8 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                {savingScript ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <label htmlFor="bot-template-select" className="text-xs text-white/55">
                Template:
              </label>
              <select
                id="bot-template-select"
                defaultValue=""
                onChange={(e) => {
                  const tpl = BOT_CODE_TEMPLATES.find((t) => t.id === e.target.value);
                  if (!tpl) return;
                  setScriptCode(tpl.code);
                  setStatusMsg(`Loaded "${tpl.name}". Save to apply.`);
                  setErrorMsg('');
                  e.target.value = '';
                }}
                className="flex-1 sm:flex-initial h-10 sm:h-8 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none cursor-pointer"
              >
                <option value="" disabled className="bg-[#111]">
                  Choose a starter...
                </option>
                {BOT_CODE_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id} className="bg-[#111]">
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadBotApiDocumentationPdf(editingBot?.displayName);
                  setStatusMsg('Downloaded Talky v3 Bot API Reference PDF.');
                }}
                className="h-8 px-2.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-xs font-medium text-indigo-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download API PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDocs((v) => !v)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-white/75 hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{showDocs ? 'Hide Docs' : 'Script Docs'}</span>
              </button>
            </div>
          </div>

          {showDocs && (
            <div className="rounded-xl bg-black/55 border border-white/12 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div>
                  <h4 className="text-xs font-semibold text-white">Talky v3 Bot API Quick Reference</h4>
                  <p className="text-[11px] text-white/55">
                    Includes typed slash command boxes, interactive embeds/buttons/menus, temporary private channels, GIFs, images, and storage.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadBotApiDocumentationPdf(editingBot?.displayName);
                    setStatusMsg('Downloaded Talky v3 Bot API Reference PDF.');
                  }}
                  className="h-7 px-2.5 rounded-md bg-white text-black hover:bg-neutral-200 text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>Full PDF Guide</span>
                </button>
              </div>

              <div className="text-[11px] font-mono text-white/80 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="space-y-1 rounded-lg bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-indigo-200 font-semibold font-sans text-xs mb-1">
                    1. Slash Commands &amp; Field Boxes
                  </div>
                  <div>bot.command(&apos;ticket&apos;, &#123; description, options: [...] &#125;, fn)</div>
                  <div className="text-white/55">
                    types: string | integer | number | boolean | choice | user | channel | role
                  </div>
                  <div>ctx.getString(&apos;reason&apos;) / ctx.getNumber(&apos;mins&apos;)</div>
                  <div>ctx.getBoolean(&apos;private&apos;) / ctx.getUser(&apos;target&apos;)</div>
                  <div>ctx.getChannel(&apos;room&apos;) / ctx.getRole(&apos;role&apos;)</div>
                </div>

                <div className="space-y-1 rounded-lg bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-emerald-200 font-semibold font-sans text-xs mb-1">
                    2. Interactive UI (Embeds, Buttons &amp; Menus)
                  </div>
                  <div>bot.ui.embed(&#123; title, description, color, fields, image &#125;)</div>
                  <div>bot.ui.button(&#123; id, label, style, emoji, url &#125;)</div>
                  <div>bot.ui.select(&#123; id, placeholder, options, maxValues &#125;)</div>
                  <div>bot.button(&apos;btn_id&apos;, fn) / bot.select(&apos;sel_id&apos;, fn)</div>
                  <div>await ctx.sendUI(&#123; embeds, components &#125;) / ctx.updateMessage(...)</div>
                </div>

                <div className="space-y-1 rounded-lg bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-amber-200 font-semibold font-sans text-xs mb-1">
                    3. Channels, Voice Rooms &amp; Channel Perms
                  </div>
                  <div>await ctx.createChannel(&#123; name, kind: &apos;text&apos;|&apos;voice&apos;|&apos;media&apos;, private, allowedRoles &#125;)</div>
                  <div>await ctx.createVoiceChannel(&#123; name, private, allowedRoles, roleOverwrites &#125;)</div>
                  <div>await ctx.createTempChannel(&#123; name, kind, durationSeconds, allowedUsers, allowedRoles &#125;)</div>
                  <div>await ctx.setChannelPerms(roleOrUserOrEveryone, &#123; viewChannel, sendMessages, connectVoice &#125;, chId?)</div>
                  <div>await ctx.clearChannelPerms(target, chId?) / ctx.getChannelPerms(chId?) / ctx.deleteChannel(chId)</div>
                </div>

                <div className="space-y-1 rounded-lg bg-white/[0.03] border border-white/[0.06] p-2.5">
                  <div className="text-sky-200 font-semibold font-sans text-xs mb-1">
                    4. Roles, Role Perms, Media &amp; DB
                  </div>
                  <div>await ctx.createRole(&#123; name, color, hoist, permissions &#125;) / ctx.deleteRole(role)</div>
                  <div>await ctx.setRolePerms(role, &#123; sendMessages, connectVoice, screenShareVoice &#125;) / ctx.updateRole(...)</div>
                  <div>await ctx.sendGif(&apos;celebrate&apos;, &apos;Nice!&apos;) / await ctx.sendWebImage(&apos;neon city&apos;)</div>
                  <div>await ctx.bulkDelete(10) / ctx.ban(u) / ctx.timeout(60, u)</div>
                  <div>await ctx.db.get/set/incr/has/keys/push/deletePrefix(...)</div>
                </div>
              </div>
            </div>
          )}

          {compiledPreview.compileError && (
            <div className="rounded-lg bg-rose-500/12 border border-rose-400/25 px-3 py-2 text-xs font-mono text-rose-200">
              {compiledPreview.compileError}
            </div>
          )}

          {loadingScript ? (
            <div className="h-72 rounded-lg bg-black/60 border border-white/10 flex items-center justify-center gap-2 text-xs text-white/55">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading script...</span>
            </div>
          ) : (
            <textarea
              value={scriptCode}
              spellCheck={false}
              onChange={(e) => setScriptCode(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
                  e.preventDefault();
                  void handleSaveBotScript();
                  return;
                }
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const next = `${scriptCode.slice(0, start)}  ${scriptCode.slice(end)}`;
                  setScriptCode(next);
                  requestAnimationFrame(() => {
                    el.selectionStart = el.selectionEnd = start + 2;
                  });
                }
              }}
              rows={16}
              aria-label="Bot JavaScript code editor"
              className="w-full rounded-lg bg-[#08080a] border border-white/12 focus:border-white/35 focus:outline-none p-3.5 font-mono text-xs leading-relaxed text-white/90 resize-y"
            />
          )}

          {/* Compact Test Bar + Logs */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <select
                value={testServerId}
                onChange={(e) => setTestServerId(e.target.value)}
                aria-label="Target server for bot test"
                className="h-10 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none sm:w-44"
              >
                {invitableServers.length === 0 ? (
                  <option value="" className="bg-[#111]">
                    No owned servers
                  </option>
                ) : (
                  invitableServers.map((srv) => (
                    <option key={srv.id} value={srv.id} className="bg-[#111]">
                      {srv.name}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleRunBotTest();
                  }
                }}
                placeholder="Test command, button, select, or reaction (e.g. /ticket action:create reason:&quot;help&quot;, btn:ticket_claim, +👍)"
                className="flex-1 min-w-0 h-10 sm:h-9 px-3 rounded-lg discord-glass-input font-mono text-[16px] sm:text-xs text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={runningTest || Boolean(compiledPreview.compileError)}
                onClick={() => void handleRunBotTest()}
                className="h-10 sm:h-9 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {runningTest ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>Test</span>
              </button>
            </div>

            <div className="rounded-lg bg-black/50 border border-white/10 p-3">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08]">
                <span className="text-xs font-medium text-white/60">Output</span>
                <button
                  type="button"
                  onClick={() => editingBot && clearBotLogs(editingBot.id)}
                  className="text-[11px] text-white/45 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="mt-2 h-24 overflow-y-auto space-y-1 font-mono text-[11px] pr-1">
                {botLogs.length === 0 ? (
                  <p className="text-white/35">No output yet.</p>
                ) : (
                  botLogs.map((log) => (
                    <div
                      key={log.id}
                      className={
                        log.level === 'error'
                          ? 'text-rose-300'
                          : log.level === 'warn'
                            ? 'text-amber-200'
                            : 'text-white/80'
                      }
                    >
                      <span className="text-white/35 mr-1.5 tabular-nums">
                        [{new Date(log.timestamp).toLocaleTimeString()}]
                      </span>
                      <span>{log.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REACTION ROLES MODE */}
      {mode === 'reaction-roles' && editingBot && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">
                {editingBot.displayName} — Reaction Roles
              </h2>
              <p className="text-xs text-white/50 mt-0.5 tabular-nums">
                {rrRules.filter((r) => r.emoji.trim() && (r.roleId || r.roleName.trim())).length}{' '}
                configured
                {Object.keys(rrPanelMessageIds).length > 0
                  ? ` · ${Object.keys(rrPanelMessageIds).length} ${
                      Object.keys(rrPanelMessageIds).length === 1 ? 'panel' : 'panels'
                    }`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openEditBotProfile(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 cursor-pointer"
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() => openEditBotCode(editingBot)}
                className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 cursor-pointer"
              >
                Script
              </button>
              <button
                type="button"
                disabled={rrSaving || rrLoading}
                onClick={() => void handleSaveReactionRoles(!rrEnabled)}
                className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  rrEnabled
                    ? 'bg-white/[0.1] border-white/25 text-white'
                    : 'bg-white/[0.03] border-white/10 text-white/55 hover:text-white'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{rrEnabled ? 'Active' : 'Paused'}</span>
              </button>
              <button
                type="button"
                disabled={rrSaving || rrLoading}
                onClick={() => void handleSaveReactionRoles()}
                className="h-10 sm:h-8 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                {rrSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {rrLoading ? (
            <div className="h-44 rounded-lg bg-white/[0.02] border border-white/10 flex items-center justify-center gap-2 text-xs text-white/55">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Loading reaction roles...</span>
            </div>
          ) : (
            <>
              {/* Scope & Server Context */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="rr-server-select"
                    className="block text-xs font-medium text-white/75"
                  >
                    Server
                  </label>
                  <select
                    id="rr-server-select"
                    value={selectedRrServer?.id || ''}
                    onChange={(e) => {
                      const nextSrv =
                        invitableServers.find((s) => s.id === e.target.value) || null;
                      setRrServerId(e.target.value);
                      const firstCh =
                        nextSrv?.items.find(
                          (i): i is ServerChannelItem =>
                            i.type === 'channel' && i.kind !== 'voice',
                        ) || null;
                      setRrChannelId(firstCh?.id || '');
                    }}
                    className="w-full h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none cursor-pointer"
                  >
                    {invitableServers.length === 0 ? (
                      <option value="" className="bg-[#111]">
                        No owned servers
                      </option>
                    ) : (
                      invitableServers.map((srv) => (
                        <option key={srv.id} value={srv.id} className="bg-[#111]">
                          {srv.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-white/75">
                    Apply reactions on
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRrMode('panels')}
                      className={`h-11 sm:h-9 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        rrMode === 'panels'
                          ? 'bg-white/[0.12] border-white/40 text-white'
                          : 'bg-white/[0.02] border-white/10 text-white/65 hover:text-white'
                      }`}
                    >
                      Panel messages
                    </button>
                    <button
                      type="button"
                      onClick={() => setRrMode('all')}
                      className={`h-11 sm:h-9 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                        rrMode === 'all'
                          ? 'bg-white/[0.12] border-white/40 text-white'
                          : 'bg-white/[0.02] border-white/10 text-white/65 hover:text-white'
                      }`}
                    >
                      Any message
                    </button>
                  </div>
                </div>
              </div>

              {/* Emoji -> Role Rules */}
              <div className="space-y-2 border-t border-white/[0.08] pt-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-white/75">
                    Emoji to Role rules
                  </span>
                  {Object.keys(rrPanelMessageIds).length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleSaveReactionRoles(rrEnabled, {})}
                      className="text-[11px] text-white/50 hover:text-white cursor-pointer"
                    >
                      Clear posted panel links
                    </button>
                  )}
                </div>

                <div className="divide-y divide-white/[0.08] border-y border-white/[0.08]">
                  {rrRules.map((rule) => {
                    const parsedCustom = parseCustomReactionKey(
                      rule.emoji,
                      selectedRrServer?.customEmojis,
                    );
                    const matchedRole =
                      selectedRrServer?.roles.find(
                        (r) =>
                          (rule.roleId && r.id === rule.roleId) ||
                          (rule.roleName &&
                            r.name.trim().toLowerCase() ===
                              rule.roleName.trim().toLowerCase()),
                      ) || null;
                    const isCustomNew =
                      Boolean(rrCustomNewRoleIds[rule.id]) ||
                      (!matchedRole && Boolean(rule.roleName.trim()));

                    return (
                      <div
                        key={rule.id}
                        className="py-3 sm:py-2.5 flex items-center gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() => setRrEmojiPickerRuleId(rule.id)}
                          aria-label="Pick reaction emoji"
                          className="h-11 w-12 sm:h-9 sm:w-12 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/12 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          {parsedCustom ? (
                            <CustomEmojiImg
                              name={parsedCustom.emoji?.name || 'emoji'}
                              url={parsedCustom.emoji?.url || null}
                              className="w-5 h-5"
                            />
                          ) : (
                            <TwemojiImg
                              emoji={rule.emoji || '👍'}
                              className="w-5 h-5"
                            />
                          )}
                        </button>

                        <span className="text-xs text-white/35 hidden sm:inline">→</span>

                        {isCustomNew ? (
                          <div className="flex-1 min-w-0 flex items-center gap-1.5">
                            <input
                              type="text"
                              maxLength={32}
                              value={rule.roleName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRrRules((prev) =>
                                  prev.map((item) =>
                                    item.id === rule.id
                                      ? { ...item, roleId: undefined, roleName: val }
                                      : item,
                                  ),
                                );
                              }}
                              placeholder="New role name (e.g. Gamer)"
                              className="flex-1 min-w-0 h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                            />
                            {(selectedRrServer?.roles.length || 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setRrCustomNewRoleIds((prev) => {
                                    const next = { ...prev };
                                    delete next[rule.id];
                                    return next;
                                  });
                                  setRrRules((prev) =>
                                    prev.map((item) =>
                                      item.id === rule.id
                                        ? { ...item, roleId: undefined, roleName: '' }
                                        : item,
                                    ),
                                  );
                                }}
                                aria-label="Choose existing role"
                                className="h-11 sm:h-9 px-3 sm:px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs sm:text-[11px] text-white/70 hover:text-white shrink-0 cursor-pointer"
                              >
                                List
                              </button>
                            )}
                          </div>
                        ) : (
                          <select
                            value={matchedRole?.id || ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '__new__') {
                                setRrCustomNewRoleIds((prev) => ({
                                  ...prev,
                                  [rule.id]: true,
                                }));
                                setRrRules((prev) =>
                                  prev.map((item) =>
                                    item.id === rule.id
                                      ? { ...item, roleId: undefined, roleName: '' }
                                      : item,
                                  ),
                                );
                                return;
                              }
                              const picked = selectedRrServer?.roles.find(
                                (r) => r.id === val,
                              );
                              setRrRules((prev) =>
                                prev.map((item) =>
                                  item.id === rule.id
                                    ? {
                                        ...item,
                                        roleId: picked?.id,
                                        roleName: picked?.name || '',
                                      }
                                    : item,
                                ),
                              );
                            }}
                            aria-label="Target role"
                            className="flex-1 min-w-0 h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none cursor-pointer"
                          >
                            <option value="" className="bg-[#111]">
                              Choose role...
                            </option>
                            {(selectedRrServer?.roles || [])
                              .filter((role) => !isBotRestrictedStaffRole(role))
                              .map((role) => (
                                <option key={role.id} value={role.id} className="bg-[#111]">
                                  {role.name}
                                </option>
                              ))}
                            <option value="__new__" className="bg-[#111]">
                              + Create new role...
                            </option>
                          </select>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setRrRules((prev) => {
                              const next = prev.filter((item) => item.id !== rule.id);
                              return next.length > 0 ? next : [makeNewReactionRoleRule([])];
                            });
                          }}
                          aria-label="Remove rule"
                          className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg text-white/45 hover:text-rose-300 hover:bg-rose-500/15 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setRrRules((prev) => [...prev, makeNewReactionRoleRule(prev)])
                  }
                  className="h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/90 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add rule</span>
                </button>
              </div>

              {/* Post Reaction Role Panel */}
              <div className="space-y-3 border-t border-white/[0.08] pt-4">
                <div className="space-y-0.5">
                  <h3 className="text-xs font-semibold text-white">
                    Post reaction panel
                  </h3>
                  <p className="text-xs text-white/50">
                    Sends a message with bot reactions ready for members to click. Missing roles are created automatically.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2.5">
                  <select
                    value={selectedRrChannel?.id || ''}
                    onChange={(e) => setRrChannelId(e.target.value)}
                    aria-label="Target channel for reaction panel"
                    className="h-11 sm:h-9 px-2.5 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white focus:outline-none cursor-pointer"
                  >
                    {selectedRrChannels.length === 0 ? (
                      <option value="" className="bg-[#111]">
                        No text channels
                      </option>
                    ) : (
                      selectedRrChannels.map((ch) => (
                        <option key={ch.id} value={ch.id} className="bg-[#111]">
                          # {ch.name}
                        </option>
                      ))
                    )}
                  </select>

                  <input
                    type="text"
                    maxLength={140}
                    value={rrPanelTitle}
                    onChange={(e) => setRrPanelTitle(e.target.value)}
                    placeholder="Panel message header"
                    className="h-11 sm:h-9 px-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-2">
                  <span className="text-[11px] text-white/45">
                    Custom reaction scripts also run alongside these rules.
                  </span>
                  <button
                    type="button"
                    disabled={rrPosting || !selectedRrServer || !selectedRrChannel}
                    onClick={() => void handlePostReactionPanel()}
                    className="h-11 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {rrPosting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Posting...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          Post to #{selectedRrChannel?.name || 'channel'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Activity Log */}
              <div className="rounded-lg bg-black/50 border border-white/10 p-3">
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/[0.08]">
                  <span className="text-xs font-medium text-white/60">Output</span>
                  <button
                    type="button"
                    onClick={() => clearBotLogs(editingBot.id)}
                    className="text-[11px] text-white/45 hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="mt-2 h-24 overflow-y-auto space-y-1 font-mono text-[11px] pr-1">
                  {botLogs.length === 0 ? (
                    <p className="text-white/35">No output yet.</p>
                  ) : (
                    botLogs.map((log) => (
                      <div
                        key={log.id}
                        className={
                          log.level === 'error'
                            ? 'text-rose-300'
                            : log.level === 'warn'
                              ? 'text-amber-200'
                              : 'text-white/80'
                        }
                      >
                        <span className="text-white/35 mr-1.5 tabular-nums">
                          [{new Date(log.timestamp).toLocaleTimeString()}]
                        </span>
                        <span>{log.message}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* INVITE TO SERVER MODAL */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {inviteModalBot && (
              <motion.div
                key="bot-invite-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setInviteModalBot(null)}
                role="dialog"
                aria-modal="true"
                aria-label={`Invite ${inviteModalBot.displayName}`}
                className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 4 }}
                  onClick={(e) => e.stopPropagation()}
                  className="discord-glass-popover w-full max-w-md rounded-xl border border-white/15 p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-white">
                        Invite {inviteModalBot.displayName}
                      </h2>
                      <p className="text-xs text-white/50 mt-0.5">
                        Choose which of your own servers to add this bot to.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInviteModalBot(null)}
                      aria-label="Close"
                      className="w-7 h-7 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {invitableServers.length === 0 ? (
                      <p className="text-xs text-white/55 py-2">
                        You can only add bots to servers you own. Create a server first to add this bot.
                      </p>
                    ) : (
                      invitableServers.map((srv) => {
                        const active = (serverMemberIdsMap[srv.id] || []).includes(inviteModalBot.id);
                        const busy = busyServerId === srv.id;
                        return (
                          <div
                            key={srv.id}
                            className="px-3 py-2.5 rounded-lg bg-white/[0.03] border border-white/10 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-white truncate">
                                {srv.name}
                              </p>
                              <p className="text-[11px] text-white/45">
                                {active ? 'Added' : 'Not added'}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleToggleBotServerMembership(inviteModalBot, srv.id)
                              }
                              className={`h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200'
                                  : 'bg-white text-black hover:bg-neutral-200'
                              }`}
                            >
                              {busy ? '...' : active ? 'Remove' : 'Add'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* Crop Modal */}
      {pendingCrop && (
        <MediaCropModal
          kind={pendingCrop.target}
          src={pendingCrop.src}
          isGif={pendingCrop.isGif}
          onCancel={() => setPendingCrop(null)}
          onApply={handleCropApplied}
        />
      )}

      {/* Reaction Role Emoji Picker Portal */}
      {typeof document !== 'undefined' &&
        rrEmojiPickerRuleId &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Choose reaction emoji"
            onClick={() => setRrEmojiPickerRuleId(null)}
            className="fixed inset-0 z-[120] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <div onClick={(e) => e.stopPropagation()}>
              <EmojiBoard
                title="Pick Reaction Emoji"
                customEmojis={selectedRrServer?.customEmojis}
                serverName={selectedRrServer?.name}
                onSelect={(emojiChar) => {
                  const targetRuleId = rrEmojiPickerRuleId;
                  setRrRules((prev) =>
                    prev.map((item) =>
                      item.id === targetRuleId ? { ...item, emoji: emojiChar } : item,
                    ),
                  );
                  setRrEmojiPickerRuleId(null);
                }}
                onSelectCustomEmoji={(customEmoji) => {
                  const targetRuleId = rrEmojiPickerRuleId;
                  const key = buildCustomReactionKey(customEmoji.id);
                  setRrRules((prev) =>
                    prev.map((item) =>
                      item.id === targetRuleId ? { ...item, emoji: key } : item,
                    ),
                  );
                  setRrEmojiPickerRuleId(null);
                }}
              />
            </div>
          </div>,
          document.body,
        )}

      {/* Web Image Search Modal */}
      <ImageSearchModal
        open={Boolean(imageSearchTarget)}
        title={
          imageSearchTarget === 'banner'
            ? 'Search Bot Banner'
            : 'Search Bot Icon'
        }
        quickQueries={
          imageSearchTarget === 'banner'
            ? ['minimalist dark abstract', 'gradient dark texture', 'night sky stars', 'monochrome landscape']
            : ['minimalist logo', 'robot illustration', 'pixel icon', 'monochrome avatar']
        }
        onSelectFile={(file) => {
          if (!imageSearchTarget) return;
          handlePickedFile(imageSearchTarget, file);
        }}
        onClose={() => setImageSearchTarget(null)}
      />
    </div>
  );
}
