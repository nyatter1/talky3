import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Code2,
  Globe,
  Loader2,
  Play,
  Plus,
  Power,
  Save,
  Server as ServerIcon,
  Sparkles,
  Terminal,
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
import { PresenceDot } from './StatusIndicator';
import { BotBadgeInline } from './BadgeStrip';
import { ImageSearchModal } from './ImageSearchModal';
import { MediaCropModal, type CropApplyResult } from './MediaCropModal';
import {
  BOT_CODE_TEMPLATES,
  DEFAULT_BOT_CODE,
  clearBotLogs,
  compileBotScript,
  fetchBotScript,
  saveBotScript,
  subscribeToBotLogs,
  testRunBotCommand,
  type BotLogEntry,
} from '../lib/botRuntime';
import type { ServerChannelItem } from '../lib/serverStyles';

interface BotAuthSettingsTabProps {
  user: UserProfile;
  servers: ServerProfile[];
}

type BotWizardStep = 1 | 2 | 3 | 4;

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
  const [mode, setMode] = useState<'list' | 'create' | 'edit-bot' | 'edit-code'>('list');
  const [wizardStep, setWizardStep] = useState<BotWizardStep>(1);
  const [draftForm, setDraftForm] = useState<DraftBotForm>(createEmptyDraftBot);
  const [editingBotId, setEditingBotId] = useState<string | null>(null);
  const [choiceBot, setChoiceBot] = useState<UserProfile | null>(null);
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

  // Bot JS Studio IDE state
  const [scriptCode, setScriptCode] = useState<string>(DEFAULT_BOT_CODE);
  const [scriptEnabled, setScriptEnabled] = useState<boolean>(true);
  const [loadingScript, setLoadingScript] = useState<boolean>(false);
  const [savingScript, setSavingScript] = useState<boolean>(false);
  const [runningTest, setRunningTest] = useState<boolean>(false);
  const [testInput, setTestInput] = useState<string>('/ping');
  const [testServerId, setTestServerId] = useState<string>('');
  const [botLogs, setBotLogs] = useState<BotLogEntry[]>([]);
  const [showDocs, setShowDocs] = useState<boolean>(false);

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

  useEffect(() => {
    if (mode !== 'edit-code' || !editingBotId) return;
    return subscribeToBotLogs(editingBotId, setBotLogs);
  }, [mode, editingBotId]);

  const invitableServers = useMemo(
    () => servers.filter((srv) => canInviteBotToServer(user, srv)),
    [servers, user],
  );

  function startCreateFlow() {
    setErrorMsg('');
    setStatusMsg('');
    setEditingBotId(null);
    setDraftForm(createEmptyDraftBot());
    setWizardStep(1);
    setMode('create');
  }

  function openEditBotProfile(bot: UserProfile) {
    setChoiceBot(null);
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
    setChoiceBot(null);
    setEditingBotId(bot.id);
    setErrorMsg('');
    setStatusMsg('');
    setMode('edit-code');
    setLoadingScript(true);
    const botServers = servers.filter((s) =>
      (serverMemberIdsMap[s.id] || []).includes(bot.id),
    );
    setTestServerId(botServers[0]?.id || servers[0]?.id || '');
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
            ? `Deployed ${res.script?.commands.length ?? 0} commands & ${res.script?.events.length ?? 0} events live for ${editingBot.displayName}!`
            : `Bot code saved (runtime paused).`,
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
      const targetSrv = servers.find((s) => s.id === testServerId) || servers[0] || null;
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
      setErrorMsg('Give your bot a name in Step 1.');
      setWizardStep(1);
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
      setStatusMsg(`Bot "${draftForm.displayName.trim()}" created and online 24/7!`);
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
      setStatusMsg('Bot appearance & bio updated.');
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
      setStatusMsg(`Deleted bot "${bot.displayName}".`);
    } finally {
      setDeletingBotId(null);
    }
  }

  const wizardSteps: { step: BotWizardStep; label: string }[] = [
    { step: 1, label: 'Bot Icon' },
    { step: 2, label: 'Banner' },
    { step: 3, label: 'Bio' },
    { step: 4, label: 'Invite' },
  ];

  return (
    <div className="space-y-6">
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

      {/* Top Header */}
      <div className="border-b border-white/10 pb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-[18px] font-bold tracking-tight text-white flex items-center gap-2"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            <span>BotAUTH</span>
          </h1>
          <p className="mt-1 text-xs text-white/55">
            Create custom 24/7 online bots, search Google Images for icons &amp; banners, and invite them to servers.
          </p>
        </div>

        {mode === 'list' ? (
          <button
            type="button"
            onClick={startCreateFlow}
            className="mac-glass-button glass-sheen-layer h-9 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Bot</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setMode('list');
              setErrorMsg('');
            }}
            className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/85 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Bots</span>
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-rose-500/15 border border-rose-400/30 px-3.5 py-2.5 text-xs font-medium text-rose-200">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/30 px-3.5 py-2.5 text-xs font-medium text-emerald-200 flex items-center justify-between gap-2">
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg('')}
            className="text-emerald-200/70 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* LIST MODE */}
      {mode === 'list' && (
        <div className="space-y-4">
          {bots.length === 0 ? (
            <div className="mac-glass-subtle rounded-2xl border border-white/10 p-8 flex flex-col items-center text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/20 border border-indigo-400/35 flex items-center justify-center text-indigo-200">
                <Bot className="w-7 h-7" />
              </div>
              <div className="space-y-1.5 max-w-sm">
                <h2 className="text-base font-bold text-white">No Bots Created Yet</h2>
                <p className="text-xs text-white/55 leading-relaxed">
                  Create your first bot in 4 quick steps — choose a Google image or upload an icon, set a banner &amp; bio, and invite it to any server. Invited bots stay online 24/7.
                </p>
              </div>
              <button
                type="button"
                onClick={startCreateFlow}
                className="mac-glass-button glass-sheen-layer h-10 px-5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create First Bot</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {bots.map((bot) => {
                const invitedCount = servers.filter((s) =>
                  (serverMemberIdsMap[s.id] || []).includes(bot.id),
                ).length;
                const confirmingDelete = confirmDeleteId === bot.id;

                return (
                  <div
                    key={bot.id}
                    className="mac-glass-subtle rounded-2xl border border-white/12 overflow-hidden"
                  >
                    <div className="relative h-16 overflow-hidden">
                      <BannerMedia
                        bannerUrl={bot.bannerUrl}
                        bannerColor={bot.bannerColor}
                        bannerCrop={bot.bannerCrop}
                        heightClass="h-16"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                      <div className="absolute top-2.5 right-3 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-black/65 border border-emerald-400/35 text-[10px] font-bold text-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span>ONLINE 24/7</span>
                      </div>
                    </div>

                    <div className="px-4 pb-4">
                      <div className="-mt-7 flex flex-wrap items-end justify-between gap-3">
                        <div className="flex items-end gap-3 min-w-0">
                          <div className="relative shrink-0 rounded-full ring-4 ring-[#121212]">
                            <AvatarMedia
                              avatarUrl={bot.avatarUrl}
                              avatarColor={bot.avatarColor}
                              avatarCrop={bot.avatarCrop}
                              sizeClass="w-14 h-14"
                              logoClass="w-7 h-7"
                            />
                            <PresenceDot
                              status="online"
                              size="sm"
                              ringColor="#121212"
                              className="absolute -bottom-0.5 -right-0.5 z-20"
                            />
                          </div>
                          <div className="min-w-0 pt-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h3 className="text-sm font-bold text-white truncate">
                                {bot.displayName}
                              </h3>
                              <BotBadgeInline isBot compact />
                            </div>
                            <p className="text-[11px] text-white/50 truncate">
                              @{bot.username} · {invitedCount}{' '}
                              {invitedCount === 1 ? 'server' : 'servers'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 pt-2">
                          <button
                            type="button"
                            onClick={() => openEditBotCode(bot)}
                            className="h-8 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <Code2 className="w-3.5 h-3.5" />
                            <span>Code</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setInviteModalBot(bot)}
                            className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/12 text-xs font-semibold text-white/90 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <ServerIcon className="w-3.5 h-3.5 text-emerald-300" />
                            <span>Invite</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setChoiceBot(bot)}
                            className="mac-glass-button glass-sheen-layer h-8 px-3.5 rounded-lg text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                          >
                            Edit Bot
                          </button>
                          {confirmingDelete ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingBotId === bot.id}
                                onClick={() => void handleDeleteBot(bot)}
                                className="h-8 px-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                              >
                                {deletingBotId === bot.id ? '...' : 'Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="h-8 px-2 rounded-lg text-xs text-white/65 hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(bot.id)}
                              aria-label={`Delete ${bot.displayName}`}
                              className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-white/55 hover:text-rose-200 flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {bot.aboutMe.trim() && (
                        <p className="mt-3 text-xs text-white/70 leading-relaxed line-clamp-2">
                          {bot.aboutMe}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4-STEP CREATE BOT WIZARD */}
      {mode === 'create' && (
        <div className="space-y-5">
          {/* Stepper Bar */}
          <div className="grid grid-cols-4 gap-2">
            {wizardSteps.map((s) => {
              const active = wizardStep === s.step;
              const done = wizardStep > s.step;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setWizardStep(s.step)}
                  className={`rounded-xl px-2.5 py-2 border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/[0.12] border-white/40 text-white'
                      : done
                        ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                        : 'bg-black/35 border-white/10 text-white/50 hover:text-white/80'
                  }`}
                >
                  <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    Step {s.step}
                  </p>
                  <p className="text-xs font-semibold truncate">{s.label}</p>
                </button>
              );
            })}
          </div>

          <div className="mac-glass-subtle rounded-2xl border border-white/12 p-5 space-y-5">
            {wizardStep === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Step 1 — Choose Bot Name &amp; Icon
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Name your bot and upload a picture or search Google Images to pick one instantly.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="create-bot-name"
                    className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
                  >
                    Bot Name
                  </label>
                  <input
                    id="create-bot-name"
                    type="text"
                    maxLength={32}
                    value={draftForm.displayName}
                    onChange={(e) =>
                      setDraftForm((p) => ({ ...p, displayName: e.target.value }))
                    }
                    placeholder="e.g. Talky Helper"
                    className="w-full h-10 px-3 rounded-xl discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/50"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="group relative w-20 h-20 rounded-full overflow-hidden border border-white/20 bg-black/50 shrink-0 cursor-pointer"
                  >
                    <AvatarMedia
                      avatarUrl={draftForm.avatarUrl}
                      avatarColor={draftForm.avatarColor}
                      avatarCrop={draftForm.avatarCrop}
                      sizeClass="w-20 h-20"
                      logoClass="w-10 h-10"
                    />
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <Camera className="w-5 h-5 text-white" />
                    </div>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="mac-glass-button glass-sheen-layer h-9 px-3.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      Upload Icon
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageSearchTarget('avatar')}
                      className="h-9 px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-sky-300" />
                      <span>Select from Google</span>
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
                        className="h-9 px-3 rounded-xl text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {wizardStep === 2 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Step 2 — Choose Bot Banner
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Upload a banner image, search Google Images, or pick a solid color.
                  </p>
                </div>

                <div className="rounded-xl overflow-hidden border border-white/15">
                  <BannerMedia
                    bannerUrl={draftForm.bannerUrl}
                    bannerColor={draftForm.bannerColor}
                    bannerCrop={draftForm.bannerCrop}
                    heightClass="h-32"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    className="mac-glass-button glass-sheen-layer h-9 px-3.5 rounded-xl text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                  >
                    Upload Banner
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageSearchTarget('banner')}
                    className="h-9 px-3.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-300" />
                    <span>Select from Google</span>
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
                      className="h-9 px-3 rounded-xl text-xs font-medium text-white/60 hover:text-white hover:bg-white/[0.08] cursor-pointer"
                    >
                      Remove Image
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap pt-1">
                  {AVATAR_COLORS.map((c) => {
                    const active = !draftForm.bannerUrl && draftForm.bannerColor === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Select bot banner color ${c}`}
                        onClick={() =>
                          setDraftForm((p) => ({
                            ...p,
                            bannerUrl: null,
                            bannerBlob: null,
                            bannerColor: c,
                          }))
                        }
                        className={`w-6 h-6 rounded-md cursor-pointer transition-transform hover:scale-105 ${
                          active
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]'
                            : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {wizardStep === 3 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Step 3 — Choose Bot Bio
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Describe what your bot does on Talky v3.
                  </p>
                </div>

                <div className="relative">
                  <textarea
                    rows={4}
                    maxLength={280}
                    value={draftForm.bio}
                    onChange={(e) =>
                      setDraftForm((p) => ({ ...p, bio: e.target.value }))
                    }
                    placeholder="Hello! I am an automated Talky bot running 24/7..."
                    className="w-full p-3 pb-7 rounded-xl discord-glass-input text-[16px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-white/50 resize-none"
                  />
                  <span className="absolute right-3 bottom-2 text-[11px] text-white/45 tabular-nums">
                    {280 - draftForm.bio.length}
                  </span>
                </div>

                {/* Live Bot Card Preview */}
                <div className="rounded-xl bg-black/45 border border-white/12 overflow-hidden">
                  <BannerMedia
                    bannerUrl={draftForm.bannerUrl}
                    bannerColor={draftForm.bannerColor}
                    bannerCrop={draftForm.bannerCrop}
                    heightClass="h-20"
                  />
                  <div className="px-4 pb-4">
                    <div className="-mt-7 flex items-end gap-3">
                      <div className="relative shrink-0 rounded-full ring-4 ring-[#0f0f10]">
                        <AvatarMedia
                          avatarUrl={draftForm.avatarUrl}
                          avatarColor={draftForm.avatarColor}
                          avatarCrop={draftForm.avatarCrop}
                          sizeClass="w-14 h-14"
                          logoClass="w-7 h-7"
                        />
                        <PresenceDot
                          status="online"
                          size="sm"
                          ringColor="#0f0f10"
                          className="absolute -bottom-0.5 -right-0.5 z-20"
                        />
                      </div>
                      <div className="min-w-0 pt-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-white truncate">
                            {draftForm.displayName.trim() || 'My Talky Bot'}
                          </span>
                          <BotBadgeInline isBot compact />
                        </div>
                        <p className="text-[11px] text-emerald-300 font-medium">
                          Online 24/7
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 text-xs text-white/75 whitespace-pre-wrap">
                      {draftForm.bio.trim() || 'No bio set yet.'}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {wizardStep === 4 && (
              <div className="space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Step 4 — Create Bot &amp; Invite to Server
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Pick any servers to invite your bot to right away. Once invited, it will stay Online 24/7 in those servers.
                  </p>
                </div>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {invitableServers.length === 0 ? (
                    <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 text-xs text-white/60">
                      You can only invite bots to servers you own or have Administrator permission in. Create your own server or skip this step and invite later.
                    </div>
                  ) : (
                    invitableServers.map((srv) => {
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
                        className={`w-full px-3 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/12 border-emerald-400/40 text-white'
                            : 'bg-black/35 border-white/10 text-white/80 hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white/[0.08] overflow-hidden shrink-0 flex items-center justify-center">
                            {srv.iconUrl ? (
                              <img
                                src={srv.iconUrl}
                                alt={srv.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ServerIcon className="w-4 h-4 text-white/60" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{srv.name}</p>
                            <p className="text-[10px] text-white/45">
                              {(serverMemberIdsMap[srv.id] || []).length} members
                            </p>
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-emerald-400 border-emerald-400 text-black'
                              : 'border-white/25 bg-black/40 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        </span>
                      </button>
                    );
                  })
                  )}
                </div>
              </div>
            )}

            {/* Wizard Footer Navigation */}
            <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (wizardStep === 1) {
                    setMode('list');
                  } else {
                    setWizardStep((s) => (s - 1) as BotWizardStep);
                  }
                }}
                className="h-9 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/85 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{wizardStep === 1 ? 'Cancel' : 'Previous'}</span>
              </button>

              {wizardStep < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (wizardStep === 1 && !draftForm.displayName.trim()) {
                      setErrorMsg('Please enter a bot name first.');
                      return;
                    }
                    setErrorMsg('');
                    setWizardStep((s) => (s + 1) as BotWizardStep);
                  }}
                  className="mac-glass-button glass-sheen-layer h-9 px-4 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Next Step</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreateSubmit()}
                  className="h-9 px-5 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Creating Bot...</span>
                    </>
                  ) : (
                    <>
                      <Bot className="w-3.5 h-3.5" />
                      <span>Create Bot &amp; Invite</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT BOT APPEARANCE & PROFILE MODE */}
      {mode === 'edit-bot' && editingBot && (
        <div className="mac-glass-subtle rounded-2xl border border-white/12 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Editing Bot Profile</span>
                <BotBadgeInline isBot compact />
              </h2>
              <p className="text-[11px] text-white/50">
                Update icon, banner, bio, or server invites for @{editingBot.username}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openEditBotCode(editingBot)}
              className="h-8 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 hover:text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Edit JS Code</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="edit-bot-name"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Bot Name
            </label>
            <input
              id="edit-bot-name"
              type="text"
              maxLength={32}
              value={draftForm.displayName}
              onChange={(e) =>
                setDraftForm((p) => ({ ...p, displayName: e.target.value }))
              }
              className="w-full h-10 px-3 rounded-xl discord-glass-input text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/50"
            />
          </div>

          {/* PFP */}
          <div className="space-y-2">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
              Bot Icon (PFP)
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-white/20 bg-black/50 shrink-0">
                <AvatarMedia
                  avatarUrl={draftForm.avatarUrl}
                  avatarColor={draftForm.avatarColor}
                  avatarCrop={draftForm.avatarCrop}
                  sizeClass="w-16 h-16"
                  logoClass="w-8 h-8"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="mac-glass-button glass-sheen-layer h-8 px-3 rounded-lg text-xs font-semibold text-white cursor-pointer"
                >
                  Upload PFP
                </button>
                <button
                  type="button"
                  onClick={() => setImageSearchTarget('avatar')}
                  className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-sky-300" />
                  <span>Search Google</span>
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
                    className="h-8 px-2.5 rounded-lg text-xs text-white/60 hover:text-white cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Banner */}
          <div className="space-y-2.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
              Bot Banner
            </span>
            <div className="rounded-xl overflow-hidden border border-white/15">
              <BannerMedia
                bannerUrl={draftForm.bannerUrl}
                bannerColor={draftForm.bannerColor}
                bannerCrop={draftForm.bannerCrop}
                heightClass="h-28"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="mac-glass-button glass-sheen-layer h-8 px-3 rounded-lg text-xs font-semibold text-white cursor-pointer"
              >
                Upload Banner
              </button>
              <button
                type="button"
                onClick={() => setImageSearchTarget('banner')}
                className="h-8 px-3 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                <span>Search Google</span>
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
                  className="h-8 px-2.5 rounded-lg text-xs text-white/60 hover:text-white cursor-pointer"
                >
                  Remove Image
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {AVATAR_COLORS.map((c) => {
                const active = !draftForm.bannerUrl && draftForm.bannerColor === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setDraftForm((p) => ({
                        ...p,
                        bannerUrl: null,
                        bannerBlob: null,
                        bannerColor: c,
                      }))
                    }
                    className={`w-6 h-6 rounded-md cursor-pointer ${
                      active
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#141414]'
                        : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                );
              })}
            </div>
          </div>

          {/* Bio */}
          <div className="space-y-1.5">
            <label
              htmlFor="edit-bot-bio"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Bot Bio
            </label>
            <textarea
              id="edit-bot-bio"
              rows={3}
              maxLength={280}
              value={draftForm.bio}
              onChange={(e) => setDraftForm((p) => ({ ...p, bio: e.target.value }))}
              className="w-full p-3 rounded-xl discord-glass-input text-[16px] sm:text-sm text-white focus:outline-none focus:border-white/50 resize-none"
            />
          </div>

          {/* Server Invites */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
              Server Invites (Online 24/7)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {invitableServers.length === 0 ? (
                <p className="col-span-full text-xs text-white/50">
                  You can only invite bots to servers you own or have Administrator permission in.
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
                      className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500/12 border-emerald-400/40 text-white'
                          : 'bg-black/35 border-white/10 text-white/70 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="text-xs font-semibold truncate">{srv.name}</span>
                      <span className="text-[10px] font-bold uppercase shrink-0">
                        {busy ? '...' : active ? 'Invited' : 'Invite'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="h-9 px-3.5 rounded-xl text-xs font-semibold text-white/70 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSaveBotEdits()}
              className="h-9 px-5 rounded-xl bg-white text-black hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>Save Bot Changes</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* JAVASCRIPT BOT CODE STUDIO IDE */}
      {mode === 'edit-code' && editingBot && (
        <div className="mac-glass-subtle rounded-2xl border border-emerald-400/25 p-5 space-y-4">
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
                <Code2 className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm font-bold text-white truncate">
                    {editingBot.displayName} — JS Bot Studio
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border ${
                      scriptEnabled
                        ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                        : 'bg-white/[0.06] border-white/15 text-white/55'
                    }`}
                  >
                    {scriptEnabled ? 'Live Runtime ON' : 'Paused'}
                  </span>
                </div>
                <p className="text-[11px] text-white/55 mt-0.5">
                  Write full JavaScript bots: slash/prefix commands, reaction roles, auto-mod, polls, GIPHY, DMs, channels &amp; database.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openEditBotProfile(editingBot)}
                className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-semibold text-white/80 hover:text-white cursor-pointer"
              >
                Bot Profile
              </button>
              <button
                type="button"
                disabled={savingScript}
                onClick={() => void handleSaveBotScript(!scriptEnabled)}
                className={`h-8 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  scriptEnabled
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25'
                    : 'bg-white/[0.05] border-white/15 text-white/70 hover:text-white'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{scriptEnabled ? 'Enabled' : 'Paused'}</span>
              </button>
              <button
                type="button"
                disabled={savingScript || loadingScript}
                onClick={() => void handleSaveBotScript()}
                className="h-8 px-4 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
              >
                {savingScript ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deploying...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save &amp; Deploy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Starter Templates */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
                Starter Templates (Load Instant Script)
              </span>
              <button
                type="button"
                onClick={() => setShowDocs((v) => !v)}
                className="text-[11px] font-semibold text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>API Reference</span>
                {showDocs ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {BOT_CODE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  title={tpl.description}
                  onClick={() => {
                    setScriptCode(tpl.code);
                    setStatusMsg(`Loaded template "${tpl.name}". Click Save & Deploy to go live!`);
                    setErrorMsg('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-black/45 hover:bg-white/[0.1] border border-white/12 hover:border-white/30 text-left transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <span className="text-xs font-semibold text-white">{tpl.name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/[0.08] text-[9.5px] font-bold text-white/65">
                    {tpl.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Collapsible API Reference */}
          {showDocs && (
            <div className="rounded-xl bg-black/60 border border-sky-400/25 p-3.5 text-[11px] text-white/80 space-y-2">
              <div className="font-bold text-sky-200 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Talky Bot JavaScript SDK Cheat Sheet</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[10.5px]">
                <div className="rounded-lg bg-white/[0.03] border border-white/10 p-2 space-y-1">
                  <div className="text-emerald-300 font-bold">Registration &amp; Events</div>
                  <div>bot.prefix(&apos;!&apos;) — set prefix (/cmd always works)</div>
                  <div>bot.command(&apos;ping&apos;, &#123; description &#125;, async (ctx) =&gt; ...)</div>
                  <div>bot.on(&apos;message&apos; | &apos;messageDelete&apos;, (ctx) =&gt; ...)</div>
                  <div>bot.on(&apos;reactionAdd&apos; | &apos;reactionRemove&apos;, (ctx) =&gt; ...)</div>
                  <div>bot.on(&apos;memberJoin&apos; | &apos;memberLeave&apos;, (ctx) =&gt; ...)</div>
                  <div>bot.on(&apos;ready&apos;, (ctx) =&gt; ...) &amp; bot.every(60, fn)</div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 p-2 space-y-1">
                  <div className="text-sky-300 font-bold">Messaging &amp; Media</div>
                  <div>await ctx.reply(&apos;Hi!&apos;) / ctx.send(&apos;Hello&apos;)</div>
                  <div>await ctx.sendTo(&apos;general&apos;, &apos;Announcement!&apos;)</div>
                  <div>await ctx.sendPoll(&apos;Best?&apos;, [&apos;A&apos;, &apos;B&apos;])</div>
                  <div>await ctx.sendGif(&apos;hype&apos;, &apos;Lets go!&apos;)</div>
                  <div>await ctx.dm(ctx.user, &apos;Secret DM!&apos;)</div>
                  <div>await ctx.react(&apos;🔥&apos;) / ctx.pin() / ctx.delete()</div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 p-2 space-y-1">
                  <div className="text-amber-300 font-bold">Roles, Channels &amp; Moderation</div>
                  <div>await ctx.addRole(&apos;VIP&apos;, ctx.user)</div>
                  <div>await ctx.removeRole(&apos;VIP&apos;, ctx.user)</div>
                  <div>await ctx.toggleRole(&apos;Gamer&apos;) / ctx.hasRole(&apos;Mod&apos;)</div>
                  <div>await ctx.createRole(&#123; name: &apos;Hero&apos;, color: &apos;#f43f5e&apos; &#125;)</div>
                  <div>await ctx.timeout(60, target) / ctx.kick(target)</div>
                  <div>await ctx.createChannel(&apos;tickets&apos;) / ctx.lockChannel(true)</div>
                </div>
                <div className="rounded-lg bg-white/[0.03] border border-white/10 p-2 space-y-1">
                  <div className="text-purple-300 font-bold">Persistent DB &amp; Helpers</div>
                  <div>await ctx.db.set(&apos;key&apos;, value)</div>
                  <div>await ctx.db.get(&apos;key&apos;, defaultValue)</div>
                  <div>await ctx.db.incr(&apos;xp_&apos; + ctx.user.id, 15)</div>
                  <div>await ctx.db.all() / ctx.db.delete(&apos;key&apos;)</div>
                  <div>ctx.args, ctx.rawArgs, ctx.mentions.firstUser</div>
                  <div>ctx.emoji, ctx.emojiMatches(&apos;🎮&apos;), ctx.pick(arr)</div>
                </div>
              </div>
            </div>
          )}

          {/* Code Editor */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-white/55">
                  Prefix: <strong className="text-white">{compiledPreview.prefix}</strong> &amp; <strong className="text-white">/</strong>
                </span>
                {compiledPreview.commandList.map((cmd) => (
                  <span
                    key={cmd.name}
                    className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 font-mono text-[10.5px] text-emerald-200"
                  >
                    /{cmd.name}
                  </span>
                ))}
                {Array.from(compiledPreview.events.keys()).map((ev) => (
                  <span
                    key={ev}
                    className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 font-mono text-[10.5px] text-sky-200"
                  >
                    on:{ev}
                  </span>
                ))}
              </div>
              <span className="text-white/40 font-mono">
                {scriptCode.split('\n').length} lines · Ctrl/Cmd+S to deploy
              </span>
            </div>

            {compiledPreview.compileError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/35 px-3 py-2 text-xs font-mono text-rose-200">
                Syntax Error: {compiledPreview.compileError}
              </div>
            )}

            {loadingScript ? (
              <div className="h-80 rounded-xl bg-black/70 border border-white/10 flex items-center justify-center gap-2 text-xs text-white/60">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading bot script...</span>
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
                rows={18}
                aria-label="Bot JavaScript code editor"
                className="w-full rounded-xl bg-[#070709] border border-white/15 focus:border-emerald-400/50 focus:outline-none p-4 font-mono text-[12.5px] leading-relaxed text-emerald-50 resize-y selection:bg-emerald-500/30"
              />
            )}
          </div>

          {/* Live Test Runner + Console Output */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
            <div className="lg:col-span-5 rounded-xl bg-black/55 border border-white/12 p-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/65 flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 text-emerald-300" />
                <span>Test Command / Event in Server</span>
              </div>
              <select
                value={testServerId}
                onChange={(e) => setTestServerId(e.target.value)}
                aria-label="Target server for bot test"
                className="w-full h-9 px-2.5 rounded-lg discord-glass-input text-xs text-white focus:outline-none"
              >
                {servers.map((srv) => (
                  <option key={srv.id} value={srv.id} className="bg-[#111]">
                    {srv.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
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
                  placeholder="/ping or !roll 20"
                  className="flex-1 min-w-0 h-9 px-3 rounded-lg discord-glass-input font-mono text-xs text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={runningTest || Boolean(compiledPreview.compileError)}
                  onClick={() => void handleRunBotTest()}
                  className="h-9 px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {runningTest ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>Run</span>
                </button>
              </div>
              <p className="text-[10.5px] text-white/45 leading-snug">
                Executes against the live editor code and posts any replies into the server&apos;s first text channel.
              </p>
            </div>

            <div className="lg:col-span-7 rounded-xl bg-black/70 border border-white/12 p-3 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/65 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-sky-300" />
                  <span>Bot Console</span>
                </span>
                <button
                  type="button"
                  onClick={() => editingBot && clearBotLogs(editingBot.id)}
                  className="text-[10.5px] text-white/45 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="mt-2 h-28 overflow-y-auto space-y-1 font-mono text-[11px] pr-1">
                {botLogs.length === 0 ? (
                  <p className="text-white/35 italic">
                    No console logs yet. Save &amp; deploy or run a command to inspect output.
                  </p>
                ) : (
                  botLogs.map((log) => (
                    <div
                      key={log.id}
                      className={
                        log.level === 'error'
                          ? 'text-rose-300'
                          : log.level === 'warn'
                            ? 'text-amber-200'
                            : 'text-emerald-200/90'
                      }
                    >
                      <span className="text-white/35 mr-1.5">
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

      {/* "WHAT WOULD YOU LIKE TO EDIT?" CHOICE MODAL */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {choiceBot && (
              <motion.div
                key="bot-edit-choice-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setChoiceBot(null)}
                role="dialog"
                aria-modal="true"
                aria-label="What would you like to edit?"
                className="fixed inset-0 z-[115] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 4 }}
                  onClick={(e) => e.stopPropagation()}
                  className="discord-glass-popover w-full max-w-md rounded-2xl border border-white/18 p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-white">
                        What would you like to edit?
                      </h2>
                      <p className="text-xs text-white/55 mt-0.5">
                        Choose whether to customize {choiceBot.displayName} or open bot code.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setChoiceBot(null)}
                      aria-label="Close"
                      className="w-7 h-7 rounded-lg text-white/55 hover:text-white hover:bg-white/[0.08] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => openEditBotProfile(choiceBot)}
                      className="rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-white/40 p-4 text-left space-y-2 transition-colors cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-lg bg-indigo-500/20 border border-indigo-400/35 flex items-center justify-center text-indigo-200">
                        <Bot className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Bot</p>
                        <p className="text-[11px] text-white/60 leading-snug mt-0.5">
                          Edit PFP, banner, bio, name, and server invites.
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditBotCode(choiceBot)}
                      className="rounded-xl bg-emerald-500/[0.08] hover:bg-emerald-500/[0.15] border border-emerald-400/25 hover:border-emerald-400/55 p-4 text-left space-y-2 transition-colors cursor-pointer relative overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300">
                          <Code2 className="w-5 h-5" />
                        </div>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-[9.5px] font-extrabold uppercase text-emerald-200">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>JS Studio</span>
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Code</p>
                        <p className="text-[11px] text-white/65 leading-snug mt-0.5">
                          Write JavaScript commands, reaction roles, auto-mod, polls &amp; more.
                        </p>
                      </div>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* QUICK INVITE TO SERVER MODAL */}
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
                  className="discord-glass-popover w-full max-w-md rounded-2xl border border-white/18 p-5 space-y-4 shadow-2xl"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-white">
                        Invite {inviteModalBot.displayName}
                      </h2>
                      <p className="text-xs text-white/55 mt-0.5">
                        Invited bots appear Online 24/7 in the server member list.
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
                      <div className="rounded-xl bg-black/40 border border-white/10 p-3.5 text-xs text-white/60">
                        You can only invite bots to servers you own or have Administrator permission in.
                      </div>
                    ) : (
                      invitableServers.map((srv) => {
                        const active = (serverMemberIdsMap[srv.id] || []).includes(inviteModalBot.id);
                        const busy = busyServerId === srv.id;
                        return (
                          <div
                            key={srv.id}
                            className="px-3 py-2.5 rounded-xl bg-black/40 border border-white/12 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">
                                {srv.name}
                              </p>
                              <p className="text-[10px] text-white/45">
                                {active ? 'In server (Online 24/7)' : 'Not invited'}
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
                                  ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200'
                                  : 'bg-white text-black hover:bg-neutral-200'
                              }`}
                            >
                              {busy ? '...' : active ? 'Remove' : 'Invite'}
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

      {/* Google Image Search Modal */}
      <ImageSearchModal
        open={Boolean(imageSearchTarget)}
        title={
          imageSearchTarget === 'banner'
            ? 'Search Google Images for Bot Banner'
            : 'Search Google Images for Bot Icon'
        }
        quickQueries={
          imageSearchTarget === 'banner'
            ? ['cyberpunk neon city', 'dark abstract wave', 'retro synthwave grid', 'minimalist dark space']
            : ['cyberpunk robot avatar', 'cute anime bot', 'minimalist tech logo', 'pixel art robot']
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
