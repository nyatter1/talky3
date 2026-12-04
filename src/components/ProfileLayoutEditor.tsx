import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  Award,
  Calendar,
  Check,
  Eye,
  FileText,
  GripVertical,
  Image as ImageIcon,
  Images,
  Layers,
  LayoutGrid,
  Link2,
  Maximize2,
  MessageSquare,
  Minimize2,
  MousePointerClick,
  Music2,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  PROFILE_BLOCK_DEFINITIONS,
  PROFILE_BLOCK_MAP,
  PROFILE_CANVAS_COLS,
  PROFILE_CANVAS_MAX_ROWS,
  clampBlock,
  compactBlocksVertically,
  computeSnappedPlacement,
  createDefaultCustomBlocks,
  createDefaultCustomLayout,
  createDiscordStarterBlocks,
  createMinimalStarterBlocks,
  findNextAvailableSlot,
  normalizeCustomProfileLayout,
  normalizeProfileLayoutMode,
  resolveBlockCollisions,
  type CustomProfileBlock,
  type CustomProfileLayout,
  type ProfileBlockType,
  type ProfileLayoutMode,
} from '../lib/profileLayout';
import { getUserEquippedBadges, type GlobalBadge } from '../lib/badges';
import type { ResolvedGuildTag } from '../lib/guildTags';
import { getCachedGlobalRanks, getUserGlobalRank, type GlobalRank } from '../lib/ranks';
import { hexToRgba } from '../lib/serverStyles';
import { normalizeUserStatus, type UserProfile } from '../lib/storage';
import { buildUserNamePresentation } from '../lib/userStyles';
import { getAvatarDecorationById } from '../lib/vitroCatalog';
import { ProfileCard } from './ProfileCard';
import { AvatarMedia, BannerMedia } from './ProfileMedia';
import { PresenceDot, STATUS_LABELS } from './StatusIndicator';
import {
  BotBadgeInline,
  GuildTagInline,
  RankBadgeInline,
  UserBadgesInline,
  VerifiedBadgeInline,
} from './BadgeStrip';
import { TwemojiText } from './Twemoji';

interface ProfileLayoutEditorProps {
  draft: UserProfile;
  globalBadges: GlobalBadge[];
  globalRanks?: GlobalRank[];
  guildTag?: ResolvedGuildTag | null;
  onChangeLayoutMode: (mode: ProfileLayoutMode) => void;
  onChangeCustomLayout: (layout: CustomProfileLayout) => void;
}

const CANVAS_ROW_HEIGHT = 44;
const CANVAS_GAP_DESKTOP = 8;
const CANVAS_PAD_DESKTOP = 12;
const CANVAS_GAP_MOBILE = 5;
const CANVAS_PAD_MOBILE = 8;

type DragSession =
  | {
      kind: 'move';
      blockId: string;
      type: ProfileBlockType;
      w: number;
      h: number;
      startClientX: number;
      startClientY: number;
      offsetX: number;
      offsetY: number;
      snapX: number;
      snapY: number;
      verticalGuides: number[];
      horizontalGuides: number[];
    }
  | {
      kind: 'palette';
      type: ProfileBlockType;
      w: number;
      h: number;
      clientX: number;
      clientY: number;
      overCanvas: boolean;
      snapX: number;
      snapY: number;
      verticalGuides: number[];
      horizontalGuides: number[];
    }
  | {
      kind: 'resize';
      blockId: string;
      type: ProfileBlockType;
      x: number;
      y: number;
      startClientX: number;
      startClientY: number;
      startW: number;
      startH: number;
      nextW: number;
      nextH: number;
    };

function getBlockIcon(type: ProfileBlockType, className = 'w-3.5 h-3.5') {
  switch (type) {
    case 'banner':
      return <ImageIcon className={className} />;
    case 'avatar':
      return <User className={className} />;
    case 'identity':
      return <Sparkles className={className} />;
    case 'status':
      return <MessageSquare className={className} />;
    case 'bio':
      return <FileText className={className} />;
    case 'roles':
      return <Users className={className} />;
    case 'badges':
      return <Shield className={className} />;
    case 'ranks':
      return <Award className={className} />;
    case 'links':
      return <Link2 className={className} />;
    case 'music':
      return <Music2 className={className} />;
    case 'gallery':
      return <Images className={className} />;
    case 'widgets':
      return <Layers className={className} />;
    case 'meta':
      return <Calendar className={className} />;
  }
}

export function ProfileLayoutEditor({
  draft,
  globalBadges,
  globalRanks,
  guildTag,
  onChangeLayoutMode,
  onChangeCustomLayout,
}: ProfileLayoutEditorProps) {
  const layoutMode = normalizeProfileLayoutMode(draft.profileLayoutMode);
  const customLayout = useMemo(
    () => normalizeCustomProfileLayout(draft.customProfileLayout) ?? createDefaultCustomLayout(),
    [draft.customProfileLayout],
  );
  const blocks = customLayout.blocks;

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    blocks[0]?.id ?? null,
  );
  const [canvasPreviewOpen, setCanvasPreviewOpen] = useState(false);
  const [nonCustomPreviewSize, setNonCustomPreviewSize] = useState<'full' | 'compact'>('full');
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [isCompactCanvas, setIsCompactCanvas] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 540 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setIsCompactCanvas(window.innerWidth < 540);
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const canvasGap = isCompactCanvas ? CANVAS_GAP_MOBILE : CANVAS_GAP_DESKTOP;
  const canvasPad = isCompactCanvas ? CANVAS_PAD_MOBILE : CANVAS_PAD_DESKTOP;

  const canvasRef = useRef<HTMLDivElement>(null);
  const blocksRef = useRef<CustomProfileBlock[]>(blocks);
  blocksRef.current = blocks;

  const dragSessionRef = useRef<DragSession | null>(dragSession);
  dragSessionRef.current = dragSession;

  const placedTypeSet = useMemo(() => new Set(blocks.map((b) => b.type)), [blocks]);

  const totalRows = useMemo(() => {
    const maxBlockRow = blocks.reduce((max, b) => Math.max(max, b.y + b.h), 0);
    const dragRow =
      dragSession && (dragSession.kind === 'move' || dragSession.kind === 'palette')
        ? dragSession.snapY + dragSession.h
        : dragSession && dragSession.kind === 'resize'
          ? dragSession.y + dragSession.nextH
          : 0;
    return Math.max(12, Math.min(PROFILE_CANVAS_MAX_ROWS, Math.max(maxBlockRow, dragRow) + 2));
  }, [blocks, dragSession]);

  const canvasInnerHeight =
    totalRows * CANVAS_ROW_HEIGHT + Math.max(0, totalRows - 1) * canvasGap;

  const equippedBadges = useMemo(
    () => getUserEquippedBadges(globalBadges, draft),
    [globalBadges, draft],
  );
  const resolvedRank = useMemo(
    () => getUserGlobalRank(draft, globalRanks ?? getCachedGlobalRanks()),
    [draft, globalRanks],
  );
  const activeDecoration = getAvatarDecorationById(draft.avatarDecorationId);
  const decorationAsset = activeDecoration?.items?.[0]?.asset ?? null;
  const namePres = buildUserNamePresentation(draft.nameStyle);
  const cleanUsername = String(draft.username ?? '').trim().replace(/^@+/, '') || 'user';
  const cleanDisplayName = String(draft.displayName ?? '').trim() || cleanUsername;
  const resolvedStatus = (() => {
    const norm = normalizeUserStatus(draft.status);
    return norm === 'invisible' ? 'offline' : norm;
  })();

  function commitBlocks(nextBlocks: CustomProfileBlock[], priorityId?: string) {
    const resolved = resolveBlockCollisions(nextBlocks, priorityId);
    onChangeCustomLayout({
      cols: PROFILE_CANVAS_COLS,
      blocks: resolved,
    });
  }

  function handleSelectMode(mode: ProfileLayoutMode) {
    onChangeLayoutMode(mode);
    if (mode === 'custom' && !draft.customProfileLayout) {
      onChangeCustomLayout(createDefaultCustomLayout());
    }
  }

  function handleAddFeatureToCanvas(type: ProfileBlockType) {
    if (placedTypeSet.has(type)) {
      const existing = blocks.find((b) => b.type === type);
      if (existing) setSelectedBlockId(existing.id);
      return;
    }
    const def = PROFILE_BLOCK_MAP[type];
    const slot = findNextAvailableSlot(blocks, def.defaultW, def.defaultH);
    const nextBlock = clampBlock({
      id: `blk_${type}`,
      type,
      x: slot.x,
      y: slot.y,
      w: def.defaultW,
      h: def.defaultH,
    });
    commitBlocks([...blocks, nextBlock], nextBlock.id);
    setSelectedBlockId(nextBlock.id);
  }

  function handleRemoveBlock(blockId: string) {
    const next = blocks.filter((b) => b.id !== blockId);
    onChangeCustomLayout({
      cols: PROFILE_CANVAS_COLS,
      blocks: next,
    });
    if (selectedBlockId === blockId) {
      setSelectedBlockId(next[0]?.id ?? null);
    }
  }

  function handleQuickSpan(block: CustomProfileBlock, targetW: number) {
    const clamped = clampBlock({ ...block, w: targetW });
    const next = blocks.map((b) => (b.id === block.id ? clamped : b));
    commitBlocks(next, block.id);
  }

  function handleQuickHeight(block: CustomProfileBlock, deltaH: number) {
    const clamped = clampBlock({ ...block, h: block.h + deltaH });
    const next = blocks.map((b) => (b.id === block.id ? clamped : b));
    commitBlocks(next, block.id);
  }

  function getCanvasMetrics() {
    const el = canvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const innerWidth = Math.max(120, rect.width - canvasPad * 2);
    const colWidth = (innerWidth - (PROFILE_CANVAS_COLS - 1) * canvasGap) / PROFILE_CANVAS_COLS;
    const stepX = colWidth + canvasGap;
    const stepY = CANVAS_ROW_HEIGHT + canvasGap;
    return { rect, innerWidth, colWidth, stepX, stepY };
  }

  function startMoveDrag(
    e: ReactPointerEvent<HTMLDivElement>,
    block: CustomProfileBlock,
  ) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();

    const metrics = getCanvasMetrics();
    if (!metrics) return;

    const blockLeft = metrics.rect.left + canvasPad + block.x * metrics.stepX;
    const blockTop = metrics.rect.top + canvasPad + block.y * metrics.stepY;
    setSelectedBlockId(block.id);

    setDragSession({
      kind: 'move',
      blockId: block.id,
      type: block.type,
      w: block.w,
      h: block.h,
      startClientX: e.clientX,
      startClientY: e.clientY,
      offsetX: e.clientX - blockLeft,
      offsetY: e.clientY - blockTop,
      snapX: block.x,
      snapY: block.y,
      verticalGuides: [],
      horizontalGuides: [],
    });
  }

  function startResizeDrag(
    e: ReactPointerEvent<HTMLButtonElement>,
    block: CustomProfileBlock,
  ) {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedBlockId(block.id);
    setDragSession({
      kind: 'resize',
      blockId: block.id,
      type: block.type,
      x: block.x,
      y: block.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startW: block.w,
      startH: block.h,
      nextW: block.w,
      nextH: block.h,
    });
  }

  function startPaletteDrag(
    e: ReactPointerEvent<HTMLButtonElement>,
    type: ProfileBlockType,
  ) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-remove-feature="true"]')) return;
    if (e.pointerType === 'touch') return;

    const def = PROFILE_BLOCK_MAP[type];
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;

    function onWindowMove(ev: PointerEvent) {
      const dist = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (!moved && dist < 5) return;
      moved = true;

      const metrics = getCanvasMetrics();
      if (!metrics) return;

      const overCanvas =
        ev.clientX >= metrics.rect.left &&
        ev.clientX <= metrics.rect.right &&
        ev.clientY >= metrics.rect.top &&
        ev.clientY <= metrics.rect.bottom;

      const rawX = (ev.clientX - metrics.rect.left - canvasPad) / metrics.stepX - def.defaultW / 2;
      const rawY = (ev.clientY - metrics.rect.top - canvasPad) / metrics.stepY - def.defaultH / 2;
      const otherBlocks = blocksRef.current.filter((b) => b.type !== type);
      const snapped = computeSnappedPlacement(
        rawX,
        rawY,
        def.defaultW,
        def.defaultH,
        otherBlocks,
      );

      setDragSession({
        kind: 'palette',
        type,
        w: def.defaultW,
        h: def.defaultH,
        clientX: ev.clientX,
        clientY: ev.clientY,
        overCanvas,
        snapX: snapped.x,
        snapY: snapped.y,
        verticalGuides: overCanvas ? snapped.verticalGuides : [],
        horizontalGuides: overCanvas ? snapped.horizontalGuides : [],
      });
    }

    function onWindowUp() {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowUp);
      window.removeEventListener('pointercancel', onWindowUp);

      const session = dragSessionRef.current;
      if (!moved) {
        handleAddFeatureToCanvas(type);
        setDragSession(null);
        return;
      }

      if (session && session.kind === 'palette' && session.overCanvas) {
        const existing = blocksRef.current.find((b) => b.type === type);
        if (existing) {
          const updated = clampBlock({
            ...existing,
            x: session.snapX,
            y: session.snapY,
          });
          commitBlocks(
            blocksRef.current.map((b) => (b.id === existing.id ? updated : b)),
            existing.id,
          );
          setSelectedBlockId(existing.id);
        } else {
          const newBlock = clampBlock({
            id: `blk_${type}`,
            type,
            x: session.snapX,
            y: session.snapY,
            w: session.w,
            h: session.h,
          });
          commitBlocks([...blocksRef.current, newBlock], newBlock.id);
          setSelectedBlockId(newBlock.id);
        }
      }
      setDragSession(null);
    }

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
  }

  useEffect(() => {
    if (!dragSession || dragSession.kind === 'palette') return;

    function onPointerMove(e: PointerEvent) {
      const current = dragSessionRef.current;
      if (!current || current.kind === 'palette') return;
      const metrics = getCanvasMetrics();
      if (!metrics) return;

      if (current.kind === 'move') {
        const rawLeftPx = e.clientX - current.offsetX - (metrics.rect.left + canvasPad);
        const rawTopPx = e.clientY - current.offsetY - (metrics.rect.top + canvasPad);
        const candidateX = rawLeftPx / metrics.stepX;
        const candidateY = rawTopPx / metrics.stepY;
        const otherBlocks = blocksRef.current.filter((b) => b.id !== current.blockId);
        const snapped = computeSnappedPlacement(
          candidateX,
          candidateY,
          current.w,
          current.h,
          otherBlocks,
        );

        setDragSession((prev) =>
          prev && prev.kind === 'move'
            ? {
                ...prev,
                snapX: snapped.x,
                snapY: snapped.y,
                verticalGuides: snapped.verticalGuides,
                horizontalGuides: snapped.horizontalGuides,
              }
            : prev,
        );
      } else if (current.kind === 'resize') {
        const def = PROFILE_BLOCK_MAP[current.type];
        const deltaCols = Math.round((e.clientX - current.startClientX) / metrics.stepX);
        const deltaRows = Math.round((e.clientY - current.startClientY) / metrics.stepY);
        const nextW = Math.max(
          def.minW,
          Math.min(PROFILE_CANVAS_COLS - current.x, current.startW + deltaCols),
        );
        const nextH = Math.max(
          def.minH,
          Math.min(def.maxH, current.startH + deltaRows),
        );
        setDragSession((prev) =>
          prev && prev.kind === 'resize'
            ? { ...prev, nextW, nextH }
            : prev,
        );
      }
    }

    function onPointerUp() {
      const current = dragSessionRef.current;
      if (current && current.kind === 'move') {
        const next = blocksRef.current.map((b) =>
          b.id === current.blockId
            ? clampBlock({ ...b, x: current.snapX, y: current.snapY })
            : b,
        );
        commitBlocks(next, current.blockId);
      } else if (current && current.kind === 'resize') {
        const next = blocksRef.current.map((b) =>
          b.id === current.blockId
            ? clampBlock({ ...b, w: current.nextW, h: current.nextH })
            : b,
        );
        commitBlocks(next, current.blockId);
      }
      setDragSession(null);
    }

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [dragSession?.kind]);

  function renderCanvasBlockPreviewContent(block: CustomProfileBlock) {
    switch (block.type) {
      case 'banner':
        return (
          <div className="relative w-full h-full rounded-lg overflow-hidden">
            <BannerMedia
              bannerUrl={draft.bannerUrl}
              bannerColor={draft.bannerColor}
              bannerCrop={draft.bannerCrop}
              heightClass="h-full min-h-[72px]"
            />
            {!draft.bannerUrl && (
              <svg
                aria-hidden="true"
                viewBox="0 0 660 136"
                preserveAspectRatio="none"
                className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
              >
                <path
                  d="M0 95 C 120 40, 240 130, 380 75 C 490 35, 580 105, 660 65 L 660 136 L 0 136 Z"
                  fill="rgba(255,255,255,0.14)"
                />
              </svg>
            )}
          </div>
        );

      case 'avatar':
        return (
          <div className="w-full h-full flex items-center justify-center p-1">
            <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full shrink-0">
              <AvatarMedia
                avatarUrl={draft.avatarUrl}
                avatarColor={draft.avatarColor}
                avatarCrop={draft.avatarCrop}
                sizeClass="w-14 h-14 sm:w-16 sm:h-16"
                logoClass="w-8 h-8"
                decorationAsset={decorationAsset}
              />
              <PresenceDot
                status={resolvedStatus}
                size="md"
                ringColor="#15161c"
                className="absolute bottom-0 right-0 z-20"
              />
            </div>
          </div>
        );

      case 'identity':
        return (
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                className={`text-sm font-bold text-white leading-tight truncate ${namePres.className}`}
                style={namePres.style}
              >
                {cleanDisplayName}
              </span>
              <BotBadgeInline isBot={draft.isBot} />
              <VerifiedBadgeInline verified={draft.verified} size="sm" />
              <GuildTagInline guildTag={guildTag} />
            </div>
            <p className="text-[11px] text-white/60 truncate">
              @{cleanUsername}
              {draft.pronouns?.trim() ? ` · ${draft.pronouns.trim()}` : ''}
            </p>
          </div>
        );

      case 'status':
        return (
          <div className="inline-flex items-center gap-1.5 text-[11px] text-white/85 min-w-0">
            {draft.customStatusEmoji ? (
              <span className="shrink-0">
                <TwemojiText text={draft.customStatusEmoji} />
              </span>
            ) : (
              <PresenceDot status={resolvedStatus} size="xs" ringColor="#15161c" />
            )}
            <span className="truncate">
              {draft.customStatusText?.trim() ? (
                <TwemojiText text={draft.customStatusText.trim()} />
              ) : (
                STATUS_LABELS[resolvedStatus]
              )}
            </span>
          </div>
        );

      case 'bio':
        return (
          <p className="text-[11px] text-white/75 line-clamp-3 whitespace-pre-wrap break-words">
            {draft.aboutMe?.trim() || 'Your About Me bio appears here...'}
          </p>
        );

      case 'badges':
        return equippedBadges.length > 0 || draft.verified || draft.isBot ? (
          <div className="flex items-center gap-1 flex-wrap">
            {draft.verified && <VerifiedBadgeInline verified size="sm" />}
            {draft.isBot && <BotBadgeInline isBot compact />}
            <UserBadgesInline badges={equippedBadges} size="sm" />
          </div>
        ) : (
          <span className="text-[11px] text-white/40">Equipped badges</span>
        );

      case 'ranks':
        return resolvedRank ? (
          <RankBadgeInline rank={resolvedRank} compact />
        ) : (
          <span className="text-[11px] text-white/45">Community Member</span>
        );

      case 'roles':
        return (
          <div className="flex flex-wrap gap-1">
            <span className="px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/35 text-[10px] font-medium text-indigo-200 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              Member
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-medium text-emerald-200 inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Server Roles
            </span>
          </div>
        );

      case 'links':
        return (draft.profileLinks ?? []).length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {(draft.profileLinks ?? []).slice(0, 4).map((lnk) => (
              <span
                key={lnk.id}
                className="px-2 py-0.5 rounded bg-white/[0.08] border border-white/12 text-[10px] text-white/85 truncate max-w-[100px]"
              >
                {lnk.label}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-white/40">Profile links</span>
        );

      case 'music':
        return (
          <div className="flex items-center gap-2 text-[11px] text-white/75 min-w-0">
            <Music2 className="w-3.5 h-3.5 text-white/55 shrink-0" />
            <span className="truncate">
              {draft.profileMusicTitle?.trim() ||
                (draft.profileMusicUrl ? 'Profile Track Ready' : 'Profile Music Player')}
            </span>
          </div>
        );

      case 'gallery':
        return (draft.profileGallery ?? []).length > 0 ? (
          <div className="grid grid-cols-4 gap-1">
            {(draft.profileGallery ?? []).slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="aspect-square rounded overflow-hidden border border-white/15 bg-black/50"
              >
                <img
                  src={item.url}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-white/40">Photo gallery grid</span>
        );

      case 'widgets':
        return (draft.profileWidgets ?? []).filter((w) => w.visible !== false).length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {(draft.profileWidgets ?? [])
              .filter((w) => w.visible !== false)
              .slice(0, 3)
              .map((w) => (
                <span
                  key={w.id}
                  className="px-2 py-0.5 rounded bg-white/[0.08] border border-white/12 text-[10px] text-white/85 truncate max-w-[110px]"
                >
                  {w.title}
                </span>
              ))}
          </div>
        ) : (
          <span className="text-[11px] text-white/40">Custom widgets</span>
        );

      case 'meta':
        return (
          <div className="flex items-center justify-between gap-2 text-[11px] text-white/70">
            <span>
              Joined{' '}
              {draft.createdAt
                ? new Date(draft.createdAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })
                : 'Talky v3'}
            </span>
            <span className="text-white/45 inline-flex items-center gap-1">
              <Eye className="w-3 h-3" /> Views
            </span>
          </div>
        );
    }
  }

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) ?? null;
  const themedPreviewBg = draft.profileTheme
    ? {
        background: `linear-gradient(180deg, ${hexToRgba(draft.profileTheme.primaryColor, 0.9)} 0%, ${hexToRgba(draft.profileTheme.accentColor, 0.88)} 100%)`,
        borderColor: hexToRgba(draft.profileTheme.accentColor, 0.55),
      }
    : undefined;

  return (
    <div className="space-y-6">
      {/* 1. Layout Mode Selector */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Profile Layout Style</h2>
            <p className="text-xs text-white/50">
              Choose how your profile card appears to everyone on Talky v3.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(
            [
              {
                id: 'new',
                title: 'New (Bento)',
                desc: 'Modern bento grid cards with full media tiles and spacious badges.',
                icon: <LayoutGrid className="w-4 h-4" />,
              },
              {
                id: 'discord',
                title: 'Modern Discord',
                desc: 'Clean classic Discord layout with bio, username, badges, roles & compact links.',
                icon: <MessageSquare className="w-4 h-4" />,
              },
              {
                id: 'custom',
                title: 'Custom Canvas',
                desc: 'Drag & drop profile features onto an auto-snapping grid canvas.',
                icon: <MousePointerClick className="w-4 h-4" />,
              },
            ] as const
          ).map((opt) => {
            const active = layoutMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectMode(opt.id)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-white/[0.12] border-white/60 text-white shadow-lg'
                    : 'bg-white/[0.03] border-white/10 text-white/70 hover:text-white hover:border-white/30 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 font-semibold text-xs sm:text-sm">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center border ${
                        active
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.06] text-white/75 border-white/12'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <span>{opt.title}</span>
                  </span>
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-white text-black flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/55 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2A. Live Layout Preview for New & Modern Discord */}
      {layoutMode !== 'custom' && (
        <section className="border-t border-white/[0.08] pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white/65">
                {layoutMode === 'discord' ? 'Modern Discord Preview' : 'New Bento Preview'}
              </h3>
              <p className="text-xs text-white/45">
                Preview how others see your profile in full modal and compact sidebar view.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setNonCustomPreviewSize('full')}
                className={`h-7 px-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  nonCustomPreviewSize === 'full'
                    ? 'bg-white text-black'
                    : 'bg-white/[0.06] text-white/70 hover:text-white'
                }`}
              >
                Full Card
              </button>
              <button
                type="button"
                onClick={() => setNonCustomPreviewSize('compact')}
                className={`h-7 px-2.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  nonCustomPreviewSize === 'compact'
                    ? 'bg-white text-black'
                    : 'bg-white/[0.06] text-white/70 hover:text-white'
                }`}
              >
                Compact Popout
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/35 p-4 sm:p-6 flex justify-center">
            <div
              className={
                nonCustomPreviewSize === 'compact' ? 'w-full max-w-[300px]' : 'w-full max-w-[660px]'
              }
            >
              <ProfileCard
                layout={nonCustomPreviewSize}
                layoutModeOverride={layoutMode}
                profile={draft}
                globalBadges={globalBadges}
                globalRanks={globalRanks}
                guildTag={guildTag}
                disableMusicAutoplay
                effectiveStatus={resolvedStatus}
                customStatusText={draft.customStatusText}
                customStatusEmoji={draft.customStatusEmoji}
                profileViewsCount={128}
              />
            </div>
          </div>
        </section>
      )}

      {/* 2B. Custom Drag-and-Drop Auto-Snap Profile Canvas */}
      {layoutMode === 'custom' && (
        <section className="border-t border-white/[0.08] pt-5 space-y-4">
          {/* Features Tray at the Top */}
          <div className="rounded-xl border border-white/12 bg-white/[0.03] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-white/80">
                  Features
                </h3>
                <p className="text-[11px] text-white/50">
                  Drag any feature below onto the canvas or click to snap it into place.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeCustomLayout({
                      cols: PROFILE_CANVAS_COLS,
                      blocks: createDefaultCustomBlocks(),
                    })
                  }
                  className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-[11px] font-medium text-white/80 hover:text-white cursor-pointer"
                >
                  Bento Preset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCustomLayout({
                      cols: PROFILE_CANVAS_COLS,
                      blocks: createDiscordStarterBlocks(),
                    })
                  }
                  className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-[11px] font-medium text-white/80 hover:text-white cursor-pointer"
                >
                  Discord Preset
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCustomLayout({
                      cols: PROFILE_CANVAS_COLS,
                      blocks: createMinimalStarterBlocks(),
                    })
                  }
                  className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-[11px] font-medium text-white/80 hover:text-white cursor-pointer"
                >
                  Minimal
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCustomLayout({
                      cols: PROFILE_CANVAS_COLS,
                      blocks: compactBlocksVertically(blocks),
                    })
                  }
                  title="Remove empty vertical gaps"
                  className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs sm:text-[11px] font-medium text-white/80 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <Minimize2 className="w-3 h-3" />
                  <span>Auto-Compact</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeCustomLayout({ cols: PROFILE_CANVAS_COLS, blocks: [] });
                    setSelectedBlockId(null);
                  }}
                  title="Clear all blocks from canvas"
                  className="h-9 sm:h-7 px-3 sm:px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-xs sm:text-[11px] font-medium text-rose-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 sm:gap-1.5">
              {PROFILE_BLOCK_DEFINITIONS.map((def) => {
                const isPlaced = placedTypeSet.has(def.type);
                const placedBlock = isPlaced
                  ? blocks.find((b) => b.type === def.type)
                  : undefined;

                return (
                  <button
                    key={def.type}
                    type="button"
                    onPointerDown={(e) => startPaletteDrag(e, def.type)}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest('[data-remove-feature="true"]')) return;
                      if (e.detail === 0 || isCompactCanvas) {
                        handleAddFeatureToCanvas(def.type);
                      }
                    }}
                    title={
                      isPlaced
                        ? `${def.label} is on the canvas (drag to reposition or tap to select)`
                        : `Drag onto canvas or tap to add ${def.label}`
                    }
                    className={`min-h-[40px] sm:min-h-0 sm:h-8 px-3 sm:px-2.5 py-1.5 sm:py-0 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 select-none sm:touch-none transition-colors cursor-pointer sm:cursor-grab sm:active:cursor-grabbing ${
                      isPlaced
                        ? 'bg-white/[0.11] border-white/30 text-white'
                        : 'bg-black/40 border-white/12 text-white/75 hover:text-white hover:border-white/35 hover:bg-white/[0.07]'
                    }`}
                  >
                    {getBlockIcon(def.type, 'w-3.5 h-3.5 text-white/70 shrink-0')}
                    <span>{def.label}</span>
                    {isPlaced && placedBlock ? (
                      <span
                        role="button"
                        tabIndex={0}
                        data-remove-feature="true"
                        aria-label={`Remove ${def.label}`}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          handleRemoveBlock(placedBlock.id);
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === 'Enter' || ev.key === ' ') {
                            ev.stopPropagation();
                            handleRemoveBlock(placedBlock.id);
                          }
                        }}
                        className="ml-0.5 w-5 h-5 sm:w-4 sm:h-4 rounded-full bg-white/15 hover:bg-rose-500/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </span>
                    ) : (
                      <Plus className="w-3 h-3 text-white/50 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Canvas Header Controls + Selected Block Inspector */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 text-xs text-white/60">
              {selectedBlock ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {PROFILE_BLOCK_MAP[selectedBlock.type].label}
                    </span>
                    <span className="text-white/40">·</span>
                    <span className="text-[11px] tabular-nums text-white/55">
                      {selectedBlock.w}/12 cols · {selectedBlock.h} rows
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:ml-1">
                    {[
                      { label: '1/4', w: 3 },
                      { label: '1/3', w: 4 },
                      { label: '1/2', w: 6 },
                      { label: '2/3', w: 8 },
                      { label: 'Full', w: 12 },
                    ].map((preset) => {
                      const def = PROFILE_BLOCK_MAP[selectedBlock.type];
                      const disabled = preset.w < def.minW;
                      const active = selectedBlock.w === preset.w;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleQuickSpan(selectedBlock, preset.w)}
                          className={`h-9 sm:h-6 px-3 sm:px-2 rounded-lg sm:rounded text-xs sm:text-[11px] font-medium transition-colors ${
                            disabled
                              ? 'opacity-30 cursor-not-allowed bg-white/[0.03] text-white/40'
                              : active
                                ? 'bg-white text-black cursor-pointer'
                                : 'bg-white/[0.08] hover:bg-white/[0.16] text-white/80 cursor-pointer'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => handleQuickHeight(selectedBlock, -1)}
                      disabled={selectedBlock.h <= PROFILE_BLOCK_MAP[selectedBlock.type].minH}
                      title="Shorter"
                      className="h-9 sm:h-6 px-3 sm:px-2 rounded-lg sm:rounded bg-white/[0.08] hover:bg-white/[0.16] disabled:opacity-30 text-xs sm:text-[11px] font-semibold text-white/85 cursor-pointer"
                    >
                      -H
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickHeight(selectedBlock, 1)}
                      disabled={selectedBlock.h >= PROFILE_BLOCK_MAP[selectedBlock.type].maxH}
                      title="Taller"
                      className="h-9 sm:h-6 px-3 sm:px-2 rounded-lg sm:rounded bg-white/[0.08] hover:bg-white/[0.16] disabled:opacity-30 text-xs sm:text-[11px] font-semibold text-white/85 cursor-pointer"
                    >
                      +H
                    </button>
                  </div>
                </>
              ) : (
                <span>Drag blocks to arrange or snap edges together.</span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCanvasPreviewOpen((v) => !v)}
              className={`h-10 sm:h-8 px-3.5 sm:px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer w-full sm:w-auto ${
                canvasPreviewOpen
                  ? 'bg-white text-black border-white'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{canvasPreviewOpen ? 'Back to Canvas' : 'Preview Live Profile'}</span>
            </button>
          </div>

          {canvasPreviewOpen ? (
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4 sm:p-6 flex justify-center">
              <div className="w-full max-w-[660px]">
                <ProfileCard
                  layout="full"
                  layoutModeOverride="custom"
                  customLayoutOverride={customLayout}
                  profile={draft}
                  globalBadges={globalBadges}
                  globalRanks={globalRanks}
                  guildTag={guildTag}
                  disableMusicAutoplay
                  effectiveStatus={resolvedStatus}
                  customStatusText={draft.customStatusText}
                  customStatusEmoji={draft.customStatusEmoji}
                  profileViewsCount={128}
                />
              </div>
            </div>
          ) : (
            <div className="pb-1">
              {/* Snap Canvas Surface */}
              <div
                ref={canvasRef}
                style={{
                  ...(themedPreviewBg ?? {}),
                  padding: `${canvasPad}px`,
                }}
                className="relative w-full max-w-[680px] mx-auto rounded-[20px] border border-white/15 bg-[#121217] shadow-2xl overflow-hidden select-none"
              >
                {draft.profileBgUrl && (
                  <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                    <img
                      src={draft.profileBgUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-cover"
                      style={{
                        opacity: (draft.profileBgOpacity ?? 1) * 0.65,
                        transform: `translate(${draft.profileBgCrop.x}%, ${draft.profileBgCrop.y}%) scale(${draft.profileBgCrop.scale})`,
                      }}
                    />
                  </div>
                )}

                <div
                  style={{ height: `${canvasInnerHeight}px` }}
                  className="relative z-10 w-full"
                >
                  {/* Background Snap Grid Guides */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `repeat(${PROFILE_CANVAS_COLS}, minmax(0, 1fr))`,
                      gridAutoRows: `${CANVAS_ROW_HEIGHT}px`,
                      gap: `${canvasGap}px`,
                    }}
                    className="pointer-events-none absolute inset-0"
                  >
                    {Array.from({ length: totalRows * PROFILE_CANVAS_COLS }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`rounded-md border transition-colors ${
                          dragSession
                            ? 'border-white/[0.11] bg-white/[0.02]'
                            : 'border-white/[0.04] bg-transparent'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Magnetic Alignment Guide Lines */}
                  {dragSession &&
                    (dragSession.kind === 'move' || dragSession.kind === 'palette') && (
                      <>
                        {dragSession.verticalGuides.map((col) => {
                          const leftPct = (col / PROFILE_CANVAS_COLS) * 100;
                          return (
                            <div
                              key={`vg_${col}`}
                              style={{ left: `${leftPct}%` }}
                              className="pointer-events-none absolute top-0 bottom-0 w-px bg-cyan-300/80 shadow-[0_0_8px_rgba(103,232,249,0.85)] z-30"
                            />
                          );
                        })}
                        {dragSession.horizontalGuides.map((row) => {
                          const topPx = row * (CANVAS_ROW_HEIGHT + canvasGap) - canvasGap / 2;
                          return (
                            <div
                              key={`hg_${row}`}
                              style={{ top: `${Math.max(0, topPx)}px` }}
                              className="pointer-events-none absolute left-0 right-0 h-px bg-cyan-300/80 shadow-[0_0_8px_rgba(103,232,249,0.85)] z-30"
                            />
                          );
                        })}
                      </>
                    )}

                  {/* Snapped Drop Ghost */}
                  {dragSession &&
                    ((dragSession.kind === 'palette' && dragSession.overCanvas) ||
                      dragSession.kind === 'move' ||
                      dragSession.kind === 'resize') && (() => {
                      const gx =
                        dragSession.kind === 'resize' ? dragSession.x : dragSession.snapX;
                      const gy =
                        dragSession.kind === 'resize' ? dragSession.y : dragSession.snapY;
                      const gw =
                        dragSession.kind === 'resize' ? dragSession.nextW : dragSession.w;
                      const gh =
                        dragSession.kind === 'resize' ? dragSession.nextH : dragSession.h;

                      const leftCalc = `calc(${(gx / PROFILE_CANVAS_COLS) * 100}% + ${
                        gx > 0 ? 1 : 0
                      }px)`;
                      const widthCalc = `calc(${(gw / PROFILE_CANVAS_COLS) * 100}% - ${
                        canvasGap * (1 - gw / PROFILE_CANVAS_COLS)
                      }px)`;
                      const topPx = gy * (CANVAS_ROW_HEIGHT + canvasGap);
                      const heightPx = gh * CANVAS_ROW_HEIGHT + Math.max(0, gh - 1) * canvasGap;

                      return (
                        <div
                          style={{
                            left: leftCalc,
                            width: widthCalc,
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                          }}
                          className="pointer-events-none absolute rounded-xl border-2 border-dashed border-cyan-300 bg-cyan-400/15 z-20 transition-all duration-75"
                        />
                      );
                    })()}

                  {/* Empty Canvas State */}
                  {blocks.length === 0 && !dragSession && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 pointer-events-none">
                      <LayoutGrid className="w-8 h-8 text-white/30 mb-2" />
                      <p className="text-sm font-semibold text-white/75">
                        Your canvas is empty
                      </p>
                      <p className="text-xs text-white/45 mt-1 max-w-xs">
                        Drag features like Banner, PFP, Roles, Ranks, or Bio from the top bar onto this grid.
                      </p>
                    </div>
                  )}

                  {/* Placed Canvas Blocks */}
                  {blocks.map((block) => {
                    const def = PROFILE_BLOCK_MAP[block.type];
                    const isSelected = selectedBlockId === block.id;
                    const isMovingThis =
                      dragSession?.kind === 'move' && dragSession.blockId === block.id;
                    const isResizingThis =
                      dragSession?.kind === 'resize' && dragSession.blockId === block.id;

                    const displayX = isMovingThis ? dragSession.snapX : block.x;
                    const displayY = isMovingThis ? dragSession.snapY : block.y;
                    const displayW = isResizingThis ? dragSession.nextW : block.w;
                    const displayH = isResizingThis ? dragSession.nextH : block.h;

                    const leftCalc = `calc(${(displayX / PROFILE_CANVAS_COLS) * 100}%)`;
                    const widthCalc = `calc(${(displayW / PROFILE_CANVAS_COLS) * 100}% - ${
                      canvasGap * (1 - displayW / PROFILE_CANVAS_COLS)
                    }px)`;
                    const topPx = displayY * (CANVAS_ROW_HEIGHT + canvasGap);
                    const heightPx =
                      displayH * CANVAS_ROW_HEIGHT + Math.max(0, displayH - 1) * canvasGap;

                    return (
                      <div
                        key={block.id}
                        onPointerDown={(e) => startMoveDrag(e, block)}
                        onClick={() => setSelectedBlockId(block.id)}
                        style={{
                          left: leftCalc,
                          width: widthCalc,
                          top: `${topPx}px`,
                          height: `${heightPx}px`,
                        }}
                        className={`absolute rounded-xl border transition-[box-shadow,border-color,background-color] flex flex-col overflow-hidden touch-none cursor-grab active:cursor-grabbing ${
                          isMovingThis || isResizingThis
                            ? 'z-40 border-white bg-[#1f212b]/95 shadow-2xl ring-2 ring-cyan-300/60'
                            : isSelected
                              ? 'z-20 border-white/65 bg-[#1b1c24]/92 shadow-lg ring-1 ring-white/25'
                              : 'z-10 border-white/15 bg-[#171820]/88 hover:border-white/35'
                        }`}
                      >
                        {/* Block Drag Handle Header */}
                        <div className="h-7 sm:h-6 px-1.5 sm:px-2 bg-black/45 border-b border-white/10 flex items-center justify-between gap-1 shrink-0">
                          <div className="flex items-center gap-1 min-w-0 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-white/75">
                            <GripVertical className="w-3 h-3 text-white/40 shrink-0 hidden sm:block" />
                            {getBlockIcon(block.type, 'w-3 h-3 text-white/60 shrink-0')}
                            <span className="truncate">{def.shortLabel}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveBlock(block.id);
                            }}
                            title={`Remove ${def.label}`}
                            aria-label={`Remove ${def.label}`}
                            className="w-5 h-5 sm:w-4 sm:h-4 rounded text-white/45 hover:text-rose-300 hover:bg-white/10 flex items-center justify-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3 sm:w-2.5 sm:h-2.5" />
                          </button>
                        </div>

                        {/* Live Preview Body */}
                        <div className="flex-1 min-h-0 p-1.5 sm:p-2 overflow-hidden flex flex-col justify-center">
                          {renderCanvasBlockPreviewContent(block)}
                        </div>

                        {/* Corner Snap Resize Grip */}
                        <button
                          type="button"
                          onPointerDown={(e) => startResizeDrag(e, block)}
                          title="Drag to resize block"
                          aria-label={`Resize ${def.label}`}
                          className="absolute bottom-0.5 right-0.5 w-6 h-6 sm:w-5 sm:h-5 rounded flex items-center justify-center text-white/45 hover:text-white cursor-nwse-resize touch-none z-20"
                        >
                          <Maximize2 className="w-3 h-3 rotate-90" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Floating Pointer-Drag Pill when dragging a Feature from Top Bar */}
          {dragSession && dragSession.kind === 'palette' && (
            <div
              style={{
                left: `${dragSession.clientX + 12}px`,
                top: `${dragSession.clientY + 12}px`,
              }}
              className="pointer-events-none fixed z-[160] px-3 py-1.5 rounded-lg bg-white text-black text-xs font-bold shadow-2xl inline-flex items-center gap-1.5"
            >
              {getBlockIcon(dragSession.type, 'w-3.5 h-3.5')}
              <span>{PROFILE_BLOCK_MAP[dragSession.type].label}</span>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
