import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Download,
  ExternalLink,
  Hash,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Users,
  X,
} from 'lucide-react';
import { uploadChatAttachmentToCloudinary } from '../lib/cloudinary';
import { sendChannelMessage } from '../lib/messages';
import {
  computeTalky2026Recap,
  renderTalky2026RecapPngBlob,
  type Talky2026Recap,
} from '../lib/recap2026';
import {
  canAttachFiles,
  canSendInLocked,
  canSendMessages,
  canUserViewChannel,
} from '../lib/roles';
import { type GlobalServerEntry, type ServerProfile } from '../lib/servers';
import {
  DM_SERVER_ID,
  buildSocialPermissionContext,
  computeDmPermission,
  getDmChannelId,
  openOrCreateDmThread,
  recordDmMessageActivity,
  type SocialState,
} from '../lib/social';
import { DEFAULT_CROP, type UserProfile } from '../lib/storage';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { AvatarMedia } from './ProfileMedia';
import { CustomEmojiImg, TwemojiImg } from './Twemoji';

export type RecapShareDestination =
  | {
      kind: 'dm';
      key: string;
      peer: UserProfile;
      dmId: string;
      label: string;
      sublabel: string;
    }
  | {
      kind: 'channel';
      key: string;
      server: ServerProfile;
      channelId: string;
      channelName: string;
      label: string;
      sublabel: string;
    };

interface Talky2026ModalProps {
  open: boolean;
  user: UserProfile;
  servers: ServerProfile[];
  globalServers: GlobalServerEntry[];
  social: SocialState;
  allUsers: UserProfile[];
  allUsersMap: Map<string, UserProfile>;
  onClose: () => void;
  onJumpToDestination: (dest: RecapShareDestination) => void;
}

const SLIDE_TITLES = [
  '2026',
  'Time',
  'Messages',
  'Hangouts',
  'Reactions',
  'Top DM',
  'Share',
];

const AUTO_ADVANCE_MS = 6500;

function hexSafe(val: string | undefined | null, fallback = '#262626'): string {
  return val && /^#[0-9a-f]{6}$/i.test(val) ? val : fallback;
}

function ReactionVisual({
  reaction,
  sizeClass = 'w-16 h-16',
}: {
  reaction: NonNullable<Talky2026Recap['favoriteReaction']>;
  sizeClass?: string;
}) {
  if (reaction.isCustom) {
    return (
      <CustomEmojiImg
        name={reaction.customEmoji?.name || reaction.label.replace(/^:+|:+$/g, '')}
        url={reaction.customEmoji?.url || null}
        className={sizeClass}
        eager
      />
    );
  }
  return <TwemojiImg emoji={reaction.key} className={sizeClass} eager />;
}

export function Talky2026Modal({
  open,
  user,
  servers,
  globalServers,
  social,
  allUsers,
  allUsersMap,
  onClose,
  onJumpToDestination,
}: Talky2026ModalProps) {
  const prefersReducedMotion = useReducedMotion();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [recap, setRecap] = useState<Talky2026Recap | null>(null);

  const [slideIndex, setSlideIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);

  // Generated PNG card state
  const [pngState, setPngState] = useState<{
    blob: Blob | null;
    previewUrl: string | null;
    rendering: boolean;
    error: string;
  }>({
    blob: null,
    previewUrl: null,
    rendering: false,
    error: '',
  });
  const previewUrlRef = useRef<string | null>(null);

  // Share in chat state
  const [shareFilter, setShareFilter] = useState<'all' | 'dm' | 'channel'>('all');
  const [shareSearch, setShareSearch] = useState('');
  const [selectedDestKey, setSelectedDestKey] = useState<string>('');
  const [shareCaption, setShareCaption] = useState('My Talky 2026 recap');
  const [sharing, setSharing] = useState(false);
  const [shareProgress, setShareProgress] = useState(0);
  const [shareError, setShareError] = useState('');
  const [sharedDest, setSharedDest] = useState<RecapShareDestination | null>(null);

  const isFinaleSlide = slideIndex === SLIDE_TITLES.length - 1;

  // Cleanup PNG ObjectURL on unmount or regeneration
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  // Load real 2026 stats whenever modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setLoading(true);
    setLoadError('');
    setRecap(null);
    setSlideIndex(0);
    setDirection(1);
    setPaused(false);
    setShareError('');
    setSharedDest(null);
    setShareProgress(0);
    setShareCaption('My Talky 2026 recap');

    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPngState({ blob: null, previewUrl: null, rendering: false, error: '' });

    computeTalky2026Recap({
      user,
      servers,
      social,
      allUsersMap,
    })
      .then(async (computed) => {
        if (cancelled) return;
        setRecap(computed);
        setLoading(false);

        // Pre-render the PNG card in background so Finale is instant
        setPngState((prev) => ({ ...prev, rendering: true, error: '' }));
        try {
          const { blob, dataUrl } = await renderTalky2026RecapPngBlob(computed);
          if (cancelled) {
            URL.revokeObjectURL(dataUrl);
            return;
          }
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
          }
          previewUrlRef.current = dataUrl;
          setPngState({ blob, previewUrl: dataUrl, rendering: false, error: '' });
        } catch (err) {
          if (cancelled) return;
          setPngState({
            blob: null,
            previewUrl: null,
            rendering: false,
            error:
              err instanceof Error ? err.message : 'Could not render recap card.',
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoading(false);
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Could not load your 2026 Talky stats.',
        );
      });

    return () => {
      cancelled = true;
    };
  }, [open, user, servers, social, allUsersMap]);

  // Build available Share destinations (writable server text channels + valid DM peers)
  const shareDestinations = useMemo<RecapShareDestination[]>(() => {
    const list: RecapShareDestination[] = [];
    const seenDmPeerIds = new Set<string>();

    // Active DM threads first
    for (const thread of social.dmThreads) {
      if (thread.hidden || !thread.peerId || thread.peerId === user.id) continue;
      const peer = allUsersMap.get(thread.peerId);
      if (!peer) continue;
      const permCtx = buildSocialPermissionContext(
        user.id,
        peer.id,
        social,
        globalServers,
        servers,
      );
      if (!computeDmPermission(user, peer, permCtx).allowed) continue;
      seenDmPeerIds.add(peer.id);
      list.push({
        kind: 'dm',
        key: `dm:${peer.id}`,
        peer,
        dmId: thread.dmId,
        label: peer.displayName || peer.username,
        sublabel: `@${peer.username} · Direct Message`,
      });
    }

    // Friends not yet in active DM threads
    for (const f of social.friends) {
      if (seenDmPeerIds.has(f.userId) || f.userId === user.id) continue;
      const peer = allUsersMap.get(f.userId);
      if (!peer) continue;
      const permCtx = buildSocialPermissionContext(
        user.id,
        peer.id,
        social,
        globalServers,
        servers,
      );
      if (!computeDmPermission(user, peer, permCtx).allowed) continue;
      seenDmPeerIds.add(peer.id);
      list.push({
        kind: 'dm',
        key: `dm:${peer.id}`,
        peer,
        dmId: getDmChannelId(user.id, peer.id),
        label: peer.displayName || peer.username,
        sublabel: `@${peer.username} · Friend`,
      });
    }

    // Writable server text channels
    for (const srv of servers) {
      if (!canSendMessages(user, srv) || !canAttachFiles(user, srv)) continue;
      for (const item of srv.items || []) {
        if (item.type !== 'channel' || item.kind === 'voice') continue;
        if (!canUserViewChannel(user, srv, item)) continue;
        if (item.locked && !canSendInLocked(user, srv)) continue;
        list.push({
          kind: 'channel',
          key: `ch:${srv.id}:${item.id}`,
          server: srv,
          channelId: item.id,
          channelName: item.name,
          label: `#${item.name}`,
          sublabel: srv.name,
        });
      }
    }

    // Include remaining directory users only if user has very few DMs/channels
    if (list.length === 0) {
      for (const candidate of allUsers) {
        if (candidate.id === user.id || seenDmPeerIds.has(candidate.id)) continue;
        const permCtx = buildSocialPermissionContext(
          user.id,
          candidate.id,
          social,
          globalServers,
          servers,
        );
        if (!computeDmPermission(user, candidate, permCtx).allowed) continue;
        list.push({
          kind: 'dm',
          key: `dm:${candidate.id}`,
          peer: candidate,
          dmId: getDmChannelId(user.id, candidate.id),
          label: candidate.displayName || candidate.username,
          sublabel: `@${candidate.username} · Direct Message`,
        });
        if (list.length >= 20) break;
      }
    }

    return list;
  }, [user, servers, globalServers, social, allUsers, allUsersMap]);

  // Default selected destination (top DM person or top channel)
  useEffect(() => {
    if (!open || shareDestinations.length === 0) return;
    if (selectedDestKey && shareDestinations.some((d) => d.key === selectedDestKey)) {
      return;
    }
    const preferredDmKey = recap?.favoriteDmPerson
      ? `dm:${recap.favoriteDmPerson.user.id}`
      : null;
    const preferredChKey = recap?.topChannel
      ? `ch:${recap.topChannel.serverId}:${recap.topChannel.id}`
      : null;

    const match =
      shareDestinations.find((d) => d.key === preferredDmKey) ||
      shareDestinations.find((d) => d.key === preferredChKey) ||
      shareDestinations[0];
    if (match) {
      setSelectedDestKey(match.key);
    }
  }, [open, shareDestinations, selectedDestKey, recap]);

  const filteredDestinations = useMemo(() => {
    const q = shareSearch.trim().toLowerCase();
    return shareDestinations.filter((dest) => {
      if (shareFilter !== 'all' && dest.kind !== shareFilter) return false;
      if (!q) return true;
      return (
        dest.label.toLowerCase().includes(q) ||
        dest.sublabel.toLowerCase().includes(q)
      );
    });
  }, [shareDestinations, shareFilter, shareSearch]);

  const selectedDestination = useMemo(
    () => shareDestinations.find((d) => d.key === selectedDestKey) ?? null,
    [shareDestinations, selectedDestKey],
  );

  const goToSlide = useCallback((nextIdx: number) => {
    const clamped = Math.max(0, Math.min(SLIDE_TITLES.length - 1, nextIdx));
    setSlideIndex((prev) => {
      setDirection(clamped >= prev ? 1 : -1);
      return clamped;
    });
    setSharedDest(null);
    setShareError('');
  }, []);

  const goNext = useCallback(() => {
    setSlideIndex((prev) => {
      if (prev >= SLIDE_TITLES.length - 1) return prev;
      setDirection(1);
      return prev + 1;
    });
  }, []);

  const goPrev = useCallback(() => {
    setSlideIndex((prev) => {
      if (prev <= 0) return prev;
      setDirection(-1);
      return prev - 1;
    });
  }, []);

  // Auto-advance slides 0..5 when unpaused and data is loaded
  useEffect(() => {
    if (!open || loading || !recap || paused || isFinaleSlide) return;
    const timer = window.setTimeout(() => {
      goNext();
    }, AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [open, loading, recap, paused, isFinaleSlide, slideIndex, goNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (isTyping) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === ' ' && !isFinaleSlide) {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key.toLowerCase() === 'p' && !isFinaleSlide) {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, goNext, goPrev, isFinaleSlide]);

  async function ensurePngBlob(): Promise<Blob> {
    if (pngState.blob) return pngState.blob;
    if (!recap) throw new Error('Recap data is not ready yet.');
    setPngState((prev) => ({ ...prev, rendering: true, error: '' }));
    const { blob, dataUrl } = await renderTalky2026RecapPngBlob(recap);
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = dataUrl;
    setPngState({ blob, previewUrl: dataUrl, rendering: false, error: '' });
    return blob;
  }

  async function handleDownloadPng() {
    if (!recap) return;
    try {
      const blob = await ensurePngBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const handleSlug =
        String(user.username ?? '').trim().replace(/[^a-zA-Z0-9_-]+/g, '') || 'user';
      a.href = url;
      a.download = `talky-2026-${handleSlug}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setPngState((prev) => ({
        ...prev,
        rendering: false,
        error: err instanceof Error ? err.message : 'Download failed.',
      }));
    }
  }

  async function handleShareInChat() {
    if (!recap || !selectedDestination || sharing) return;
    setSharing(true);
    setShareError('');
    setSharedDest(null);
    setShareProgress(5);

    try {
      const blob = await ensurePngBlob();
      const handleSlug =
        String(user.username ?? '').trim().replace(/[^a-zA-Z0-9_-]+/g, '') || 'user';
      const file = new File([blob], `talky-2026-${handleSlug}.png`, {
        type: 'image/png',
      });

      const attachment = await uploadChatAttachmentToCloudinary(file, (pct) => {
        setShareProgress(pct);
      });

      const caption = shareCaption.trim();

      if (selectedDestination.kind === 'dm') {
        const threadRes = await openOrCreateDmThread(
          user,
          selectedDestination.peer,
        );
        if (!threadRes.ok) {
          throw new Error(threadRes.error || 'Could not open direct message.');
        }
        const dmId = threadRes.dmId;
        const res = await sendChannelMessage(
          DM_SERVER_ID,
          dmId,
          user,
          caption,
          null,
          { attachments: [attachment] },
        );
        if (!res.ok) {
          throw new Error(res.error || 'Could not send recap in DM.');
        }
        await recordDmMessageActivity(
          user.id,
          selectedDestination.peer.id,
          dmId,
          caption || 'Shared Talky 2026 recap',
        );
      } else {
        const res = await sendChannelMessage(
          selectedDestination.server.id,
          selectedDestination.channelId,
          user,
          caption,
          null,
          { attachments: [attachment] },
        );
        if (!res.ok) {
          throw new Error(res.error || 'Could not post recap in channel.');
        }
      }

      setSharedDest(selectedDestination);
    } catch (err) {
      setShareError(
        err instanceof Error ? err.message : 'Failed to share recap in chat.',
      );
    } finally {
      setSharing(false);
    }
  }

  function handleCanvasZoneClick(e: MouseEvent<HTMLDivElement>) {
    if (loading || !recap || isFinaleSlide) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, [data-no-tap-nav="true"]')) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.28) {
      goPrev();
    } else {
      goNext();
    }
  }

  if (!open || typeof document === 'undefined') return null;

  const userDeco = getAvatarDecorationById(user.avatarDecorationId);
  const userDecoAsset = userDeco?.items?.[0]?.asset ?? null;

  const dmDeco = recap?.favoriteDmPerson
    ? getAvatarDecorationById(recap.favoriteDmPerson.user.avatarDecorationId)
    : null;
  const dmDecoAsset = dmDeco?.items?.[0]?.asset ?? null;

  const totalMsgs = recap?.totalMessages2026 ?? 0;
  const serverSharePct =
    totalMsgs > 0 && recap
      ? Math.round((recap.serverMessages2026 / totalMsgs) * 100)
      : 0;
  const dmSharePct = totalMsgs > 0 ? 100 - serverSharePct : 0;

  const slideVariants = {
    enter: (dir: 1 | -1) =>
      prefersReducedMotion
        ? { opacity: 0 }
        : { opacity: 0, y: dir > 0 ? 22 : -22, scale: 0.985 },
    center: { opacity: 1, y: 0, scale: 1 },
    exit: (dir: 1 | -1) =>
      prefersReducedMotion
        ? { opacity: 0 }
        : { opacity: 0, y: dir > 0 ? -18 : 18, scale: 0.985 },
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Your Talky 2026"
      className="fixed inset-0 z-[95] h-[100dvh] w-screen bg-[#050608] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Subtle static ambient radial lighting (compositor-safe, no heavy blur filters) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 12%, rgba(255,255,255,0.07) 0%, transparent 48%), radial-gradient(circle at 82% 88%, rgba(148,163,184,0.07) 0%, transparent 50%)',
        }}
      />

      {/* Top Segmented Progress & Controls */}
      <header className="relative z-20 shrink-0 px-3 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <div className="max-w-5xl mx-auto space-y-2.5">
          {/* Segmented Story Progress Bar */}
          <div className="grid grid-cols-7 gap-1.5" role="tablist" aria-label="Recap slides">
            {SLIDE_TITLES.map((title, idx) => {
              const isPast = idx < slideIndex;
              const isCurrent = idx === slideIndex;
              return (
                <button
                  key={title}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Slide ${idx + 1}: ${title}`}
                  onClick={() => goToSlide(idx)}
                  className="py-2 -my-1.5 group cursor-pointer focus:outline-none"
                >
                  <div className="h-[3px] w-full rounded-full bg-white/15 overflow-hidden">
                    {isPast ? (
                      <div className="h-full w-full bg-white" />
                    ) : isCurrent ? (
                      isFinaleSlide || paused || loading || !recap ? (
                        <div className="h-full w-full bg-white" />
                      ) : (
                        <motion.div
                          key={`prog_${slideIndex}_${paused}`}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{
                            duration: AUTO_ADVANCE_MS / 1000,
                            ease: 'linear',
                          }}
                          style={{ transformOrigin: 'left center' }}
                          className="h-full w-full bg-white"
                        />
                      )
                    ) : (
                      <div className="h-full w-0 bg-white group-hover:w-full transition-all duration-150 opacity-40" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Header Bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/logo.png?v=5"
                alt="Talky"
                className="w-7 h-7 object-contain shrink-0"
              />
              <div className="flex items-baseline gap-2 min-w-0">
                <span
                  className="text-sm sm:text-[15px] font-bold tracking-tight text-white truncate"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Your Talky 2026
                </span>
                <span className="text-xs text-white/45 font-mono truncate hidden sm:inline">
                  @{user.username} · {slideIndex + 1}/{SLIDE_TITLES.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isFinaleSlide && !loading && recap && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'}
                  className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  {paused ? (
                    <>
                      <Play className="w-4 h-4" />
                      <span className="hidden sm:inline">Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4" />
                      <span className="hidden sm:inline">Pause</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Talky 2026"
                className="min-w-[44px] min-h-[44px] rounded-xl text-white/75 hover:text-white hover:bg-white/[0.1] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Slide Canvas */}
      <main
        onClick={handleCanvasZoneClick}
        className="relative z-10 flex-1 min-h-0 overflow-y-auto px-4 sm:px-8 py-4 sm:py-6 flex items-center justify-center"
      >
        <div className="w-full max-w-5xl my-auto">
          {loading ? (
            <div className="max-w-md mx-auto py-16 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-2xl border border-white/15 bg-white/[0.04] flex items-center justify-center">
                <img
                  src="/logo.png?v=5"
                  alt="Talky"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <div className="space-y-1.5">
                <p
                  className="text-xl font-bold tracking-tight"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Compiling your 2026 on Talky
                </p>
                <p className="text-sm text-white/55">
                  Reading your messages, reactions, servers, and direct chats…
                </p>
              </div>
              <div className="w-48 h-1 mx-auto rounded-full bg-white/10 overflow-hidden">
                <motion.div
                  initial={{ x: '-100%' }}
                  animate={{ x: '100%' }}
                  transition={{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }}
                  className="h-full w-1/2 bg-white rounded-full"
                />
              </div>
            </div>
          ) : loadError || !recap ? (
            <div className="max-w-md mx-auto py-14 text-center space-y-4 border border-white/10 rounded-3xl bg-white/[0.03] p-6">
              <p className="text-base font-semibold text-white">
                Unable to load your 2026 recap
              </p>
              <p className="text-sm text-white/60">
                {loadError || 'Something went wrong while gathering your stats.'}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-white text-black font-semibold text-sm hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          ) : (
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={slideIndex}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  duration: prefersReducedMotion ? 0.12 : 0.28,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="w-full"
              >
                {/* SLIDE 0: COVER */}
                {slideIndex === 0 && (
                  <div className="max-w-3xl mx-auto py-4 sm:py-8 text-center space-y-7">
                    <div className="flex flex-col items-center gap-4">
                      <div className="relative">
                        <AvatarMedia
                          avatarUrl={user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={user.avatarCrop}
                          sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                          logoClass="w-14 h-14"
                          decorationAsset={userDecoAsset}
                          decorationAnimate
                        />
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs font-mono uppercase tracking-[0.2em] text-white/50">
                          Year in Review · @{user.username}
                        </p>
                        <h1
                          className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-[1.04]"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          Your Talky 2026
                        </h1>
                      </div>
                    </div>

                    <div className="max-w-xl mx-auto border-y border-white/10 py-5 space-y-1.5">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45">
                        2026 Archetype
                      </p>
                      <p
                        className="text-2xl sm:text-3xl font-bold text-white"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {recap.personaTitle}
                      </p>
                      <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                        {recap.personaSubtitle}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-sm text-white/60 tabular-nums">
                      <span>
                        <strong className="text-white font-semibold">
                          {recap.daysOnTalky.toLocaleString()}
                        </strong>{' '}
                        days on Talky
                      </span>
                      <span>·</span>
                      <span>
                        <strong className="text-white font-semibold">
                          {recap.totalMessages2026.toLocaleString()}
                        </strong>{' '}
                        messages in 2026
                      </span>
                      <span>·</span>
                      <span>
                        <strong className="text-white font-semibold">
                          {recap.serversCount}
                        </strong>{' '}
                        servers ·{' '}
                        <strong className="text-white font-semibold">
                          {recap.friendsCount}
                        </strong>{' '}
                        friends
                      </span>
                    </div>

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={goNext}
                        className="min-h-[48px] px-7 rounded-2xl bg-white text-black hover:bg-neutral-200 font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>Start Recap</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* SLIDE 1: DAYS ON TALKY & CADENCE */}
                {slideIndex === 1 && (
                  <div className="max-w-3xl mx-auto space-y-7">
                    <div className="space-y-2">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45 flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Time & Cadence</span>
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <span
                          className="text-6xl sm:text-8xl font-extrabold tracking-tight tabular-nums leading-none"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {recap.daysOnTalky.toLocaleString()}
                        </span>
                        <span
                          className="text-2xl sm:text-3xl font-bold text-white/75"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {recap.daysOnTalky === 1 ? 'day' : 'days'} on Talky
                        </span>
                      </div>
                      <p className="text-sm text-white/60">
                        Joined{' '}
                        <span className="text-white font-medium">
                          {new Date(recap.joinedAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        {' · '}
                        Active on{' '}
                        <span className="text-white font-medium tabular-nums">
                          {recap.activeDays2026}
                        </span>{' '}
                        {recap.activeDays2026 === 1 ? 'day' : 'days'} in 2026
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Longest Streak
                        </p>
                        <p className="text-2xl sm:text-3xl font-bold tabular-nums">
                          {recap.longestStreakDays}{' '}
                          <span className="text-base font-medium text-white/60">
                            {recap.longestStreakDays === 1 ? 'day' : 'days'}
                          </span>
                        </p>
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Peak Hour
                        </p>
                        <p className="text-2xl sm:text-3xl font-bold tabular-nums">
                          {recap.peakHour?.label ?? '—'}
                        </p>
                        {recap.peakHour && (
                          <p className="text-xs text-white/50 tabular-nums">
                            {recap.peakHour.count.toLocaleString()} msgs in that hour
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Busiest Month
                        </p>
                        <p className="text-2xl sm:text-3xl font-bold">
                          {recap.busiestMonth?.label ?? '—'}
                        </p>
                        {recap.mostActiveDay && (
                          <p className="text-xs text-white/50 tabular-nums">
                            Top day: {recap.mostActiveDay.dateLabel} (
                            {recap.mostActiveDay.count})
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Monthly Activity Cadence Bar Chart */}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5 space-y-3">
                      <div className="flex items-center justify-between text-xs text-white/50 font-mono">
                        <span>2026 MONTHLY RHYTHM</span>
                        <span className="tabular-nums">
                          {recap.totalMessages2026.toLocaleString()} total
                        </span>
                      </div>
                      <div className="h-24 grid grid-cols-12 items-end gap-1.5 sm:gap-2.5 pt-2">
                        {recap.monthlyCounts.map((count, mIdx) => {
                          const maxVal = Math.max(1, ...recap.monthlyCounts);
                          const heightPct =
                            count > 0 ? Math.max(12, Math.round((count / maxVal) * 100)) : 6;
                          const isBest =
                            recap.busiestMonth?.monthIndex === mIdx && count > 0;
                          return (
                            <div
                              key={mIdx}
                              className="h-full flex flex-col items-center justify-end gap-1.5"
                              title={`${
                                ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][mIdx]
                              }: ${count} messages`}
                            >
                              <div className="w-full flex-1 flex items-end">
                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full rounded-md transition-all ${
                                    isBest
                                      ? 'bg-white'
                                      : count > 0
                                        ? 'bg-white/35'
                                        : 'bg-white/[0.08]'
                                  }`}
                                />
                              </div>
                              <span
                                className={`text-[10px] font-mono ${
                                  isBest ? 'text-white font-bold' : 'text-white/40'
                                }`}
                              >
                                {
                                  ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'][
                                    mIdx
                                  ]
                                }
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* SLIDE 2: MESSAGES & MEDIA */}
                {slideIndex === 2 && (
                  <div className="max-w-3xl mx-auto space-y-7">
                    <div className="space-y-2">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45 flex items-center gap-2">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Voice & Volume</span>
                      </p>
                      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                        <span
                          className="text-6xl sm:text-8xl font-extrabold tracking-tight tabular-nums leading-none"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          {recap.totalMessages2026.toLocaleString()}
                        </span>
                        <span
                          className="text-2xl sm:text-3xl font-bold text-white/75"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          messages sent in 2026
                        </span>
                      </div>
                      {recap.allTimeMessages > recap.totalMessages2026 && (
                        <p className="text-sm text-white/55 tabular-nums">
                          {recap.allTimeMessages.toLocaleString()} messages across all time
                        </p>
                      )}
                    </div>

                    {/* Server vs DM Breakdown Bar */}
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
                      <div className="flex items-center justify-between text-xs sm:text-sm font-medium tabular-nums">
                        <span>
                          Servers ·{' '}
                          <strong className="text-white">
                            {recap.serverMessages2026.toLocaleString()}
                          </strong>{' '}
                          <span className="text-white/50">({serverSharePct}%)</span>
                        </span>
                        <span>
                          Direct Messages ·{' '}
                          <strong className="text-white">
                            {recap.dmMessages2026.toLocaleString()}
                          </strong>{' '}
                          <span className="text-white/50">({dmSharePct}%)</span>
                        </span>
                      </div>
                      <div className="h-3 w-full rounded-full bg-white/10 overflow-hidden flex">
                        <div
                          style={{ width: `${serverSharePct}%` }}
                          className="h-full bg-white transition-all"
                        />
                        <div
                          style={{ width: `${dmSharePct}%` }}
                          className="h-full bg-white/40 transition-all"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Words Written
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                          {recap.wordsWritten2026.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Media Shared
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                          {recap.mediaSent2026.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Replies Sent
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                          {recap.repliesSent2026.toLocaleString()}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-1">
                        <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                          Polls Created
                        </p>
                        <p className="text-2xl font-bold tabular-nums">
                          {recap.pollsCreated2026.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* SLIDE 3: TOP SERVER & CHANNEL */}
                {slideIndex === 3 && (
                  <div className="max-w-3xl mx-auto space-y-7">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45 flex items-center gap-2">
                        <Hash className="w-3.5 h-3.5" />
                        <span>Home Turf</span>
                      </p>
                      <h2
                        className="text-3xl sm:text-5xl font-extrabold tracking-tight"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {recap.topServer
                          ? 'Where you spent the most time'
                          : 'Mostly flying solo in DMs'}
                      </h2>
                    </div>

                    {recap.topServer ? (
                      <div className="space-y-4">
                        <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center gap-5">
                          <div className="w-20 h-20 rounded-2xl bg-white/10 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                            {recap.topServer.iconUrl ? (
                              <img
                                src={recap.topServer.iconUrl}
                                alt={recap.topServer.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span
                                className="text-2xl font-bold text-white"
                                style={{ fontFamily: 'var(--font-display)' }}
                              >
                                {recap.topServer.name
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .map((w) => w[0]?.toUpperCase() || '')
                                  .join('') || 'S'}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-xs font-mono uppercase tracking-wider text-white/45">
                              Most Active Server
                            </p>
                            <p
                              className="text-2xl sm:text-4xl font-extrabold text-white truncate"
                              style={{ fontFamily: 'var(--font-display)' }}
                            >
                              {recap.topServer.name}
                            </p>
                            <p className="text-sm text-white/65 tabular-nums">
                              {recap.topServer.count.toLocaleString()} messages sent here in
                              2026
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {recap.topChannel && (
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-1.5">
                              <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                                Go-To Channel
                              </p>
                              <p className="text-2xl font-bold text-white truncate">
                                #{recap.topChannel.name}
                              </p>
                              <p className="text-xs text-white/55 tabular-nums">
                                {recap.topChannel.serverName} ·{' '}
                                {recap.topChannel.count.toLocaleString()} messages
                              </p>
                            </div>
                          )}

                          {recap.topServers.length > 1 && (
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-2.5">
                              <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                                Other Top Servers
                              </p>
                              <div className="space-y-2">
                                {recap.topServers.slice(1).map((srv, idx) => (
                                  <div
                                    key={srv.id}
                                    className="flex items-center justify-between gap-2 text-sm"
                                  >
                                    <span className="text-white/85 truncate">
                                      <span className="text-white/40 font-mono mr-2">
                                        #{idx + 2}
                                      </span>
                                      {srv.name}
                                    </span>
                                    <span className="text-white/55 font-mono text-xs tabular-nums shrink-0">
                                      {srv.count.toLocaleString()} msgs
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 space-y-2">
                        <p className="text-lg font-semibold text-white">
                          No server channel messages recorded in 2026 yet.
                        </p>
                        <p className="text-sm text-white/55 tabular-nums">
                          {recap.dmMessages2026 > 0
                            ? `You kept all ${recap.dmMessages2026.toLocaleString()} of your messages in private DMs.`
                            : `You are currently a member of ${recap.serversCount} ${
                                recap.serversCount === 1 ? 'server' : 'servers'
                              }.`}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* SLIDE 4: FAVORITE REACTION */}
                {slideIndex === 4 && (
                  <div className="max-w-3xl mx-auto space-y-7">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45">
                        Signature Vibe
                      </p>
                      <h2
                        className="text-3xl sm:text-5xl font-extrabold tracking-tight"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {recap.favoriteReaction
                          ? 'Your most-used reaction'
                          : 'Waiting for your first reaction'}
                      </h2>
                    </div>

                    {recap.favoriteReaction ? (
                      <div className="space-y-4">
                        <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center gap-6">
                          <div className="w-24 h-24 rounded-3xl bg-white/[0.07] border border-white/12 flex items-center justify-center shrink-0">
                            <ReactionVisual
                              reaction={recap.favoriteReaction}
                              sizeClass="w-14 h-14"
                            />
                          </div>
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs font-mono uppercase tracking-wider text-white/45">
                              #1 Reaction
                            </p>
                            <p
                              className="text-4xl sm:text-6xl font-extrabold tracking-tight tabular-nums"
                              style={{ fontFamily: 'var(--font-display)' }}
                            >
                              {recap.favoriteReaction.count.toLocaleString()}×
                            </p>
                            <p className="text-sm text-white/65">
                              {recap.favoriteReaction.isCustom
                                ? `Custom server emoji ${recap.favoriteReaction.label}`
                                : 'Reacted across chats in 2026'}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 flex items-center justify-between gap-4">
                            <div>
                              <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                                Reactions Given
                              </p>
                              <p className="text-3xl font-bold tabular-nums mt-1">
                                {recap.reactionsGiven2026.toLocaleString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                                Received
                              </p>
                              <p className="text-3xl font-bold tabular-nums mt-1">
                                {recap.reactionsReceived2026.toLocaleString()}
                              </p>
                            </div>
                          </div>

                          {recap.topReactionsUsed.length > 1 && (
                            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-2.5">
                              <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                                Runner-Up Reactions
                              </p>
                              <div className="flex items-center gap-4 flex-wrap">
                                {recap.topReactionsUsed.slice(1, 5).map((item) => (
                                  <div
                                    key={item.key}
                                    className="flex items-center gap-2 text-sm tabular-nums"
                                  >
                                    <ReactionVisual
                                      reaction={item}
                                      sizeClass="w-6 h-6"
                                    />
                                    <span className="font-mono text-white/70">
                                      {item.count}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 space-y-2">
                        <p className="text-lg font-semibold text-white">
                          No message reactions added in 2026 yet.
                        </p>
                        {recap.favoriteTextEmoji && (
                          <p className="text-sm text-white/60 flex items-center gap-2">
                            <span>Most used emoji inside your messages:</span>
                            <ReactionVisual
                              reaction={recap.favoriteTextEmoji}
                              sizeClass="w-5 h-5"
                            />
                            <span className="font-mono tabular-nums">
                              ({recap.favoriteTextEmoji.count}×)
                            </span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SLIDE 5: FAVORITE PERSON TO DM */}
                {slideIndex === 5 && (
                  <div className="max-w-3xl mx-auto space-y-7">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono uppercase tracking-[0.18em] text-white/45 flex items-center gap-2">
                        <Users className="w-3.5 h-3.5" />
                        <span>Closest Connection</span>
                      </p>
                      <h2
                        className="text-3xl sm:text-5xl font-extrabold tracking-tight"
                        style={{ fontFamily: 'var(--font-display)' }}
                      >
                        {recap.favoriteDmPerson
                          ? 'Your favorite person to DM'
                          : 'No direct messages yet'}
                      </h2>
                    </div>

                    {recap.favoriteDmPerson ? (
                      <div className="space-y-4">
                        <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-6">
                          <div className="shrink-0">
                            <AvatarMedia
                              avatarUrl={recap.favoriteDmPerson.user.avatarUrl}
                              avatarColor={recap.favoriteDmPerson.user.avatarColor}
                              avatarCrop={recap.favoriteDmPerson.user.avatarCrop}
                              sizeClass="w-24 h-24"
                              logoClass="w-12 h-12"
                              decorationAsset={dmDecoAsset}
                              decorationAnimate
                            />
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div>
                              <p
                                className="text-2xl sm:text-4xl font-extrabold text-white truncate"
                                style={{ fontFamily: 'var(--font-display)' }}
                              >
                                {recap.favoriteDmPerson.user.displayName ||
                                  recap.favoriteDmPerson.user.username}
                              </p>
                              <p className="text-sm font-mono text-white/50 truncate">
                                @{recap.favoriteDmPerson.user.username}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 pt-1 text-sm tabular-nums">
                              <span>
                                <strong className="text-2xl font-bold text-white">
                                  {recap.favoriteDmPerson.totalCount.toLocaleString()}
                                </strong>{' '}
                                <span className="text-white/60">total messages</span>
                              </span>
                              <span className="text-white/45">·</span>
                              <span className="text-white/75">
                                {recap.favoriteDmPerson.sentByMe.toLocaleString()} sent by
                                you
                              </span>
                              <span className="text-white/45">·</span>
                              <span className="text-white/75">
                                {recap.favoriteDmPerson.sentByPeer.toLocaleString()} from
                                them
                              </span>
                            </div>
                          </div>
                        </div>

                        {recap.topDmPeers.length > 1 && (
                          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
                            <p className="text-[11px] font-mono uppercase tracking-wider text-white/45">
                              Top DM Circle
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {recap.topDmPeers.slice(1).map((entry, idx) => (
                                <div
                                  key={entry.user.id}
                                  className="flex items-center justify-between gap-3 py-1.5"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <span className="text-xs font-mono text-white/40 w-5 shrink-0">
                                      #{idx + 2}
                                    </span>
                                    <AvatarMedia
                                      avatarUrl={entry.user.avatarUrl}
                                      avatarColor={entry.user.avatarColor}
                                      avatarCrop={entry.user.avatarCrop}
                                      sizeClass="w-8 h-8"
                                      logoClass="w-4 h-4"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-sm font-semibold text-white truncate">
                                        {entry.user.displayName || entry.user.username}
                                      </p>
                                      <p className="text-[11px] font-mono text-white/45 truncate">
                                        @{entry.user.username}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="text-xs font-mono text-white/65 tabular-nums shrink-0">
                                    {entry.totalCount.toLocaleString()}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-7 space-y-2">
                        <p className="text-lg font-semibold text-white">
                          No DM conversations recorded in 2026 yet.
                        </p>
                        <p className="text-sm text-white/55">
                          Message a friend from Direct Messages and your top DM buddy will
                          show up right here.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* SLIDE 6: FINALE CARD — DOWNLOAD PNG & SHARE IN CHAT */}
                {slideIndex === 6 && (
                  <div
                    data-no-tap-nav="true"
                    className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-7 items-start"
                  >
                    {/* Left: Rendered Recap Card Preview + Download PNG */}
                    <div className="lg:col-span-5 flex flex-col items-center gap-3.5">
                      <div className="w-full max-w-[360px] aspect-[4/5] rounded-2xl border border-white/15 bg-[#090b0f] overflow-hidden shadow-2xl flex items-center justify-center relative">
                        {pngState.rendering ? (
                          <div className="text-center space-y-2 px-4">
                            <p className="text-sm font-medium text-white/80">
                              Rendering PNG card…
                            </p>
                            <p className="text-xs text-white/45">
                              1080 × 1350 high-res export
                            </p>
                          </div>
                        ) : pngState.previewUrl ? (
                          <img
                            src={pngState.previewUrl}
                            alt="Your Talky 2026 Recap Card"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="text-center space-y-2 px-5">
                            <p className="text-sm font-medium text-rose-300">
                              {pngState.error || 'Preview unavailable'}
                            </p>
                            <button
                              type="button"
                              onClick={() => void ensurePngBlob()}
                              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                            >
                              Retry Render
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="w-full max-w-[360px] flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDownloadPng()}
                          disabled={pngState.rendering}
                          className="flex-1 min-h-[46px] px-4 rounded-xl bg-white text-black hover:bg-neutral-200 disabled:opacity-50 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>Download PNG</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => goToSlide(0)}
                          aria-label="Replay slideshow"
                          title="Replay slideshow"
                          className="min-w-[46px] min-h-[46px] rounded-xl border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] text-white/80 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Right: Share Directly in Chat */}
                    <div className="lg:col-span-7 rounded-3xl border border-white/12 bg-white/[0.03] p-5 sm:p-6 space-y-4">
                      <div className="space-y-1">
                        <h2
                          className="text-xl sm:text-2xl font-bold tracking-tight"
                          style={{ fontFamily: 'var(--font-display)' }}
                        >
                          Share in Chat
                        </h2>
                        <p className="text-xs sm:text-sm text-white/55">
                          Post your Talky 2026 PNG directly into a server channel or DM.
                        </p>
                      </div>

                      {/* Filter & Search Destinations */}
                      <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex-1 flex items-center gap-2 rounded-xl bg-black/50 border border-white/12 px-3 h-10 focus-within:border-white/35">
                          <Search className="w-4 h-4 text-white/45 shrink-0" />
                          <input
                            type="text"
                            value={shareSearch}
                            onChange={(e) => setShareSearch(e.target.value)}
                            placeholder="Search channel or friend..."
                            className="flex-1 min-w-0 bg-transparent text-[15px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none"
                          />
                        </div>

                        <div className="flex items-center gap-1 rounded-xl bg-black/40 border border-white/10 p-1 shrink-0">
                          {(
                            [
                              { id: 'all', label: 'All' },
                              { id: 'dm', label: 'DMs' },
                              { id: 'channel', label: 'Servers' },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setShareFilter(tab.id)}
                              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                shareFilter === tab.id
                                  ? 'bg-white text-black'
                                  : 'text-white/60 hover:text-white'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Destination List */}
                      <div className="max-h-[220px] overflow-y-auto rounded-2xl border border-white/10 bg-black/35 divide-y divide-white/[0.06]">
                        {filteredDestinations.length === 0 ? (
                          <div className="py-8 px-4 text-center text-xs text-white/45">
                            No matching channels or DM conversations available.
                          </div>
                        ) : (
                          filteredDestinations.map((dest) => {
                            const selected = dest.key === selectedDestKey;
                            return (
                              <button
                                key={dest.key}
                                type="button"
                                onClick={() => {
                                  setSelectedDestKey(dest.key);
                                  setSharedDest(null);
                                  setShareError('');
                                }}
                                className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-white/[0.14]'
                                    : 'hover:bg-white/[0.06]'
                                }`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  {dest.kind === 'dm' ? (
                                    <AvatarMedia
                                      avatarUrl={dest.peer.avatarUrl}
                                      avatarColor={dest.peer.avatarColor}
                                      avatarCrop={dest.peer.avatarCrop}
                                      sizeClass="w-8 h-8"
                                      logoClass="w-4 h-4"
                                    />
                                  ) : (
                                    <div
                                      style={{
                                        backgroundColor: hexSafe(
                                          dest.server.theme?.accentColor,
                                          '#27272a',
                                        ),
                                      }}
                                      className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0 text-black font-bold"
                                    >
                                      <Hash className="w-4 h-4 text-black/80" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-white truncate">
                                      {dest.label}
                                    </p>
                                    <p className="text-[11px] text-white/50 truncate">
                                      {dest.sublabel}
                                    </p>
                                  </div>
                                </div>

                                <div
                                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                    selected
                                      ? 'bg-white border-white text-black'
                                      : 'border-white/25 text-transparent'
                                  }`}
                                >
                                  <Check className="w-3 h-3 stroke-[3]" />
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>

                      {/* Optional Caption */}
                      <div className="space-y-1.5">
                        <label
                          htmlFor="talky-2026-caption"
                          className="block text-[11px] font-mono uppercase tracking-wider text-white/45"
                        >
                          Caption (optional)
                        </label>
                        <input
                          id="talky-2026-caption"
                          type="text"
                          value={shareCaption}
                          maxLength={180}
                          onChange={(e) => setShareCaption(e.target.value)}
                          placeholder="Add a caption..."
                          className="w-full h-10 px-3 rounded-xl bg-black/50 border border-white/12 focus:border-white/35 text-[15px] sm:text-sm text-white placeholder:text-white/35 focus:outline-none"
                        />
                      </div>

                      {shareError && (
                        <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-xl px-3 py-2">
                          {shareError}
                        </p>
                      )}

                      {sharedDest ? (
                        <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-sm text-emerald-100">
                            <Check className="w-4 h-4 text-emerald-300 shrink-0" />
                            <span>
                              Shared in <strong>{sharedDest.label}</strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onJumpToDestination(sharedDest)}
                            className="min-h-[38px] px-3.5 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <span>Open Chat</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!selectedDestination || sharing || pngState.rendering}
                          onClick={() => void handleShareInChat()}
                          className="w-full min-h-[46px] px-4 rounded-xl bg-white/[0.12] hover:bg-white/[0.2] border border-white/20 disabled:opacity-45 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-4 h-4 shrink-0" />
                          <span className="tabular-nums">
                            {sharing
                              ? `Uploading & Sharing (${shareProgress}%)…`
                              : selectedDestination
                                ? `Share to ${selectedDestination.label}`
                                : 'Select a destination'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </main>

      {/* Bottom Thumb-Zone Slide Navigation */}
      {!loading && recap && (
        <footer className="relative z-20 shrink-0 px-4 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={slideIndex === 0}
              onClick={goPrev}
              className="min-h-[44px] px-4 rounded-xl border border-white/12 bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-30 text-sm font-medium text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <span className="text-xs font-mono text-white/45 hidden sm:inline tabular-nums">
              {SLIDE_TITLES[slideIndex]} · Use ← → keys or tap sides
            </span>

            {!isFinaleSlide ? (
              <button
                type="button"
                onClick={goNext}
                className="min-h-[44px] px-5 rounded-xl bg-white text-black hover:bg-neutral-200 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{slideIndex === SLIDE_TITLES.length - 2 ? 'See Card' : 'Next'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-sm font-semibold text-white inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Done</span>
              </button>
            )}
          </div>
        </footer>
      )}
    </div>,
    document.body,
  );
}
