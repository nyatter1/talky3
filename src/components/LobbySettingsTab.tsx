import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpDown,
  Award,
  Calendar,
  Copy,
  Eye,
  FileText,
  GripVertical,
  Hash,
  HelpCircle,
  Home,
  Image as ImageIcon,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Plus,
  Radio,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_LOBBY_LOOK,
  DEFAULT_SERVER_LOBBY,
  LOBBY_BLOCK_DEFINITIONS,
  LOBBY_BLOCK_MAP,
  LOBBY_CANVAS_COLS,
  LOBBY_CANVAS_MAX_ROWS,
  LOBBY_TEMPLATES,
  clampLobbyBlock,
  compactLobbyBlocksVertically,
  computeSnappedLobbyPlacement,
  createLobbyBlock,
  createTemplateBlocks,
  findNextLobbySlot,
  normalizeServerLobby,
  resolveLobbyBlockCollisions,
  type LobbyActionButton,
  type LobbyBackdropMode,
  type LobbyBlock,
  type LobbyBlockType,
  type LobbyCardRadius,
  type LobbyCardStyle,
  type LobbyHeroVariant,
  type LobbyLookConfig,
  type LobbyMaxWidth,
  type ServerLobbyConfig,
} from '../lib/lobby';
import { uploadMediaToCloudinary } from '../lib/cloudinary';
import type { ServerProfile } from '../lib/servers';
import type { ServerChannelItem } from '../lib/serverStyles';
import type { UserProfile } from '../lib/storage';
import { CustomColorPicker, CustomSlider } from './CustomControls';
import { ServerLobbyView } from './ServerLobbyView';

interface LobbySettingsTabProps {
  user: UserProfile;
  server: ServerProfile;
  members: UserProfile[];
  onChangeLobby: (next: ServerLobbyConfig) => void;
}

const CANVAS_ROW_HEIGHT = 44;
const CANVAS_GAP = 8;
const CANVAS_PAD = 12;

type DragSession =
  | {
      kind: 'move';
      blockId: string;
      type: LobbyBlockType;
      w: number;
      h: number;
      offsetX: number;
      offsetY: number;
      snapX: number;
      snapY: number;
      verticalGuides: number[];
      horizontalGuides: number[];
    }
  | {
      kind: 'palette';
      type: LobbyBlockType;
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
      type: LobbyBlockType;
      x: number;
      y: number;
      startClientX: number;
      startClientY: number;
      startW: number;
      startH: number;
      nextW: number;
      nextH: number;
    };

function getWidgetIcon(type: LobbyBlockType, className = 'w-3.5 h-3.5') {
  switch (type) {
    case 'hero':
      return <Home className={className} />;
    case 'custom-text':
      return <Sparkles className={className} />;
    case 'online-players':
      return <Users className={className} />;
    case 'staff':
      return <Shield className={className} />;
    case 'role-roster':
      return <Layers className={className} />;
    case 'about':
      return <FileText className={className} />;
    case 'jump-in':
      return <Hash className={className} />;
    case 'live-voice':
      return <Radio className={className} />;
    case 'faq':
      return <HelpCircle className={className} />;
    case 'leaderboard':
      return <Award className={className} />;
    case 'countdown':
      return <Calendar className={className} />;
    case 'media':
      return <ImageIcon className={className} />;
    case 'rules':
      return <FileText className={className} />;
    case 'quick-links':
      return <Link2 className={className} />;
  }
}

export function LobbySettingsTab({
  user,
  server,
  members,
  onChangeLobby,
}: LobbySettingsTabProps) {
  const lobby = useMemo(
    () => normalizeServerLobby(server.lobby ?? DEFAULT_SERVER_LOBBY),
    [server.lobby],
  );
  const blocks = lobby.blocks;
  const look = lobby.look;

  const [studioTab, setStudioTab] = useState<'canvas' | 'look'>('canvas');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    blocks[0]?.id ?? null,
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [selectedRoleForVar, setSelectedRoleForVar] = useState<string>(
    server.roles?.[0]?.name || '',
  );

  const canvasRef = useRef<HTMLDivElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const mediaFileInputRef = useRef<HTMLInputElement>(null);
  const customBgInputRef = useRef<HTMLInputElement>(null);

  const blocksRef = useRef<LobbyBlock[]>(blocks);
  blocksRef.current = blocks;

  const lobbyRef = useRef<ServerLobbyConfig>(lobby);
  lobbyRef.current = lobby;

  const dragSessionRef = useRef<DragSession | null>(dragSession);
  dragSessionRef.current = dragSession;

  const serverChannels = useMemo(
    () =>
      (server.items || []).filter(
        (item): item is ServerChannelItem => item.type === 'channel',
      ),
    [server.items],
  );

  useEffect(() => {
    if (selectedBlockId && !blocks.some((b) => b.id === selectedBlockId)) {
      setSelectedBlockId(blocks[0]?.id ?? null);
    } else if (!selectedBlockId && blocks.length > 0) {
      setSelectedBlockId(blocks[0].id);
    }
  }, [blocks, selectedBlockId]);

  useEffect(() => {
    if (!selectedRoleForVar && server.roles && server.roles.length > 0) {
      setSelectedRoleForVar(server.roles[0].name);
    }
  }, [server.roles, selectedRoleForVar]);

  const placedTypeCounts = useMemo(() => {
    const map = new Map<LobbyBlockType, number>();
    for (const b of blocks) {
      map.set(b.type, (map.get(b.type) ?? 0) + 1);
    }
    return map;
  }, [blocks]);

  const totalRows = useMemo(() => {
    const maxBlockRow = blocks.reduce((max, b) => Math.max(max, b.y + b.h), 0);
    const dragRow =
      dragSession && (dragSession.kind === 'move' || dragSession.kind === 'palette')
        ? dragSession.snapY + dragSession.h
        : dragSession && dragSession.kind === 'resize'
          ? dragSession.y + dragSession.nextH
          : 0;
    return Math.max(14, Math.min(LOBBY_CANVAS_MAX_ROWS, Math.max(maxBlockRow, dragRow) + 2));
  }, [blocks, dragSession]);

  const canvasInnerHeight =
    totalRows * CANVAS_ROW_HEIGHT + Math.max(0, totalRows - 1) * CANVAS_GAP;

  function updateLobby(patch: Partial<ServerLobbyConfig>) {
    onChangeLobby({
      ...lobbyRef.current,
      ...patch,
    });
  }

  function updateLook(patch: Partial<LobbyLookConfig>) {
    onChangeLobby({
      ...lobbyRef.current,
      look: {
        ...lobbyRef.current.look,
        ...patch,
      },
    });
  }

  function commitBlocks(nextBlocks: LobbyBlock[], priorityId?: string) {
    const resolved = resolveLobbyBlockCollisions(nextBlocks, priorityId);
    onChangeLobby({
      ...lobbyRef.current,
      blocks: resolved,
    });
  }

  function updateSelectedBlock(patch: Partial<LobbyBlock>) {
    if (!selectedBlockId) return;
    const next = blocks.map((b) =>
      b.id === selectedBlockId ? clampLobbyBlock({ ...b, ...patch }) : b,
    );
    commitBlocks(next, selectedBlockId);
  }

  function updateSelectedBlockData(patch: Partial<LobbyBlock['data']>) {
    if (!selectedBlockId) return;
    const next = blocks.map((b) =>
      b.id === selectedBlockId
        ? clampLobbyBlock({ ...b, data: { ...b.data, ...patch } })
        : b,
    );
    onChangeLobby({
      ...lobbyRef.current,
      blocks: next,
    });
  }

  function handleAddWidget(type: LobbyBlockType) {
    const def = LOBBY_BLOCK_MAP[type];
    const existingCount = placedTypeCounts.get(type) ?? 0;
    if (!def.allowMultiple && existingCount > 0) {
      const existing = blocks.find((b) => b.type === type);
      if (existing) setSelectedBlockId(existing.id);
      return;
    }
    const slot = findNextLobbySlot(blocks, def.defaultW, def.defaultH);
    const created = createLobbyBlock(type, {
      x: slot.x,
      y: slot.y,
      w: def.defaultW,
      h: def.defaultH,
    });
    commitBlocks([...blocks, created], created.id);
    setSelectedBlockId(created.id);
  }

  function handleDuplicateBlock(block: LobbyBlock) {
    const def = LOBBY_BLOCK_MAP[block.type];
    if (!def.allowMultiple) return;
    const slot = findNextLobbySlot(blocks, block.w, block.h);
    const copy = createLobbyBlock(block.type, {
      ...block,
      id: `lby_${block.type}_${Math.random().toString(36).slice(2, 8)}`,
      x: slot.x,
      y: slot.y,
      title: `${block.title} Copy`.slice(0, 48),
      data: JSON.parse(JSON.stringify(block.data || {})),
    });
    commitBlocks([...blocks, copy], copy.id);
    setSelectedBlockId(copy.id);
  }

  function handleRemoveBlock(blockId: string) {
    const next = blocks.filter((b) => b.id !== blockId);
    onChangeLobby({
      ...lobbyRef.current,
      blocks: next,
    });
    if (selectedBlockId === blockId) {
      setSelectedBlockId(next[0]?.id ?? null);
    }
  }

  function handleApplyTemplate(
    templateId: 'yapper-classic' | 'bento-command' | 'creator-studio' | 'minimal-portal',
  ) {
    const tpl = LOBBY_TEMPLATES.find((t) => t.id === templateId);
    const nextBlocks = createTemplateBlocks(templateId);
    onChangeLobby({
      ...lobbyRef.current,
      look: {
        ...lobbyRef.current.look,
        heroVariant: tpl?.heroVariant ?? lobbyRef.current.look.heroVariant,
      },
      blocks: nextBlocks,
    });
    setSelectedBlockId(nextBlocks[0]?.id ?? null);
  }

  function insertVariableIntoText(snippet: string) {
    if (!selectedBlock) return;
    const current = selectedBlock.data.body || '';
    const el = textAreaRef.current;
    if (el && typeof el.selectionStart === 'number') {
      const start = el.selectionStart;
      const end = el.selectionEnd ?? start;
      const nextBody = current.slice(0, start) + snippet + current.slice(end);
      updateSelectedBlockData({ body: nextBody });
      window.requestAnimationFrame(() => {
        el.focus();
        const pos = start + snippet.length;
        el.setSelectionRange(pos, pos);
      });
    } else {
      const sep = current && !current.endsWith(' ') && !current.endsWith('\n') ? ' ' : '';
      updateSelectedBlockData({ body: current + sep + snippet });
    }
  }

  function getCanvasMetrics() {
    const el = canvasRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const innerWidth = Math.max(160, rect.width - CANVAS_PAD * 2);
    const colWidth = (innerWidth - (LOBBY_CANVAS_COLS - 1) * CANVAS_GAP) / LOBBY_CANVAS_COLS;
    const stepX = colWidth + CANVAS_GAP;
    const stepY = CANVAS_ROW_HEIGHT + CANVAS_GAP;
    return { rect, innerWidth, colWidth, stepX, stepY };
  }

  function startMoveDrag(e: ReactPointerEvent<HTMLDivElement>, block: LobbyBlock) {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.stopPropagation();

    const metrics = getCanvasMetrics();
    if (!metrics) return;

    const blockLeft = metrics.rect.left + CANVAS_PAD + block.x * metrics.stepX;
    const blockTop = metrics.rect.top + CANVAS_PAD + block.y * metrics.stepY;
    setSelectedBlockId(block.id);

    setDragSession({
      kind: 'move',
      blockId: block.id,
      type: block.type,
      w: block.w,
      h: block.h,
      offsetX: e.clientX - blockLeft,
      offsetY: e.clientY - blockTop,
      snapX: block.x,
      snapY: block.y,
      verticalGuides: [],
      horizontalGuides: [],
    });
  }

  function startResizeDrag(e: ReactPointerEvent<HTMLButtonElement>, block: LobbyBlock) {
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

  function startPaletteDrag(e: ReactPointerEvent<HTMLButtonElement>, type: LobbyBlockType) {
    if (e.button !== 0) return;
    if (e.pointerType === 'touch') return;
    const def = LOBBY_BLOCK_MAP[type];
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

      const rawX =
        (ev.clientX - metrics.rect.left - CANVAS_PAD) / metrics.stepX - def.defaultW / 2;
      const rawY =
        (ev.clientY - metrics.rect.top - CANVAS_PAD) / metrics.stepY - def.defaultH / 2;
      const snapped = computeSnappedLobbyPlacement(
        rawX,
        rawY,
        def.defaultW,
        def.defaultH,
        blocksRef.current,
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
        handleAddWidget(type);
        setDragSession(null);
        return;
      }

      if (session && session.kind === 'palette' && session.overCanvas) {
        const existing = !def.allowMultiple
          ? blocksRef.current.find((b) => b.type === type)
          : null;
        if (existing) {
          const updated = clampLobbyBlock({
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
          const created = createLobbyBlock(type, {
            x: session.snapX,
            y: session.snapY,
            w: session.w,
            h: session.h,
          });
          commitBlocks([...blocksRef.current, created], created.id);
          setSelectedBlockId(created.id);
        }
      }
      setDragSession(null);
    }

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowUp);
    window.addEventListener('pointercancel', onWindowUp);
  }

  useEffect(() => {
    if (!dragSession || (dragSession.kind !== 'move' && dragSession.kind !== 'resize')) {
      return;
    }

    function onMove(ev: PointerEvent) {
      const session = dragSessionRef.current;
      const metrics = getCanvasMetrics();
      if (!session || !metrics) return;

      if (session.kind === 'move') {
        const targetLeft = ev.clientX - session.offsetX;
        const targetTop = ev.clientY - session.offsetY;
        const rawX = (targetLeft - metrics.rect.left - CANVAS_PAD) / metrics.stepX;
        const rawY = (targetTop - metrics.rect.top - CANVAS_PAD) / metrics.stepY;
        const otherBlocks = blocksRef.current.filter((b) => b.id !== session.blockId);
        const snapped = computeSnappedLobbyPlacement(
          rawX,
          rawY,
          session.w,
          session.h,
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
      } else if (session.kind === 'resize') {
        const def = LOBBY_BLOCK_MAP[session.type];
        const deltaCols = Math.round((ev.clientX - session.startClientX) / metrics.stepX);
        const deltaRows = Math.round((ev.clientY - session.startClientY) / metrics.stepY);
        const nextW = Math.max(
          def.minW,
          Math.min(LOBBY_CANVAS_COLS - session.x, session.startW + deltaCols),
        );
        const nextH = Math.max(
          def.minH,
          Math.min(def.maxH, session.startH + deltaRows),
        );
        setDragSession((prev) =>
          prev && prev.kind === 'resize' ? { ...prev, nextW, nextH } : prev,
        );
      }
    }

    function onUp() {
      const session = dragSessionRef.current;
      if (session && session.kind === 'move') {
        const updated = blocksRef.current.map((b) =>
          b.id === session.blockId
            ? clampLobbyBlock({ ...b, x: session.snapX, y: session.snapY })
            : b,
        );
        commitBlocks(updated, session.blockId);
      } else if (session && session.kind === 'resize') {
        const updated = blocksRef.current.map((b) =>
          b.id === session.blockId
            ? clampLobbyBlock({ ...b, w: session.nextW, h: session.nextH })
            : b,
        );
        commitBlocks(updated, session.blockId);
      }
      setDragSession(null);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragSession?.kind]);

  const selectedBlock = useMemo(
    () => blocks.find((b) => b.id === selectedBlockId) ?? null,
    [blocks, selectedBlockId],
  );

  async function handlePickMediaFile(
    target: 'widget-media' | 'custom-bg',
    file: File | undefined,
  ) {
    if (!file) return;
    setUploadingMedia(true);
    try {
      const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
      const url = await uploadMediaToCloudinary(
        file,
        target === 'custom-bg' ? 'server-bg' : 'banner',
        isGif,
        file.name,
      );
      if (target === 'widget-media') {
        updateSelectedBlockData({ mediaUrl: url });
      } else {
        updateLook({ customBgUrl: url, backdropMode: 'custom' });
      }
    } catch {
      // ignore failed upload silently or keep current
    } finally {
      setUploadingMedia(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <h1
            className="text-[20px] font-bold tracking-tight text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Server Lobby Studio
          </h1>
          <p className="mt-1 text-xs text-white/55 max-w-xl">
            Build a custom interactive landing space for your server with drag-and-drop Bento widgets, live role rosters, online players, and dynamic text variables.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Preview Lobby</span>
          </button>

          <button
            type="button"
            onClick={() => updateLobby({ enabled: !lobby.enabled })}
            className={`h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer border ${
              lobby.enabled
                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                : 'bg-white/[0.06] border-white/15 text-white/75 hover:text-white'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                lobby.enabled ? 'bg-emerald-400' : 'bg-white/35'
              }`}
            />
            <span>{lobby.enabled ? 'Lobby Enabled' : 'Enable Lobby'}</span>
          </button>
        </div>
      </div>

      {/* Quick Config Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Show Lobby in Sidebar</p>
            <p className="text-[11px] text-white/45 mt-0.5">
              Appears right under Boost Level
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={lobby.enabled}
            onClick={() => updateLobby({ enabled: !lobby.enabled })}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              lobby.enabled ? 'bg-emerald-500' : 'bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                lobby.enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-white">Land on Lobby First</p>
            <p className="text-[11px] text-white/45 mt-0.5">
              Open Lobby automatically on enter
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={lobby.landOnLobbyByDefault}
            onClick={() =>
              updateLobby({ landOnLobbyByDefault: !lobby.landOnLobbyByDefault })
            }
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              lobby.landOnLobbyByDefault ? 'bg-white' : 'bg-white/15'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full transition-transform ${
                lobby.landOnLobbyByDefault
                  ? 'translate-x-5 bg-black'
                  : 'translate-x-0 bg-white'
              }`}
            />
          </button>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/[0.025] p-3.5 space-y-1.5">
          <label htmlFor="lobby-btn-label" className="block text-xs font-semibold text-white">
            Sidebar Button Label
          </label>
          <input
            id="lobby-btn-label"
            type="text"
            maxLength={28}
            value={lobby.buttonLabel}
            onChange={(e) => updateLobby({ buttonLabel: e.target.value })}
            placeholder="Lobby"
            className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
          />
        </div>
      </div>

      {/* Studio Mode Tabs + Templates */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/45 border border-white/10">
          <button
            type="button"
            onClick={() => setStudioTab('canvas')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              studioTab === 'canvas'
                ? 'bg-white/[0.16] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            Canvas &amp; Widgets ({blocks.length})
          </button>
          <button
            type="button"
            onClick={() => setStudioTab('look')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              studioTab === 'look'
                ? 'bg-white/[0.16] text-white'
                : 'text-white/55 hover:text-white'
            }`}
          >
            Look &amp; Theme
          </button>
        </div>

        {studioTab === 'canvas' && (
          <div className="flex flex-wrap items-center gap-1.5">
            {LOBBY_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                title={tpl.description}
                onClick={() => handleApplyTemplate(tpl.id)}
                className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.11] border border-white/10 text-[11px] font-medium text-white/75 hover:text-white transition-colors cursor-pointer"
              >
                {tpl.name}
              </button>
            ))}
            <button
              type="button"
              title="Pack widgets upward to remove empty vertical gaps"
              onClick={() =>
                updateLobby({ blocks: compactLobbyBlocksVertically(blocks) })
              }
              className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.11] border border-white/10 text-[11px] font-medium text-white/75 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3 h-3" />
              <span>Compact</span>
            </button>
            <button
              type="button"
              onClick={() => handleApplyTemplate('yapper-classic')}
              className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.11] border border-white/10 text-[11px] font-medium text-white/60 hover:text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {studioTab === 'look' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Hero Variant */}
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
              Hero Layout Style
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'centered', label: 'Centered', desc: 'Banner + center icon' },
                  { id: 'split', label: 'Split', desc: 'Left identity + CTAs' },
                  { id: 'minimal', label: 'Minimal', desc: 'Compact icon header' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => updateLook({ heroVariant: v.id as LobbyHeroVariant })}
                  className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                    look.heroVariant === v.id
                      ? 'bg-white/[0.14] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  <p className="text-xs font-semibold">{v.label}</p>
                  <p className="text-[10px] text-white/45 mt-0.5">{v.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Card Style & Radius */}
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
              Widget Card Surface &amp; Corners
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: 'glass', label: 'Frosted Glass' },
                  { id: 'elevated', label: 'Elevated Dark' },
                  { id: 'hairline', label: 'Hairline' },
                  { id: 'minimal', label: 'Borderless' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => updateLook({ cardStyle: s.id as LobbyCardStyle })}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    look.cardStyle === s.id
                      ? 'bg-white/[0.14] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                [
                  { id: 'sharp', label: 'Sharp Corners' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'rounded', label: 'Rounded' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => updateLook({ cardRadius: r.id as LobbyCardRadius })}
                  className={`py-1.5 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    look.cardRadius === r.id
                      ? 'bg-white/[0.14] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Backdrop Mode */}
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
              Lobby Backdrop
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'banner-blur', label: 'Banner Blur' },
                  { id: 'theme', label: 'Server Theme' },
                  { id: 'obsidian', label: 'Pure Obsidian' },
                  { id: 'mesh', label: 'Ambient Mesh' },
                  { id: 'custom', label: 'Custom Image / Color' },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => updateLook({ backdropMode: b.id as LobbyBackdropMode })}
                  className={`py-2 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    look.backdropMode === b.id
                      ? 'bg-white/[0.14] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {look.backdropMode === 'custom' && (
              <div className="pt-2 space-y-3 border-t border-white/10">
                <CustomColorPicker
                  label="Background Base Color"
                  value={look.customBgColor}
                  onChange={(val) => updateLook({ customBgColor: val })}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={look.customBgUrl || ''}
                    onChange={(e) =>
                      updateLook({ customBgUrl: e.target.value.trim() || null })
                    }
                    placeholder="Custom background image/GIF URL..."
                    className="flex-1 h-9 px-3 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
                  />
                  <input
                    ref={customBgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handlePickMediaFile('custom-bg', e.target.files?.[0]);
                      e.currentTarget.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingMedia}
                    onClick={() => customBgInputRef.current?.click()}
                    className="h-9 px-3 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                </div>
                <CustomSlider
                  label="Background Image Opacity"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={look.customBgOpacity}
                  displayValue={`${Math.round((look.customBgOpacity ?? 0.35) * 100)}%`}
                  onChange={(val) => updateLook({ customBgOpacity: val })}
                />
              </div>
            )}
          </div>

          {/* Width, Accent & Grid Pattern */}
          <div className="rounded-xl border border-white/10 bg-white/[0.025] p-4 space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white/70">
              Layout Width &amp; Details
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'compact', label: 'Compact (960px)' },
                  { id: 'wide', label: 'Wide (1180px)' },
                  { id: 'full', label: 'Full (1400px)' },
                ] as const
              ).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => updateLook({ maxWidth: w.id as LobbyMaxWidth })}
                  className={`py-2 px-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    look.maxWidth === w.id
                      ? 'bg-white/[0.14] border-white/45 text-white'
                      : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <CustomColorPicker
              label="Accent Color"
              value={look.accentColor || '#ffffff'}
              onChange={(val) => updateLook({ accentColor: val })}
            />

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-white/80">
                Subtle Architectural Grid Overlay
              </span>
              <input
                type="checkbox"
                checked={Boolean(look.showGridPattern)}
                onChange={(e) => updateLook({ showGridPattern: e.target.checked })}
                className="accent-white w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Widget Toolbox */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-white/85">
                Widget Toolbox — Drag onto the grid below or click to add
              </p>
              <span className="text-[11px] text-white/45">
                12 columns · Drag &amp; corner-resize any widget
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {LOBBY_BLOCK_DEFINITIONS.map((def) => {
                const count = placedTypeCounts.get(def.type) ?? 0;
                const lockedSingle = !def.allowMultiple && count > 0;
                return (
                  <button
                    key={def.type}
                    type="button"
                    onPointerDown={(e) => startPaletteDrag(e, def.type)}
                    title={def.description}
                    className={`group rounded-lg border px-2.5 py-2 text-left transition-colors cursor-grab active:cursor-grabbing select-none ${
                      lockedSingle
                        ? 'bg-white/[0.07] border-white/25 text-white'
                        : 'bg-black/35 border-white/10 text-white/75 hover:text-white hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      {getWidgetIcon(def.type, 'w-3.5 h-3.5 shrink-0 text-white/80')}
                      {def.allowMultiple ? (
                        <Plus className="w-3 h-3 text-white/45 group-hover:text-white" />
                      ) : count > 0 ? (
                        <span className="text-[9px] font-semibold text-emerald-300">On</span>
                      ) : (
                        <Plus className="w-3 h-3 text-white/45 group-hover:text-white" />
                      )}
                    </div>
                    <p className="text-[11px] font-semibold truncate mt-1.5">
                      {def.shortLabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 12-Col Interactive Canvas + Inspector */}
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
            {/* Drag & Resize Canvas */}
            <div className="rounded-2xl border border-white/12 bg-[#090b0f] overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white/85">
                  Interactive 12-Column Lobby Canvas
                </span>
                <span className="text-[11px] text-white/45 tabular-nums">
                  {blocks.length} widgets placed
                </span>
              </div>

              <div
                ref={canvasRef}
                className="relative select-none"
                style={{
                  padding: `${CANVAS_PAD}px`,
                  minHeight: `${canvasInnerHeight + CANVAS_PAD * 2}px`,
                }}
              >
                {/* 12-Col Backdrop Grid Guides */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none grid"
                  style={{
                    gridTemplateColumns: `repeat(${LOBBY_CANVAS_COLS}, minmax(0, 1fr))`,
                    gridAutoRows: `${CANVAS_ROW_HEIGHT}px`,
                    gap: `${CANVAS_GAP}px`,
                  }}
                >
                  {Array.from({ length: totalRows * LOBBY_CANVAS_COLS }).map((_, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-white/[0.035] bg-white/[0.01]"
                    />
                  ))}
                </div>

                {/* Magnetic Snap Guides */}
                {dragSession &&
                  (dragSession.kind === 'move' || dragSession.kind === 'palette') && (
                    <>
                      {dragSession.verticalGuides.map((col, idx) => (
                        <div
                          key={`vg_${idx}`}
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 bottom-0 w-px bg-sky-400/75 z-30"
                          style={{
                            left: `calc(${CANVAS_PAD}px + (100% - ${CANVAS_PAD * 2}px + ${CANVAS_GAP}px) * ${col / LOBBY_CANVAS_COLS} - ${CANVAS_GAP / 2}px)`,
                          }}
                        />
                      ))}
                      {dragSession.horizontalGuides.map((row, idx) => (
                        <div
                          key={`hg_${idx}`}
                          aria-hidden="true"
                          className="pointer-events-none absolute left-0 right-0 h-px bg-sky-400/75 z-30"
                          style={{
                            top: `${CANVAS_PAD + row * (CANVAS_ROW_HEIGHT + CANVAS_GAP) - CANVAS_GAP / 2}px`,
                          }}
                        />
                      ))}

                      {(dragSession.kind === 'move' || dragSession.overCanvas) && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute rounded-xl border-2 border-dashed border-sky-400/80 bg-sky-400/12 z-20"
                          style={{
                            left: `calc(${CANVAS_PAD}px + (100% - ${CANVAS_PAD * 2}px + ${CANVAS_GAP}px) * ${dragSession.snapX / LOBBY_CANVAS_COLS})`,
                            width: `calc((100% - ${CANVAS_PAD * 2}px + ${CANVAS_GAP}px) * ${dragSession.w / LOBBY_CANVAS_COLS} - ${CANVAS_GAP}px)`,
                            top: `${CANVAS_PAD + dragSession.snapY * (CANVAS_ROW_HEIGHT + CANVAS_GAP)}px`,
                            height: `${dragSession.h * CANVAS_ROW_HEIGHT + (dragSession.h - 1) * CANVAS_GAP}px`,
                          }}
                        />
                      )}
                    </>
                  )}

                {/* Placed Draggable & Resizable Widgets */}
                <div
                  className="absolute"
                  style={{
                    top: `${CANVAS_PAD}px`,
                    left: `${CANVAS_PAD}px`,
                    right: `${CANVAS_PAD}px`,
                  }}
                >
                  {blocks.map((block) => {
                    const isSelected = block.id === selectedBlockId;
                    const isResizing =
                      dragSession?.kind === 'resize' && dragSession.blockId === block.id;
                    const isMoving =
                      dragSession?.kind === 'move' && dragSession.blockId === block.id;

                    const displayW = isResizing ? dragSession.nextW : block.w;
                    const displayH = isResizing ? dragSession.nextH : block.h;
                    const displayX = isMoving ? dragSession.snapX : block.x;
                    const displayY = isMoving ? dragSession.snapY : block.y;

                    const topPx = displayY * (CANVAS_ROW_HEIGHT + CANVAS_GAP);
                    const heightPx =
                      displayH * CANVAS_ROW_HEIGHT + (displayH - 1) * CANVAS_GAP;

                    const def = LOBBY_BLOCK_MAP[block.type];

                    return (
                      <div
                        key={block.id}
                        onPointerDown={(e) => startMoveDrag(e, block)}
                        onClick={() => setSelectedBlockId(block.id)}
                        style={{
                          position: 'absolute',
                          top: `${topPx}px`,
                          height: `${heightPx}px`,
                          left: `calc((100% + ${CANVAS_GAP}px) * ${displayX / LOBBY_CANVAS_COLS})`,
                          width: `calc((100% + ${CANVAS_GAP}px) * ${displayW / LOBBY_CANVAS_COLS} - ${CANVAS_GAP}px)`,
                        }}
                        className={`group rounded-xl border p-2.5 flex flex-col justify-between overflow-hidden transition-colors cursor-grab active:cursor-grabbing ${
                          isSelected
                            ? 'bg-white/[0.11] border-white/70 ring-1 ring-white/30 z-20'
                            : 'bg-white/[0.045] border-white/14 hover:border-white/35 z-10'
                        } ${isMoving ? 'opacity-80 shadow-2xl' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-white/40 shrink-0" />
                            {getWidgetIcon(block.type, 'w-3.5 h-3.5 text-white/80 shrink-0')}
                            <span className="text-xs font-semibold text-white truncate">
                              {block.type === 'hero'
                                ? `${server.name} Hero`
                                : block.title || def.defaultTitle}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] font-mono text-white/45 tabular-nums">
                              {displayW}×{displayH}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveBlock(block.id);
                              }}
                              aria-label={`Remove ${block.title}`}
                              className="w-5 h-5 rounded hover:bg-rose-500/25 text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="min-h-0 flex-1 flex items-center py-1">
                          <p className="text-[11px] text-white/50 line-clamp-2 leading-snug">
                            {block.type === 'custom-text' || block.type === 'about'
                              ? block.data.body || def.description
                              : block.type === 'hero'
                                ? block.data.tagline || server.description || def.description
                                : block.type === 'role-roster'
                                  ? `${(block.data.roleIds || []).length || 'All'} role(s) spotlighted`
                                  : block.type === 'countdown'
                                    ? block.data.eventTitle || 'Event countdown'
                                    : def.description}
                          </p>
                        </div>

                        {/* Bottom-Right Resize Handle */}
                        <button
                          type="button"
                          onPointerDown={(e) => startResizeDrag(e, block)}
                          aria-label={`Resize ${block.title}`}
                          title="Drag to resize width and height"
                          className="absolute bottom-1 right-1 w-5 h-5 rounded flex items-center justify-center text-white/45 hover:text-white hover:bg-white/15 cursor-nwse-resize"
                        >
                          <Maximize2 className="w-3 h-3 rotate-90" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Widget Inspector Panel */}
            <div className="rounded-2xl border border-white/12 bg-white/[0.025] p-4 space-y-4">
              {!selectedBlock ? (
                <div className="py-12 text-center space-y-2">
                  <MousePointerClick className="w-6 h-6 text-white/35 mx-auto" />
                  <p className="text-xs font-semibold text-white/75">
                    Select any widget on the canvas
                  </p>
                  <p className="text-[11px] text-white/45">
                    Click a widget to edit its text, variables, roles, buttons, size, and surface styling.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      {getWidgetIcon(selectedBlock.type, 'w-4 h-4 text-white shrink-0')}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">
                          {LOBBY_BLOCK_MAP[selectedBlock.type].label}
                        </p>
                        <p className="text-[10px] font-mono text-white/45 tabular-nums">
                          Col {selectedBlock.x + 1} · Width {selectedBlock.w}/12 · Height{' '}
                          {selectedBlock.h} rows
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {LOBBY_BLOCK_MAP[selectedBlock.type].allowMultiple && (
                        <button
                          type="button"
                          onClick={() => handleDuplicateBlock(selectedBlock)}
                          title="Duplicate widget"
                          className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-white/75 hover:text-white flex items-center justify-center cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveBlock(selectedBlock.id)}
                        title="Remove widget"
                        className="w-8 h-8 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 border border-white/10 text-white/75 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Quick Size & Span Controls */}
                  <div className="space-y-2">
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-white/50">
                      Width &amp; Height
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '1/4', w: 3 },
                        { label: '1/3', w: 4 },
                        { label: '1/2', w: 6 },
                        { label: '2/3', w: 8 },
                        { label: 'Full', w: 12 },
                      ].map((span) => (
                        <button
                          key={span.w}
                          type="button"
                          disabled={span.w < LOBBY_BLOCK_MAP[selectedBlock.type].minW}
                          onClick={() => updateSelectedBlock({ w: span.w })}
                          className={`h-7 px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-35 ${
                            selectedBlock.w === span.w
                              ? 'bg-white text-black border-white'
                              : 'bg-black/30 border-white/10 text-white/75 hover:text-white'
                          }`}
                        >
                          {span.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => updateSelectedBlock({ h: selectedBlock.h - 1 })}
                        className="h-7 px-2 rounded-md bg-black/30 border border-white/10 text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Minimize2 className="w-3 h-3" />
                        <span>-H</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSelectedBlock({ h: selectedBlock.h + 1 })}
                        className="h-7 px-2 rounded-md bg-black/30 border border-white/10 text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Maximize2 className="w-3 h-3" />
                        <span>+H</span>
                      </button>
                    </div>
                  </div>

                  {/* Title + Surface */}
                  {selectedBlock.type !== 'hero' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-white/65">
                          Widget Heading
                        </label>
                        <input
                          type="text"
                          maxLength={48}
                          value={selectedBlock.title}
                          onChange={(e) => updateSelectedBlock({ title: e.target.value })}
                          className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white focus:outline-none focus:border-white/40"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-white/65">
                          Card Surface
                        </label>
                        <select
                          value={selectedBlock.surfaceOverride || 'inherit'}
                          onChange={(e) =>
                            updateSelectedBlock({
                              surfaceOverride: e.target.value as LobbyBlock['surfaceOverride'],
                            })
                          }
                          className="w-full h-8 px-2 rounded-lg discord-glass-input border text-xs text-white cursor-pointer"
                        >
                          <option value="inherit" className="bg-[#111214]">
                            Inherit Theme
                          </option>
                          <option value="glass" className="bg-[#111214]">
                            Frosted Glass
                          </option>
                          <option value="elevated" className="bg-[#111214]">
                            Elevated Dark
                          </option>
                          <option value="accent" className="bg-[#111214]">
                            Accent Tint
                          </option>
                          <option value="transparent" className="bg-[#111214]">
                            Borderless
                          </option>
                        </select>
                      </div>
                    </div>
                  )}

                  {/* Type-Specific Settings */}
                  {selectedBlock.type === 'hero' && (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-medium text-white/65">
                          Hero Tagline
                        </label>
                        <input
                          type="text"
                          maxLength={140}
                          value={selectedBlock.data.tagline || ''}
                          onChange={(e) =>
                            updateSelectedBlockData({ tagline: e.target.value })
                          }
                          placeholder="Talk. Hang out. Explore."
                          className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-white/80">
                        {[
                          { key: 'showBanner', label: 'Show Banner' },
                          { key: 'showIcon', label: 'Show Icon' },
                          { key: 'showMemberStats', label: 'Online & Member Count' },
                          { key: 'showBoostBadge', label: 'Boost Badge' },
                          { key: 'showInviteButton', label: 'Invite Button' },
                        ].map((opt) => (
                          <label
                            key={opt.key}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={
                                selectedBlock.data[opt.key as keyof typeof selectedBlock.data] !==
                                false
                              }
                              onChange={(e) =>
                                updateSelectedBlockData({
                                  [opt.key]: e.target.checked,
                                })
                              }
                              className="accent-white"
                            />
                            <span className="text-[11px]">{opt.label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-white/75">
                            Hero Action Buttons (up to 4)
                          </span>
                          {(selectedBlock.data.buttons?.length || 0) < 4 && (
                            <button
                              type="button"
                              onClick={() => {
                                const cur = selectedBlock.data.buttons || [];
                                const firstCh = serverChannels[0]?.id || '';
                                updateSelectedBlockData({
                                  buttons: [
                                    ...cur,
                                    {
                                      id: `btn_${Date.now()}`,
                                      label: 'Jump to Chat',
                                      kind: firstCh ? 'channel' : 'invite',
                                      target: firstCh,
                                      style: cur.length === 0 ? 'primary' : 'secondary',
                                    },
                                  ],
                                });
                              }}
                              className="text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add Button</span>
                            </button>
                          )}
                        </div>
                        {(selectedBlock.data.buttons || []).map((btn, bIdx) => (
                          <div
                            key={btn.id}
                            className="rounded-lg bg-black/35 border border-white/10 p-2 space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={btn.label}
                                onChange={(e) => {
                                  const next = [...(selectedBlock.data.buttons || [])];
                                  next[bIdx] = { ...btn, label: e.target.value };
                                  updateSelectedBlockData({ buttons: next });
                                }}
                                placeholder="Button label"
                                className="flex-1 h-7 px-2 rounded bg-black/40 border border-white/10 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (selectedBlock.data.buttons || []).filter(
                                    (x) => x.id !== btn.id,
                                  );
                                  updateSelectedBlockData({ buttons: next });
                                }}
                                className="w-7 h-7 rounded text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={btn.kind}
                                onChange={(e) => {
                                  const next = [...(selectedBlock.data.buttons || [])];
                                  next[bIdx] = {
                                    ...btn,
                                    kind: e.target.value as LobbyActionButton['kind'],
                                  };
                                  updateSelectedBlockData({ buttons: next });
                                }}
                                className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                              >
                                <option value="channel" className="bg-[#111214]">
                                  Open Channel
                                </option>
                                <option value="url" className="bg-[#111214]">
                                  External Link
                                </option>
                                <option value="invite" className="bg-[#111214]">
                                  Copy Invite
                                </option>
                              </select>
                              {btn.kind === 'channel' ? (
                                <select
                                  value={btn.target}
                                  onChange={(e) => {
                                    const next = [...(selectedBlock.data.buttons || [])];
                                    next[bIdx] = { ...btn, target: e.target.value };
                                    updateSelectedBlockData({ buttons: next });
                                  }}
                                  className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                                >
                                  {serverChannels.map((ch) => (
                                    <option
                                      key={ch.id}
                                      value={ch.id}
                                      className="bg-[#111214]"
                                    >
                                      #{ch.name}
                                    </option>
                                  ))}
                                </select>
                              ) : btn.kind === 'url' ? (
                                <input
                                  type="url"
                                  value={btn.target}
                                  onChange={(e) => {
                                    const next = [...(selectedBlock.data.buttons || [])];
                                    next[bIdx] = { ...btn, target: e.target.value };
                                    updateSelectedBlockData({ buttons: next });
                                  }}
                                  placeholder="https://..."
                                  className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                                />
                              ) : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(selectedBlock.type === 'custom-text' ||
                    selectedBlock.type === 'about') && (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-white/75">
                          Content &amp; Live Variables
                        </span>
                        <div className="flex items-center gap-1">
                          {(
                            [
                              { id: 'left', icon: AlignLeft },
                              { id: 'center', icon: AlignCenter },
                              { id: 'right', icon: AlignRight },
                            ] as const
                          ).map(({ id, icon: Icon }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => updateSelectedBlock({ align: id })}
                              className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer ${
                                (selectedBlock.align || 'left') === id
                                  ? 'bg-white text-black'
                                  : 'bg-white/[0.06] text-white/60 hover:text-white'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <textarea
                        ref={textAreaRef}
                        rows={5}
                        value={selectedBlock.data.body || ''}
                        onChange={(e) => updateSelectedBlockData({ body: e.target.value })}
                        placeholder="Write anything! Try # Heading, **bold**, {users}, {online}, {staff}, {role:Mod}, or {show.roles (Mod)}"
                        className="w-full p-2.5 rounded-lg discord-glass-input border text-xs text-white font-mono leading-relaxed focus:outline-none focus:border-white/40 resize-y"
                      />

                      {selectedBlock.type === 'custom-text' && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-white/50">Text size:</span>
                          {(['sm', 'md', 'lg', 'xl'] as const).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateSelectedBlockData({ fontSize: sz })}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase cursor-pointer ${
                                (selectedBlock.data.fontSize || 'md') === sz
                                  ? 'bg-white text-black'
                                  : 'bg-white/[0.06] text-white/65 hover:text-white'
                              }`}
                            >
                              {sz}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* 1-Click Variable Chips */}
                      <div className="rounded-lg bg-black/35 border border-white/10 p-2.5 space-y-2">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-white/50">
                          Click to Insert Live Variables
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {[
                            '{users}',
                            '{online}',
                            '{staff}',
                            '{boosts}',
                            '{channels}',
                            '{server}',
                            '{show.staff}',
                            '{show.online}',
                          ].map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => insertVariableIntoText(v)}
                              className="px-2 py-0.5 rounded bg-white/[0.07] hover:bg-white/[0.16] border border-white/10 font-mono text-[10px] text-white/85 cursor-pointer"
                            >
                              {v}
                            </button>
                          ))}
                        </div>

                        {(server.roles || []).length > 0 && (
                          <div className="pt-1.5 border-t border-white/[0.07] space-y-1.5">
                            <p className="text-[10px] text-white/50">
                              Role Count &amp; Live Member Roster:
                            </p>
                            <div className="flex items-center gap-1.5">
                              <select
                                value={selectedRoleForVar}
                                onChange={(e) => setSelectedRoleForVar(e.target.value)}
                                className="flex-1 h-7 px-2 rounded bg-black/50 border border-white/10 text-[11px] text-white"
                              >
                                {(server.roles || []).map((r) => (
                                  <option key={r.id} value={r.name} className="bg-[#111214]">
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  selectedRoleForVar &&
                                  insertVariableIntoText(`{role:${selectedRoleForVar}}`)
                                }
                                className="h-7 px-2 rounded bg-white/[0.08] hover:bg-white/[0.16] text-[10px] font-mono text-white cursor-pointer"
                              >
                                +Count
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  selectedRoleForVar &&
                                  insertVariableIntoText(
                                    `\n{show.roles (${selectedRoleForVar})}`,
                                  )
                                }
                                className="h-7 px-2 rounded bg-white text-black hover:bg-neutral-200 text-[10px] font-semibold cursor-pointer"
                              >
                                +Show List
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedBlock.type === 'role-roster' && (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <span className="block text-[11px] font-semibold text-white/75">
                        Roles to Spotlight
                      </span>
                      {(server.roles || []).length === 0 ? (
                        <p className="text-xs text-white/45">
                          Create roles in Server Settings → Roles first.
                        </p>
                      ) : (
                        <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                          {(server.roles || []).map((role) => {
                            const checked = (selectedBlock.data.roleIds || []).includes(
                              role.id,
                            );
                            return (
                              <label
                                key={role.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer"
                              >
                                <span
                                  className="text-xs font-semibold truncate"
                                  style={{ color: role.colorStart || '#ffffff' }}
                                >
                                  {role.name}
                                </span>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => {
                                    const cur = selectedBlock.data.roleIds || [];
                                    const next = checked
                                      ? cur.filter((id) => id !== role.id)
                                      : [...cur, role.id];
                                    updateSelectedBlockData({ roleIds: next });
                                  }}
                                  className="accent-white"
                                />
                              </label>
                            );
                          })}
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        {(['cards', 'chips', 'compact'] as const).map((lay) => (
                          <button
                            key={lay}
                            type="button"
                            onClick={() => updateSelectedBlockData({ rosterLayout: lay })}
                            className={`flex-1 py-1.5 rounded-md text-[11px] font-semibold capitalize border cursor-pointer ${
                              (selectedBlock.data.rosterLayout || 'cards') === lay
                                ? 'bg-white text-black border-white'
                                : 'bg-black/30 border-white/10 text-white/65 hover:text-white'
                            }`}
                          >
                            {lay}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.showOffline !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ showOffline: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Include offline members</span>
                      </label>
                    </div>
                  )}

                  {selectedBlock.type === 'online-players' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs text-white/80">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.showBots !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ showBots: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Show bots</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.showIdleAndDnd !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ showIdleAndDnd: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Include Idle &amp; Do Not Disturb</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.showActivity !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ showActivity: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Show playing / custom status</span>
                      </label>
                    </div>
                  )}

                  {selectedBlock.type === 'staff' && (
                    <div className="space-y-2 pt-2 border-t border-white/10 text-xs text-white/80">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.showOwner !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ showOwner: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Always include Server Owner</span>
                      </label>
                    </div>
                  )}

                  {selectedBlock.type === 'jump-in' && (
                    <div className="space-y-3 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-white/75">
                          Channels (empty = auto)
                        </span>
                        <div className="flex items-center gap-1">
                          {([1, 2, 3] as const).map((cols) => (
                            <button
                              key={cols}
                              type="button"
                              onClick={() => updateSelectedBlockData({ columns: cols })}
                              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer ${
                                (selectedBlock.data.columns || 2) === cols
                                  ? 'bg-white text-black'
                                  : 'bg-black/35 text-white/60 hover:text-white'
                              }`}
                            >
                              {cols} col
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
                        {serverChannels.map((ch) => {
                          const picked = (selectedBlock.data.channelIds || []).includes(
                            ch.id,
                          );
                          return (
                            <label
                              key={ch.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/30 border border-white/10 cursor-pointer"
                            >
                              <span className="text-xs text-white truncate">
                                #{ch.name}
                              </span>
                              <input
                                type="checkbox"
                                checked={picked}
                                onChange={() => {
                                  const cur = selectedBlock.data.channelIds || [];
                                  const next = picked
                                    ? cur.filter((id) => id !== ch.id)
                                    : [...cur, ch.id];
                                  updateSelectedBlockData({ channelIds: next });
                                }}
                                className="accent-white"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedBlock.type === 'live-voice' && (
                    <label className="flex items-center gap-2 pt-2 border-t border-white/10 text-xs text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedBlock.data.hideWhenEmpty)}
                        onChange={(e) =>
                          updateSelectedBlockData({ hideWhenEmpty: e.target.checked })
                        }
                        className="accent-white"
                      />
                      <span>Hide section when voice rooms are empty</span>
                    </label>
                  )}

                  {selectedBlock.type === 'leaderboard' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'xp', label: 'Level & XP' },
                            { id: 'stars', label: 'Stars Balance' },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => updateSelectedBlockData({ metric: m.id })}
                            className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                              (selectedBlock.data.metric || 'xp') === m.id
                                ? 'bg-white text-black border-white'
                                : 'bg-black/30 border-white/10 text-white/70'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedBlock.data.hideBots !== false}
                          onChange={(e) =>
                            updateSelectedBlockData({ hideBots: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Hide bots from leaderboard</span>
                      </label>
                    </div>
                  )}

                  {selectedBlock.type === 'countdown' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <input
                        type="text"
                        value={selectedBlock.data.eventTitle || ''}
                        onChange={(e) =>
                          updateSelectedBlockData({ eventTitle: e.target.value })
                        }
                        placeholder="Event title..."
                        className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white"
                      />
                      <input
                        type="datetime-local"
                        value={selectedBlock.data.targetIso || ''}
                        onChange={(e) =>
                          updateSelectedBlockData({ targetIso: e.target.value })
                        }
                        className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={selectedBlock.data.ctaLabel || ''}
                          onChange={(e) =>
                            updateSelectedBlockData({ ctaLabel: e.target.value })
                          }
                          placeholder="Button label..."
                          className="h-8 px-2 rounded-lg discord-glass-input border text-xs text-white"
                        />
                        <select
                          value={selectedBlock.data.ctaChannelId || ''}
                          onChange={(e) =>
                            updateSelectedBlockData({ ctaChannelId: e.target.value })
                          }
                          className="h-8 px-2 rounded-lg discord-glass-input border text-xs text-white"
                        >
                          <option value="" className="bg-[#111214]">
                            No channel link
                          </option>
                          {serverChannels.map((ch) => (
                            <option key={ch.id} value={ch.id} className="bg-[#111214]">
                              #{ch.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {selectedBlock.type === 'media' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="url"
                          value={selectedBlock.data.mediaUrl || ''}
                          onChange={(e) =>
                            updateSelectedBlockData({
                              mediaUrl: e.target.value.trim() || null,
                            })
                          }
                          placeholder="Image or GIF URL..."
                          className="flex-1 h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white"
                        />
                        <input
                          ref={mediaFileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handlePickMediaFile('widget-media', e.target.files?.[0]);
                            e.currentTarget.value = '';
                          }}
                        />
                        <button
                          type="button"
                          disabled={uploadingMedia}
                          onClick={() => mediaFileInputRef.current?.click()}
                          className="h-8 px-2.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs text-white cursor-pointer"
                        >
                          Upload
                        </button>
                      </div>
                      <input
                        type="text"
                        value={selectedBlock.data.caption || ''}
                        onChange={(e) =>
                          updateSelectedBlockData({ caption: e.target.value })
                        }
                        placeholder="Optional caption..."
                        className="w-full h-8 px-2.5 rounded-lg discord-glass-input border text-xs text-white"
                      />
                    </div>
                  )}

                  {selectedBlock.type === 'faq' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-white/75">
                          FAQ Items
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = selectedBlock.data.faqItems || [];
                            updateSelectedBlockData({
                              faqItems: [
                                ...cur,
                                {
                                  id: `faq_${Date.now()}`,
                                  question: 'New question?',
                                  answer: 'Helpful answer here.',
                                },
                              ],
                            });
                          }}
                          className="text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Q&amp;A</span>
                        </button>
                      </div>
                      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                        {(selectedBlock.data.faqItems || []).map((item, idx) => (
                          <div
                            key={item.id}
                            className="rounded-lg bg-black/35 border border-white/10 p-2 space-y-1.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={item.question}
                                onChange={(e) => {
                                  const next = [...(selectedBlock.data.faqItems || [])];
                                  next[idx] = { ...item, question: e.target.value };
                                  updateSelectedBlockData({ faqItems: next });
                                }}
                                className="flex-1 h-7 px-2 rounded bg-black/40 border border-white/10 text-xs text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (selectedBlock.data.faqItems || []).filter(
                                    (x) => x.id !== item.id,
                                  );
                                  updateSelectedBlockData({ faqItems: next });
                                }}
                                className="w-6 h-6 text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                            <textarea
                              rows={2}
                              value={item.answer}
                              onChange={(e) => {
                                const next = [...(selectedBlock.data.faqItems || [])];
                                next[idx] = { ...item, answer: e.target.value };
                                updateSelectedBlockData({ faqItems: next });
                              }}
                              className="w-full p-1.5 rounded bg-black/40 border border-white/10 text-[11px] text-white/85"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedBlock.type === 'rules' && (
                    <div className="space-y-2.5 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-white/75">
                          Rules List
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = selectedBlock.data.ruleItems || [];
                            updateSelectedBlockData({
                              ruleItems: [...cur, 'New server rule.'],
                            });
                          }}
                          className="text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Rule</span>
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {(selectedBlock.data.ruleItems || []).map((rule, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={rule}
                              onChange={(e) => {
                                const next = [...(selectedBlock.data.ruleItems || [])];
                                next[idx] = e.target.value;
                                updateSelectedBlockData({ ruleItems: next });
                              }}
                              className="flex-1 h-7 px-2 rounded bg-black/40 border border-white/10 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (selectedBlock.data.ruleItems || []).filter(
                                  (_, i) => i !== idx,
                                );
                                updateSelectedBlockData({ ruleItems: next });
                              }}
                              className="w-6 h-6 text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedBlock.data.requireAck)}
                          onChange={(e) =>
                            updateSelectedBlockData({ requireAck: e.target.checked })
                          }
                          className="accent-white"
                        />
                        <span>Show &ldquo;I agree to these rules&rdquo; button</span>
                      </label>
                    </div>
                  )}

                  {selectedBlock.type === 'quick-links' && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-white/75">
                          Action Buttons
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const cur = selectedBlock.data.buttons || [];
                            const firstCh = serverChannels[0]?.id || '';
                            updateSelectedBlockData({
                              buttons: [
                                ...cur,
                                {
                                  id: `ql_${Date.now()}`,
                                  label: 'Open Channel',
                                  kind: firstCh ? 'channel' : 'invite',
                                  target: firstCh,
                                  style: 'secondary',
                                },
                              ],
                            });
                          }}
                          className="text-[11px] font-semibold text-white/75 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                          <span>Add Button</span>
                        </button>
                      </div>
                      {(selectedBlock.data.buttons || []).map((btn, bIdx) => (
                        <div
                          key={btn.id}
                          className="rounded-lg bg-black/35 border border-white/10 p-2 space-y-1.5"
                        >
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={btn.label}
                              onChange={(e) => {
                                const next = [...(selectedBlock.data.buttons || [])];
                                next[bIdx] = { ...btn, label: e.target.value };
                                updateSelectedBlockData({ buttons: next });
                              }}
                              className="flex-1 h-7 px-2 rounded bg-black/40 border border-white/10 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (selectedBlock.data.buttons || []).filter(
                                  (x) => x.id !== btn.id,
                                );
                                updateSelectedBlockData({ buttons: next });
                              }}
                              className="w-6 h-6 text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <select
                              value={btn.kind}
                              onChange={(e) => {
                                const next = [...(selectedBlock.data.buttons || [])];
                                next[bIdx] = {
                                  ...btn,
                                  kind: e.target.value as LobbyActionButton['kind'],
                                };
                                updateSelectedBlockData({ buttons: next });
                              }}
                              className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                            >
                              <option value="channel" className="bg-[#111214]">
                                Channel
                              </option>
                              <option value="url" className="bg-[#111214]">
                                URL
                              </option>
                              <option value="invite" className="bg-[#111214]">
                                Copy Invite
                              </option>
                            </select>
                            {btn.kind === 'channel' ? (
                              <select
                                value={btn.target}
                                onChange={(e) => {
                                  const next = [...(selectedBlock.data.buttons || [])];
                                  next[bIdx] = { ...btn, target: e.target.value };
                                  updateSelectedBlockData({ buttons: next });
                                }}
                                className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                              >
                                {serverChannels.map((ch) => (
                                  <option key={ch.id} value={ch.id} className="bg-[#111214]">
                                    #{ch.name}
                                  </option>
                                ))}
                              </select>
                            ) : btn.kind === 'url' ? (
                              <input
                                type="url"
                                value={btn.target}
                                onChange={(e) => {
                                  const next = [...(selectedBlock.data.buttons || [])];
                                  next[bIdx] = { ...btn, target: e.target.value };
                                  updateSelectedBlockData({ buttons: next });
                                }}
                                placeholder="https://..."
                                className="h-7 px-2 rounded bg-black/40 border border-white/10 text-[11px] text-white"
                              />
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Palette Drag Ghost */}
      {dragSession?.kind === 'palette' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[250] -translate-x-1/2 -translate-y-1/2 px-3 py-2 rounded-xl bg-white/15 backdrop-blur-md border border-white/40 text-xs font-semibold text-white shadow-2xl flex items-center gap-2"
            style={{
              left: dragSession.clientX,
              top: dragSession.clientY,
            }}
          >
            {getWidgetIcon(dragSession.type, 'w-3.5 h-3.5')}
            <span>{LOBBY_BLOCK_MAP[dragSession.type].label}</span>
          </div>,
          document.body,
        )}

      {/* Interactive Live Lobby Preview Modal */}
      {previewOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[220] bg-black/80 backdrop-blur-md flex flex-col p-3 sm:p-6"
            onClick={() => setPreviewOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex-1 min-h-0 max-w-6xl w-full mx-auto rounded-2xl overflow-hidden border border-white/20 shadow-2xl flex flex-col bg-[#08090c]"
            >
              <div className="px-4 py-2.5 bg-black/65 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
                <span className="text-xs font-semibold text-white/80">
                  Live Lobby Preview ({server.name})
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="h-7 px-3 rounded-lg bg-white text-black hover:bg-neutral-200 text-xs font-semibold cursor-pointer"
                >
                  Close Preview
                </button>
              </div>
              <ServerLobbyView
                user={user}
                server={server}
                lobbyOverride={lobby}
                members={members}
                visibleChannels={serverChannels}
                presenceMap={{ [user.id]: { online: true, status: user.status } }}
                onSelectChannel={() => setPreviewOpen(false)}
                onSelectMember={() => {}}
                isPreview
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
