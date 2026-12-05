import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Blend,
  Brush,
  Check,
  Circle,
  Copy,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Grid3X3,
  Layers,
  Minus,
  Move,
  PaintBucket,
  Palette,
  Pause,
  Pencil,
  Pipette,
  Play,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Send,
  Sparkles,
  SprayCan,
  Square,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ART_STUDIO_PRESETS,
  ART_STUDIO_TEMPLATES,
  STUDIO_SWATCHES,
  PROCEDURAL_FX_LIST,
  cloneFrame,
  compositeFrameLayers,
  createBlankDataUrl,
  createEmptyFrame,
  createEmptyLayer,
  deleteArtStudioProject,
  drawBrushStrokeSegment,
  drawShapePreviewOrCommit,
  floodFillCanvas,
  generateProceduralFxFrames,
  getStudioPreset,
  loadArtStudioProjects,
  loadImageFromUrl,
  makeStudioId,
  renderDataUrlToCanvas,
  rgbaToHex,
  saveArtStudioProject,
  transformLayerDataUrl,
  type LayerBlendMode,
  type ProceduralFxId,
  type StampShape,
  type StudioFrameData,
  type StudioLayerData,
  type StudioPresetId,
  type StudioProjectRecord,
  type StudioToolId,
  type SymmetryMode,
} from '../lib/artStudio';
import type { GlobalRank } from '../lib/ranks';
import type { ServerProfile } from '../lib/servers';
import { normalizeUserStatus, type UserProfile } from '../lib/storage';
import { buildUserNamePresentation } from '../lib/userStyles';
import { CustomColorPicker } from './CustomControls';
import { AvatarMedia } from './ProfileMedia';
import { PresenceDot } from './StatusIndicator';
import { ArtStudioPublishModal } from './ArtStudioPublishModal';

interface ArtStudioViewProps {
  user: UserProfile;
  servers: ServerProfile[];
  globalRanks?: GlobalRank[];
  onUserUpdated: (updated: UserProfile) => void;
  onExit?: () => void;
  onOpenStore?: () => void;
  onOpenMyAccessories?: () => void;
}

interface HistorySnapshot {
  frames: StudioFrameData[];
  activeFrameIndex: number;
  activeLayerIndex: number;
}

const SYMMETRY_OPTIONS: Array<{ id: SymmetryMode; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'mirror-x', label: 'Mirror ↔' },
  { id: 'mirror-y', label: 'Mirror ↕' },
  { id: 'quad', label: '4-Way' },
  { id: 'radial-6', label: '6× Radial' },
  { id: 'radial-8', label: '8× Radial' },
  { id: 'radial-12', label: '12× Radial' },
];

const STAMP_SHAPES: Array<{ id: StampShape; label: string }> = [
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
  { id: 'snowflake', label: 'Snowflake' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'petal', label: 'Petal' },
  { id: 'diamond', label: 'Diamond' },
];

const BLEND_MODES: Array<{ id: LayerBlendMode; label: string }> = [
  { id: 'source-over', label: 'Normal' },
  { id: 'lighter', label: 'Glow / Add' },
  { id: 'screen', label: 'Screen' },
  { id: 'multiply', label: 'Multiply' },
  { id: 'overlay', label: 'Overlay' },
];

const TOOL_ITEMS: Array<{
  id: StudioToolId;
  label: string;
  shortcut: string;
  icon: typeof Brush;
}> = [
  { id: 'brush', label: 'Brush', shortcut: 'B', icon: Brush },
  { id: 'pencil', label: 'Pixel Pencil', shortcut: 'P', icon: Pencil },
  { id: 'airbrush', label: 'Airbrush', shortcut: 'A', icon: SprayCan },
  { id: 'stamp', label: 'Particle Stamp', shortcut: 'S', icon: Sparkles },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
  { id: 'bucket', label: 'Flood Fill', shortcut: 'G', icon: PaintBucket },
  { id: 'gradient', label: 'Gradient', shortcut: 'F', icon: Blend },
  { id: 'eyedropper', label: 'Eyedropper', shortcut: 'I', icon: Pipette },
  { id: 'line', label: 'Line', shortcut: 'L', icon: Minus },
  { id: 'rect', label: 'Rectangle', shortcut: 'R', icon: Square },
  { id: 'circle', label: 'Circle / Halo', shortcut: 'C', icon: Circle },
  { id: 'move', label: 'Move Layer', shortcut: 'V', icon: Move },
];

export function ArtStudioView({
  user,
  servers,
  globalRanks,
  onUserUpdated,
  onExit,
  onOpenStore,
  onOpenMyAccessories,
}: ArtStudioViewProps) {
  const [projectId, setProjectId] = useState(() => makeStudioId('proj'));
  const [projectTitle, setProjectTitle] = useState('Untitled Creation');
  const [presetId, setPresetId] = useState<StudioPresetId>('profile-effect');
  const preset = getStudioPreset(presetId);

  const [frames, setFrames] = useState<StudioFrameData[]>(() => [
    createEmptyFrame(preset.width, preset.height, 'Layer 1'),
  ]);
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [activeLayerIndex, setActiveLayerIndex] = useState(0);
  const [fps, setFps] = useState(12);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackIndex, setPlaybackIndex] = useState(0);
  const [onionSkin, setOnionSkin] = useState(true);

  const [tool, setTool] = useState<StudioToolId>('brush');
  const [primaryColor, setPrimaryColor] = useState('#38bdf8');
  const [secondaryColor, setSecondaryColor] = useState('#a855f7');
  const [recentColors, setRecentColors] = useState<string[]>([
    '#ffffff',
    '#38bdf8',
    '#a855f7',
    '#fb7185',
    '#fde047',
  ]);
  const [brushSize, setBrushSize] = useState(8);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [brushHardness, setBrushHardness] = useState(0.95);
  const [brushGlow, setBrushGlow] = useState(0);
  const [stampShape, setStampShape] = useState<StampShape>('sparkle');
  const [shapeFilled, setShapeFilled] = useState(false);
  const [fillTolerance, setFillTolerance] = useState(26);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('off');

  const [zoom, setZoom] = useState(1.5);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [showCheckerboard, setShowCheckerboard] = useState(true);
  const [showPixelGrid, setShowPixelGrid] = useState(false);
  const [cursorCoords, setCursorCoords] = useState<{ x: number; y: number } | null>(
    null,
  );

  const [rightTab, setRightTab] = useState<'brush' | 'layers' | 'fx'>('brush');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [selectedFx, setSelectedFx] = useState<ProceduralFxId>('fx-sparkles');
  const [fxFrameCount, setFxFrameCount] = useState(10);
  const [fxIntensity, setFxIntensity] = useState(1);
  const [fxBusy, setFxBusy] = useState(false);

  const [history, setHistory] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  const [savedProjects, setSavedProjects] = useState<StudioProjectRecord[]>([]);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState('');
  const [savingProject, setSavingProject] = useState(false);

  const [frameThumbs, setFrameThumbs] = useState<Record<string, string>>({});
  const [livePreviewSrc, setLivePreviewSrc] = useState<string>('');

  const viewportRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewOverlayRef = useRef<HTMLCanvasElement>(null);
  const workCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  const drawStateRef = useRef<{
    active: boolean;
    panning: boolean;
    panStartClientX: number;
    panStartClientY: number;
    panOriginX: number;
    panOriginY: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moveSnapshotUrl: string;
  }>({
    active: false,
    panning: false,
    panStartClientX: 0,
    panStartClientY: 0,
    panOriginX: 0,
    panOriginY: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moveSnapshotUrl: '',
  });

  const safeFrameIndex = Math.max(0, Math.min(activeFrameIndex, frames.length - 1));
  const currentFrame = frames[safeFrameIndex] ?? frames[0];
  const safeLayerIndex = Math.max(
    0,
    Math.min(activeLayerIndex, (currentFrame?.layers.length ?? 1) - 1),
  );
  const currentLayer = currentFrame?.layers[safeLayerIndex] ?? currentFrame?.layers[0];

  const notify = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(''), 3200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  useEffect(() => {
    void loadArtStudioProjects(user.id).then(setSavedProjects);
  }, [user.id]);

  // Fit canvas zoom nicely on preset change or mount
  const fitCanvasToViewport = useCallback(
    (targetW: number, targetH: number) => {
      const vp = viewportRef.current;
      if (!vp) {
        setZoom(targetW <= 96 ? 5 : 1.4);
        setPan({ x: 0, y: 0 });
        return;
      }
      const rect = vp.getBoundingClientRect();
      const pad = 72;
      const z = Math.min(
        (rect.width - pad) / targetW,
        (rect.height - pad) / targetH,
        targetW <= 96 ? 7 : 2.4,
      );
      setZoom(Math.max(0.4, Math.round(z * 20) / 20));
      setPan({ x: 0, y: 0 });
    },
    [],
  );

  useEffect(() => {
    fitCanvasToViewport(preset.width, preset.height);
    setShowPixelGrid(Boolean(preset.pixelArt));
  }, [preset.id, preset.width, preset.height, preset.pixelArt, fitCanvasToViewport]);

  // Animation playback timer
  useEffect(() => {
    if (!isPlaying || frames.length <= 1) {
      setPlaybackIndex(safeFrameIndex);
      return;
    }
    let idx = safeFrameIndex;
    setPlaybackIndex(idx);
    let timer = 0;
    const tick = () => {
      const curr = frames[idx];
      const baseMs = Math.max(33, Math.round(1000 / Math.max(1, fps)));
      const wait = baseMs * Math.max(1, curr?.durationMultiplier || 1);
      timer = window.setTimeout(() => {
        idx = (idx + 1) % frames.length;
        setPlaybackIndex(idx);
        tick();
      }, wait);
    };
    tick();
    return () => window.clearTimeout(timer);
  }, [isPlaying, frames, fps, safeFrameIndex]);

  // Push history snapshot before mutating frames
  const pushHistory = useCallback(
    (snapshotFrames: StudioFrameData[], fIdx: number, lIdx: number) => {
      setHistory((prev) => [
        ...prev.slice(-34),
        {
          frames: snapshotFrames,
          activeFrameIndex: fIdx,
          activeLayerIndex: lIdx,
        },
      ]);
      setRedoStack([]);
    },
    [],
  );

  const handleUndo = useCallback(() => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [
        ...r.slice(-34),
        {
          frames,
          activeFrameIndex: safeFrameIndex,
          activeLayerIndex: safeLayerIndex,
        },
      ]);
      setFrames(last.frames);
      setActiveFrameIndex(last.activeFrameIndex);
      setActiveLayerIndex(last.activeLayerIndex);
      return prev.slice(0, -1);
    });
  }, [frames, safeFrameIndex, safeLayerIndex]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setHistory((h) => [
        ...h.slice(-34),
        {
          frames,
          activeFrameIndex: safeFrameIndex,
          activeLayerIndex: safeLayerIndex,
        },
      ]);
      setFrames(last.frames);
      setActiveFrameIndex(last.activeFrameIndex);
      setActiveLayerIndex(last.activeLayerIndex);
      return prev.slice(0, -1);
    });
  }, [frames, safeFrameIndex, safeLayerIndex]);

  const rememberRecentColor = useCallback((hex: string) => {
    const clean = hex.toLowerCase();
    setRecentColors((prev) => [clean, ...prev.filter((c) => c !== clean)].slice(0, 10));
  }, []);

  // Re-composite display canvas whenever active/playback frame or onion skin changes
  const renderDisplayCanvas = useCallback(
    async (liveStrokeOverride?: HTMLCanvasElement | null) => {
      const canvas = displayCanvasRef.current;
      if (!canvas) return;
      if (canvas.width !== preset.width) canvas.width = preset.width;
      if (canvas.height !== preset.height) canvas.height = preset.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, preset.width, preset.height);

      const shownIdx = isPlaying ? playbackIndex : safeFrameIndex;
      const shownFrame = frames[shownIdx] ?? frames[0];
      if (!shownFrame) return;

      // Onion skinning (only when paused & multi-frame)
      if (!isPlaying && onionSkin && frames.length > 1) {
        const prevIdx = (shownIdx - 1 + frames.length) % frames.length;
        const nextIdx = (shownIdx + 1) % frames.length;
        const tmp = document.createElement('canvas');

        if (prevIdx !== shownIdx) {
          await compositeFrameLayers(
            frames[prevIdx],
            preset.width,
            preset.height,
            tmp,
            imageCacheRef.current,
          );
          const pCtx = tmp.getContext('2d');
          if (pCtx) {
            pCtx.save();
            pCtx.globalCompositeOperation = 'source-atop';
            pCtx.fillStyle = 'rgba(56, 189, 248, 0.55)';
            pCtx.fillRect(0, 0, preset.width, preset.height);
            pCtx.restore();
          }
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.drawImage(tmp, 0, 0);
          ctx.restore();
        }

        if (nextIdx !== shownIdx && nextIdx !== prevIdx) {
          await compositeFrameLayers(
            frames[nextIdx],
            preset.width,
            preset.height,
            tmp,
            imageCacheRef.current,
          );
          const nCtx = tmp.getContext('2d');
          if (nCtx) {
            nCtx.save();
            nCtx.globalCompositeOperation = 'source-atop';
            nCtx.fillStyle = 'rgba(251, 113, 133, 0.55)';
            nCtx.fillRect(0, 0, preset.width, preset.height);
            nCtx.restore();
          }
          ctx.save();
          ctx.globalAlpha = 0.22;
          ctx.drawImage(tmp, 0, 0);
          ctx.restore();
        }
      }

      // Draw each layer in order, substituting liveStrokeOverride for active layer while painting
      for (let i = 0; i < shownFrame.layers.length; i++) {
        const layer = shownFrame.layers[i];
        if (!layer.visible || layer.opacity <= 0) continue;

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
        ctx.globalCompositeOperation = layer.blendMode;
        ctx.imageSmoothingEnabled = false;

        if (!isPlaying && liveStrokeOverride && i === safeLayerIndex) {
          ctx.drawImage(liveStrokeOverride, 0, 0, preset.width, preset.height);
        } else if (layer.dataUrl) {
          let img = imageCacheRef.current.get(layer.dataUrl);
          if (!img) {
            try {
              img = await loadImageFromUrl(layer.dataUrl);
              imageCacheRef.current.set(layer.dataUrl, img);
            } catch {
              ctx.restore();
              continue;
            }
          }
          ctx.drawImage(img, 0, 0, preset.width, preset.height);
        }
        ctx.restore();
      }
    },
    [
      frames,
      isPlaying,
      onionSkin,
      playbackIndex,
      preset.height,
      preset.width,
      safeFrameIndex,
      safeLayerIndex,
    ],
  );

  useEffect(() => {
    void renderDisplayCanvas();
  }, [renderDisplayCanvas]);

  // Update frame thumbnails & live Talky preview data URL
  useEffect(() => {
    let cancelled = false;
    const updatePreviewAndThumbs = async () => {
      const targetIdx = isPlaying ? playbackIndex : safeFrameIndex;
      const targetFrame = frames[targetIdx] ?? frames[0];
      if (targetFrame) {
        const comp = await compositeFrameLayers(
          targetFrame,
          preset.width,
          preset.height,
          undefined,
          imageCacheRef.current,
        );
        if (!cancelled) {
          setLivePreviewSrc(comp.toDataURL('image/png'));
        }
      }

      // Refresh thumbnails for frames
      const nextThumbs: Record<string, string> = {};
      for (let i = 0; i < frames.length; i++) {
        const f = frames[i];
        const c = await compositeFrameLayers(
          f,
          preset.width,
          preset.height,
          undefined,
          imageCacheRef.current,
        );
        if (cancelled) return;
        nextThumbs[f.id] = c.toDataURL('image/png');
      }
      if (!cancelled) {
        setFrameThumbs(nextThumbs);
      }
    };
    void updatePreviewAndThumbs();
    return () => {
      cancelled = true;
    };
  }, [frames, isPlaying, playbackIndex, preset.height, preset.width, safeFrameIndex]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePressed(true);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      const key = e.key.toLowerCase();
      if (key === '[') {
        setBrushSize((s) => Math.max(1, s - (s > 16 ? 4 : 1)));
      } else if (key === ']') {
        setBrushSize((s) => Math.min(80, s + (s >= 16 ? 4 : 1)));
      } else if (key === 'x') {
        setPrimaryColor(secondaryColor);
        setSecondaryColor(primaryColor);
      } else if (key === 'o') {
        setOnionSkin((v) => !v);
      } else {
        const matchedTool = TOOL_ITEMS.find((t) => t.shortcut.toLowerCase() === key);
        if (matchedTool) setTool(matchedTool.id);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleRedo, handleUndo, primaryColor, secondaryColor]);

  const clientToCanvas = (clientX: number, clientY: number): { x: number; y: number } => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * preset.width;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * preset.height;
    return {
      x: Math.max(0, Math.min(preset.width, x)),
      y: Math.max(0, Math.min(preset.height, y)),
    };
  };

  const commitWorkCanvasToCurrentLayer = useCallback(
    (newDataUrl: string) => {
      pushHistory(frames, safeFrameIndex, safeLayerIndex);
      setFrames((prev) =>
        prev.map((frame, fIdx) =>
          fIdx !== safeFrameIndex
            ? frame
            : {
                ...frame,
                layers: frame.layers.map((layer, lIdx) =>
                  lIdx === safeLayerIndex ? { ...layer, dataUrl: newDataUrl } : layer,
                ),
              },
        ),
      );
    },
    [frames, pushHistory, safeFrameIndex, safeLayerIndex],
  );

  const handlePointerDown = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying) setIsPlaying(false);

    // Pan with Space + left click or middle mouse button
    if (spacePressed || e.button === 1) {
      e.currentTarget.setPointerCapture(e.pointerId);
      drawStateRef.current.panning = true;
      drawStateRef.current.panStartClientX = e.clientX;
      drawStateRef.current.panStartClientY = e.clientY;
      drawStateRef.current.panOriginX = pan.x;
      drawStateRef.current.panOriginY = pan.y;
      return;
    }

    if (e.button !== 0 || !currentLayer) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = clientToCanvas(e.clientX, e.clientY);
    setCursorCoords({ x: Math.floor(pt.x), y: Math.floor(pt.y) });

    if (tool === 'eyedropper') {
      const dispCtx = displayCanvasRef.current?.getContext('2d', {
        willReadFrequently: true,
      });
      if (dispCtx) {
        const px = Math.min(preset.width - 1, Math.max(0, Math.floor(pt.x)));
        const py = Math.min(preset.height - 1, Math.max(0, Math.floor(pt.y)));
        const pixel = dispCtx.getImageData(px, py, 1, 1).data;
        if (pixel[3] > 0) {
          const picked = rgbaToHex(pixel[0], pixel[1], pixel[2]);
          setPrimaryColor(picked);
          rememberRecentColor(picked);
        }
      }
      return;
    }

    const work = await renderDataUrlToCanvas(
      currentLayer.dataUrl,
      preset.width,
      preset.height,
    );
    workCanvasRef.current = work;
    const wCtx = work.getContext('2d', { willReadFrequently: true });
    if (!wCtx) return;

    if (tool === 'bucket') {
      const changed = floodFillCanvas(
        wCtx,
        pt.x,
        pt.y,
        primaryColor,
        brushOpacity,
        fillTolerance,
      );
      if (changed) {
        rememberRecentColor(primaryColor);
        commitWorkCanvasToCurrentLayer(work.toDataURL('image/png'));
      }
      return;
    }

    drawStateRef.current.active = true;
    drawStateRef.current.startX = pt.x;
    drawStateRef.current.startY = pt.y;
    drawStateRef.current.lastX = pt.x;
    drawStateRef.current.lastY = pt.y;

    if (tool === 'move') {
      drawStateRef.current.moveSnapshotUrl = currentLayer.dataUrl;
      return;
    }

    if (
      tool === 'brush' ||
      tool === 'pencil' ||
      tool === 'airbrush' ||
      tool === 'stamp' ||
      tool === 'eraser'
    ) {
      if (tool !== 'eraser') rememberRecentColor(primaryColor);
      drawBrushStrokeSegment(wCtx, {
        x0: pt.x,
        y0: pt.y,
        x1: pt.x,
        y1: pt.y,
        tool,
        color: primaryColor,
        size: brushSize,
        opacity: brushOpacity,
        hardness: brushHardness,
        glow: brushGlow,
        stampShape,
        symmetry,
        width: preset.width,
        height: preset.height,
      });
      await renderDisplayCanvas(work);
    }
  };

  const handlePointerMove = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = clientToCanvas(e.clientX, e.clientY);
    setCursorCoords({ x: Math.floor(pt.x), y: Math.floor(pt.y) });

    if (drawStateRef.current.panning) {
      setPan({
        x:
          drawStateRef.current.panOriginX +
          (e.clientX - drawStateRef.current.panStartClientX),
        y:
          drawStateRef.current.panOriginY +
          (e.clientY - drawStateRef.current.panStartClientY),
      });
      return;
    }

    if (!drawStateRef.current.active) return;

    const work = workCanvasRef.current;
    if (!work) return;
    const wCtx = work.getContext('2d');
    if (!wCtx) return;

    if (
      tool === 'brush' ||
      tool === 'pencil' ||
      tool === 'airbrush' ||
      tool === 'stamp' ||
      tool === 'eraser'
    ) {
      drawBrushStrokeSegment(wCtx, {
        x0: drawStateRef.current.lastX,
        y0: drawStateRef.current.lastY,
        x1: pt.x,
        y1: pt.y,
        tool,
        color: primaryColor,
        size: brushSize,
        opacity: brushOpacity,
        hardness: brushHardness,
        glow: brushGlow,
        stampShape,
        symmetry,
        width: preset.width,
        height: preset.height,
      });
      drawStateRef.current.lastX = pt.x;
      drawStateRef.current.lastY = pt.y;
      await renderDisplayCanvas(work);
      return;
    }

    if (tool === 'move') {
      const dx = Math.round(pt.x - drawStateRef.current.startX);
      const dy = Math.round(pt.y - drawStateRef.current.startY);
      wCtx.clearRect(0, 0, preset.width, preset.height);
      try {
        const img = await loadImageFromUrl(drawStateRef.current.moveSnapshotUrl);
        wCtx.drawImage(img, dx, dy);
      } catch {
        // Ignore
      }
      await renderDisplayCanvas(work);
      return;
    }

    if (tool === 'line' || tool === 'rect' || tool === 'circle' || tool === 'gradient') {
      const pCanvas = previewOverlayRef.current;
      if (pCanvas) {
        if (pCanvas.width !== preset.width) pCanvas.width = preset.width;
        if (pCanvas.height !== preset.height) pCanvas.height = preset.height;
        const pCtx = pCanvas.getContext('2d');
        if (pCtx) {
          pCtx.clearRect(0, 0, preset.width, preset.height);
          drawShapePreviewOrCommit(pCtx, {
            tool,
            x0: drawStateRef.current.startX,
            y0: drawStateRef.current.startY,
            x1: pt.x,
            y1: pt.y,
            color: primaryColor,
            secondaryColor,
            size: brushSize,
            opacity: brushOpacity,
            filled: shapeFilled,
            glow: brushGlow,
            symmetry,
            width: preset.width,
            height: preset.height,
          });
        }
      }
      drawStateRef.current.lastX = pt.x;
      drawStateRef.current.lastY = pt.y;
    }
  };

  const handlePointerUp = async (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawStateRef.current.panning) {
      drawStateRef.current.panning = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      return;
    }
    if (!drawStateRef.current.active) return;
    drawStateRef.current.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const work = workCanvasRef.current;
    if (!work) return;
    const wCtx = work.getContext('2d');
    if (!wCtx) return;

    const pCanvas = previewOverlayRef.current;
    if (pCanvas) {
      const pCtx = pCanvas.getContext('2d');
      pCtx?.clearRect(0, 0, pCanvas.width, pCanvas.height);
    }

    if (tool === 'line' || tool === 'rect' || tool === 'circle' || tool === 'gradient') {
      rememberRecentColor(primaryColor);
      drawShapePreviewOrCommit(wCtx, {
        tool,
        x0: drawStateRef.current.startX,
        y0: drawStateRef.current.startY,
        x1: drawStateRef.current.lastX,
        y1: drawStateRef.current.lastY,
        color: primaryColor,
        secondaryColor,
        size: brushSize,
        opacity: brushOpacity,
        filled: shapeFilled,
        glow: brushGlow,
        symmetry,
        width: preset.width,
        height: preset.height,
      });
    }

    commitWorkCanvasToCurrentLayer(work.toDataURL('image/png'));
    workCanvasRef.current = null;
  };

  // Switch Preset (resizes cleanly or asks via fresh canvas)
  const handleChangePreset = async (nextPresetId: StudioPresetId) => {
    if (nextPresetId === presetId) return;
    const nextP = getStudioPreset(nextPresetId);
    pushHistory(frames, safeFrameIndex, safeLayerIndex);

    // Rescale existing layers smoothly to new dimensions so work isn't lost!
    const resizedFrames: StudioFrameData[] = [];
    for (const f of frames) {
      const layers: StudioLayerData[] = [];
      for (const l of f.layers) {
        const out = document.createElement('canvas');
        out.width = nextP.width;
        out.height = nextP.height;
        const ctx = out.getContext('2d');
        if (ctx && l.dataUrl) {
          try {
            const img = await loadImageFromUrl(l.dataUrl);
            ctx.imageSmoothingEnabled = !nextP.pixelArt;
            ctx.drawImage(img, 0, 0, nextP.width, nextP.height);
          } catch {
            // Blank
          }
        }
        layers.push({ ...l, dataUrl: out.toDataURL('image/png') });
      }
      resizedFrames.push({ ...f, layers });
    }

    setPresetId(nextPresetId);
    setFrames(resizedFrames);
    notify(`Canvas resized to ${nextP.label} (${nextP.width}×${nextP.height})`);
  };

  // Layer actions
  const handleAddLayer = () => {
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    const nextLayer = createEmptyLayer(
      preset.width,
      preset.height,
      `Layer ${currentFrame.layers.length + 1}`,
    );
    setFrames((prev) =>
      prev.map((f, idx) =>
        idx === safeFrameIndex ? { ...f, layers: [...f.layers, nextLayer] } : f,
      ),
    );
    setActiveLayerIndex(currentFrame.layers.length);
  };

  const handleDuplicateLayer = () => {
    if (!currentLayer) return;
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    const copy: StudioLayerData = {
      ...currentLayer,
      id: makeStudioId('layer'),
      name: `${currentLayer.name} Copy`,
    };
    setFrames((prev) =>
      prev.map((f, idx) =>
        idx === safeFrameIndex
          ? {
              ...f,
              layers: [
                ...f.layers.slice(0, safeLayerIndex + 1),
                copy,
                ...f.layers.slice(safeLayerIndex + 1),
              ],
            }
          : f,
      ),
    );
    setActiveLayerIndex(safeLayerIndex + 1);
  };

  const handleDeleteLayer = (lIdx: number) => {
    if (currentFrame.layers.length <= 1) {
      // Clear instead of deleting last layer
      commitWorkCanvasToCurrentLayer(createBlankDataUrl(preset.width, preset.height));
      return;
    }
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setFrames((prev) =>
      prev.map((f, idx) =>
        idx === safeFrameIndex
          ? { ...f, layers: f.layers.filter((_, i) => i !== lIdx) }
          : f,
      ),
    );
    setActiveLayerIndex(Math.max(0, lIdx - 1));
  };

  const handleMergeLayerDown = async () => {
    if (safeLayerIndex <= 0) return;
    const upper = currentFrame.layers[safeLayerIndex];
    const lower = currentFrame.layers[safeLayerIndex - 1];
    const tmp = document.createElement('canvas');
    tmp.width = preset.width;
    tmp.height = preset.height;
    const ctx = tmp.getContext('2d');
    if (!ctx) return;

    const lowerImg = await loadImageFromUrl(lower.dataUrl);
    ctx.globalAlpha = lower.opacity;
    ctx.globalCompositeOperation = lower.blendMode;
    ctx.drawImage(lowerImg, 0, 0);

    const upperImg = await loadImageFromUrl(upper.dataUrl);
    ctx.globalAlpha = upper.opacity;
    ctx.globalCompositeOperation = upper.blendMode;
    ctx.drawImage(upperImg, 0, 0);

    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    const merged: StudioLayerData = {
      ...lower,
      opacity: 1,
      blendMode: 'source-over',
      dataUrl: tmp.toDataURL('image/png'),
    };
    setFrames((prev) =>
      prev.map((f, idx) =>
        idx === safeFrameIndex
          ? {
              ...f,
              layers: [
                ...f.layers.slice(0, safeLayerIndex - 1),
                merged,
                ...f.layers.slice(safeLayerIndex + 1),
              ],
            }
          : f,
      ),
    );
    setActiveLayerIndex(safeLayerIndex - 1);
  };

  const handleMoveLayerOrder = (lIdx: number, dir: -1 | 1) => {
    const targetIdx = lIdx + dir;
    if (targetIdx < 0 || targetIdx >= currentFrame.layers.length) return;
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setFrames((prev) =>
      prev.map((f, idx) => {
        if (idx !== safeFrameIndex) return f;
        const next = [...f.layers];
        const [moved] = next.splice(lIdx, 1);
        next.splice(targetIdx, 0, moved);
        return { ...f, layers: next };
      }),
    );
    setActiveLayerIndex(targetIdx);
  };

  const handleTransformLayer = async (
    mode: 'flip-h' | 'flip-v' | 'rotate-90',
  ) => {
    if (!currentLayer) return;
    const nextUrl = await transformLayerDataUrl(
      currentLayer.dataUrl,
      preset.width,
      preset.height,
      mode,
    );
    commitWorkCanvasToCurrentLayer(nextUrl);
  };

  const handleSyncLayerAcrossFrames = () => {
    if (!currentLayer || frames.length <= 1) return;
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setFrames((prev) =>
      prev.map((frame, fIdx) => {
        if (fIdx === safeFrameIndex) return frame;
        const clonedLayer: StudioLayerData = {
          ...currentLayer,
          id: makeStudioId('layer'),
        };
        return {
          ...frame,
          layers: [clonedLayer, ...frame.layers],
        };
      }),
    );
    notify(`Added "${currentLayer.name}" to all ${frames.length} frames`);
  };

  const handleImportImageToLayer = async (file: File | undefined) => {
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageFromUrl(objUrl);
      const c = document.createElement('canvas');
      c.width = preset.width;
      c.height = preset.height;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const scale = Math.min(
        preset.width / img.naturalWidth,
        preset.height / img.naturalHeight,
      );
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.imageSmoothingEnabled = !preset.pixelArt;
      ctx.drawImage(
        img,
        (preset.width - dw) / 2,
        (preset.height - dh) / 2,
        dw,
        dh,
      );
      commitWorkCanvasToCurrentLayer(c.toDataURL('image/png'));
      notify(`Imported ${file.name} onto ${currentLayer?.name || 'layer'}`);
    } catch {
      notify('Could not decode image file.');
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  };

  // Frame actions
  const handleAddFrame = () => {
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    const nf = createEmptyFrame(preset.width, preset.height, 'Layer 1');
    const insertAt = safeFrameIndex + 1;
    setFrames((prev) => [
      ...prev.slice(0, insertAt),
      nf,
      ...prev.slice(insertAt),
    ]);
    setActiveFrameIndex(insertAt);
    setActiveLayerIndex(0);
  };

  const handleDuplicateFrame = () => {
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    const dup = cloneFrame(currentFrame);
    const insertAt = safeFrameIndex + 1;
    setFrames((prev) => [
      ...prev.slice(0, insertAt),
      dup,
      ...prev.slice(insertAt),
    ]);
    setActiveFrameIndex(insertAt);
  };

  const handleDeleteFrame = (fIdx: number) => {
    if (frames.length <= 1) {
      pushHistory(frames, safeFrameIndex, safeLayerIndex);
      setFrames([createEmptyFrame(preset.width, preset.height, 'Layer 1')]);
      setActiveFrameIndex(0);
      setActiveLayerIndex(0);
      return;
    }
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setFrames((prev) => prev.filter((_, i) => i !== fIdx));
    setActiveFrameIndex(Math.max(0, fIdx - 1));
    setActiveLayerIndex(0);
  };

  const handleMoveFrame = (fIdx: number, dir: -1 | 1) => {
    const target = fIdx + dir;
    if (target < 0 || target >= frames.length) return;
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setFrames((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fIdx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActiveFrameIndex(target);
  };

  // Procedural FX Generator
  const handleRunProceduralFx = async (mode: 'overlay' | 'replace-frames') => {
    if (fxBusy) return;
    setFxBusy(true);
    try {
      const fxMeta = PROCEDURAL_FX_LIST.find((m) => m.id === selectedFx);
      const count =
        mode === 'overlay' && frames.length > 1 ? frames.length : fxFrameCount;

      const fxLayers = await generateProceduralFxFrames({
        fx: selectedFx,
        frameCount: count,
        width: preset.width,
        height: preset.height,
        primaryColor,
        secondaryColor,
        intensity: fxIntensity,
        sourceLayer: currentLayer,
      });

      pushHistory(frames, safeFrameIndex, safeLayerIndex);

      if (fxMeta?.mode === 'transform' || mode === 'replace-frames') {
        const baseFrame = currentFrame;
        const generated: StudioFrameData[] = fxLayers.map((fxLayer, idx) => {
          if (fxMeta?.mode === 'transform') {
            // Replace active layer on each frame with transformed frame
            return {
              id: makeStudioId('frame'),
              durationMultiplier: 1,
              layers: baseFrame.layers.map((orig, lIdx) =>
                lIdx === safeLayerIndex
                  ? { ...fxLayer, name: orig.name }
                  : { ...orig, id: makeStudioId('layer') },
              ),
            };
          }
          // Particle FX on top of static base layers
          const existingLayers =
            frames[idx]?.layers.map((l) => ({ ...l, id: makeStudioId('layer') })) ??
            baseFrame.layers.map((l) => ({ ...l, id: makeStudioId('layer') }));
          return {
            id: makeStudioId('frame'),
            durationMultiplier: 1,
            layers: [...existingLayers, fxLayer],
          };
        });
        setFrames(generated);
        setActiveFrameIndex(0);
        setIsPlaying(true);
        notify(`Generated ${generated.length} frames with ${fxMeta?.label}!`);
      } else {
        // Overlay onto existing frames (or expand single frame into count frames)
        const targetCount = Math.max(frames.length, count);
        const nextFrames: StudioFrameData[] = Array.from({ length: targetCount }).map(
          (_, idx) => {
            const base = frames[idx] ?? frames[0];
            const fxLayer = fxLayers[idx % fxLayers.length];
            return {
              id: frames[idx]?.id ?? makeStudioId('frame'),
              durationMultiplier: base.durationMultiplier,
              layers: [
                ...base.layers.map((l) => ({
                  ...l,
                  id: frames[idx] ? l.id : makeStudioId('layer'),
                })),
                fxLayer,
              ],
            };
          },
        );
        setFrames(nextFrames);
        setIsPlaying(true);
        notify(`Layered ${fxMeta?.label} across ${nextFrames.length} frames!`);
      }
    } finally {
      setFxBusy(false);
    }
  };

  // Save / Load / Template
  const handleSaveProject = async () => {
    if (savingProject) return;
    setSavingProject(true);
    try {
      const comp = await compositeFrameLayers(
        frames[0],
        preset.width,
        preset.height,
      );
      const record: StudioProjectRecord = {
        id: projectId,
        title: projectTitle.trim() || 'Untitled Creation',
        presetId,
        fps,
        frames,
        thumbnailUrl: comp.toDataURL('image/png'),
        updatedAt: Date.now(),
      };
      const res = await saveArtStudioProject(user.id, record);
      const list = await loadArtStudioProjects(user.id);
      setSavedProjects(list);
      notify(res.ok ? 'Project saved to cloud & local drafts!' : res.error || 'Saved locally.');
    } finally {
      setSavingProject(false);
    }
  };

  const handleLoadProject = (proj: StudioProjectRecord) => {
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setProjectId(proj.id);
    setProjectTitle(proj.title);
    setPresetId(proj.presetId);
    setFps(proj.fps || 12);
    setFrames(proj.frames);
    setActiveFrameIndex(0);
    setActiveLayerIndex(0);
    setProjectsOpen(false);
    notify(`Loaded "${proj.title}"`);
  };

  const handleLoadTemplate = async (tplId: string) => {
    const tpl = ART_STUDIO_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const builtFrames = await tpl.build();
    pushHistory(frames, safeFrameIndex, safeLayerIndex);
    setProjectId(makeStudioId('proj'));
    setProjectTitle(tpl.title);
    setPresetId(tpl.presetId);
    setFps(tpl.fps);
    setFrames(builtFrames);
    setActiveFrameIndex(0);
    setActiveLayerIndex(0);
    setIsPlaying(true);
    setProjectsOpen(false);
    notify(`Loaded starter template "${tpl.title}"`);
  };

  const namePres = buildUserNamePresentation(user.nameStyle, { compact: true });
  const activeFxMeta = useMemo(
    () => PROCEDURAL_FX_LIST.find((f) => f.id === selectedFx) ?? PROCEDURAL_FX_LIST[0],
    [selectedFx],
  );

  const studioContent = (
    <div className="fixed inset-0 z-[120] w-screen h-dvh bg-[#0a0b0e] flex flex-col overflow-hidden select-none">
      {/* Top Workstation Bar */}
      <header className="shrink-0 h-12 px-3 border-b border-white/10 bg-[#111216] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 min-w-0">
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              title="Back to Talky"
              className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white/85 hover:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <input
            type="text"
            value={projectTitle}
            maxLength={48}
            onChange={(e) => setProjectTitle(e.target.value)}
            aria-label="Project Title"
            className="w-36 sm:w-44 h-8 px-2.5 rounded-lg bg-black/40 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-white/40 truncate"
          />

          <select
            value={presetId}
            onChange={(e) => void handleChangePreset(e.target.value as StudioPresetId)}
            aria-label="Canvas Preset"
            className="h-8 px-2.5 rounded-lg bg-white/[0.06] border border-white/12 text-xs font-medium text-white cursor-pointer focus:outline-none"
          >
            {ART_STUDIO_PRESETS.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#111216] text-white">
                {p.label} ({p.width}×{p.height})
              </option>
            ))}
          </select>

          <span className="hidden xl:inline text-[11px] text-white/45 tabular-nums whitespace-nowrap">
            {preset.width} × {preset.height} · {frames.length}f · {fps} FPS
          </span>
        </div>

        {/* Center Undo/Redo + Symmetry + Guides */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            title="Undo (Ctrl+Z)"
            className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-white/75 hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-30"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="w-8 h-8 rounded-lg hover:bg-white/[0.08] text-white/75 hover:text-white flex items-center justify-center cursor-pointer disabled:opacity-30"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-[1px] h-5 bg-white/10 mx-1" />

          <select
            value={symmetry}
            onChange={(e) => setSymmetry(e.target.value as SymmetryMode)}
            title="Symmetry Mode"
            className={`h-8 px-2 rounded-lg border text-xs font-medium cursor-pointer focus:outline-none ${
              symmetry !== 'off'
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'bg-white/[0.05] border-white/10 text-white/75'
            }`}
          >
            {SYMMETRY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#111216] text-white">
                Symmetry: {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            title="Toggle Talky Alignment Guide"
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              showGuides
                ? 'bg-white/[0.12] border-white/30 text-white'
                : 'bg-white/[0.04] border-white/10 text-white/55 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Guide</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPixelGrid((v) => !v)}
            title="Toggle Pixel Grid"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer ${
              showPixelGrid
                ? 'bg-white/[0.12] border-white/30 text-white'
                : 'bg-white/[0.04] border-white/10 text-white/55 hover:text-white'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowCheckerboard((v) => !v)}
            title="Toggle Transparency Grid"
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium cursor-pointer hidden md:inline-flex items-center ${
              showCheckerboard
                ? 'bg-white/[0.12] border-white/30 text-white'
                : 'bg-white/[0.04] border-white/10 text-white/55 hover:text-white'
            }`}
          >
            Alpha
          </button>
        </div>

        {/* Right Actions: Projects, Save, Publish */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMobileInspectorOpen((v) => !v)}
            className={`md:hidden h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              mobileInspectorOpen
                ? 'bg-white text-black border-white font-semibold'
                : 'bg-white/[0.05] border-white/10 text-white/80'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Panel</span>
          </button>

          <button
            type="button"
            onClick={() => setProjectsOpen((v) => !v)}
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              projectsOpen
                ? 'bg-white/[0.14] border-white/35 text-white'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-white/80'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Templates &amp; Drafts</span>
          </button>

          <button
            type="button"
            disabled={savingProject}
            onClick={() => void handleSaveProject()}
            className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{savingProject ? 'Saving...' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setPublishOpen(true);
            }}
            className="h-8 px-3.5 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Publish / Export</span>
          </button>
        </div>
      </header>

      {/* Main Studio Body: Tool Rail + Viewport + Right Inspector */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {/* Left Vertical Tool Rail */}
        <aside className="shrink-0 w-13 border-r border-white/10 bg-[#111216] py-2 px-1.5 flex flex-col items-center gap-1 overflow-y-auto no-scrollbar">
          {TOOL_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tool === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTool(item.id)}
                title={`${item.label} (${item.shortcut})`}
                aria-label={item.label}
                className={`relative w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-white text-black shadow-sm'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span
                  className={`absolute bottom-0.5 right-1 text-[8px] font-mono leading-none ${
                    active ? 'text-black/60' : 'text-white/30'
                  }`}
                >
                  {item.shortcut}
                </span>
              </button>
            );
          })}

          <div className="w-6 h-[1px] bg-white/10 my-1 shrink-0" />

          {/* Active Primary / Secondary Color Swatches */}
          <div className="relative w-9 h-9 shrink-0" title="Click to swap colors (X)">
            <button
              type="button"
              onClick={() => {
                setPrimaryColor(secondaryColor);
                setSecondaryColor(primaryColor);
              }}
              aria-label="Swap primary and secondary colors"
              className="w-9 h-9 relative cursor-pointer"
            >
              <span
                className="absolute bottom-0.5 right-0.5 w-5 h-5 rounded-md border border-white/30"
                style={{ backgroundColor: secondaryColor }}
              />
              <span
                className="absolute top-0.5 left-0.5 w-5 h-5 rounded-md border-2 border-white shadow"
                style={{ backgroundColor: primaryColor }}
              />
            </button>
          </div>
        </aside>

        {/* Center Interactive Drawing Viewport */}
        <div
          ref={viewportRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
              const delta = e.deltaY < 0 ? 1.1 : 0.9;
              setZoom((z) => Math.max(0.25, Math.min(16, Math.round(z * delta * 100) / 100)));
            }
          }}
          className="flex-1 min-w-0 min-h-0 relative bg-[#07080b] overflow-hidden flex items-center justify-center"
        >
          {/* Floating Templates & Drafts Drawer */}
          {projectsOpen && (
            <div className="absolute top-3 left-3 right-3 sm:right-auto sm:w-[380px] z-30 rounded-xl bg-[#13141a] border border-white/15 shadow-2xl p-4 space-y-4 max-h-[82%] overflow-y-auto">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white">
                  Starter Templates &amp; Saved Drafts
                </h3>
                <button
                  type="button"
                  onClick={() => setProjectsOpen(false)}
                  className="text-xs text-white/55 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-white/55">
                  Instant Animated Starters
                </p>
                <div className="grid grid-cols-1 gap-1.5">
                  {ART_STUDIO_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => void handleLoadTemplate(tpl.id)}
                      className="p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-left transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">
                          {tpl.title}
                        </span>
                        <span className="text-[10px] text-sky-300 font-medium">
                          {getStudioPreset(tpl.presetId).shortLabel} · {tpl.fps} FPS
                        </span>
                      </div>
                      <p className="text-[11px] text-white/50 mt-0.5">
                        {tpl.description}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10">
                <p className="text-[11px] font-semibold text-white/55">
                  Your Saved Projects ({savedProjects.length})
                </p>
                {savedProjects.length === 0 ? (
                  <p className="text-xs text-white/40">
                    Click Save in the top bar anytime to save your layers and animation frames.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {savedProjects.map((proj) => (
                      <div
                        key={proj.id}
                        className="p-2 rounded-lg bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadProject(proj)}
                          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <img
                            src={proj.thumbnailUrl}
                            alt={proj.title}
                            className="w-9 h-9 rounded-md bg-black/50 object-contain shrink-0 border border-white/10"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {proj.title}
                            </p>
                            <p className="text-[10px] text-white/45 truncate tabular-nums">
                              {getStudioPreset(proj.presetId).shortLabel} ·{' '}
                              {proj.frames.length}f
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void deleteArtStudioProject(user.id, proj.id).then(() =>
                              setSavedProjects((p) => p.filter((x) => x.id !== proj.id)),
                            );
                          }}
                          aria-label={`Delete ${proj.title}`}
                          className="w-7 h-7 rounded-md hover:bg-rose-500/20 text-white/45 hover:text-rose-200 flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Transformed Canvas Stage */}
          <div
            className="relative shadow-[0_24px_70px_rgba(0,0,0,0.75)] border border-white/20"
            style={{
              width: `${preset.width * zoom}px`,
              height: `${preset.height * zoom}px`,
              transform: `translate(${pan.x}px, ${pan.y}px)`,
              backgroundImage: showCheckerboard
                ? 'repeating-conic-gradient(#1c1d24 0% 25%, #121318 0% 50%)'
                : undefined,
              backgroundSize: showCheckerboard ? '16px 16px' : undefined,
              backgroundColor: showCheckerboard ? undefined : '#0d0e12',
            }}
          >
            {/* Ghosted Talky Context Guide SVG / Canvas Underlay */}
            {showGuides && (
              <svg
                viewBox={`0 0 ${preset.width} ${preset.height}`}
                className="pointer-events-none absolute inset-0 w-full h-full z-0"
                aria-hidden="true"
              >
                <rect width={preset.width} height={preset.height} fill="transparent" />
                {(() => {
                  // Draw crisp vector guides matching Talky components
                  if (presetId === 'avatar-decoration') {
                    return (
                      <g>
                        <circle
                          cx={preset.width / 2}
                          cy={preset.height / 2}
                          r={preset.width * 0.41}
                          fill="rgba(255,255,255,0.05)"
                          stroke="rgba(255,255,255,0.3)"
                          strokeDasharray="4 4"
                          strokeWidth="1.2"
                        />
                        <circle
                          cx={preset.width / 2}
                          cy={preset.height / 2}
                          r={preset.width * 0.48}
                          fill="none"
                          stroke="rgba(56,189,248,0.35)"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      </g>
                    );
                  }
                  if (presetId === 'avatar') {
                    return (
                      <circle
                        cx={preset.width / 2}
                        cy={preset.height / 2}
                        r={preset.width * 0.48}
                        fill="none"
                        stroke="rgba(255,255,255,0.3)"
                        strokeDasharray="4 4"
                        strokeWidth="1.2"
                      />
                    );
                  }
                  if (presetId === 'profile-effect') {
                    const bannerH = preset.height * 0.27;
                    return (
                      <g>
                        <rect
                          x={0}
                          y={0}
                          width={preset.width}
                          height={bannerH}
                          fill="rgba(255,255,255,0.04)"
                        />
                        <circle
                          cx={preset.width * 0.19}
                          cy={bannerH}
                          r={preset.width * 0.115}
                          fill="rgba(255,255,255,0.06)"
                          stroke="rgba(255,255,255,0.3)"
                          strokeDasharray="4 4"
                        />
                        <rect
                          x={preset.width * 0.08}
                          y={bannerH + preset.width * 0.16}
                          width={preset.width * 0.5}
                          height={12}
                          rx={4}
                          fill="rgba(255,255,255,0.06)"
                        />
                      </g>
                    );
                  }
                  if (presetId === 'profile-frame') {
                    return (
                      <rect
                        x={14}
                        y={14}
                        width={preset.width - 28}
                        height={preset.height - 28}
                        rx={12}
                        fill="rgba(255,255,255,0.03)"
                        stroke="rgba(56,189,248,0.38)"
                        strokeDasharray="4 4"
                        strokeWidth="1.4"
                      />
                    );
                  }
                  if (presetId === 'nameplate') {
                    return (
                      <g>
                        <circle
                          cx={preset.height * 0.5}
                          cy={preset.height * 0.5}
                          r={preset.height * 0.28}
                          fill="rgba(255,255,255,0.06)"
                          stroke="rgba(255,255,255,0.3)"
                          strokeDasharray="4 4"
                        />
                        <rect
                          x={preset.height * 0.92}
                          y={preset.height * 0.36}
                          width={preset.width * 0.34}
                          height={preset.height * 0.28}
                          rx={6}
                          fill="rgba(255,255,255,0.06)"
                        />
                      </g>
                    );
                  }
                  return null;
                })()}
              </svg>
            )}

            {/* Main Drawing Canvas */}
            <canvas
              ref={displayCanvasRef}
              width={preset.width}
              height={preset.height}
              onPointerDown={(e) => void handlePointerDown(e)}
              onPointerMove={(e) => void handlePointerMove(e)}
              onPointerUp={(e) => void handlePointerUp(e)}
              onPointerLeave={() => setCursorCoords(null)}
              style={{
                imageRendering:
                  preset.pixelArt || tool === 'pencil' || zoom >= 2.5
                    ? 'pixelated'
                    : 'auto',
                cursor: spacePressed
                  ? 'grab'
                  : tool === 'eyedropper'
                    ? 'crosshair'
                    : tool === 'move'
                      ? 'move'
                      : 'crosshair',
              }}
              className="relative z-10 w-full h-full touch-none block"
            />

            {/* Shape / Gradient Live Drag Preview */}
            <canvas
              ref={previewOverlayRef}
              width={preset.width}
              height={preset.height}
              style={{
                imageRendering: preset.pixelArt ? 'pixelated' : 'auto',
              }}
              className="pointer-events-none absolute inset-0 w-full h-full z-20"
            />

            {/* Symmetry Axis Overlay */}
            {symmetry !== 'off' && (
              <svg
                viewBox={`0 0 ${preset.width} ${preset.height}`}
                className="pointer-events-none absolute inset-0 w-full h-full z-30"
                aria-hidden="true"
              >
                {(symmetry === 'mirror-x' || symmetry === 'quad') && (
                  <line
                    x1={preset.width / 2}
                    y1={0}
                    x2={preset.width / 2}
                    y2={preset.height}
                    stroke="rgba(56,189,248,0.45)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                )}
                {(symmetry === 'mirror-y' || symmetry === 'quad') && (
                  <line
                    x1={0}
                    y1={preset.height / 2}
                    x2={preset.width}
                    y2={preset.height / 2}
                    stroke="rgba(56,189,248,0.45)"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                )}
                {symmetry.startsWith('radial-') &&
                  Array.from({
                    length:
                      symmetry === 'radial-6' ? 6 : symmetry === 'radial-8' ? 8 : 12,
                  }).map((_, idx, arr) => {
                    const angle = (idx * Math.PI * 2) / arr.length;
                    const len = Math.max(preset.width, preset.height);
                    return (
                      <line
                        key={idx}
                        x1={preset.width / 2}
                        y1={preset.height / 2}
                        x2={preset.width / 2 + Math.cos(angle) * len}
                        y2={preset.height / 2 + Math.sin(angle) * len}
                        stroke="rgba(56,189,248,0.32)"
                        strokeDasharray="3 4"
                        strokeWidth="1"
                      />
                    );
                  })}
              </svg>
            )}

            {/* Pixel Grid Overlay */}
            {showPixelGrid && zoom >= 2.5 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-30"
                style={{
                  backgroundImage:
                    'linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px)',
                  backgroundSize: `${zoom}px ${zoom}px`,
                }}
              />
            )}
          </div>

          {/* Bottom-Left Coordinates & Zoom HUD */}
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-1.5 rounded-lg bg-[#111216]/90 border border-white/12 px-2.5 py-1 text-[11px] text-white/70 tabular-nums font-mono">
            <span>
              {cursorCoords ? `${cursorCoords.x}, ${cursorCoords.y}` : `${preset.width}×${preset.height}`}
            </span>
            <span className="text-white/25">·</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.25, Math.round((z - 0.25) * 100) / 100))}
              aria-label="Zoom out"
              className="hover:text-white cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => fitCanvasToViewport(preset.width, preset.height)}
              title="Reset zoom to fit"
              className="hover:text-white cursor-pointer px-1"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(16, Math.round((z + 0.25) * 100) / 100))}
              aria-label="Zoom in"
              className="hover:text-white cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Non-intrusive Status Toast */}
          {statusNotice && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 rounded-lg bg-white text-black px-3 py-1.5 text-xs font-semibold shadow-lg inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>{statusNotice}</span>
            </div>
          )}
        </div>

        {/* Right Dock: Color/Tool, Layers, Live Talky Preview & FX Lab */}
        <aside
          className={`${
            mobileInspectorOpen
              ? 'flex absolute right-0 top-0 bottom-0 z-40 shadow-2xl'
              : 'hidden md:flex'
          } shrink-0 w-72 lg:w-80 border-l border-white/10 bg-[#111216] flex-col min-h-0`}
        >
          {/* Segmented Dock Tabs */}
          <div className="shrink-0 p-2 border-b border-white/10 grid grid-cols-3 gap-1">
            {(
              [
                { id: 'brush', label: 'Brush', icon: Palette },
                { id: 'layers', label: 'Layers', icon: Layers },
                { id: 'fx', label: 'Preview & FX', icon: Wand2 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = rightTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRightTab(tab.id)}
                  className={`h-8 px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-black font-semibold'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-4">
            {rightTab === 'brush' && (
              <>
                {/* Color Picker + Swatches */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white/80">
                      Color Studio
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-mono text-white/55 uppercase">
                        {primaryColor}
                      </span>
                      <CustomColorPicker
                        value={primaryColor}
                        onChange={(c) => setPrimaryColor(c)}
                        ariaLabel="Pick primary color"
                      />
                    </div>
                  </div>

                  {/* Quick Swatches */}
                  <div className="grid grid-cols-9 gap-1.5">
                    {STUDIO_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => {
                          setPrimaryColor(hex);
                          rememberRecentColor(hex);
                        }}
                        aria-label={`Color ${hex}`}
                        className={`w-full aspect-square rounded-md border transition-transform hover:scale-110 cursor-pointer ${
                          primaryColor.toLowerCase() === hex.toLowerCase()
                            ? 'border-white ring-1 ring-white'
                            : 'border-white/15'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>

                  {/* Secondary Color (for Gradients / FX) */}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-white/55">
                      Secondary / Gradient End
                    </span>
                    <CustomColorPicker
                      value={secondaryColor}
                      onChange={setSecondaryColor}
                      ariaLabel="Pick secondary color"
                    />
                  </div>

                  {recentColors.length > 0 && (
                    <div className="flex items-center gap-1 pt-0.5">
                      <span className="text-[10px] text-white/40 mr-1">Recent</span>
                      {recentColors.slice(0, 8).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setPrimaryColor(c)}
                          className="w-4 h-4 rounded border border-white/20 cursor-pointer shrink-0"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="border-t border-white/10 pt-3.5 space-y-3">
                  <span className="block text-xs font-semibold text-white/80">
                    Tool Dynamics · {TOOL_ITEMS.find((t) => t.id === tool)?.label}
                  </span>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                      <span>Size</span>
                      <span>{brushSize} px</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={80}
                      value={brushSize}
                      onChange={(e) => setBrushSize(Number(e.target.value))}
                      className="w-full accent-white cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                      <span>Opacity</span>
                      <span>{Math.round(brushOpacity * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      value={Math.round(brushOpacity * 100)}
                      onChange={(e) => setBrushOpacity(Number(e.target.value) / 100)}
                      className="w-full accent-white cursor-pointer"
                    />
                  </label>

                  {(tool === 'brush' ||
                    tool === 'airbrush' ||
                    tool === 'stamp' ||
                    tool === 'line' ||
                    tool === 'rect' ||
                    tool === 'circle') && (
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                        <span>Neon Glow / Bloom</span>
                        <span>{brushGlow} px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={brushGlow}
                        onChange={(e) => setBrushGlow(Number(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </label>
                  )}

                  {tool === 'brush' && (
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                        <span>Edge Hardness</span>
                        <span>{Math.round(brushHardness * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        value={Math.round(brushHardness * 100)}
                        onChange={(e) => setBrushHardness(Number(e.target.value) / 100)}
                        className="w-full accent-white cursor-pointer"
                      />
                    </label>
                  )}

                  {tool === 'stamp' && (
                    <div className="space-y-1.5">
                      <span className="block text-[11px] text-white/60">
                        Particle Shape
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        {STAMP_SHAPES.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => setStampShape(s.id)}
                            className={`h-7 rounded-md text-[11px] font-medium border cursor-pointer ${
                              stampShape === s.id
                                ? 'bg-white text-black border-white font-semibold'
                                : 'bg-white/[0.04] border-white/10 text-white/65 hover:text-white'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {(tool === 'rect' || tool === 'circle' || tool === 'gradient') && (
                    <label className="flex items-center justify-between text-xs text-white/75 cursor-pointer pt-1">
                      <span>
                        {tool === 'gradient' ? 'Radial Gradient' : 'Fill Shape'}
                      </span>
                      <input
                        type="checkbox"
                        checked={shapeFilled}
                        onChange={(e) => setShapeFilled(e.target.checked)}
                        className="accent-white"
                      />
                    </label>
                  )}

                  {tool === 'bucket' && (
                    <label className="block space-y-1">
                      <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                        <span>Fill Tolerance</span>
                        <span>{fillTolerance}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={fillTolerance}
                        onChange={(e) => setFillTolerance(Number(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </label>
                  )}
                </div>
              </>
            )}

            {rightTab === 'layers' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white/80">
                    Frame {safeFrameIndex + 1} Layers ({currentFrame.layers.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <input
                      ref={importInputRef}
                      type="file"
                      accept="image/png,image/webp,image/jpeg,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        void handleImportImageToLayer(e.target.files?.[0]);
                        e.currentTarget.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      title="Import image onto active layer"
                      className="h-7 px-2 rounded-md bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Import</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAddLayer}
                      className="h-7 px-2 rounded-md bg-white text-black text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Layer</span>
                    </button>
                  </div>
                </div>

                {/* Active Layer Controls */}
                {currentLayer && (
                  <div className="rounded-xl border border-white/10 bg-black/35 p-2.5 space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <span className="block text-[10px] text-white/45">
                          Blend Mode
                        </span>
                        <select
                          value={currentLayer.blendMode}
                          onChange={(e) => {
                            const mode = e.target.value as LayerBlendMode;
                            setFrames((prev) =>
                              prev.map((f, fIdx) =>
                                fIdx !== safeFrameIndex
                                  ? f
                                  : {
                                      ...f,
                                      layers: f.layers.map((l, lIdx) =>
                                        lIdx === safeLayerIndex
                                          ? { ...l, blendMode: mode }
                                          : l,
                                      ),
                                    },
                              ),
                            );
                          }}
                          className="w-full h-7 px-2 rounded-md bg-[#181920] border border-white/12 text-[11px] text-white"
                        >
                          {BLEND_MODES.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <label className="space-y-1">
                        <span className="flex justify-between text-[10px] text-white/45 tabular-nums">
                          <span>Opacity</span>
                          <span>{Math.round(currentLayer.opacity * 100)}%</span>
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(currentLayer.opacity * 100)}
                          onChange={(e) => {
                            const op = Number(e.target.value) / 100;
                            setFrames((prev) =>
                              prev.map((f, fIdx) =>
                                fIdx !== safeFrameIndex
                                  ? f
                                  : {
                                      ...f,
                                      layers: f.layers.map((l, lIdx) =>
                                        lIdx === safeLayerIndex ? { ...l, opacity: op } : l,
                                      ),
                                    },
                              ),
                            );
                          }}
                          className="w-full accent-white cursor-pointer"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => void handleTransformLayer('flip-h')}
                        title="Flip Horizontal"
                        className="h-7 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FlipHorizontal2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTransformLayer('flip-v')}
                        title="Flip Vertical"
                        className="h-7 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FlipVertical2 className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTransformLayer('rotate-90')}
                        title="Rotate 90°"
                        className="h-7 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleDuplicateLayer}
                        title="Duplicate Layer"
                        className="h-7 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {safeLayerIndex > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleMergeLayerDown()}
                          className="h-7 px-2 rounded bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-white cursor-pointer"
                        >
                          Merge Down
                        </button>
                      )}
                      {frames.length > 1 && (
                        <button
                          type="button"
                          onClick={handleSyncLayerAcrossFrames}
                          className="h-7 px-2 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] text-sky-200 cursor-pointer"
                        >
                          Copy to All Frames
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          commitWorkCanvasToCurrentLayer(
                            createBlankDataUrl(preset.width, preset.height),
                          )
                        }
                        className="h-7 px-2 rounded bg-white/[0.06] hover:bg-rose-500/20 text-[11px] text-white/75 hover:text-rose-200 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                )}

                {/* Layer Stack (Topmost First) */}
                <div className="space-y-1.5">
                  {[...currentFrame.layers].reverse().map((layer, revIdx) => {
                    const realIdx = currentFrame.layers.length - 1 - revIdx;
                    const active = realIdx === safeLayerIndex;
                    return (
                      <div
                        key={layer.id}
                        onClick={() => setActiveLayerIndex(realIdx)}
                        className={`rounded-lg border p-2 flex items-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-white/[0.1] border-white/40'
                            : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.06]'
                        }`}
                      >
                        <img
                          src={layer.dataUrl}
                          alt={layer.name}
                          className="w-8 h-8 rounded bg-[repeating-conic-gradient(#1c1d24_0%_25%,#121318_0%_50%)] [background-size:8px_8px] border border-white/10 object-contain shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate">
                            {layer.name}
                          </p>
                          <p className="text-[10px] text-white/45 truncate">
                            {BLEND_MODES.find((b) => b.id === layer.blendMode)?.label} ·{' '}
                            {Math.round(layer.opacity * 100)}%
                          </p>
                        </div>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveLayerOrder(realIdx, 1);
                            }}
                            disabled={realIdx === currentFrame.layers.length - 1}
                            title="Move Up"
                            className="w-6 h-6 rounded hover:bg-white/10 text-white/55 hover:text-white text-[10px] disabled:opacity-25 cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMoveLayerOrder(realIdx, -1);
                            }}
                            disabled={realIdx === 0}
                            title="Move Down"
                            className="w-6 h-6 rounded hover:bg-white/10 text-white/55 hover:text-white text-[10px] disabled:opacity-25 cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFrames((prev) =>
                                prev.map((f, fIdx) =>
                                  fIdx !== safeFrameIndex
                                    ? f
                                    : {
                                        ...f,
                                        layers: f.layers.map((l, lIdx) =>
                                          lIdx === realIdx
                                            ? { ...l, visible: !l.visible }
                                            : l,
                                        ),
                                      },
                                ),
                              );
                            }}
                            aria-label="Toggle visibility"
                            className="w-6 h-6 rounded hover:bg-white/10 text-white/65 hover:text-white flex items-center justify-center cursor-pointer"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-white/30" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteLayer(realIdx);
                            }}
                            aria-label="Delete or clear layer"
                            className="w-6 h-6 rounded hover:bg-rose-500/20 text-white/50 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {rightTab === 'fx' && (
              <>
                {/* Live Talky Context Preview */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-white/80">
                      Live Talky Preview
                    </span>
                    <span className="text-[11px] text-white/45">
                      {preset.shortLabel}
                    </span>
                  </div>

                  {presetId === 'avatar-decoration' || presetId === 'avatar' ? (
                    <div className="aspect-square rounded-xl bg-black/55 border border-white/10 flex items-center justify-center p-4">
                      {presetId === 'avatar-decoration' ? (
                        <AvatarMedia
                          avatarUrl={user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={user.avatarCrop}
                          sizeClass="w-28 h-28"
                          logoClass="w-14 h-14"
                          decorationAsset={livePreviewSrc || null}
                          decorationAnimate
                        />
                      ) : (
                        <AvatarMedia
                          avatarUrl={livePreviewSrc || user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={{ x: 0, y: 0, scale: 1 }}
                          sizeClass="w-28 h-28"
                          logoClass="w-14 h-14"
                        />
                      )}
                    </div>
                  ) : presetId === 'nameplate' ? (
                    <div className="rounded-xl bg-[#0e0f14] border border-white/10 p-3">
                      <div className="relative overflow-hidden rounded-lg px-2.5 py-2 flex items-center gap-2.5 border border-white/15 bg-black/40">
                        {livePreviewSrc && (
                          <img
                            src={livePreviewSrc}
                            alt=""
                            className="pointer-events-none absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="relative z-10 shrink-0">
                          <AvatarMedia
                            avatarUrl={user.avatarUrl}
                            avatarColor={user.avatarColor}
                            avatarCrop={user.avatarCrop}
                            sizeClass="w-8 h-8"
                            logoClass="w-5 h-5"
                          />
                          <PresenceDot
                            status={(() => {
                              const s = normalizeUserStatus(user.status);
                              return s === 'invisible' ? 'offline' : s;
                            })()}
                            size="xs"
                            ringColor="#111214"
                            className="absolute -bottom-0.5 -right-0.5 z-30"
                          />
                        </div>
                        <span
                          className={`relative z-10 text-xs font-semibold text-white truncate ${namePres.className}`}
                          style={namePres.style}
                        >
                          {user.displayName || user.username}
                        </span>
                      </div>
                    </div>
                  ) : presetId === 'pet' ? (
                    <div className="rounded-xl bg-[#0e0f14] border border-white/10 p-3 space-y-2.5">
                      <div className="aspect-square max-h-36 mx-auto rounded-lg bg-black/50 border border-white/10 flex items-center justify-center p-3">
                        {livePreviewSrc && (
                          <img
                            src={livePreviewSrc}
                            alt="Pet preview"
                            style={{ imageRendering: 'pixelated' }}
                            className="w-24 h-24 object-contain"
                          />
                        )}
                      </div>
                      <div className="rounded-lg bg-black/45 border border-white/10 px-2.5 py-2 flex items-center gap-2">
                        <AvatarMedia
                          avatarUrl={user.avatarUrl}
                          avatarColor={user.avatarColor}
                          avatarCrop={user.avatarCrop}
                          sizeClass="w-6 h-6"
                          logoClass="w-3.5 h-3.5"
                        />
                        <span className="text-xs font-semibold text-white truncate">
                          {user.displayName || user.username}
                        </span>
                        {livePreviewSrc && (
                          <img
                            src={livePreviewSrc}
                            alt=""
                            style={{ imageRendering: 'pixelated' }}
                            className="w-4 h-4 object-contain shrink-0"
                          />
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative aspect-[3/4] max-w-[200px] mx-auto rounded-xl overflow-hidden bg-[#111214] border border-white/15">
                      <div
                        className="h-14"
                        style={{ backgroundColor: user.bannerColor || '#262626' }}
                      >
                        {presetId === 'banner' && livePreviewSrc && (
                          <img
                            src={livePreviewSrc}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="px-3">
                        <div className="-mt-6">
                          <AvatarMedia
                            avatarUrl={user.avatarUrl}
                            avatarColor={user.avatarColor}
                            avatarCrop={user.avatarCrop}
                            sizeClass="w-11 h-11"
                            logoClass="w-6 h-6"
                          />
                        </div>
                        <p className="mt-2 text-xs font-semibold text-white truncate">
                          {user.displayName || user.username}
                        </p>
                        <p className="text-[10px] text-white/45 truncate">
                          @{user.username}
                        </p>
                      </div>
                      {(presetId === 'profile-effect' ||
                        presetId === 'profile-frame') &&
                        livePreviewSrc && (
                          <img
                            src={livePreviewSrc}
                            alt=""
                            className="pointer-events-none absolute inset-0 w-full h-full object-fill z-20"
                          />
                        )}
                    </div>
                  )}
                </div>

                {/* Procedural Animation & Particle FX Lab */}
                <div className="border-t border-white/10 pt-3.5 space-y-3">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Animation &amp; FX Generator
                    </span>
                    <p className="text-[11px] text-white/50 mt-0.5">
                      Generate real editable animation frames or layer particle storms over your art.
                    </p>
                  </div>

                  <select
                    value={selectedFx}
                    onChange={(e) => setSelectedFx(e.target.value as ProceduralFxId)}
                    className="w-full h-9 px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  >
                    {PROCEDURAL_FX_LIST.map((fx) => (
                      <option key={fx.id} value={fx.id} className="bg-[#111216]">
                        {fx.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-white/55">{activeFxMeta.description}</p>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                        <span>Frames</span>
                        <span>{fxFrameCount}</span>
                      </div>
                      <input
                        type="range"
                        min={4}
                        max={20}
                        value={fxFrameCount}
                        onChange={(e) => setFxFrameCount(Number(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </label>

                    <label className="space-y-1">
                      <div className="flex justify-between text-[11px] text-white/60 tabular-nums">
                        <span>Intensity</span>
                        <span>{fxIntensity.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1.8}
                        step={0.1}
                        value={fxIntensity}
                        onChange={(e) => setFxIntensity(Number(e.target.value))}
                        className="w-full accent-white cursor-pointer"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {activeFxMeta.mode === 'particle' ? (
                      <button
                        type="button"
                        disabled={fxBusy}
                        onClick={() => void handleRunProceduralFx('overlay')}
                        className="h-9 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>{fxBusy ? 'Generating...' : 'Add FX Animation Layer'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={fxBusy}
                        onClick={() => void handleRunProceduralFx('replace-frames')}
                        className="h-9 px-3 rounded-lg bg-white hover:bg-neutral-200 text-xs font-semibold text-black inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>
                          {fxBusy ? 'Generating...' : 'Animate Active Layer'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Bottom Animation Timeline Strip */}
      <footer className="shrink-0 h-36 border-t border-white/10 bg-[#111216] px-3 py-2 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`h-7 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isPlaying
                  ? 'bg-rose-500 text-white'
                  : 'bg-white text-black hover:bg-neutral-200'
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Play</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setOnionSkin((v) => !v)}
              title="Toggle Onion Skin (O)"
              className={`h-7 px-2.5 rounded-md border text-xs font-medium cursor-pointer ${
                onionSkin
                  ? 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                  : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white'
              }`}
            >
              Onion Skin
            </button>

            <div className="flex items-center gap-1.5 px-2 text-[11px] text-white/70 tabular-nums">
              <span>FPS</span>
              <input
                type="range"
                min={2}
                max={30}
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-20 accent-white cursor-pointer"
              />
              <span className="font-mono w-5">{fps}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-white/50 font-mono tabular-nums mr-1">
              Frame {String((isPlaying ? playbackIndex : safeFrameIndex) + 1).padStart(2, '0')} /{' '}
              {String(frames.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={handleAddFrame}
              className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Frame</span>
            </button>
            <button
              type="button"
              onClick={handleDuplicateFrame}
              className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Duplicate</span>
            </button>
            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              className="h-7 px-2.5 rounded-md bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/* Horizontal Filmstrip */}
        <div className="flex-1 min-h-0 flex items-center gap-2 overflow-x-auto pb-1">
          {frames.map((frame, fIdx) => {
            const active = (isPlaying ? playbackIndex : safeFrameIndex) === fIdx;
            const thumb = frameThumbs[frame.id];
            return (
              <div
                key={frame.id}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveFrameIndex(fIdx);
                  setActiveLayerIndex(0);
                }}
                className={`group relative h-20 w-20 shrink-0 rounded-lg border p-1 cursor-pointer transition-colors flex flex-col items-center justify-center bg-[repeating-conic-gradient(#1a1b20_0%_25%,#111216_0%_50%)] [background-size:10px_10px] ${
                  active
                    ? 'border-white ring-1 ring-white'
                    : 'border-white/12 hover:border-white/35'
                }`}
              >
                {thumb && (
                  <img
                    src={thumb}
                    alt={`Frame ${fIdx + 1}`}
                    style={preset.pixelArt ? { imageRendering: 'pixelated' } : undefined}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                )}
                <span className="absolute top-1 left-1 px-1 rounded bg-black/75 text-[9px] font-mono text-white/85 tabular-nums">
                  {fIdx + 1}
                </span>

                {/* Per-frame hover controls */}
                <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-1 right-1 flex items-center gap-0.5 bg-black/80 rounded px-0.5 py-0.5">
                  {fIdx > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveFrame(fIdx, -1);
                      }}
                      title="Move Left"
                      className="w-4 h-4 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-2.5 h-2.5" />
                    </button>
                  )}
                  {fIdx < frames.length - 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveFrame(fIdx, 1);
                      }}
                      title="Move Right"
                      className="w-4 h-4 flex items-center justify-center text-white/75 hover:text-white cursor-pointer"
                    >
                      <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteFrame(fIdx);
                    }}
                    title="Delete / Clear Frame"
                    className="w-4 h-4 flex items-center justify-center text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </footer>

      <ArtStudioPublishModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        user={user}
        servers={servers}
        globalRanks={globalRanks}
        presetId={presetId}
        projectTitle={projectTitle}
        frames={frames}
        activeFrameIndex={safeFrameIndex}
        fps={fps}
        onUserUpdated={onUserUpdated}
        onOpenStore={onOpenStore}
        onOpenMyAccessories={onOpenMyAccessories}
      />
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(studioContent, document.body);
  }
  return studioContent;
}
