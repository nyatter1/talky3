import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { dbGet, dbRef, dbRemove, dbSet } from './rtdb';
import type { CustomAccessoryKind } from './customAccessoryRegistry';

export type StudioPresetId =
  | 'profile-effect'
  | 'avatar-decoration'
  | 'profile-frame'
  | 'nameplate'
  | 'pet'
  | 'avatar'
  | 'banner'
  | 'server-emoji'
  | 'gallery';

export interface StudioPreset {
  id: StudioPresetId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  description: string;
  accessoryKind?: CustomAccessoryKind;
  pixelArt?: boolean;
  guideKind:
    | 'profile-card'
    | 'avatar-ring'
    | 'frame-border'
    | 'nameplate-row'
    | 'pet-grid'
    | 'avatar-circle'
    | 'banner-wide'
    | 'emoji-square'
    | 'free';
}

export const ART_STUDIO_PRESETS: StudioPreset[] = [
  {
    id: 'profile-effect',
    label: 'Profile Effect',
    shortLabel: 'Effect',
    width: 300,
    height: 400,
    description: 'Animated overlay across the entire profile card.',
    accessoryKind: 'profile-effect',
    guideKind: 'profile-card',
  },
  {
    id: 'avatar-decoration',
    label: 'Avatar Decoration',
    shortLabel: 'Deco Ring',
    width: 256,
    height: 256,
    description: 'Transparent halo, horns, or ring layered around your avatar.',
    accessoryKind: 'avatar-decoration',
    guideKind: 'avatar-ring',
  },
  {
    id: 'profile-frame',
    label: 'Profile Frame',
    shortLabel: 'Frame',
    width: 300,
    height: 400,
    description: 'Decorative outer border wrapped around your profile card.',
    accessoryKind: 'profile-frame',
    guideKind: 'frame-border',
  },
  {
    id: 'nameplate',
    label: 'Nameplate',
    shortLabel: 'Nameplate',
    width: 480,
    height: 128,
    description: 'Animated member list backdrop behind your name.',
    accessoryKind: 'nameplate',
    guideKind: 'nameplate-row',
  },
  {
    id: 'pet',
    label: 'Profile Pet',
    shortLabel: 'Pixel Pet',
    width: 64,
    height: 64,
    description: 'Crisp pixel-art animated companion next to your username.',
    accessoryKind: 'pet',
    pixelArt: true,
    guideKind: 'pet-grid',
  },
  {
    id: 'avatar',
    label: 'Custom Avatar',
    shortLabel: 'Avatar',
    width: 256,
    height: 256,
    description: 'Draw or animate your own Talky profile avatar.',
    guideKind: 'avatar-circle',
  },
  {
    id: 'banner',
    label: 'Profile Banner',
    shortLabel: 'Banner',
    width: 680,
    height: 240,
    description: 'Wide header artwork for the top of your profile card.',
    guideKind: 'banner-wide',
  },
  {
    id: 'server-emoji',
    label: 'Server Emoji',
    shortLabel: 'Emoji',
    width: 128,
    height: 128,
    description: 'Custom animated or static emoji for your servers.',
    guideKind: 'emoji-square',
  },
  {
    id: 'gallery',
    label: 'Gallery Artwork',
    shortLabel: 'Artwork',
    width: 512,
    height: 512,
    description: 'High-resolution artwork for your Profile Gallery or download.',
    guideKind: 'free',
  },
];

export function getStudioPreset(id: StudioPresetId): StudioPreset {
  return ART_STUDIO_PRESETS.find((p) => p.id === id) ?? ART_STUDIO_PRESETS[0];
}

export type StudioToolId =
  | 'brush'
  | 'pencil'
  | 'airbrush'
  | 'stamp'
  | 'eraser'
  | 'bucket'
  | 'gradient'
  | 'eyedropper'
  | 'line'
  | 'rect'
  | 'circle'
  | 'move';

export type SymmetryMode =
  | 'off'
  | 'mirror-x'
  | 'mirror-y'
  | 'quad'
  | 'radial-6'
  | 'radial-8'
  | 'radial-12';

export type StampShape =
  | 'sparkle'
  | 'star'
  | 'heart'
  | 'snowflake'
  | 'bolt'
  | 'petal'
  | 'diamond';

export type LayerBlendMode =
  | 'source-over'
  | 'lighter'
  | 'screen'
  | 'multiply'
  | 'overlay';

export interface StudioLayerData {
  id: string;
  name: string;
  visible: boolean;
  opacity: number; // 0..1
  blendMode: LayerBlendMode;
  dataUrl: string; // PNG data URL of this layer
}

export interface StudioFrameData {
  id: string;
  durationMultiplier: number; // 1, 2, 3...
  layers: StudioLayerData[];
}

export interface StudioProjectRecord {
  id: string;
  title: string;
  presetId: StudioPresetId;
  fps: number;
  frames: StudioFrameData[];
  thumbnailUrl: string;
  updatedAt: number;
}

export type ProceduralFxId =
  | 'spin-halo'
  | 'pulse-glow'
  | 'float-bob'
  | 'hue-rainbow'
  | 'fx-sparkles'
  | 'fx-embers'
  | 'fx-snow'
  | 'fx-lightning'
  | 'fx-rain'
  | 'fx-sakura'
  | 'fx-glitch'
  | 'fx-orbiters';

export interface ProceduralFxMeta {
  id: ProceduralFxId;
  label: string;
  description: string;
  mode: 'transform' | 'particle';
}

export const PROCEDURAL_FX_LIST: ProceduralFxMeta[] = [
  {
    id: 'fx-sparkles',
    label: 'Twinkle Sparkles',
    description: 'Looping 4-point star bursts and glinting dust.',
    mode: 'particle',
  },
  {
    id: 'fx-embers',
    label: 'Rising Embers',
    description: 'Glowing upward fire sparks with warm flicker.',
    mode: 'particle',
  },
  {
    id: 'fx-snow',
    label: 'Drifting Snow',
    description: 'Soft multi-depth snowfall drifting downward.',
    mode: 'particle',
  },
  {
    id: 'fx-lightning',
    label: 'Arc Lightning',
    description: 'Jagged crackling energy bolts flashing around edges.',
    mode: 'particle',
  },
  {
    id: 'fx-rain',
    label: 'Neon Streaks',
    description: 'Fast diagonal light rain trails.',
    mode: 'particle',
  },
  {
    id: 'fx-sakura',
    label: 'Sakura Petals',
    description: 'Floating petals drifting with gentle tumble.',
    mode: 'particle',
  },
  {
    id: 'fx-orbiters',
    label: 'Orbital Comets',
    description: 'Glowing orbs & comet tails orbiting the center.',
    mode: 'particle',
  },
  {
    id: 'spin-halo',
    label: 'Spin Active Layer',
    description: 'Smooth 360° rotation of your active layer across frames.',
    mode: 'transform',
  },
  {
    id: 'pulse-glow',
    label: 'Pulse & Bloom',
    description: 'Breathing scale and luminous outer glow pulse.',
    mode: 'transform',
  },
  {
    id: 'float-bob',
    label: 'Hover Bob',
    description: 'Smooth vertical floating loop for pets and badges.',
    mode: 'transform',
  },
  {
    id: 'hue-rainbow',
    label: 'Prismatic Hue Cycle',
    description: 'Cycles your artwork cleanly through the full color spectrum.',
    mode: 'transform',
  },
  {
    id: 'fx-glitch',
    label: 'CRT Glitch Slice',
    description: 'Horizontal digital tear and RGB chromatic offset.',
    mode: 'transform',
  },
];

export const STUDIO_SWATCHES: string[] = [
  '#ffffff',
  '#d4d4d8',
  '#71717a',
  '#18181b',
  '#000000',
  '#ff3b5c',
  '#fb7185',
  '#f97316',
  '#fbbf24',
  '#fde047',
  '#4ade80',
  '#10b981',
  '#2dd4bf',
  '#38bdf8',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#ec4899',
];

export function makeStudioId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createBlankDataUrl(width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.toDataURL('image/png');
}

export function createEmptyLayer(
  width: number,
  height: number,
  name = 'Layer 1',
): StudioLayerData {
  return {
    id: makeStudioId('layer'),
    name,
    visible: true,
    opacity: 1,
    blendMode: 'source-over',
    dataUrl: createBlankDataUrl(width, height),
  };
}

export function createEmptyFrame(
  width: number,
  height: number,
  layerName = 'Layer 1',
): StudioFrameData {
  return {
    id: makeStudioId('frame'),
    durationMultiplier: 1,
    layers: [createEmptyLayer(width, height, layerName)],
  };
}

export function cloneFrame(frame: StudioFrameData): StudioFrameData {
  return {
    id: makeStudioId('frame'),
    durationMultiplier: frame.durationMultiplier,
    layers: frame.layers.map((l) => ({
      ...l,
      id: makeStudioId('layer'),
    })),
  };
}

export function loadImageFromUrl(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image layer.'));
    img.src = src;
  });
}

export async function renderDataUrlToCanvas(
  dataUrl: string,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !dataUrl) return canvas;
  try {
    const img = await loadImageFromUrl(dataUrl);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, width, height);
  } catch {
    // Blank fallback
  }
  return canvas;
}

export async function compositeFrameLayers(
  frame: StudioFrameData,
  width: number,
  height: number,
  targetCanvas?: HTMLCanvasElement,
  imageCache?: Map<string, HTMLImageElement>,
): Promise<HTMLCanvasElement> {
  const out = targetCanvas ?? document.createElement('canvas');
  if (out.width !== width) out.width = width;
  if (out.height !== height) out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return out;
  ctx.clearRect(0, 0, width, height);

  for (const layer of frame.layers) {
    if (!layer.visible || layer.opacity <= 0 || !layer.dataUrl) continue;
    let img = imageCache?.get(layer.dataUrl);
    if (!img) {
      try {
        img = await loadImageFromUrl(layer.dataUrl);
        imageCache?.set(layer.dataUrl, img);
      } catch {
        continue;
      }
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.globalCompositeOperation = layer.blendMode;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, width, height);
    ctx.restore();
  }
  return out;
}

export function hexToRgba(hex: string, alpha = 1): [number, number, number, number] {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = Number.parseInt(normalized, 16);
  const r = Number.isFinite(num) ? (num >> 16) & 255 : 255;
  const g = Number.isFinite(num) ? (num >> 8) & 255 : 255;
  const b = Number.isFinite(num) ? num & 255 : 255;
  return [r, g, b, Math.round(Math.max(0, Math.min(1, alpha)) * 255)];
}

export function rgbaToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

export function getSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  mode: SymmetryMode,
): Array<{ x: number; y: number; angleOffset: number }> {
  const cx = width / 2;
  const cy = height / 2;
  if (mode === 'off') return [{ x, y, angleOffset: 0 }];
  if (mode === 'mirror-x') {
    return [
      { x, y, angleOffset: 0 },
      { x: width - x, y, angleOffset: 0 },
    ];
  }
  if (mode === 'mirror-y') {
    return [
      { x, y, angleOffset: 0 },
      { x, y: height - y, angleOffset: 0 },
    ];
  }
  if (mode === 'quad') {
    return [
      { x, y, angleOffset: 0 },
      { x: width - x, y, angleOffset: 0 },
      { x, y: height - y, angleOffset: 0 },
      { x: width - x, y: height - y, angleOffset: 0 },
    ];
  }
  const sectors = mode === 'radial-6' ? 6 : mode === 'radial-8' ? 8 : 12;
  const dx = x - cx;
  const dy = y - cy;
  const pts: Array<{ x: number; y: number; angleOffset: number }> = [];
  for (let i = 0; i < sectors; i++) {
    const a = (i * Math.PI * 2) / sectors;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    pts.push({
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
      angleOffset: a,
    });
  }
  return pts;
}

export function drawStampShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: StampShape,
  color: string,
  rotation = 0,
  glow = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }

  const r = Math.max(2, size / 2);

  if (shape === 'sparkle') {
    ctx.beginPath();
    const inner = r * 0.24;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'star') {
    ctx.beginPath();
    const inner = r * 0.44;
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.65, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.65, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'heart') {
    const s = r * 0.85;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.8);
    ctx.bezierCurveTo(-s * 1.3, -s * 0.05, -s * 0.65, -s * 1.05, 0, -s * 0.32);
    ctx.bezierCurveTo(s * 0.65, -s * 1.05, s * 1.3, -s * 0.05, 0, s * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'petal') {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (shape === 'snowflake') {
    ctx.lineWidth = Math.max(1.2, size * 0.11);
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      const dx = Math.cos(a) * r;
      const dy = Math.sin(a) * r;
      ctx.beginPath();
      ctx.moveTo(-dx, -dy);
      ctx.lineTo(dx, dy);
      ctx.stroke();
    }
  } else if (shape === 'bolt') {
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r);
    ctx.lineTo(-r * 0.45, r * 0.08);
    ctx.lineTo(r * 0.02, r * 0.08);
    ctx.lineTo(-r * 0.18, r);
    ctx.lineTo(r * 0.48, -r * 0.08);
    ctx.lineTo(0, -r * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function plotBresenhamPixel(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  size: number,
  color: string,
  erase: boolean,
): void {
  let cx = Math.floor(x0);
  let cy = Math.floor(y0);
  const tx = Math.floor(x1);
  const ty = Math.floor(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;
  const pxSize = Math.max(1, Math.round(size));
  const half = Math.floor(pxSize / 2);

  ctx.save();
  if (erase) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000000';
  } else {
    ctx.fillStyle = color;
  }

  let guard = 0;
  while (guard++ < 4000) {
    if (erase) {
      ctx.clearRect(cx - half, cy - half, pxSize, pxSize);
    } else {
      ctx.fillRect(cx - half, cy - half, pxSize, pxSize);
    }
    if (cx === tx && cy === ty) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  ctx.restore();
}

export function drawBrushStrokeSegment(
  ctx: CanvasRenderingContext2D,
  params: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    tool: StudioToolId;
    color: string;
    size: number;
    opacity: number;
    hardness: number; // 0..1
    glow: number; // 0..30
    stampShape: StampShape;
    symmetry: SymmetryMode;
    width: number;
    height: number;
  },
): void {
  const {
    x0,
    y0,
    x1,
    y1,
    tool,
    color,
    size,
    opacity,
    hardness,
    glow,
    stampShape,
    symmetry,
    width,
    height,
  } = params;

  const p0List = getSymmetryPoints(x0, y0, width, height, symmetry);
  const p1List = getSymmetryPoints(x1, y1, width, height, symmetry);

  for (let i = 0; i < p0List.length; i++) {
    const a = p0List[i];
    const b = p1List[i];

    if (tool === 'pencil') {
      ctx.save();
      ctx.globalAlpha = opacity;
      plotBresenhamPixel(ctx, a.x, a.y, b.x, b.y, size, color, false);
      ctx.restore();
      continue;
    }

    if (tool === 'eraser') {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = Math.max(1, size);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    if (tool === 'airbrush') {
      ctx.save();
      ctx.globalAlpha = opacity * 0.35;
      ctx.fillStyle = color;
      if (glow > 0) {
        ctx.shadowColor = color;
        ctx.shadowBlur = glow;
      }
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(dist / Math.max(2, size * 0.2)));
      const particlesPerStep = Math.max(6, Math.round(size * 0.85));
      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 0 : s / steps;
        const cx = a.x + (b.x - a.x) * t;
        const cy = a.y + (b.y - a.y) * t;
        for (let p = 0; p < particlesPerStep; p++) {
          const ang = Math.random() * Math.PI * 2;
          const rad = Math.pow(Math.random(), 0.75) * (size * 0.65);
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          const dot = Math.max(0.8, size * 0.08 * Math.random() + 0.6);
          ctx.beginPath();
          ctx.arc(px, py, dot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      continue;
    }

    if (tool === 'stamp') {
      ctx.save();
      ctx.globalAlpha = opacity;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const spacing = Math.max(6, size * 0.75);
      const steps = Math.max(1, Math.floor(dist / spacing));
      for (let s = 0; s <= steps; s++) {
        const t = steps === 0 ? 0 : s / steps;
        const px = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * size * 0.25;
        const py = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * size * 0.25;
        const scaleJitter = 0.7 + Math.random() * 0.55;
        const rot = a.angleOffset + (Math.random() - 0.5) * 0.7;
        drawStampShape(ctx, px, py, size * scaleJitter, stampShape, color, rot, glow);
      }
      ctx.restore();
      continue;
    }

    // Standard smooth brush (with optional softness + neon glow)
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (glow > 0 || hardness < 0.85) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow + (1 - hardness) * Math.max(2, size * 0.55);
    }
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

export function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  hexColor: string,
  opacity: number,
  tolerance = 24,
): boolean {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const sx = Math.floor(startX);
  const sy = Math.floor(startY);
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return false;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const startIdx = (sy * w + sx) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const [fr, fg, fb, fa] = hexToRgba(hexColor, opacity);
  if (
    Math.abs(sr - fr) <= 2 &&
    Math.abs(sg - fg) <= 2 &&
    Math.abs(sb - fb) <= 2 &&
    Math.abs(sa - fa) <= 4
  ) {
    return false;
  }

  const visited = new Uint8Array(w * h);
  const stack = new Int32Array(w * h);
  let sp = 0;
  stack[sp++] = sy * w + sx;
  visited[sy * w + sx] = 1;

  const matches = (idx4: number) => {
    const dr = Math.abs(data[idx4] - sr);
    const dg = Math.abs(data[idx4 + 1] - sg);
    const db = Math.abs(data[idx4 + 2] - sb);
    const da = Math.abs(data[idx4 + 3] - sa);
    return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance + 18;
  };

  while (sp > 0) {
    const p = stack[--sp];
    const x = p % w;
    const y = (p - x) / w;
    const o = p * 4;
    data[o] = fr;
    data[o + 1] = fg;
    data[o + 2] = fb;
    data[o + 3] = fa;

    if (x > 0) {
      const n = p - 1;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (x + 1 < w) {
      const n = p + 1;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (y > 0) {
      const n = p - w;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
    if (y + 1 < h) {
      const n = p + w;
      if (!visited[n] && matches(n * 4)) {
        visited[n] = 1;
        stack[sp++] = n;
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return true;
}

export function drawShapePreviewOrCommit(
  ctx: CanvasRenderingContext2D,
  params: {
    tool: 'line' | 'rect' | 'circle' | 'gradient';
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    color: string;
    secondaryColor: string;
    size: number;
    opacity: number;
    filled: boolean;
    glow: number;
    symmetry: SymmetryMode;
    width: number;
    height: number;
  },
): void {
  const {
    tool,
    x0,
    y0,
    x1,
    y1,
    color,
    secondaryColor,
    size,
    opacity,
    filled,
    glow,
    symmetry,
    width,
    height,
  } = params;

  if (tool === 'gradient') {
    ctx.save();
    ctx.globalAlpha = opacity;
    const dist = Math.max(8, Math.hypot(x1 - x0, y1 - y0));
    const grad = filled
      ? ctx.createRadialGradient(x0, y0, 0, x0, y0, dist)
      : ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0, color);
    grad.addColorStop(1, secondaryColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  const p0List = getSymmetryPoints(x0, y0, width, height, symmetry);
  const p1List = getSymmetryPoints(x1, y1, width, height, symmetry);

  for (let i = 0; i < p0List.length; i++) {
    const a = p0List[i];
    const b = p1List[i];
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(1, size);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (glow > 0) {
      ctx.shadowColor = color;
      ctx.shadowBlur = glow;
    }

    if (tool === 'line') {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else if (tool === 'rect') {
      const rx = Math.min(a.x, b.x);
      const ry = Math.min(a.y, b.y);
      const rw = Math.abs(b.x - a.x);
      const rh = Math.abs(b.y - a.y);
      if (filled) ctx.fillRect(rx, ry, rw, rh);
      else ctx.strokeRect(rx, ry, rw, rh);
    } else if (tool === 'circle') {
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const radX = Math.max(1, Math.abs(b.x - a.x) / 2);
      const radY = Math.max(1, Math.abs(b.y - a.y) / 2);
      ctx.beginPath();
      ctx.ellipse(cx, cy, radX, radY, 0, 0, Math.PI * 2);
      if (filled) ctx.fill();
      else ctx.stroke();
    }
    ctx.restore();
  }
}

export async function transformLayerDataUrl(
  dataUrl: string,
  width: number,
  height: number,
  transform: 'flip-h' | 'flip-v' | 'rotate-90' | 'center-shift',
  shiftX = 0,
  shiftY = 0,
): Promise<string> {
  const srcCanvas = await renderDataUrlToCanvas(dataUrl, width, height);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (transform === 'flip-h') {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(srcCanvas, 0, 0);
  } else if (transform === 'flip-v') {
    ctx.translate(0, height);
    ctx.scale(1, -1);
    ctx.drawImage(srcCanvas, 0, 0);
  } else if (transform === 'rotate-90') {
    ctx.translate(width / 2, height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(srcCanvas, -width / 2, -height / 2);
  } else {
    ctx.drawImage(srcCanvas, shiftX, shiftY);
  }
  ctx.restore();
  return out.toDataURL('image/png');
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1234567;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

/**
 * Generates real editable animation frames for either procedural particle effects
 * or transform animations on the active layer.
 */
export async function generateProceduralFxFrames(params: {
  fx: ProceduralFxId;
  frameCount: number;
  width: number;
  height: number;
  primaryColor: string;
  secondaryColor: string;
  intensity: number; // 0.3 .. 2.0
  sourceLayer?: StudioLayerData | null;
}): Promise<StudioLayerData[]> {
  const {
    fx,
    frameCount,
    width,
    height,
    primaryColor,
    secondaryColor,
    intensity,
    sourceLayer,
  } = params;

  const count = Math.max(4, Math.min(24, Math.round(frameCount)));
  const results: StudioLayerData[] = [];
  const rand = seededRand(
    Math.round(intensity * 1000) + fx.length * 97 + width + height,
  );

  const isTransform =
    fx === 'spin-halo' ||
    fx === 'pulse-glow' ||
    fx === 'float-bob' ||
    fx === 'hue-rainbow' ||
    fx === 'fx-glitch';

  let srcCanvas: HTMLCanvasElement | null = null;
  if (isTransform && sourceLayer?.dataUrl) {
    srcCanvas = await renderDataUrlToCanvas(sourceLayer.dataUrl, width, height);
  }

  // Pre-build deterministic looping particle seeds
  const particleCount = Math.max(
    8,
    Math.min(72, Math.round((width * height) / 3800 * intensity + 12 * intensity)),
  );
  const particles = Array.from({ length: particleCount }).map(() => ({
    x: rand(),
    y: rand(),
    phase: rand(),
    size: 0.55 + rand() * 0.95,
    speed: 1 + Math.floor(rand() * 2), // integer cycles for seamless loop!
    colorPick: rand() > 0.35 ? primaryColor : secondaryColor,
    drift: (rand() - 0.5) * 0.14,
  }));

  for (let f = 0; f < count; f++) {
    const t = f / count; // 0..1 seamless loop
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    if (isTransform && srcCanvas) {
      ctx.save();
      if (fx === 'spin-halo') {
        ctx.translate(width / 2, height / 2);
        ctx.rotate(t * Math.PI * 2);
        ctx.drawImage(srcCanvas, -width / 2, -height / 2);
      } else if (fx === 'pulse-glow') {
        const wave = Math.sin(t * Math.PI * 2);
        const scale = 1 + wave * 0.045 * intensity;
        ctx.translate(width / 2, height / 2);
        ctx.scale(scale, scale);
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = Math.max(0, (8 + wave * 8) * intensity);
        ctx.drawImage(srcCanvas, -width / 2, -height / 2);
      } else if (fx === 'float-bob') {
        const dy = Math.sin(t * Math.PI * 2) * Math.max(2, height * 0.045 * intensity);
        ctx.drawImage(srcCanvas, 0, dy);
      } else if (fx === 'hue-rainbow') {
        const deg = Math.round(t * 360);
        ctx.filter = `hue-rotate(${deg}deg) saturate(1.15)`;
        ctx.drawImage(srcCanvas, 0, 0);
      } else if (fx === 'fx-glitch') {
        const bands = 6;
        const bandH = Math.ceil(height / bands);
        for (let b = 0; b < bands; b++) {
          const trigger = Math.sin((t * Math.PI * 2 * 2) + b * 1.9) > 0.45;
          const shift = trigger
            ? Math.round((Math.sin(f * 13 + b * 7) * 10) * intensity)
            : 0;
          ctx.drawImage(
            srcCanvas,
            0,
            b * bandH,
            width,
            bandH,
            shift,
            b * bandH,
            width,
            bandH,
          );
        }
      }
      ctx.restore();
    } else if (fx === 'fx-sparkles') {
      const baseSize = Math.max(5, Math.min(width, height) * 0.075);
      for (const p of particles) {
        const localT = (t * p.speed + p.phase) % 1;
        const alpha = Math.sin(localT * Math.PI);
        if (alpha <= 0.05) continue;
        ctx.save();
        ctx.globalAlpha = alpha;
        drawStampShape(
          ctx,
          p.x * width,
          p.y * height,
          baseSize * p.size * (0.55 + alpha * 0.65),
          'sparkle',
          p.colorPick,
          localT * 0.8,
          8,
        );
        ctx.restore();
      }
    } else if (fx === 'fx-embers') {
      const baseR = Math.max(1.5, Math.min(width, height) * 0.018);
      for (const p of particles) {
        const localT = (t * p.speed + p.phase) % 1;
        const py = ((1 - localT) * 1.1 - 0.05) * height;
        const px = (p.x + Math.sin(localT * Math.PI * 2 + p.phase * 6) * 0.06) * width;
        const alpha = Math.sin(localT * Math.PI);
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.colorPick;
        ctx.shadowColor = p.colorPick;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(px, py, baseR * p.size * (0.6 + alpha * 0.7), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (fx === 'fx-snow') {
      const baseR = Math.max(1.4, Math.min(width, height) * 0.016);
      for (const p of particles) {
        const localT = (t * p.speed + p.phase) % 1;
        const py = ((localT * 1.12) - 0.06) * height;
        const px =
          ((p.x + Math.sin(localT * Math.PI * 2 + p.phase * 8) * 0.045 + 1) % 1) *
          width;
        ctx.save();
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(localT * Math.PI);
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(px, py, baseR * p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (fx === 'fx-rain') {
      const len = Math.max(10, Math.min(width, height) * 0.14);
      ctx.save();
      ctx.lineCap = 'round';
      for (const p of particles) {
        const localT = (t * p.speed + p.phase) % 1;
        const py = (localT * 1.2 - 0.1) * height;
        const px = ((p.x + localT * 0.18) % 1) * width;
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = p.colorPick;
        ctx.shadowColor = p.colorPick;
        ctx.shadowBlur = 6;
        ctx.lineWidth = Math.max(1, 1.8 * p.size);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - len * 0.25, py - len);
        ctx.stroke();
      }
      ctx.restore();
    } else if (fx === 'fx-sakura') {
      const baseSize = Math.max(6, Math.min(width, height) * 0.055);
      for (const p of particles) {
        const localT = (t * p.speed + p.phase) % 1;
        const py = (localT * 1.15 - 0.07) * height;
        const px =
          ((p.x + localT * 0.14 + Math.sin(localT * Math.PI * 2) * 0.05) % 1) * width;
        ctx.save();
        ctx.globalAlpha = 0.75 * Math.sin(localT * Math.PI);
        drawStampShape(
          ctx,
          px,
          py,
          baseSize * p.size,
          'petal',
          p.colorPick,
          localT * Math.PI * 2 + p.phase * 4,
          4,
        );
        ctx.restore();
      }
    } else if (fx === 'fx-lightning') {
      const bolts = Math.max(2, Math.round(3 * intensity));
      for (let b = 0; b < bolts; b++) {
        const bSeed = Math.floor(f * 31 + b * 17);
        const rFn = seededRand(bSeed);
        if (rFn() < 0.25) continue;
        ctx.save();
        ctx.strokeStyle = b % 2 === 0 ? primaryColor : '#ffffff';
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 12;
        ctx.lineWidth = b % 2 === 0 ? 2.4 : 1.3;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        let px = rFn() * width;
        let py = b % 2 === 0 ? 0 : rFn() * height * 0.35;
        ctx.moveTo(px, py);
        const segs = 6;
        for (let s = 1; s <= segs; s++) {
          px += (rFn() - 0.5) * width * 0.28;
          py += (height / segs) * (0.7 + rFn() * 0.5);
          ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    } else if (fx === 'fx-orbiters') {
      const orbs = Math.max(3, Math.round(5 * intensity));
      const cx = width / 2;
      const cy = height / 2;
      const rx = width * 0.38;
      const ry = height * 0.38;
      for (let o = 0; o < orbs; o++) {
        const baseA = (o / orbs) * Math.PI * 2 + t * Math.PI * 2;
        const orbColor = o % 2 === 0 ? primaryColor : secondaryColor;
        for (let tail = 4; tail >= 0; tail--) {
          const ta = baseA - tail * 0.14;
          const ox = cx + Math.cos(ta) * rx;
          const oy = cy + Math.sin(ta) * ry;
          const radius = Math.max(1.5, Math.min(width, height) * 0.028 * (1 - tail * 0.16));
          ctx.save();
          ctx.globalAlpha = 1 - tail * 0.2;
          ctx.fillStyle = tail === 0 ? '#ffffff' : orbColor;
          ctx.shadowColor = orbColor;
          ctx.shadowBlur = tail === 0 ? 14 : 6;
          ctx.beginPath();
          ctx.arc(ox, oy, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    results.push({
      id: makeStudioId('layer'),
      name: `${PROCEDURAL_FX_LIST.find((m) => m.id === fx)?.label || 'FX'}`,
      visible: true,
      opacity: 1,
      blendMode: isTransform ? sourceLayer?.blendMode ?? 'source-over' : 'lighter',
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  return results;
}

export async function exportStudioToBlob(params: {
  frames: StudioFrameData[];
  width: number;
  height: number;
  fps: number;
  forceFormat?: 'auto' | 'png' | 'gif' | 'spritesheet';
  activeFrameIndex?: number;
}): Promise<{ blob: Blob; format: 'png' | 'gif' }> {
  const {
    frames,
    width,
    height,
    fps,
    forceFormat = 'auto',
    activeFrameIndex = 0,
  } = params;

  const safeFps = Math.max(1, Math.min(30, Math.round(fps || 10)));
  const useGif =
    forceFormat === 'gif' || (forceFormat === 'auto' && frames.length > 1);

  if (forceFormat === 'spritesheet') {
    const sheet = document.createElement('canvas');
    sheet.width = width * frames.length;
    sheet.height = height;
    const sCtx = sheet.getContext('2d');
    const tmp = document.createElement('canvas');
    for (let i = 0; i < frames.length; i++) {
      await compositeFrameLayers(frames[i], width, height, tmp);
      sCtx?.drawImage(tmp, i * width, 0);
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      sheet.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw new Error('Could not export sprite sheet PNG.');
    return { blob, format: 'png' };
  }

  if (!useGif || frames.length <= 1) {
    const targetFrame = frames[Math.min(activeFrameIndex, frames.length - 1)] ?? frames[0];
    const comp = await compositeFrameLayers(targetFrame, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      comp.toBlob(resolve, 'image/png'),
    );
    if (!blob) throw new Error('Could not export PNG.');
    return { blob, format: 'png' };
  }

  // Animated transparent GIF via gifenc
  const encoder = GIFEncoder();
  const frameCanvas = document.createElement('canvas');
  frameCanvas.width = width;
  frameCanvas.height = height;
  const ctx = frameCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D unavailable for GIF export.');

  const imageCache = new Map<string, HTMLImageElement>();
  const baseDelayMs = Math.max(30, Math.round(1000 / safeFps));

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    await compositeFrameLayers(frame, width, height, frameCanvas, imageCache);
    const imgData = ctx.getImageData(0, 0, width, height);
    const rgba = imgData.data;

    // Ensure crisp transparent background threshold so subtle brush edges don't flicker black
    for (let p = 0; p < rgba.length; p += 4) {
      if (rgba[p + 3] < 24) {
        rgba[p] = 0;
        rgba[p + 1] = 0;
        rgba[p + 2] = 0;
        rgba[p + 3] = 0;
      }
    }

    const palette = quantize(rgba, 255, {
      format: 'rgba4444',
      clearAlpha: true,
      clearAlphaThreshold: 24,
    });
    const indexed = applyPalette(rgba, palette, 'rgba4444');
    const transparentIndex = palette.findIndex((c) => c[3] === 0);

    encoder.writeFrame(indexed, width, height, {
      palette,
      delay: Math.max(30, baseDelayMs * Math.max(1, frame.durationMultiplier || 1)),
      transparent: transparentIndex >= 0,
      transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
      dispose: 2,
    });
  }

  encoder.finish();
  const bytes = encoder.bytes();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return {
    blob: new Blob([copy], { type: 'image/gif' }),
    format: 'gif',
  };
}

export interface StudioStarterTemplate {
  id: string;
  title: string;
  presetId: StudioPresetId;
  description: string;
  fps: number;
  build: () => Promise<StudioFrameData[]>;
}

export const ART_STUDIO_TEMPLATES: StudioStarterTemplate[] = [
  {
    id: 'tpl-astral-halo',
    title: 'Astral Crown Ring',
    presetId: 'avatar-decoration',
    description: 'Spinning golden arcane ring with orbiting starlight.',
    fps: 12,
    build: async () => {
      const w = 256;
      const h = 256;
      const base = document.createElement('canvas');
      base.width = w;
      base.height = h;
      const bCtx = base.getContext('2d')!;
      bCtx.save();
      bCtx.translate(w / 2, h / 2);
      bCtx.strokeStyle = '#fde047';
      bCtx.shadowColor = '#f59e0b';
      bCtx.shadowBlur = 12;
      bCtx.lineWidth = 5;
      bCtx.beginPath();
      bCtx.arc(0, 0, 102, 0, Math.PI * 2);
      bCtx.stroke();
      bCtx.setLineDash([12, 10]);
      bCtx.lineWidth = 2.5;
      bCtx.strokeStyle = '#fef08a';
      bCtx.beginPath();
      bCtx.arc(0, 0, 114, 0, Math.PI * 2);
      bCtx.stroke();
      bCtx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        drawStampShape(
          bCtx,
          Math.cos(a) * 108,
          Math.sin(a) * 108,
          18,
          'sparkle',
          '#ffffff',
          a,
          8,
        );
      }
      bCtx.restore();

      const spun = await generateProceduralFxFrames({
        fx: 'spin-halo',
        frameCount: 12,
        width: w,
        height: h,
        primaryColor: '#fde047',
        secondaryColor: '#f97316',
        intensity: 1,
        sourceLayer: {
          id: 'src',
          name: 'Astral Ring',
          visible: true,
          opacity: 1,
          blendMode: 'source-over',
          dataUrl: base.toDataURL('image/png'),
        },
      });
      return spun.map((layer) => ({
        id: makeStudioId('frame'),
        durationMultiplier: 1,
        layers: [{ ...layer, name: 'Astral Ring' }],
      }));
    },
  },
  {
    id: 'tpl-neon-storm',
    title: 'Arc Storm Aura',
    presetId: 'profile-effect',
    description: 'Crackling sky-blue lightning & twinkling stardust overlay.',
    fps: 10,
    build: async () => {
      const w = 300;
      const h = 400;
      const bolts = await generateProceduralFxFrames({
        fx: 'fx-lightning',
        frameCount: 10,
        width: w,
        height: h,
        primaryColor: '#38bdf8',
        secondaryColor: '#a855f7',
        intensity: 1.15,
      });
      const stars = await generateProceduralFxFrames({
        fx: 'fx-sparkles',
        frameCount: 10,
        width: w,
        height: h,
        primaryColor: '#e0f2fe',
        secondaryColor: '#38bdf8',
        intensity: 1,
      });
      return bolts.map((bLayer, idx) => ({
        id: makeStudioId('frame'),
        durationMultiplier: 1,
        layers: [
          { ...stars[idx], name: 'Starlight' },
          { ...bLayer, name: 'Arc Lightning' },
        ],
      }));
    },
  },
  {
    id: 'tpl-pixel-slime',
    title: 'Pixel Bounce Companion',
    presetId: 'pet',
    description: 'Cute 64×64 pixel slime pet bobbing happily.',
    fps: 8,
    build: async () => {
      const w = 64;
      const h = 64;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      // Draw crisp pixel slime
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(18, 22, 28, 24);
      ctx.fillRect(14, 28, 36, 18);
      ctx.fillRect(22, 18, 20, 6);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(20, 22, 8, 4);
      ctx.fillRect(18, 26, 4, 4);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(22, 32, 4, 6);
      ctx.fillRect(38, 32, 4, 6);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(18, 38, 4, 3);
      ctx.fillRect(42, 38, 4, 3);

      const bob = await generateProceduralFxFrames({
        fx: 'float-bob',
        frameCount: 8,
        width: w,
        height: h,
        primaryColor: '#38bdf8',
        secondaryColor: '#bae6fd',
        intensity: 1.2,
        sourceLayer: {
          id: 'src',
          name: 'Pixel Pet',
          visible: true,
          opacity: 1,
          blendMode: 'source-over',
          dataUrl: c.toDataURL('image/png'),
        },
      });
      return bob.map((layer) => ({
        id: makeStudioId('frame'),
        durationMultiplier: 1,
        layers: [{ ...layer, name: 'Pixel Slime' }],
      }));
    },
  },
  {
    id: 'tpl-prism-frame',
    title: 'Prismatic Corner Frame',
    presetId: 'profile-frame',
    description: 'Illuminated border frame with shifting prism corners.',
    fps: 10,
    build: async () => {
      const w = 300;
      const h = 400;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeRect(10, 10, w - 20, h - 20);
      drawStampShape(ctx, 18, 18, 24, 'sparkle', '#ffffff', 0, 8);
      drawStampShape(ctx, w - 18, 18, 24, 'sparkle', '#ffffff', 0, 8);
      drawStampShape(ctx, 18, h - 18, 24, 'sparkle', '#ffffff', 0, 8);
      drawStampShape(ctx, w - 18, h - 18, 24, 'sparkle', '#ffffff', 0, 8);
      ctx.restore();

      const cycled = await generateProceduralFxFrames({
        fx: 'hue-rainbow',
        frameCount: 10,
        width: w,
        height: h,
        primaryColor: '#38bdf8',
        secondaryColor: '#ec4899',
        intensity: 1,
        sourceLayer: {
          id: 'src',
          name: 'Prism Frame',
          visible: true,
          opacity: 1,
          blendMode: 'source-over',
          dataUrl: c.toDataURL('image/png'),
        },
      });
      return cycled.map((layer) => ({
        id: makeStudioId('frame'),
        durationMultiplier: 1,
        layers: [{ ...layer, name: 'Prism Border' }],
      }));
    },
  },
];

const LOCAL_PROJECTS_PREFIX = 'talky_art_studio_projects_v1_';

function readLocalProjects(userId: string): StudioProjectRecord[] {
  try {
    const raw = localStorage.getItem(`${LOCAL_PROJECTS_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StudioProjectRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalProjects(userId: string, projects: StudioProjectRecord[]): void {
  try {
    localStorage.setItem(
      `${LOCAL_PROJECTS_PREFIX}${userId}`,
      JSON.stringify(projects.slice(0, 12)),
    );
  } catch {
    // Ignore localStorage quota overflow
  }
}

export async function loadArtStudioProjects(
  userId: string,
): Promise<StudioProjectRecord[]> {
  const local = readLocalProjects(userId);
  try {
    const snap = await dbGet(dbRef(`artStudioProjects/${userId}`));
    if (!snap.exists()) return local;
    const rawMap = snap.val() as Record<string, StudioProjectRecord>;
    const list = Object.values(rawMap || {})
      .filter((p): p is StudioProjectRecord => Boolean(p && p.id && Array.isArray(p.frames)))
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (list.length > 0) {
      writeLocalProjects(userId, list);
      return list;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveArtStudioProject(
  userId: string,
  project: StudioProjectRecord,
): Promise<{ ok: boolean; error?: string }> {
  const clean: StudioProjectRecord = {
    ...project,
    title: project.title.trim().slice(0, 60) || 'Untitled Creation',
    updatedAt: Date.now(),
  };

  const prev = readLocalProjects(userId).filter((p) => p.id !== clean.id);
  writeLocalProjects(userId, [clean, ...prev]);

  try {
    await dbSet(dbRef(`artStudioProjects/${userId}/${clean.id}`), clean);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Saved locally, cloud sync failed.',
    };
  }
}

export async function deleteArtStudioProject(
  userId: string,
  projectId: string,
): Promise<void> {
  const next = readLocalProjects(userId).filter((p) => p.id !== projectId);
  writeLocalProjects(userId, next);
  try {
    await dbRemove(dbRef(`artStudioProjects/${userId}/${projectId}`));
  } catch {
    // Ignore remote error
  }
}
