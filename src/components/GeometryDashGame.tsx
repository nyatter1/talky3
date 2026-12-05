import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Pause, Play, RotateCcw, Trophy } from 'lucide-react';
import type { RecordMinigameRunResult } from '../lib/minigames';

type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'LEVEL_COMPLETE';

interface AtlasFrameEntry {
  filename: string;
  rotated: boolean;
  trimmed: boolean;
  sourceSize: { w: number; h: number };
  spriteSourceSize: { x: number; y: number; w: number; h: number };
  frame: { x: number; y: number; w: number; h: number };
}

interface RawLevelObject {
  id: number;
  x: number;
  y: number;
  rot?: number;
  flipX?: boolean;
  flipY?: boolean;
  r?: number;
  g?: number;
  b?: number;
  dur?: number;
  tintGround?: boolean;
  coinId?: number;
}

interface LevelData {
  name: string;
  artist: string;
  bpm: number;
  bgColor: RGB;
  groundColor: RGB;
  objects: RawLevelObject[];
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface ColorAction {
  from: RGB;
  to: RGB;
  duration: number;
  elapsed: number;
  done: boolean;
}

interface RenderSpriteItem {
  key: string;
  worldX: number;
  worldY: number;
  baseScreenY: number;
  rotRad: number;
  flipX: boolean;
  flipY: boolean;
  scale: number;
  layer: 'additive' | 'normal' | 'top';
  order: number;
  tintRgb?: RGB;
  alpha?: number;
  audioPulse?: boolean;
  isExtra?: boolean;
  isCoin?: boolean;
  coinId?: number;
  eeWorldX: number;
  eeBaseY: number;
}

interface ColliderObject {
  uid: number;
  kind: 'solid' | 'hazard' | 'portal_fly' | 'portal_cube' | 'coin';
  x: number;
  y: number;
  w: number;
  h: number;
  portalY: number;
  coinId?: number;
  activated: boolean;
}

interface ColorTrigger {
  x: number;
  channel: number;
  color: RGB;
  duration: number;
  tintGround: boolean;
}

interface EnterEffectTrigger {
  x: number;
  effect: number;
}

interface PortalShine {
  x: number;
  y: number;
  timer: number;
  duration: number;
}

interface SquareParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gx: number;
  gy: number;
  sizeStart: number;
  sizeEnd: number;
  life: number;
  maxLife: number;
  colorStart: RGB;
  colorEnd: RGB;
  alphaStart: number;
  additive: boolean;
  screenSpace?: boolean;
}

interface ExplosionShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotVel: number;
  w: number;
  h: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  timer: number;
  fadeTime: number;
}

interface LightRay {
  angle: number;
  delay: number;
  maxW: number;
  maxH: number;
  dur: number;
  alpha: number;
  fadeDelay: number;
  fadeDur: number;
  color: RGB;
}

interface IconColorPreset {
  id: string;
  label: string;
  primary: RGB;
  secondary: RGB;
  primaryHex: string;
  secondaryHex: string;
}

interface GeometryDashGameProps {
  bestPercent: number;
  bestCoins: number;
  clears: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: { won?: boolean; coins?: number },
  ) => Promise<RecordMinigameRunResult | null>;
  onEarlyDeathRoll?: () => void;
}

const CANVAS_W = 1138;
const CANVAS_H = 640;
const PLAYER_SCREEN_X = CANVAS_W / 2 - 150; // 419
const GROUND_BASE_Y = 460;
const PHYSICS_STEP_SEC = 1 / 240;
const HORIZ_SPEED = 11.540004 * 0.9; // per 60Hz unit
const SECTION_W = 400;

const ICON_PRESETS: IconColorPreset[] = [
  {
    id: 'classic',
    label: 'Classic Lime',
    primary: { r: 0, g: 255, b: 0 },
    secondary: { r: 0, g: 255, b: 255 },
    primaryHex: '#00ff00',
    secondaryHex: '#00ffff',
  },
  {
    id: 'gold',
    label: 'Solar Gold',
    primary: { r: 255, g: 213, b: 0 },
    secondary: { r: 0, g: 229, b: 255 },
    primaryHex: '#ffd500',
    secondaryHex: '#00e5ff',
  },
  {
    id: 'crimson',
    label: 'Crimson Core',
    primary: { r: 255, g: 40, b: 78 },
    secondary: { r: 255, g: 255, b: 255 },
    primaryHex: '#ff284e',
    secondaryHex: '#ffffff',
  },
  {
    id: 'neon',
    label: 'Hyper Violet',
    primary: { r: 185, g: 75, b: 255 },
    secondary: { r: 120, g: 255, b: 0 },
    primaryHex: '#b94bff',
    secondaryHex: '#78ff00',
  },
  {
    id: 'frost',
    label: 'Glacier',
    primary: { r: 72, g: 220, b: 255 },
    secondary: { r: 40, g: 92, b: 255 },
    primaryHex: '#48dcff',
    secondaryHex: '#285cff',
  },
];

const EXTRA_SPRITE_URLS: Record<string, string> = {
  secretCoin_01_001: '/games/geometrydash/sprites/secretCoin_01_001.png',
  secretCoin_01_002: '/games/geometrydash/sprites/secretCoin_01_002.png',
  secretCoin_01_003: '/games/geometrydash/sprites/secretCoin_01_003.png',
  secretCoin_01_004: '/games/geometrydash/sprites/secretCoin_01_004.png',
  secretCoin_b_01_001: '/games/geometrydash/sprites/secretCoin_b_01_001.png',
  square_b_01_001: '/games/geometrydash/sprites/square_b_01_001.png',
  square_b_01_glow_001: '/games/geometrydash/sprites/square_b_01_glow_001.png',
  square_b_04_001: '/games/geometrydash/sprites/square_b_04_001.png',
  square_b_04_glow_001: '/games/geometrydash/sprites/square_b_04_glow_001.png',
  d_ball_05_001: '/games/geometrydash/sprites/d_ball_05_001.png',
};

const AUDIO_URLS = {
  music: '/games/geometrydash/audio/StereoMadness.mp3',
  explode: '/games/geometrydash/audio/explode_11.ogg',
  play: '/games/geometrydash/audio/playSound_01.ogg',
  endStart: '/games/geometrydash/audio/endStart_02.ogg',
  coin: '/games/geometrydash/audio/highscoreGet02.ogg',
  quit: '/games/geometrydash/audio/quitSound_01.ogg',
};

const COMPLETE_TAUNTS = [
  'Awesome!',
  'Good Job!',
  'Well Done!',
  'Impressive!',
  'Amazing!',
  'Incredible!',
  'Skillful!',
  'Brilliant!',
  'Warp Speed!',
  'Reflex Master!',
];

interface ObjDef {
  kind: 'solid' | 'hazard' | 'deco' | 'portal_fly' | 'portal_cube';
  frame: string;
  gridW: number;
  gridH: number;
  spriteW?: number;
  spriteH?: number;
  hbX?: number;
  hbY?: number;
  black?: boolean;
  randomFrames?: string[];
  blend?: 'additive';
  tint?: RGB;
  children?: Array<{
    frame: string;
    localDx?: number;
    localDy?: number;
    tint?: RGB;
    blend?: 'additive';
    audioPulse?: boolean;
    behind?: boolean;
  }>;
  portalParticleColor?: RGB;
  isExtra?: boolean;
  glowFrame?: string;
}

const NEON_GREEN: RGB = { r: 0, g: 255, b: 0 };
const BLACK_RGB: RGB = { r: 0, g: 0, b: 0 };

const OBJECT_DEFS: Record<number, ObjDef> = {
  1: { kind: 'solid', frame: 'square_01_001.png', gridW: 1, gridH: 1 },
  2: { kind: 'solid', frame: 'square_02_001.png', gridW: 1, gridH: 1 },
  3: { kind: 'solid', frame: 'square_03_001.png', gridW: 1, gridH: 1 },
  4: { kind: 'solid', frame: 'square_04_001.png', gridW: 1, gridH: 1 },
  5: { kind: 'deco', frame: 'square_05_001.png', gridW: 0, gridH: 0 },
  6: { kind: 'solid', frame: 'square_06_001.png', gridW: 1, gridH: 1 },
  7: { kind: 'solid', frame: 'square_07_001.png', gridW: 1, gridH: 1 },
  40: {
    kind: 'solid',
    frame: 'plank_01_001.png',
    gridW: 1,
    gridH: 0.5,
    children: [{ frame: 'plank_01_color_001.png', tint: BLACK_RGB, behind: false }],
  },
  62: {
    kind: 'solid',
    frame: 'square_b_01_001',
    glowFrame: 'square_b_01_glow_001',
    gridW: 1,
    gridH: 0.5,
    isExtra: true,
  },
  65: {
    kind: 'solid',
    frame: 'square_b_04_001',
    glowFrame: 'square_b_04_glow_001',
    gridW: 1,
    gridH: 0.5,
    isExtra: true,
  },
  8: {
    kind: 'hazard',
    frame: 'spike_01_001.png',
    gridW: 1,
    gridH: 1,
    spriteW: 30,
    spriteH: 30,
    hbX: 0.2,
    hbY: 0.4,
  },
  39: {
    kind: 'hazard',
    frame: 'spike_02_001.png',
    gridW: 1,
    gridH: 1,
    spriteW: 30,
    spriteH: 14,
    hbX: 0.2,
    hbY: 0.4,
  },
  103: {
    kind: 'hazard',
    frame: 'spike_03_001.png',
    gridW: 0.5,
    gridH: 0.5,
    spriteW: 20,
    spriteH: 19,
    hbX: 0.2,
    hbY: 0.4,
  },
  9: {
    kind: 'hazard',
    frame: 'pit_01_001.png',
    randomFrames: ['pit_01_001.png', 'pit_02_001.png', 'pit_03_001.png'],
    gridW: 0,
    gridH: 0,
    spriteW: 30,
    spriteH: 27,
    hbX: 0.3,
    hbY: 0.4,
    black: true,
  },
  12: {
    kind: 'portal_cube',
    frame: 'portal_03_front_001.png',
    gridW: 1,
    gridH: 3,
    portalParticleColor: { r: 77, g: 255, b: 0 },
  },
  13: {
    kind: 'portal_fly',
    frame: 'portal_04_front_001.png',
    gridW: 1,
    gridH: 3,
    portalParticleColor: { r: 255, g: 0, b: 255 },
  },
  15: {
    kind: 'deco',
    frame: 'rod_01_001.png',
    gridW: 0,
    gridH: 0,
    children: [
      {
        frame: 'rod_ball_01_001.png',
        localDy: -62,
        blend: 'additive',
        tint: NEON_GREEN,
        audioPulse: true,
      },
    ],
  },
  16: {
    kind: 'deco',
    frame: 'rod_02_001.png',
    gridW: 0,
    gridH: 0,
    children: [
      {
        frame: 'rod_ball_01_001.png',
        localDy: -46.5,
        blend: 'additive',
        tint: NEON_GREEN,
        audioPulse: true,
      },
    ],
  },
  17: {
    kind: 'deco',
    frame: 'rod_03_001.png',
    gridW: 0,
    gridH: 0,
    children: [
      {
        frame: 'rod_ball_01_001.png',
        localDy: -32.5,
        blend: 'additive',
        tint: NEON_GREEN,
        audioPulse: true,
      },
    ],
  },
  18: {
    kind: 'deco',
    frame: 'd_spikes_01_001.png',
    gridW: 0,
    gridH: 0,
    blend: 'additive',
    tint: NEON_GREEN,
  },
  19: {
    kind: 'deco',
    frame: 'd_spikes_02_001.png',
    gridW: 0,
    gridH: 0,
    blend: 'additive',
    tint: NEON_GREEN,
  },
  20: {
    kind: 'deco',
    frame: 'd_spikes_03_001.png',
    gridW: 0,
    gridH: 0,
    blend: 'additive',
    tint: NEON_GREEN,
  },
  21: {
    kind: 'deco',
    frame: 'd_spikes_04_001.png',
    gridW: 0,
    gridH: 0,
    blend: 'additive',
    tint: NEON_GREEN,
  },
  41: {
    kind: 'deco',
    frame: 'chain_01_001.png',
    gridW: 0,
    gridH: 0,
    blend: 'additive',
    tint: NEON_GREEN,
  },
  54: {
    kind: 'deco',
    frame: 'd_ball_05_001',
    gridW: 0,
    gridH: 0,
    isExtra: true,
  },
};

function makeRunId(): string {
  return `gd_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function slerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function lerpRgb(from: RGB, to: RGB, t: number): RGB {
  return {
    r: Math.round(from.r + (to.r - from.r) * t),
    g: Math.round(from.g + (to.g - from.g) * t),
    b: Math.round(from.b + (to.b - from.b) * t),
  };
}

function rgbStr(c: RGB, alpha = 1): string {
  return alpha >= 1
    ? `rgb(${c.r},${c.g},${c.b})`
    : `rgba(${c.r},${c.g},${c.b},${alpha})`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function createTintedCanvas(
  drawSource: (ctx: CanvasRenderingContext2D) => void,
  w: number,
  h: number,
  rgb: RGB,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  drawSource(ctx);
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = rgbStr(rgb);
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  drawSource(ctx);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

export function GeometryDashGame({
  bestPercent,
  bestCoins,
  clears,
  muted,
  onRunComplete,
  onEarlyDeathRoll,
}: GeometryDashGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [assetsReady, setAssetsReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string>('classic');
  const [showHitboxes, setShowHitboxes] = useState(false);
  const [hudPercent, setHudPercent] = useState(0);
  const [hudAttempts, setHudAttempts] = useState(1);
  const [hudCoins, setHudCoins] = useState<boolean[]>([false, false, false]);
  const [localBestPercent, setLocalBestPercent] = useState(bestPercent);
  const [localBestCoins, setLocalBestCoins] = useState(bestCoins);
  const [completeSummary, setCompleteSummary] = useState<{
    attempts: number;
    jumps: number;
    timeSec: number;
    coins: number;
    taunt: string;
    result: RecordMinigameRunResult | null;
  } | null>(null);

  useEffect(() => {
    setLocalBestPercent((prev) => Math.max(prev, bestPercent));
  }, [bestPercent]);
  useEffect(() => {
    setLocalBestCoins((prev) => Math.max(prev, bestCoins));
  }, [bestCoins]);

  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const mutedRef = useRef(muted);
  const presetRef = useRef<IconColorPreset>(ICON_PRESETS[0]);
  const showHitboxesRef = useRef(showHitboxes);
  const onRunCompleteRef = useRef(onRunComplete);
  const onEarlyDeathRollRef = useRef(onEarlyDeathRoll);
  const localBestRef = useRef(localBestPercent);

  mutedRef.current = muted;
  presetRef.current =
    ICON_PRESETS.find((p) => p.id === presetId) ?? ICON_PRESETS[0];
  showHitboxesRef.current = showHitboxes;
  onRunCompleteRef.current = onRunComplete;
  onEarlyDeathRollRef.current = onEarlyDeathRoll;
  localBestRef.current = localBestPercent;

  // Audio refs
  const musicElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const freqDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const sfxBuffersRef = useRef<Record<string, AudioBuffer>>({});

  // Asset refs
  const atlasImgRef = useRef<HTMLImageElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const framesRef = useRef<Record<string, AtlasFrameEntry>>({});
  const extrasRef = useRef<Record<string, HTMLImageElement>>({});
  const levelDataRef = useRef<LevelData | null>(null);
  const tintCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const simRef = useRef({
    // Camera & progression
    menuCamX: 0,
    cameraX: -PLAYER_SCREEN_X,
    cameraY: 0,
    playerWorldX: 0,
    endXPos: 53448,
    endPortalGameY: 240,
    slideIn: false,
    slideGroundX: -PLAYER_SCREEN_X,
    firstPlay: true,
    attempts: 1,
    totalJumps: 0,
    playTime: 0,
    deltaBuffer: 0,

    // Player physics
    y: 30,
    lastY: 30,
    yVelocity: 0,
    onGround: true,
    onCeiling: false,
    canJump: true,
    isJumping: false,
    isFlying: false,
    gravityFlipped: false,
    isDead: false,
    upKeyDown: false,
    upKeyPressed: false,
    wasBoosted: false,
    collideTop: 0,
    collideBottom: 0,
    rotation: 0,
    shipRot: 0,
    rotActive: false,
    rotTime: 0,
    rotDur: 0.43333333333333335,
    rotStart: 0,
    rotTotal: 0,
    lastLandObj: null as ColliderObject | null,
    lastXOffset: 0,

    // Death & New Best
    deathTimer: 0,
    deathSoundPlayed: false,
    hadNewBest: false,
    newBestPopupTimer: 0,
    newBestPopupPct: 0,
    explosionShards: [] as ExplosionShard[],
    explosionGroundSY: GROUND_BASE_Y,

    // Ship Ground & Ceiling transition
    flyFloorY: 0,
    flyCeilingY: 600,
    flyGroundActive: false,
    flyCameraTarget: null as number | null,
    groundTargetVal: 0,
    groundAnimFrom: 0,
    groundAnimTo: 0,
    groundAnimTime: 0,
    groundAnimDur: 0.5,
    groundAnimating: false,
    groundStartSY: GROUND_BASE_Y,
    ceilingStartSY: 0,

    // World & triggers
    sections: [] as RenderSpriteItem[][],
    collSections: [] as ColliderObject[][],
    allColliders: [] as ColliderObject[],
    colorTriggers: [] as ColorTrigger[],
    colorTriggerIdx: 0,
    enterTriggers: [] as EnterEffectTrigger[],
    enterTriggerIdx: 0,
    activeEnterEffect: 0,
    activeExitEffect: 0,

    // Colors
    baseBg: { r: 40, g: 62, b: 255 } as RGB,
    baseGround: { r: 0, g: 19, b: 200 } as RGB,
    bgColor: { r: 40, g: 62, b: 255 } as RGB,
    groundColor: { r: 0, g: 19, b: 200 } as RGB,
    colorActions: {} as Record<number, ColorAction>,

    // Coins & effects
    coinsCollected: [false, false, false],
    portalsShines: [] as PortalShine[],
    particles: [] as SquareParticle[],
    cubeTrail: [] as { x: number; y: number; life: number }[],
    shipStreak: [] as { x: number; y: number; state: number }[],
    bgGlitter: [] as { x: number; y: number; vx: number; vy: number; life: number; maxLife: number; size: number }[],
    audioMeter: 0.65,
    particleAccum: 0,
    flyAccum: 0,
    portalParticleAccum: 0,

    // End sequence
    levelWon: false,
    endAnimating: false,
    endAnimT: 0,
    endStartX: 0,
    endStartY: 30,
    endCamTweenT: 0,
    endCamFromX: 0,
    endCamToX: 0,
    endCamFromY: 0,
    endCamToY: 0,
    endPhase: 'none' as 'none' | 'suck' | 'burst' | 'text' | 'done',
    endPhaseTimer: 0,
    lightRays: [] as LightRay[],

    // Run accounting
    runId: makeRunId(),
    runSubmitted: false,
    lastPercentReported: -1,
  });

  // Sync mute state on music element
  useEffect(() => {
    const music = musicElRef.current;
    if (music) {
      music.muted = muted;
      music.volume = muted ? 0 : 0.7;
    }
  }, [muted]);

  // Helper to get quantized tinted sprite
  const getTintedAtlas = useCallback(
    (frameName: string, rgb: RGB, step = 4): HTMLCanvasElement | null => {
      const img = atlasImgRef.current;
      const entry = framesRef.current[frameName];
      if (!img || !entry) return null;
      const qr = Math.round(rgb.r / step) * step;
      const qg = Math.round(rgb.g / step) * step;
      const qb = Math.round(rgb.b / step) * step;
      const cacheKey = `a:${frameName}:${qr},${qg},${qb}`;
      const existing = tintCacheRef.current.get(cacheKey);
      if (existing) return existing;
      if (tintCacheRef.current.size > 260) {
        tintCacheRef.current.clear();
      }
      const { x, y, w, h } = entry.frame;
      const c = createTintedCanvas(
        (ctx) => ctx.drawImage(img, x, y, w, h, 0, 0, w, h),
        w,
        h,
        { r: qr, g: qg, b: qb },
      );
      tintCacheRef.current.set(cacheKey, c);
      return c;
    },
    [],
  );

  const getTintedBg = useCallback((rgb: RGB): HTMLCanvasElement | null => {
    const bg = bgImgRef.current;
    if (!bg) return null;
    const step = 6;
    const qr = Math.min(255, Math.round(rgb.r / step) * step);
    const qg = Math.min(255, Math.round(rgb.g / step) * step);
    const qb = Math.min(255, Math.round(rgb.b / step) * step);
    const cacheKey = `bg:${qr},${qg},${qb}`;
    const existing = tintCacheRef.current.get(cacheKey);
    if (existing) return existing;
    if (tintCacheRef.current.size > 260) {
      tintCacheRef.current.clear();
    }
    // 512x512 offscreen tint preserves crispness and stays blazingly fast
    const size = 512;
    const c = createTintedCanvas(
      (ctx) => ctx.drawImage(bg, 0, 0, bg.width, bg.height, 0, 0, size, size),
      size,
      size,
      { r: qr, g: qg, b: qb },
    );
    tintCacheRef.current.set(cacheKey, c);
    return c;
  }, []);

  const ensureAudioCtx = useCallback((): AudioContext | null => {
    if (typeof window === 'undefined') return null;
    if (!audioCtxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      audioCtxRef.current = ctx;

      // Hook up music analyser once
      const music = musicElRef.current;
      if (music && !analyserRef.current) {
        try {
          const src = ctx.createMediaElementSource(music);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.6;
          src.connect(analyser);
          analyser.connect(ctx.destination);
          analyserRef.current = analyser;
          freqDataRef.current = new Uint8Array(analyser.frequencyBinCount);
        } catch {
          // Fallback if element source unavailable
        }
      }

      // Decode SFX buffers asynchronously
      for (const [k, url] of Object.entries(AUDIO_URLS)) {
        if (k === 'music') continue;
        void fetch(url)
          .then((r) => r.arrayBuffer())
          .then((buf) => ctx.decodeAudioData(buf))
          .then((decoded) => {
            sfxBuffersRef.current[k] = decoded;
          })
          .catch(() => {});
      }
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playSfx = useCallback(
    (name: 'explode' | 'play' | 'endStart' | 'coin' | 'quit', vol = 0.7) => {
      if (mutedRef.current) return;
      const ctx = ensureAudioCtx();
      const buf = sfxBuffersRef.current[name];
      if (ctx && buf) {
        try {
          const src = ctx.createBufferSource();
          const gain = ctx.createGain();
          gain.gain.value = vol;
          src.buffer = buf;
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(0);
          return;
        } catch {
          // fallback below
        }
      }
      try {
        const a = new Audio(AUDIO_URLS[name]);
        a.volume = vol;
        void a.play().catch(() => {});
      } catch {
        // ignore
      }
    },
    [ensureAudioCtx],
  );

  const startMusic = useCallback(() => {
    const music = musicElRef.current;
    if (!music) return;
    ensureAudioCtx();
    music.currentTime = 0;
    music.muted = mutedRef.current;
    music.volume = mutedRef.current ? 0 : 0.7;
    void music.play().catch(() => {});
  }, [ensureAudioCtx]);

  const stopMusic = useCallback(() => {
    const music = musicElRef.current;
    if (!music) return;
    music.pause();
    music.currentTime = 0;
  }, []);

  const pauseMusic = useCallback(() => {
    const music = musicElRef.current;
    if (music && !music.paused) music.pause();
  }, []);

  const resumeMusic = useCallback(() => {
    const music = musicElRef.current;
    if (!music) return;
    ensureAudioCtx();
    music.muted = mutedRef.current;
    music.volume = mutedRef.current ? 0 : 0.7;
    if (music.paused && !simRef.current.isDead && !simRef.current.levelWon) {
      void music.play().catch(() => {});
    }
  }, [ensureAudioCtx]);

  // Build spatial sections & triggers from stereo_madness.json
  const buildLevel = useCallback((lvl: LevelData) => {
    const s = simRef.current;
    const sections: RenderSpriteItem[][] = [];
    const collSections: ColliderObject[][] = [];
    const allColliders: ColliderObject[] = [];
    const colorTriggers: ColorTrigger[] = [];
    const enterTriggers: EnterEffectTrigger[] = [];

    let maxObjX = 0;
    let uidCounter = 1;

    const addRenderItem = (item: RenderSpriteItem) => {
      const sec = Math.max(0, Math.floor(item.eeWorldX / SECTION_W));
      if (!sections[sec]) sections[sec] = [];
      sections[sec].push(item);
    };

    const addCollider = (col: ColliderObject) => {
      allColliders.push(col);
      const sec = Math.max(0, Math.floor(col.x / SECTION_W));
      if (!collSections[sec]) collSections[sec] = [];
      collSections[sec].push(col);
    };

    for (let idx = 0; idx < lvl.objects.length; idx++) {
      const raw = lvl.objects[idx];
      const worldX = raw.x * 2;
      const worldY = raw.y * 2;

      if (raw.id === 29 || raw.id === 30) {
        colorTriggers.push({
          x: worldX,
          channel: raw.id === 29 ? 1000 : 1001,
          color: {
            r: raw.r ?? 0,
            g: raw.g ?? 102,
            b: raw.b ?? 255,
          },
          duration: Math.max(0, raw.dur ?? 0),
          tintGround: Boolean(raw.tintGround),
        });
        continue;
      }

      if (raw.id === 22 || raw.id === 23 || raw.id === 27) {
        const eff = raw.id === 22 ? 0 : raw.id === 23 ? 1 : 5;
        enterTriggers.push({ x: worldX, effect: eff });
        continue;
      }

      if (worldX > maxObjX) maxObjX = worldX;

      if (raw.id === 142) {
        const coinId = raw.coinId ?? 1;
        addRenderItem({
          key: 'secretCoin_01_001',
          worldX,
          worldY,
          baseScreenY: GROUND_BASE_Y - worldY,
          rotRad: 0,
          flipX: false,
          flipY: false,
          scale: 1.5,
          layer: 'top',
          order: 100 + idx * 0.0001,
          isExtra: true,
          isCoin: true,
          coinId,
          eeWorldX: worldX,
          eeBaseY: GROUND_BASE_Y - worldY,
        });
        addCollider({
          uid: uidCounter++,
          kind: 'coin',
          x: worldX,
          y: worldY,
          w: 64,
          h: 64,
          portalY: worldY,
          coinId,
          activated: false,
        });
        continue;
      }

      const def = OBJECT_DEFS[raw.id];
      if (!def) continue;

      const baseSY = GROUND_BASE_Y - worldY;
      const rotRad = ((raw.rot ?? 0) * Math.PI) / 180;
      const flipX = Boolean(raw.flipX);
      const flipY = Boolean(raw.flipY);

      let frame = def.frame;
      if (def.randomFrames) {
        frame = def.randomFrames[idx % def.randomFrames.length];
      }

      // Portal back layer
      const isPortal = def.kind === 'portal_fly' || def.kind === 'portal_cube';
      if (isPortal && frame.includes('_front_')) {
        addRenderItem({
          key: frame.replace('_front_', '_back_'),
          worldX,
          worldY,
          baseScreenY: baseSY,
          rotRad,
          flipX,
          flipY,
          scale: 1,
          layer: 'normal',
          order: 5 + idx * 0.0001,
          eeWorldX: worldX,
          eeBaseY: baseSY,
        });
      }

      // Optional extra glow
      if (def.glowFrame) {
        addRenderItem({
          key: def.glowFrame,
          worldX,
          worldY,
          baseScreenY: baseSY,
          rotRad,
          flipX,
          flipY,
          scale: 2,
          layer: 'additive',
          order: 8 + idx * 0.0001,
          isExtra: true,
          tintRgb: { r: 255, g: 255, b: 255 },
          alpha: 0.55,
          eeWorldX: worldX,
          eeBaseY: baseSY,
        });
      }

      // Main sprite
      addRenderItem({
        key: frame,
        worldX,
        worldY,
        baseScreenY: baseSY,
        rotRad,
        flipX,
        flipY,
        scale: def.isExtra ? 2 : 1,
        layer: def.blend === 'additive' ? 'additive' : isPortal ? 'top' : 'normal',
        order: (isPortal ? 40 : raw.id === 5 ? 10 : 20) + idx * 0.0001,
        tintRgb: def.black ? BLACK_RGB : def.tint,
        isExtra: def.isExtra,
        eeWorldX: worldX,
        eeBaseY: baseSY,
      });

      // Children (plank inner fill, rod balls)
      if (def.children) {
        for (const child of def.children) {
          let ldx = child.localDx ?? 0;
          let ldy = child.localDy ?? 0;
          if (flipX) ldx = -ldx;
          if (flipY) ldy = -ldy;
          const dx = ldx * Math.cos(rotRad) - ldy * Math.sin(rotRad);
          const dy = ldx * Math.sin(rotRad) + ldy * Math.cos(rotRad);
          const cwX = worldX + dx;
          const cbSY = baseSY + dy;
          addRenderItem({
            key: child.frame,
            worldX: cwX,
            worldY: GROUND_BASE_Y - cbSY,
            baseScreenY: cbSY,
            rotRad,
            flipX,
            flipY,
            scale: 1,
            layer: child.blend === 'additive' ? 'additive' : 'normal',
            order: (child.behind ? 6 : 21) + idx * 0.0001,
            tintRgb: child.tint,
            audioPulse: child.audioPulse,
            eeWorldX: cwX,
            eeBaseY: cbSY,
          });
        }
      }

      // Colliders
      if (def.kind === 'solid' && def.gridW > 0 && def.gridH > 0) {
        addCollider({
          uid: uidCounter++,
          kind: 'solid',
          x: worldX,
          y: worldY,
          w: def.gridW * 60,
          h: def.gridH * 60,
          portalY: worldY,
          activated: false,
        });
      } else if (def.kind === 'hazard') {
        const hw =
          def.spriteW && def.hbX ? def.spriteW * def.hbX * 2 : 12 * def.gridW;
        const hh =
          def.spriteH && def.hbY ? def.spriteH * def.hbY * 2 : 24 * def.gridH;
        if (hw > 0 && hh > 0) {
          addCollider({
            uid: uidCounter++,
            kind: 'hazard',
            x: worldX,
            y: worldY,
            w: hw,
            h: hh,
            portalY: worldY,
            activated: false,
          });
        }
      } else if (def.kind === 'portal_fly' || def.kind === 'portal_cube') {
        addCollider({
          uid: uidCounter++,
          kind: def.kind,
          x: worldX,
          y: worldY,
          w: 90,
          h: def.gridH * 60,
          portalY: worldY,
          activated: false,
        });
      }
    }

    // Sort items within each section by render order
    for (const sec of sections) {
      if (sec) sec.sort((a, b) => a.order - b.order);
    }

    colorTriggers.sort((a, b) => a.x - b.x);
    enterTriggers.sort((a, b) => a.x - b.x);

    s.sections = sections;
    s.collSections = collSections;
    s.allColliders = allColliders;
    s.colorTriggers = colorTriggers;
    s.enterTriggers = enterTriggers;
    s.endXPos = maxObjX + 680;
    s.baseBg = { ...lvl.bgColor };
    s.baseGround = { ...lvl.groundColor };
    s.bgColor = { ...lvl.bgColor };
    s.groundColor = { ...lvl.groundColor };
  }, []);

  const resetRunState = useCallback((isRestart: boolean) => {
    const s = simRef.current;
    s.cameraX = -PLAYER_SCREEN_X;
    s.cameraY = 0;
    s.playerWorldX = isRestart ? 0 : -PLAYER_SCREEN_X - 80;
    s.slideIn = !isRestart;
    s.slideGroundX = -PLAYER_SCREEN_X;
    s.deltaBuffer = 0;

    s.y = 30;
    s.lastY = 30;
    s.yVelocity = 0;
    s.onGround = true;
    s.onCeiling = false;
    s.canJump = true;
    s.isJumping = false;
    s.isFlying = false;
    s.gravityFlipped = false;
    s.isDead = false;
    s.upKeyPressed = false;
    s.wasBoosted = false;
    s.collideTop = 0;
    s.collideBottom = 0;
    s.rotation = 0;
    s.shipRot = 0;
    s.rotActive = false;
    s.rotTime = 0;
    s.lastLandObj = null;
    s.lastXOffset = 0;

    s.deathTimer = 0;
    s.deathSoundPlayed = false;
    s.hadNewBest = false;
    s.newBestPopupTimer = 0;
    s.explosionShards = [];

    s.flyFloorY = 0;
    s.flyCeilingY = 600;
    s.flyGroundActive = false;
    s.flyCameraTarget = null;
    s.groundTargetVal = 0;
    s.groundAnimating = false;

    s.colorTriggerIdx = 0;
    s.enterTriggerIdx = 0;
    s.activeEnterEffect = 0;
    s.activeExitEffect = 0;
    s.bgColor = { ...s.baseBg };
    s.groundColor = { ...s.baseGround };
    s.colorActions = {};

    for (const c of s.allColliders) c.activated = false;
    s.coinsCollected = [false, false, false];
    s.portalsShines = [];
    s.particles = [];
    s.cubeTrail = [];
    s.shipStreak = [];
    s.bgGlitter = [];

    s.levelWon = false;
    s.endAnimating = false;
    s.endAnimT = 0;
    s.endPhase = 'none';
    s.endPhaseTimer = 0;
    s.lightRays = [];

    s.runId = makeRunId();
    s.runSubmitted = false;
    s.lastPercentReported = 0;
    setHudCoins([false, false, false]);
    setHudPercent(0);
  }, []);

  const startGame = useCallback(() => {
    const s = simRef.current;
    if (!assetsReady) return;
    ensureAudioCtx();
    playSfx('play', 0.85);
    s.attempts = 1;
    s.totalJumps = 0;
    s.playTime = 0;
    s.firstPlay = true;
    setHudAttempts(1);
    setCompleteSummary(null);
    resetRunState(false);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
  }, [assetsReady, ensureAudioCtx, playSfx, resetRunState]);

  const restartRun = useCallback(() => {
    const s = simRef.current;
    if (!assetsReady) return;
    ensureAudioCtx();
    s.attempts += 1;
    setHudAttempts(s.attempts);
    setCompleteSummary(null);
    resetRunState(true);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    startMusic();
  }, [assetsReady, ensureAudioCtx, resetRunState, startMusic]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING' && !simRef.current.levelWon) {
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
      pauseMusic();
    } else if (phaseRef.current === 'PAUSED') {
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
      resumeMusic();
    }
  }, [pauseMusic, resumeMusic]);

  const returnToTitle = useCallback(() => {
    stopMusic();
    playSfx('quit', 0.7);
    const s = simRef.current;
    s.upKeyDown = false;
    s.upKeyPressed = false;
    resetRunState(false);
    phaseRef.current = 'TITLE_MENU';
    setPhase('TITLE_MENU');
  }, [playSfx, resetRunState, stopMusic]);

  // Load assets on mount
  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      try {
        const [atlasJson, levelJson, atlasImg, bgImg, ...extraPairs] =
          await Promise.all([
            fetch('/games/geometrydash/GJ_WebSheet.json').then((r) => r.json()),
            fetch('/games/geometrydash/stereo_madness.json').then((r) =>
              r.json(),
            ),
            loadImage('/games/geometrydash/GJ_WebSheet.png'),
            loadImage('/games/geometrydash/game_bg_01_001.png'),
            ...Object.entries(EXTRA_SPRITE_URLS).map(async ([k, url]) => [
              k,
              await loadImage(url),
            ] as const),
          ]);

        if (cancelled) return;

        const frameMap: Record<string, AtlasFrameEntry> = {};
        for (const tex of atlasJson.textures ?? []) {
          for (const fr of tex.frames ?? []) {
            frameMap[fr.filename] = fr;
          }
        }
        framesRef.current = frameMap;
        atlasImgRef.current = atlasImg;
        bgImgRef.current = bgImg;

        const extMap: Record<string, HTMLImageElement> = {};
        for (const [k, img] of extraPairs) {
          extMap[k] = img;
        }
        extrasRef.current = extMap;

        levelDataRef.current = levelJson as LevelData;
        buildLevel(levelJson as LevelData);

        const music = new Audio(AUDIO_URLS.music);
        music.preload = 'auto';
        music.muted = mutedRef.current;
        music.volume = mutedRef.current ? 0 : 0.7;
        musicElRef.current = music;

        setAssetsReady(true);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Failed to load Stereo Madness assets.',
          );
        }
      }
    }
    void loadAll();
    return () => {
      cancelled = true;
      if (musicElRef.current) {
        musicElRef.current.pause();
        musicElRef.current = null;
      }
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [buildLevel]);

  // Input listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (phaseRef.current === 'TITLE_MENU') {
          if (!e.repeat) startGame();
          return;
        }
        if (phaseRef.current === 'PLAYING') {
          simRef.current.upKeyDown = true;
          if (!e.repeat) simRef.current.upKeyPressed = true;
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
      } else if (e.code === 'KeyR') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          restartRun();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        simRef.current.upKeyDown = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [restartRun, startGame, togglePause]);

  // Main high-FPS Canvas 2D Loop
  useEffect(() => {
    if (!assetsReady) return;
    let rafId = 0;
    let lastTs = performance.now();

    const drawAtlasFrame = (
      ctx: CanvasRenderingContext2D,
      frameName: string,
      x: number,
      y: number,
      rot = 0,
      flipX = false,
      flipY = false,
      scaleX = 1,
      scaleY = 1,
      tint?: RGB,
      alpha = 1,
    ) => {
      const entry = framesRef.current[frameName];
      const atlas = atlasImgRef.current;
      if (!entry || !atlas) return;
      const srcImg = tint ? getTintedAtlas(frameName, tint) ?? atlas : atlas;
      const useFullSheet = srcImg === atlas;
      const sx = useFullSheet ? entry.frame.x : 0;
      const sy = useFullSheet ? entry.frame.y : 0;
      const fw = entry.frame.w;
      const fh = entry.frame.h;

      ctx.save();
      if (alpha < 1) ctx.globalAlpha *= alpha;
      ctx.translate(x, y);
      if (rot !== 0) ctx.rotate(rot);
      ctx.scale((flipX ? -1 : 1) * scaleX, (flipY ? -1 : 1) * scaleY);
      const dx = -entry.sourceSize.w / 2 + entry.spriteSourceSize.x;
      const dy = -entry.sourceSize.h / 2 + entry.spriteSourceSize.y;
      ctx.drawImage(srcImg, sx, sy, fw, fh, dx, dy, fw, fh);
      ctx.restore();
    };

    const drawExtraFrame = (
      ctx: CanvasRenderingContext2D,
      key: string,
      x: number,
      y: number,
      rot = 0,
      flipX = false,
      flipY = false,
      scale = 2,
      alpha = 1,
    ) => {
      const img = extrasRef.current[key];
      if (!img) return;
      ctx.save();
      if (alpha < 1) ctx.globalAlpha *= alpha;
      ctx.translate(x, y);
      if (rot !== 0) ctx.rotate(rot);
      ctx.scale((flipX ? -1 : 1) * scale, (flipY ? -1 : 1) * scale);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      ctx.restore();
    };

    const drawPlayerEntity = (
      ctx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      alpha = 1,
    ) => {
      const s = simRef.current;
      const preset = presetRef.current;
      if (s.isFlying) {
        const cRot = s.shipRot;
        const sinR = Math.sin(cRot);
        const cosR = Math.cos(cRot);
        // Cube inside ship cockpit
        const cubeX = sx + 10 * sinR;
        const cubeY = sy - 10 * cosR;
        drawAtlasFrame(
          ctx,
          'player_01_2_001.png',
          cubeX,
          cubeY,
          cRot,
          false,
          false,
          0.55,
          0.55,
          preset.secondary,
          alpha,
        );
        drawAtlasFrame(
          ctx,
          'player_01_001.png',
          cubeX,
          cubeY,
          cRot,
          false,
          false,
          0.55,
          0.55,
          preset.primary,
          alpha,
        );
        // Ship hull
        const shipX = sx - 10 * sinR;
        const shipY = sy + 10 * cosR;
        drawAtlasFrame(
          ctx,
          'ship_01_2_001.png',
          shipX,
          shipY,
          cRot,
          false,
          false,
          1,
          1,
          preset.secondary,
          alpha,
        );
        drawAtlasFrame(
          ctx,
          'ship_01_001.png',
          shipX,
          shipY,
          cRot,
          false,
          false,
          1,
          1,
          preset.primary,
          alpha,
        );
      } else {
        drawAtlasFrame(
          ctx,
          'player_01_2_001.png',
          sx,
          sy,
          s.rotation,
          false,
          s.gravityFlipped,
          1,
          1,
          preset.secondary,
          alpha,
        );
        drawAtlasFrame(
          ctx,
          'player_01_001.png',
          sx,
          sy,
          s.rotation,
          false,
          s.gravityFlipped,
          1,
          1,
          preset.primary,
          alpha,
        );
      }
    };

    const killPlayer = () => {
      const s = simRef.current;
      if (s.isDead || s.levelWon) return;
      s.isDead = true;
      s.deathTimer = 0;
      s.deathSoundPlayed = false;
      s.upKeyPressed = false;
      stopMusic();
      playSfx('explode', 0.65);
      s.deathSoundPlayed = true;

      const pct = Math.min(
        99,
        Math.max(0, Math.floor((s.playerWorldX / (s.endXPos || 53448)) * 100)),
      );
      if (pct > localBestRef.current) {
        s.hadNewBest = true;
        s.newBestPopupTimer = 1.3;
        s.newBestPopupPct = pct;
        setLocalBestPercent(pct);
      }

      // Spawn shatter shards from cube icon
      const shards: ExplosionShard[] = [];
      const entry = framesRef.current['player_01_001.png'];
      const fw = entry ? entry.frame.w : 61;
      const fh = entry ? entry.frame.h : 60;
      const grid = 4;
      const cw = fw / grid;
      const ch = fh / grid;
      const sxScreen = s.playerWorldX - s.cameraX;
      const syScreen = GROUND_BASE_Y - s.y + s.cameraY;
      s.explosionGroundSY = GROUND_BASE_Y + s.cameraY;
      for (let gx = 0; gx < grid; gx++) {
        for (let gy = 0; gy < grid; gy++) {
          shards.push({
            x: sxScreen + (gx - 1.5) * cw,
            y: syScreen + (gy - 1.5) * ch,
            vx: 3.74 + (Math.random() * 2 - 1) * 7.48,
            vy: -(12 + 6 * (Math.random() * 2 - 1)),
            rot: s.rotation,
            rotVel: ((Math.random() * 2 - 1) * 2 * Math.PI) / 60,
            w: cw,
            h: ch,
            sx: gx * cw,
            sy: gy * ch,
            sw: cw,
            sh: ch,
            timer: 1.4,
            fadeTime: 0.5,
          });
        }
      }
      s.explosionShards = shards;

      // Record Stars for meaningful runs (>=4% or any coin)
      const coinsNum = s.coinsCollected.filter(Boolean).length;
      if (!s.runSubmitted && (pct >= 4 || coinsNum > 0)) {
        s.runSubmitted = true;
        void onRunCompleteRef.current(pct, s.runId, {
          won: false,
          coins: coinsNum,
        });
      } else if (!s.runSubmitted) {
        s.runSubmitted = true;
        onEarlyDeathRollRef.current?.();
      }
    };

    const hitGround = () => {
      const s = simRef.current;
      s.yVelocity = 0;
      s.onGround = true;
      s.canJump = true;
      s.isJumping = false;
      s.wasBoosted = false;
      s.rotActive = false;
    };

    const triggerColor = (ch: number, to: RGB, dur: number) => {
      const s = simRef.current;
      const curr = ch === 1000 ? s.bgColor : s.groundColor;
      if (dur <= 0) {
        if (ch === 1000) s.bgColor = { ...to };
        else s.groundColor = { ...to };
        delete s.colorActions[ch];
      } else {
        s.colorActions[ch] = {
          from: { ...curr },
          to: { ...to },
          duration: dur,
          elapsed: 0,
          done: false,
        };
      }
    };

    const enterShipMode = (portalY: number) => {
      const s = simRef.current;
      if (s.isFlying) return;
      s.isFlying = true;
      s.yVelocity *= 0.5;
      s.onGround = false;
      s.canJump = false;
      s.isJumping = false;
      s.rotActive = false;
      s.rotation = 0;
      s.shipStreak = [];
      let floorY = Math.floor((portalY - 300) / 60) * 60;
      floorY = Math.max(0, floorY);
      s.flyFloorY = floorY;
      s.flyCeilingY = floorY + 600;
      s.flyGroundActive = true;
      s.flyCameraTarget = Math.max(0, floorY + 300 - 320 + 180);
      s.groundStartSY = GROUND_BASE_Y + s.cameraY;
      s.ceilingStartSY = 0;
      s.groundAnimFrom = s.groundTargetVal;
      s.groundAnimTo = 1;
      s.groundAnimTime = 0;
      s.groundAnimDur = 0.5;
      s.groundAnimating = true;
    };

    const exitShipMode = () => {
      const s = simRef.current;
      if (!s.isFlying) return;
      s.isFlying = false;
      s.yVelocity *= 0.5;
      s.onGround = false;
      s.canJump = false;
      s.isJumping = false;
      s.rotActive = false;
      s.rotation = 0;
      s.shipRot = 0;
      s.shipStreak = [];
      s.flyCameraTarget = null;
      s.groundAnimFrom = s.groundTargetVal;
      s.groundAnimTo = 0;
      s.groundAnimTime = 0;
      s.groundAnimDur = 0.5;
      s.groundAnimating = true;
    };

    const checkSnapJump = (col: ColliderObject) => {
      const s = simRef.current;
      const prev = s.lastLandObj;
      if (prev && prev !== col && prev.kind === 'solid') {
        const patterns = [
          { dx: 240, dy: 60 },
          { dx: 300, dy: -60 },
          { dx: 180, dy: 120 },
        ];
        const flip = s.gravityFlipped ? -1 : 1;
        let matched = false;
        for (const p of patterns) {
          if (
            Math.abs(col.x - (prev.x + p.dx)) <= 2 &&
            Math.abs(col.y - (prev.y + p.dy * flip)) <= 2
          ) {
            matched = true;
            break;
          }
        }
        if (matched) {
          const targetX = col.x + s.lastXOffset;
          if (Math.abs(targetX - s.playerWorldX) <= 2) {
            s.playerWorldX = targetX;
          } else {
            s.playerWorldX += targetX > s.playerWorldX ? 2 : -2;
          }
        }
      }
      s.lastLandObj = col;
      s.lastXOffset = s.playerWorldX - col.x;
    };

    const stepPhysics = (dtMs: number) => {
      const s = simRef.current;
      const dtSec = dtMs / 1000;

      // Update audio metering
      if (analyserRef.current && freqDataRef.current && !mutedRef.current) {
        analyserRef.current.getByteFrequencyData(freqDataRef.current);
        let sum = 0;
        const bins = Math.min(12, freqDataRef.current.length);
        for (let i = 0; i < bins; i++) sum += freqDataRef.current[i];
        const norm = Math.min(1, sum / (bins * 255));
        s.audioMeter = 0.35 + norm * 0.85;
      } else {
        // Fallback 160 BPM beat pulse
        const beat = ((s.playTime * 160) / 60) % 1;
        s.audioMeter = 0.42 + Math.pow(1 - beat, 2) * 0.65;
      }

      // Slide-in intro from offscreen to x=0
      if (s.slideIn) {
        const rawStep = Math.min((dtMs / 1000) * 60, 2);
        s.playerWorldX += rawStep * HORIZ_SPEED;
        s.slideGroundX += rawStep * HORIZ_SPEED * 0.25;
        if (s.playerWorldX >= 0) {
          s.slideIn = false;
          s.deltaBuffer = 0;
          s.playerWorldX = 0;
          s.cameraX = -PLAYER_SCREEN_X;
          if (s.firstPlay) {
            s.firstPlay = false;
            startMusic();
          }
        }
        return;
      }

      // Update end portal Y tracking
      const endTarget = s.isFlying
        ? 140 + s.cameraY
        : Math.max(240, 140 + s.cameraY);
      s.endPortalGameY = endTarget;

      // Trigger End Portal sequence
      if (!s.levelWon && !s.isDead && s.playerWorldX >= s.endXPos - 600) {
        s.levelWon = true;
        s.endAnimating = true;
        s.endPhase = 'suck';
        s.endAnimT = 0;
        s.endStartX = s.playerWorldX;
        s.endStartY = s.y;
        s.endCamFromX = s.cameraX;
        s.endCamToX = s.endXPos - CANVAS_W;
        s.endCamFromY = s.cameraY;
        s.endCamToY = -140 + s.endPortalGameY;
        s.endCamTweenT = 0;
        stopMusic();
        playSfx('endStart', 0.8);
      }

      // Level Won Animation Sequence
      if (s.levelWon) {
        s.endPhaseTimer += dtSec;
        if (s.endCamTweenT < 1) {
          s.endCamTweenT = Math.min(1, s.endCamTweenT + dtSec / 1.2);
          const p = s.endCamTweenT;
          const ease =
            p < 0.5
              ? Math.pow(2 * p, 1.8) / 2
              : 1 - Math.pow(2 * (1 - p), 1.8) / 2;
          s.cameraX = s.endCamFromX + (s.endCamToX - s.endCamFromX) * ease;
          s.cameraY = s.endCamFromY + (s.endCamToY - s.endCamFromY) * ease;
        }
        if (s.endPhase === 'suck') {
          s.endAnimT = Math.min(1, s.endAnimT + dtSec);
          const t = Math.pow(s.endAnimT, 1.2);
          const p0x = s.endStartX;
          const p0y = s.endStartY;
          const p2x = s.endStartX + 80;
          const p2y = s.endPortalGameY + 300;
          const p3x = s.endXPos + 100;
          const p3y = s.endPortalGameY - 40;
          s.playerWorldX =
            (1 - t) ** 3 * p0x +
            3 * (1 - t) ** 2 * t * p0x +
            3 * (1 - t) * t ** 2 * p2x +
            t ** 3 * p3x;
          s.y =
            (1 - t) ** 3 * p0y +
            3 * (1 - t) ** 2 * t * p0y +
            3 * (1 - t) * t ** 2 * p2y +
            t ** 3 * p3y;
          s.rotation += dtSec * Math.PI * 3;
          s.shipRot = s.rotation;
          if (s.endAnimT >= 1) {
            s.endAnimating = false;
            s.endPhase = 'burst';
            s.endPhaseTimer = 0;
            // Spawn light rays & green explosion burst
            const rays: LightRay[] = [];
            for (let i = 0; i < 8; i++) {
              rays.push({
                angle: ((-135 + i * 11.25 + Math.random() * 11.25 + 180) * Math.PI) / 180,
                delay: i * 0.195 + Math.random() * 0.04,
                maxW: 60 + (Math.random() * 2 - 1) * 40,
                maxH: Math.round(Math.sqrt(CANVAS_W * CANVAS_W + 102400)) + 65,
                dur: 0.18 + (Math.random() * 2 - 1) * 0.04,
                alpha: 0.35 + Math.random() * 0.5,
                fadeDelay: 1.8,
                fadeDur: 0.4,
                color: { r: 0, g: 255, b: 0 },
              });
            }
            s.lightRays = rays;
            const exX = s.endXPos - s.cameraX;
            const exY = GROUND_BASE_Y - s.endPortalGameY + s.cameraY;
            for (let i = 0; i < 60; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spd = 120 + Math.random() * 380;
              s.particles.push({
                x: exX,
                y: exY,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                gx: 0,
                gy: 320,
                sizeStart: 12,
                sizeEnd: 2,
                life: 0,
                maxLife: 0.45 + Math.random() * 0.65,
                colorStart: { r: 0, g: 255, b: 100 },
                colorEnd: { r: 255, g: 255, b: 255 },
                alphaStart: 1,
                additive: true,
                screenSpace: true,
              });
            }
          }
        } else if (s.endPhase === 'burst' && s.endPhaseTimer >= 1.85) {
          s.endPhase = 'text';
          s.endPhaseTimer = 0;
        } else if (s.endPhase === 'text' && s.endPhaseTimer >= 1.35) {
          s.endPhase = 'done';
          const coinsCount = s.coinsCollected.filter(Boolean).length;
          setLocalBestPercent(100);
          setLocalBestCoins((prev) => Math.max(prev, coinsCount));
          const taunt =
            COMPLETE_TAUNTS[Math.floor(Math.random() * COMPLETE_TAUNTS.length)];
          phaseRef.current = 'LEVEL_COMPLETE';
          setPhase('LEVEL_COMPLETE');
          if (!s.runSubmitted) {
            s.runSubmitted = true;
            void onRunCompleteRef
              .current(100, s.runId, { won: true, coins: coinsCount })
              .then((res) => {
                setCompleteSummary({
                  attempts: s.attempts,
                  jumps: s.totalJumps,
                  timeSec: Math.floor(s.playTime),
                  coins: coinsCount,
                  taunt,
                  result: res,
                });
              });
          } else {
            setCompleteSummary({
              attempts: s.attempts,
              jumps: s.totalJumps,
              timeSec: Math.floor(s.playTime),
              coins: coinsCount,
              taunt,
              result: null,
            });
          }
        }
        return;
      }

      // Death animation timer -> auto-restart
      if (s.isDead) {
        s.deathTimer += dtMs;
        if (s.newBestPopupTimer > 0) s.newBestPopupTimer -= dtSec;
        const gStep = Math.min(60 * dtSec * 0.9, 2);
        const grav = 0.5 * gStep * 2;
        const floorLocal = s.explosionGroundSY;
        for (let i = s.explosionShards.length - 1; i >= 0; i--) {
          const sh = s.explosionShards[i];
          sh.timer -= dtSec;
          if (sh.timer <= 0) {
            s.explosionShards.splice(i, 1);
            continue;
          }
          sh.vy += grav;
          sh.vx *= 0.98 + 0.02 * (1 - gStep);
          sh.x += sh.vx * gStep;
          sh.y += sh.vy * gStep;
          const limit = floorLocal - Math.min(sh.w, sh.h) / 2;
          if (sh.y > limit && sh.vy > 0) {
            sh.y = limit;
            sh.vy *= -0.8;
            if (Math.abs(sh.vy) < 3) sh.vy = -3;
          }
          sh.rot += sh.rotVel * gStep;
        }
        const waitMs = s.hadNewBest ? 1400 : 1000;
        if (s.deathTimer > waitMs) {
          restartRun();
        }
        return;
      }

      // Active gameplay substepped at 1/240s
      s.playTime += dtSec;
      const totalSec = dtSec + s.deltaBuffer;
      let subCount = Math.round(totalSec / PHYSICS_STEP_SEC);
      subCount = Math.max(0, Math.min(240, subCount));
      const quantizedSec = subCount * PHYSICS_STEP_SEC;
      s.deltaBuffer = totalSec - quantizedSec;
      const step60 = 60 * quantizedSec;

      const subSteps = step60 > 0 ? Math.max(1, Math.min(60, Math.round(4 * step60))) : 0;
      const dtSub60 = subSteps > 0 ? step60 / subSteps : 0;
      const dtSub = dtSub60 * 0.9;
      const prevFrameY = s.y;

      for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
        s.lastY = s.y;
        const flip = s.gravityFlipped ? -1 : 1;

        if (s.isFlying) {
          const falling = s.gravityFlipped
            ? s.yVelocity > 3.832796
            : s.yVelocity < 3.832796;
          let k = 0.8;
          if (s.upKeyDown && !s.wasBoosted) k = -1;
          if (!s.upKeyDown && !falling) k = 1.2;
          const mult = s.upKeyDown && falling ? 0.5 : 0.4;
          s.yVelocity -= 1.916398 * dtSub * flip * k * mult;
          if (s.upKeyDown) s.onGround = false;
          if (!s.wasBoosted) {
            s.yVelocity = Math.max(-12.8, Math.min(16, s.yVelocity));
          }
        } else {
          // Cube jump & gravity
          if (s.upKeyDown && s.canJump) {
            s.yVelocity = 22.360064 * flip;
            s.onGround = false;
            s.canJump = false;
            s.isJumping = true;
            s.totalJumps += 1;
            s.rotActive = true;
            s.rotTime = 0;
            s.rotDur = 0.43333333333333335;
            s.rotStart = s.rotation;
            s.rotTotal = Math.PI * flip;
          } else {
            s.yVelocity -= 1.916398 * dtSub * flip;
            s.yVelocity = Math.max(-30, Math.min(30, s.yVelocity));
            const fallingPast = s.gravityFlipped
              ? s.yVelocity > 0.25
              : s.yVelocity < -0.25;
            if (fallingPast && !s.rotActive && !s.onGround) {
              s.rotActive = true;
              s.rotTime = 0;
              s.rotDur = 0.43333333333333335;
              s.rotStart = s.rotation;
              s.rotTotal = Math.PI * flip;
            }
            const leaveGround = s.gravityFlipped
              ? s.yVelocity > 4
              : s.yVelocity < -4;
            if (leaveGround) s.onGround = false;
          }
        }

        s.y += s.yVelocity * dtSub;

        // Collisions
        const px = s.playerWorldX;
        const py = s.y;
        const inset = s.isFlying ? 12 : 20;
        s.collideTop = 0;
        s.collideBottom = 0;
        s.onCeiling = false;
        let landedSolid = false;

        const secIdx = Math.max(0, Math.floor(px / SECTION_W));
        for (
          let si = Math.max(0, secIdx - 1);
          si <= Math.min(s.collSections.length - 1, secIdx + 1);
          si++
        ) {
          const list = s.collSections[si];
          if (!list) continue;
          for (let ci = 0; ci < list.length; ci++) {
            const b = list[ci];
            const bLeft = b.x - b.w / 2;
            const bRight = b.x + b.w / 2;
            const bBottom = b.y - b.h / 2;
            const bTop = b.y + b.h / 2;
            if (
              px + 30 <= bLeft ||
              px - 30 >= bRight ||
              py + 30 <= bBottom ||
              py - 30 >= bTop
            ) {
              continue;
            }

            if (b.kind === 'coin') {
              if (!b.activated && b.coinId) {
                b.activated = true;
                const cIdx = Math.max(0, Math.min(2, b.coinId - 1));
                s.coinsCollected[cIdx] = true;
                setHudCoins([...s.coinsCollected]);
                playSfx('coin', 0.75);
                for (let k = 0; k < 20; k++) {
                  const ang = Math.random() * Math.PI * 2;
                  const spd = 80 + Math.random() * 200;
                  s.particles.push({
                    x: b.x,
                    y: b.y,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd,
                    gx: 0,
                    gy: -200,
                    sizeStart: 9,
                    sizeEnd: 1,
                    life: 0,
                    maxLife: 0.45 + Math.random() * 0.35,
                    colorStart: { r: 255, g: 230, b: 80 },
                    colorEnd: { r: 255, g: 140, b: 0 },
                    alphaStart: 1,
                    additive: true,
                  });
                }
              }
              continue;
            }

            if (b.kind === 'portal_fly') {
              if (!b.activated) {
                b.activated = true;
                s.portalsShines.push({
                  x: b.x,
                  y: b.portalY,
                  timer: 0,
                  duration: 0.45,
                });
                enterShipMode(b.portalY);
              }
              continue;
            }

            if (b.kind === 'portal_cube') {
              if (!b.activated) {
                b.activated = true;
                s.portalsShines.push({
                  x: b.x,
                  y: b.portalY,
                  timer: 0,
                  duration: 0.45,
                });
                exitShipMode();
              }
              continue;
            }

            if (b.kind === 'hazard') {
              killPlayer();
              return;
            }

            // Solid block
            const currBot = py - 30 + inset;
            const prevBot = s.lastY - 30 + inset;
            const currTop = py + 30 - inset;
            const prevTop = s.lastY + 30 - inset;
            const innerHit =
              px + 9 > bLeft &&
              px - 9 < bRight &&
              py + 9 > bBottom &&
              py - 9 < bTop;
            const canLandBottom =
              (s.yVelocity <= 0 || s.onGround) &&
              (currBot >= bTop || prevBot >= bTop);
            const canLandTop =
              (s.yVelocity >= 0 || s.onGround) &&
              (currTop <= bBottom || prevTop <= bBottom);
            const safeLand = s.gravityFlipped ? canLandTop : canLandBottom;

            if (innerHit && !safeLand) {
              killPlayer();
              return;
            }

            if (px + 25 > bLeft && px - 25 < bRight) {
              if (!s.gravityFlipped && canLandBottom) {
                s.y = bTop + 30;
                hitGround();
                landedSolid = true;
                s.collideBottom = bTop;
                if (!s.isFlying) checkSnapJump(b);
                continue;
              }
              if (s.isFlying && canLandTop) {
                s.y = bBottom - 30;
                hitGround();
                s.onCeiling = true;
                s.collideTop = bBottom;
                continue;
              }
            }
          }
        }

        if (
          s.collideTop !== 0 &&
          s.collideBottom !== 0 &&
          Math.abs(s.collideTop - s.collideBottom) < 48
        ) {
          killPlayer();
          return;
        }

        const floorY = s.flyGroundActive ? s.flyFloorY : 0;
        if (!landedSolid && s.y <= floorY + 30) {
          s.y = floorY + 30;
          hitGround();
        }
        const ceilY = s.flyGroundActive ? s.flyCeilingY : null;
        if (ceilY !== null && s.y >= ceilY - 30) {
          s.y = ceilY - 30;
          hitGround();
          s.onCeiling = true;
        }

        if (s.isFlying) {
          const onFloor = s.y <= floorY + 30;
          const onCeil = ceilY !== null && s.y >= ceilY - 30;
          if (!landedSolid && !onFloor && s.collideTop === 0 && !onCeil) {
            s.onGround = false;
          }
        }

        // Advance horizontal position
        s.playerWorldX += dtSub60 * HORIZ_SPEED;

        // Rotation updates
        if (!s.isFlying) {
          if (s.onGround) {
            const closest = Math.round(s.rotation / (Math.PI / 2)) * (Math.PI / 2);
            const t = Math.min(dtSub, 0.4725 * dtSub);
            s.rotation = slerpAngle(s.rotation, closest, t);
          } else if (s.rotActive) {
            s.rotTime += PHYSICS_STEP_SEC;
            if (s.rotTime >= s.rotDur) s.rotActive = false;
            const prog = Math.min(s.rotTime / s.rotDur, 1);
            s.rotation = s.rotStart + s.rotTotal * prog;
          }
        }
      }

      // Ship smooth rotation
      if (s.isFlying && step60 > 0) {
        const dyFrame = s.y - prevFrameY;
        const targetShip = Math.atan2(-dyFrame, 10.3860036 * step60);
        s.shipRot = slerpAngle(
          s.shipRot,
          targetShip,
          Math.min(1, 0.15 * step60),
        );
      }

      // Camera X & Y tracking
      const targetCamX = s.playerWorldX - PLAYER_SCREEN_X;
      s.cameraX = targetCamX;

      let camTargetY = s.cameraY;
      if (s.flyCameraTarget !== null) {
        camTargetY = s.flyCameraTarget;
      } else {
        const refY = s.cameraY - 180 + 320;
        if (s.y > refY + 140) {
          camTargetY = s.y - 320 - 140 + 180;
        } else if (s.y < refY - 80) {
          camTargetY = s.y - 320 + 80 + 180;
        }
      }
      if (camTargetY < 0) camTargetY = 0;
      if (step60 > 0) {
        s.cameraY += (camTargetY - s.cameraY) / (10 / step60);
        if (s.cameraY < 0) s.cameraY = 0;
      }

      // Ground transition animation
      if (s.groundAnimating) {
        s.groundAnimTime += dtSec;
        const p =
          s.groundAnimDur > 0
            ? Math.min(s.groundAnimTime / s.groundAnimDur, 1)
            : 1;
        s.groundTargetVal =
          s.groundAnimFrom + (s.groundAnimTo - s.groundAnimFrom) * p;
        if (p >= 1) {
          s.groundAnimating = false;
          s.groundTargetVal = s.groundAnimTo;
          if (s.groundAnimTo === 0) s.flyGroundActive = false;
        }
      }

      // Check Color & Enter Effect triggers
      while (
        s.colorTriggerIdx < s.colorTriggers.length &&
        s.colorTriggers[s.colorTriggerIdx].x <= s.playerWorldX
      ) {
        const ct = s.colorTriggers[s.colorTriggerIdx];
        triggerColor(ct.channel, ct.color, ct.duration);
        if (ct.tintGround) {
          triggerColor(1001, ct.color, ct.duration);
        }
        s.colorTriggerIdx++;
      }

      for (const chKey of Object.keys(s.colorActions)) {
        const ch = Number(chKey);
        const act = s.colorActions[ch];
        act.elapsed += dtSec;
        const t = act.duration > 0 ? Math.min(act.elapsed / act.duration, 1) : 1;
        const nextC = t >= 1 ? { ...act.to } : lerpRgb(act.from, act.to, t);
        if (ch === 1000) s.bgColor = nextC;
        else s.groundColor = nextC;
        if (t >= 1) delete s.colorActions[ch];
      }

      while (
        s.enterTriggerIdx < s.enterTriggers.length &&
        s.enterTriggers[s.enterTriggerIdx].x <= s.playerWorldX
      ) {
        const et = s.enterTriggers[s.enterTriggerIdx];
        s.activeEnterEffect = et.effect;
        s.activeExitEffect = et.effect;
        s.enterTriggerIdx++;
      }

      // Particles & Ship trail
      if (s.isFlying) {
        s.shipStreak.push({ x: s.playerWorldX, y: s.y, state: 1 });
        if (s.shipStreak.length > 48) s.shipStreak.shift();
        for (let i = s.shipStreak.length - 1; i >= 0; i--) {
          s.shipStreak[i].state -= dtSec * 3.8;
          if (s.shipStreak[i].state <= 0) s.shipStreak.splice(i, 1);
        }

        s.flyAccum += dtSec;
        while (s.flyAccum >= 0.03) {
          s.flyAccum -= 0.03;
          const tailX = s.playerWorldX - 24 * Math.cos(s.shipRot);
          const tailY = s.y + 24 * Math.sin(s.shipRot);
          s.particles.push({
            x: tailX,
            y: tailY,
            vx: -120 - Math.random() * 80,
            vy: (Math.random() - 0.5) * 60 - (s.upKeyDown ? 80 : 0),
            gx: -200,
            gy: -220,
            sizeStart: s.upKeyDown ? 11 : 7,
            sizeEnd: 0,
            life: 0,
            maxLife: 0.25 + Math.random() * 0.2,
            colorStart: s.upKeyDown
              ? { r: 255, g: 190, b: 0 }
              : { r: 255, g: 100, b: 0 },
            colorEnd: { r: 255, g: 0, b: 0 },
            alphaStart: 0.95,
            additive: true,
          });
        }
      } else if (s.onGround) {
        s.particleAccum += dtSec;
        while (s.particleAccum >= 0.034) {
          s.particleAccum -= 0.034;
          s.particles.push({
            x: s.playerWorldX - 22,
            y: s.y - 26,
            vx: -90 - Math.random() * 70,
            vy: 30 + Math.random() * 70,
            gx: 0,
            gy: -380,
            sizeStart: 8,
            sizeEnd: 0,
            life: 0,
            maxLife: 0.2 + Math.random() * 0.18,
            colorStart: presetRef.current.primary,
            colorEnd: presetRef.current.secondary,
            alphaStart: 0.85,
            additive: true,
          });
        }
      }

      // Portal shines fade
      for (let i = s.portalsShines.length - 1; i >= 0; i--) {
        s.portalsShines[i].timer += dtSec;
        if (s.portalsShines[i].timer >= s.portalsShines[i].duration) {
          s.portalsShines.splice(i, 1);
        }
      }

      // HUD percentage sync (throttled to integer change)
      const pct = Math.min(
        100,
        Math.max(0, Math.floor((s.playerWorldX / (s.endXPos || 53448)) * 100)),
      );
      if (pct !== s.lastPercentReported) {
        s.lastPercentReported = pct;
        setHudPercent(pct);
      }
    };

    const stepParticlesOnly = (dtSec: number) => {
      const s = simRef.current;
      for (let i = s.particles.length - 1; i >= 0; i--) {
        const p = s.particles[i];
        p.life += dtSec;
        if (p.life >= p.maxLife) {
          s.particles.splice(i, 1);
          continue;
        }
        p.vx += p.gx * dtSec;
        p.vy += p.gy * dtSec;
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
      }
      // Ambient menu/ship glitter
      if (s.isFlying || phaseRef.current === 'TITLE_MENU') {
        if (s.bgGlitter.length < 28 && Math.random() < dtSec * 25) {
          s.bgGlitter.push({
            x: Math.random() * CANVAS_W,
            y: Math.random() * (GROUND_BASE_Y - 20),
            vx: -30 - Math.random() * 60,
            vy: (Math.random() - 0.5) * 20,
            life: 0,
            maxLife: 1.2 + Math.random() * 1.4,
            size: 3 + Math.random() * 4,
          });
        }
      }
      for (let i = s.bgGlitter.length - 1; i >= 0; i--) {
        const g = s.bgGlitter[i];
        g.life += dtSec;
        if (g.life >= g.maxLife) {
          s.bgGlitter.splice(i, 1);
          continue;
        }
        g.x += g.vx * dtSec;
        g.y += g.vy * dtSec;
      }
    };

    const renderScene = (ctx: CanvasRenderingContext2D) => {
      const s = simRef.current;
      const isMenu = phaseRef.current === 'TITLE_MENU';
      const camX = isMenu ? s.menuCamX : s.cameraX;
      const camY = isMenu ? 0 : s.cameraY;

      // 1. Tiled Background
      const tintedBg = getTintedBg(s.bgColor);
      if (tintedBg) {
        const tileSize = 640;
        const scrollX = ((camX * 0.14) % tileSize + tileSize) % tileSize;
        const scrollY = ((camY * 0.08) % tileSize + tileSize) % tileSize;
        for (let bx = -scrollX; bx < CANVAS_W; bx += tileSize) {
          for (let by = -scrollY; by < CANVAS_H; by += tileSize) {
            ctx.drawImage(tintedBg, bx, by, tileSize, tileSize);
          }
        }
      } else {
        ctx.fillStyle = rgbStr(s.bgColor);
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Vertical shade gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      bgGrad.addColorStop(0, 'rgba(0,0,0,0.16)');
      bgGrad.addColorStop(1, 'rgba(0,0,0,0.44)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Ambient glitter
      if (s.bgGlitter.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const g of s.bgGlitter) {
          const a = Math.sin((g.life / g.maxLife) * Math.PI) * 0.55;
          ctx.fillStyle = `rgba(255,255,255,${a})`;
          ctx.fillRect(g.x - g.size / 2, g.y - g.size / 2, g.size, g.size);
        }
        ctx.restore();
      }

      // End light rays (additive)
      if (s.lightRays.length > 0) {
        const rx = s.endXPos - camX + 60;
        const ry = GROUND_BASE_Y - s.endPortalGameY + camY;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const ray of s.lightRays) {
          const tLocal = s.endPhaseTimer - ray.delay;
          if (tLocal <= 0) continue;
          const grow = Math.min(1, tLocal / ray.dur);
          const ease = 1 - (1 - grow) * (1 - grow);
          let fade = 1;
          if (s.endPhaseTimer > ray.fadeDelay) {
            fade = Math.max(
              0,
              1 - (s.endPhaseTimer - ray.fadeDelay) / ray.fadeDur,
            );
          }
          if (fade <= 0) continue;
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(ray.angle);
          ctx.globalAlpha = ray.alpha * fade;
          ctx.fillStyle = rgbStr(ray.color);
          const w = ray.maxW * ease;
          const h = ray.maxH * ease;
          ctx.fillRect(-w / 2, 0, w, h);
          ctx.restore();
        }
        ctx.restore();
      }

      // 2. Level Objects (when not on title menu)
      if (!isMenu) {
        const minSec = Math.max(0, Math.floor((camX - 140) / SECTION_W));
        const maxSec = Math.min(
          s.sections.length - 1,
          Math.floor((camX + CANVAS_W + 140) / SECTION_W),
        );

        const drawBucket = (passLayer: 'additive' | 'normal' | 'top') => {
          if (passLayer === 'additive') {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
          }
          for (let sec = minSec; sec <= maxSec; sec++) {
            const items = s.sections[sec];
            if (!items) continue;
            for (let i = 0; i < items.length; i++) {
              const it = items[i];
              if (it.layer !== passLayer) continue;

              // Check if coin already picked up
              if (it.isCoin && it.coinId && s.coinsCollected[it.coinId - 1]) {
                continue;
              }

              // Compute Enter/Exit screen edge transitions
              const viewRight = camX + CANVAS_W;
              const mid = camX + CANVAS_W / 2;
              const isRight = it.eeWorldX > mid;
              const visT = isRight
                ? Math.max(0, Math.min(1, (viewRight - it.eeWorldX) / 140))
                : Math.max(0, Math.min(1, (it.eeWorldX - camX) / 140));
              let drawWX = it.eeWorldX;
              let drawSY = it.eeBaseY;
              let effScale = it.scale;
              let alpha = it.alpha ?? 1;

              if (visT < 1) {
                const eff = isRight ? s.activeEnterEffect : s.activeExitEffect;
                const inv = 1 - visT;
                alpha *= visT;
                if (eff === 1) drawSY += 200 * inv;
                else if (eff === 5 && !it.audioPulse) effScale *= visT;
              }

              if (it.audioPulse) {
                effScale = s.audioMeter;
                alpha *= 0.9;
              }

              const sx = drawWX - camX;
              const sy = drawSY + camY;
              if (sx < -220 || sx > CANVAS_W + 220) continue;

              if (it.isCoin) {
                const animIdx =
                  (Math.floor(s.playTime * 10) % 4) + 1;
                const coinKey = `secretCoin_01_00${animIdx}`;
                const bobY = Math.sin(s.playTime * 4) * 4;
                drawExtraFrame(
                  ctx,
                  coinKey,
                  sx,
                  sy + bobY,
                  0,
                  false,
                  false,
                  effScale,
                  alpha,
                );
              } else if (it.isExtra) {
                drawExtraFrame(
                  ctx,
                  it.key,
                  sx,
                  sy,
                  it.rotRad,
                  it.flipX,
                  it.flipY,
                  effScale,
                  alpha,
                );
              } else {
                drawAtlasFrame(
                  ctx,
                  it.key,
                  sx,
                  sy,
                  it.rotRad,
                  it.flipX,
                  it.flipY,
                  effScale,
                  effScale,
                  it.tintRgb,
                  alpha,
                );
              }
            }
          }
          if (passLayer === 'additive') {
            ctx.restore();
          }
        };

        drawBucket('additive');
        drawBucket('normal');

        // End Portal Wall + Beam
        const endScreenX = s.endXPos - camX;
        if (endScreenX > -200 && endScreenX < CANVAS_W + 300) {
          const endSY = GROUND_BASE_Y - s.endPortalGameY + camY;
          for (let j = 0; j < 16; j++) {
            drawAtlasFrame(
              ctx,
              'square_02_001.png',
              endScreenX,
              endSY + (j - 8) * 60,
              -Math.PI / 2,
            );
          }
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawAtlasFrame(
            ctx,
            'gradientBar.png',
            endScreenX - 58,
            endSY,
            0,
            false,
            false,
            1,
            15,
            NEON_GREEN,
            0.9,
          );
          ctx.restore();
        }

        // Ship streak trail
        if (s.shipStreak.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          for (let i = 0; i < s.shipStreak.length - 1; i++) {
            const p1 = s.shipStreak[i];
            const p2 = s.shipStreak[i + 1];
            const a = ((p1.state + p2.state) / 2) * 0.7;
            ctx.strokeStyle = rgbStr(presetRef.current.secondary, a);
            ctx.lineWidth = 8 * Math.max(0.2, p1.state);
            ctx.beginPath();
            ctx.moveTo(p1.x - camX, GROUND_BASE_Y - p1.y + camY);
            ctx.lineTo(p2.x - camX, GROUND_BASE_Y - p2.y + camY);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Particles
        for (const p of s.particles) {
          const t = p.life / p.maxLife;
          const size = p.sizeStart + (p.sizeEnd - p.sizeStart) * t;
          const col = lerpRgb(p.colorStart, p.colorEnd, t);
          const alpha = p.alphaStart * (1 - t);
          const px = p.screenSpace ? p.x : p.x - camX;
          const py = p.screenSpace ? p.y : GROUND_BASE_Y - p.y + camY;
          ctx.save();
          if (p.additive) ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = rgbStr(col, alpha);
          ctx.fillRect(px - size / 2, py - size / 2, size, size);
          ctx.restore();
        }

        // Portal Shines
        if (s.portalsShines.length > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const sh of s.portalsShines) {
            const t = sh.timer / sh.duration;
            const alpha = t < 0.15 ? t / 0.15 : Math.max(0, 1 - (t - 0.15) / 0.85);
            const sx = sh.x - camX;
            const sy = GROUND_BASE_Y - sh.y + camY;
            drawAtlasFrame(
              ctx,
              'portalshine_02_back_001.png',
              sx,
              sy,
              0,
              false,
              false,
              1,
              1,
              undefined,
              alpha,
            );
            drawAtlasFrame(
              ctx,
              'portalshine_02_front_001.png',
              sx,
              sy,
              0,
              false,
              false,
              1,
              1,
              undefined,
              alpha,
            );
          }
          ctx.restore();
        }

        // Player (alive or end suck-in)
        if (!s.isDead && (s.endPhase === 'none' || s.endPhase === 'suck')) {
          const pSX = s.playerWorldX - camX;
          const pSY = GROUND_BASE_Y - s.y + camY;
          const alpha =
            s.endPhase === 'suck' ? Math.max(0, 1 - s.endAnimT * s.endAnimT) : 1;
          drawPlayerEntity(ctx, pSX, pSY, alpha);
        }

        // Death explosion shards
        if (s.isDead && s.explosionShards.length > 0) {
          const cubeEntry = framesRef.current['player_01_001.png'];
          const tintedCube = getTintedAtlas(
            'player_01_001.png',
            presetRef.current.primary,
          );
          if (cubeEntry && tintedCube) {
            for (const sh of s.explosionShards) {
              const a =
                sh.timer < sh.fadeTime
                  ? Math.max(0, sh.timer / sh.fadeTime)
                  : 1;
              ctx.save();
              ctx.globalAlpha = a;
              ctx.translate(sh.x, sh.y);
              ctx.rotate(sh.rot);
              ctx.drawImage(
                tintedCube,
                sh.sx,
                sh.sy,
                sh.sw,
                sh.sh,
                -sh.w / 2,
                -sh.h / 2,
                sh.w,
                sh.h,
              );
              ctx.restore();
            }
          }
        }

        // Top layer (portal fronts, secret coins)
        drawBucket('top');

        // Attempt N label in world space
        if (s.playerWorldX < 800) {
          const attWX =
            (s.attempts > 1 ? 100 : 0) + (CANVAS_W / 2 - PLAYER_SCREEN_X);
          const attSX = attWX - camX;
          const attSY = 150 + camY;
          ctx.save();
          ctx.font = '900 38px "Outfit", "Inter", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 6;
          ctx.strokeStyle = 'rgba(0,0,0,0.85)';
          ctx.fillStyle = '#ffffff';
          const label = `Attempt ${s.attempts}`;
          ctx.strokeText(label, attSX, attSY);
          ctx.fillText(label, attSX, attSY);
          ctx.restore();
        }

        // Hitboxes debug view
        if (showHitboxesRef.current && !s.isDead) {
          ctx.save();
          for (let sec = minSec; sec <= maxSec; sec++) {
            const list = s.collSections[sec];
            if (!list) continue;
            for (const b of list) {
              const bx = b.x - camX;
              const by = GROUND_BASE_Y - b.y + camY;
              ctx.strokeStyle =
                b.kind === 'hazard'
                  ? '#ff3b3b'
                  : b.kind === 'solid'
                    ? '#38ff64'
                    : b.kind === 'coin'
                      ? '#ffd500'
                      : '#4aa8ff';
              ctx.lineWidth = 2;
              ctx.strokeRect(bx - b.w / 2, by - b.h / 2, b.w, b.h);
            }
          }
          const psx = s.playerWorldX - camX;
          const psy = GROUND_BASE_Y - s.y + camY;
          ctx.strokeStyle = '#00ffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(psx - 30, psy - 30, 60, 60);
          ctx.strokeStyle = '#ffffff';
          ctx.strokeRect(psx - 9, psy - 9, 18, 18);
          ctx.restore();
        }
      }

      // 3. Ground & Ship Ceiling Tiles
      let groundSY = GROUND_BASE_Y + camY;
      let ceilingSY = 0;
      const showCeiling = s.flyGroundActive && s.groundTargetVal > 0.001 && !isMenu;
      if (showCeiling) {
        groundSY = Math.min(
          GROUND_BASE_Y + camY,
          s.groundStartSY + (620 - s.groundStartSY) * s.groundTargetVal,
        );
        ceilingSY = s.ceilingStartSY + (20 - s.ceilingStartSY) * s.groundTargetVal;
      }

      const groundEntry = framesRef.current['groundSquare_01_001.png'];
      const groundImg = getTintedAtlas('groundSquare_01_001.png', s.groundColor);
      const groundScrollX = isMenu
        ? s.menuCamX
        : s.slideIn
          ? s.slideGroundX
          : camX;
      if (groundEntry && groundImg) {
        const tw = groundEntry.frame.w;
        const offset = ((groundScrollX % tw) + tw) % tw;
        for (let gx = -offset; gx < CANVAS_W; gx += tw) {
          ctx.drawImage(groundImg, gx, groundSY);
          if (showCeiling) {
            ctx.save();
            ctx.translate(gx, ceilingSY);
            ctx.scale(1, -1);
            ctx.drawImage(groundImg, 0, 0);
            ctx.restore();
          }
        }
      } else {
        ctx.fillStyle = rgbStr(s.groundColor);
        ctx.fillRect(0, groundSY, CANVAS_W, CANVAS_H - groundSY);
      }

      // Floor & ceiling glowing white separator line + side shadows
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawAtlasFrame(
        ctx,
        'floorLine_01_001.png',
        CANVAS_W / 2,
        groundSY,
        0,
        false,
        false,
        CANVAS_W / 888,
        1,
      );
      if (showCeiling) {
        drawAtlasFrame(
          ctx,
          'floorLine_01_001.png',
          CANVAS_W / 2,
          ceilingSY,
          0,
          false,
          true,
          CANVAS_W / 888,
          1,
        );
      }
      ctx.restore();

      // Side ground shadows
      drawAtlasFrame(
        ctx,
        'groundSquareShadow_001.png',
        90,
        groundSY + 128,
        0,
        false,
        false,
        0.7,
        1,
        undefined,
        0.38,
      );
      drawAtlasFrame(
        ctx,
        'groundSquareShadow_001.png',
        CANVAS_W - 90,
        groundSY + 128,
        0,
        true,
        false,
        0.7,
        1,
        undefined,
        0.38,
      );

      // 4. Title Menu Preview Cube on Ground + Logo
      if (isMenu) {
        drawPlayerEntity(ctx, PLAYER_SCREEN_X, groundSY - 30, 1);
        drawAtlasFrame(ctx, 'GJ_logo_001.png', CANVAS_W / 2, 112, 0, false, false, 0.88, 0.88);
      }

      // 5. In-Game Top Progress Bar & Coin Indicators + Popups
      if (!isMenu) {
        const pct = Math.min(
          100,
          Math.max(0, Math.floor((s.playerWorldX / (s.endXPos || 53448)) * 100)),
        );
        const barW = 460;
        const barH = 16;
        const bx = (CANVAS_W - barW) / 2;
        const by = 22;

        ctx.save();
        // Outer bar track
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, 8);
        ctx.fill();
        ctx.stroke();

        // Neon green fill
        if (pct > 0) {
          const fillW = Math.max(8, ((barW - 6) * pct) / 100);
          const grad = ctx.createLinearGradient(bx, by, bx, by + barH);
          grad.addColorStop(0, '#88ff4d');
          grad.addColorStop(1, '#00cc00');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(bx + 3, by + 3, fillW, barH - 6, 5);
          ctx.fill();
        }

        // Percentage text right of bar
        ctx.font = '800 17px "Outfit", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.fillStyle = '#ffffff';
        ctx.strokeText(`${pct}%`, bx + barW + 12, by + barH / 2 + 1);
        ctx.fillText(`${pct}%`, bx + barW + 12, by + barH / 2 + 1);

        // 3 Secret Coin slots on top-left
        for (let ci = 0; ci < 3; ci++) {
          const cx = 36 + ci * 34;
          const cy = 32;
          const key = s.coinsCollected[ci]
            ? 'secretCoin_01_001'
            : 'secretCoin_b_01_001';
          drawExtraFrame(
            ctx,
            key,
            cx,
            cy,
            0,
            false,
            false,
            0.7,
            s.coinsCollected[ci] ? 1 : 0.45,
          );
        }
        ctx.restore();

        // New Best popup!
        if (s.newBestPopupTimer > 0) {
          const scale = Math.min(1, (1.3 - s.newBestPopupTimer) * 5);
          ctx.save();
          ctx.translate(CANVAS_W / 2, 265);
          ctx.scale(scale, scale);
          drawAtlasFrame(ctx, 'GJ_newBest_001.png', 0, -20, 0, false, false, 0.85, 0.85);
          ctx.font = '900 44px "Outfit", system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 7;
          ctx.strokeStyle = 'rgba(0,0,0,0.9)';
          ctx.fillStyle = '#ffdf38';
          ctx.strokeText(`${s.newBestPopupPct}%`, 0, 48);
          ctx.fillText(`${s.newBestPopupPct}%`, 0, 48);
          ctx.restore();
        }

        // Level Complete! banner pop
        if (s.endPhase === 'text') {
          const popScale = Math.min(1.08, s.endPhaseTimer * 3.5);
          drawAtlasFrame(
            ctx,
            'GJ_levelComplete_001.png',
            CANVAS_W / 2,
            255,
            0,
            false,
            false,
            popScale,
            popScale,
          );
        }
      }
    };

    const tick = (now: number) => {
      const dtMs = Math.min(64, Math.max(0, now - lastTs));
      lastTs = now;
      const dtSec = dtMs / 1000;
      const s = simRef.current;

      if (phaseRef.current === 'TITLE_MENU') {
        s.menuCamX += (dtMs / 1000) * 60 * HORIZ_SPEED * 0.25;
        stepParticlesOnly(dtSec);
      } else if (phaseRef.current === 'PLAYING') {
        stepPhysics(dtMs);
        stepParticlesOnly(dtSec);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderScene(ctx);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    assetsReady,
    getTintedAtlas,
    getTintedBg,
    playSfx,
    restartRun,
    startMusic,
    stopMusic,
  ]);

  const handleCanvasPointerDown = () => {
    if (phaseRef.current === 'PLAYING') {
      simRef.current.upKeyDown = true;
      simRef.current.upKeyPressed = true;
    }
  };

  const handleCanvasPointerUp = () => {
    simRef.current.upKeyDown = false;
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Stereo Madness info + Icon color selector + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-white font-semibold">
            Stereo Madness <span className="text-white/50 font-normal">· ForeverBound</span>
          </div>
          <span className="text-white/75 tabular-nums">
            Best:{' '}
            <strong className="text-emerald-300 font-bold">{localBestPercent}%</strong>
          </span>
          <span className="text-white/75 tabular-nums">
            Coins:{' '}
            <strong className="text-amber-300 font-bold">{localBestCoins}/3</strong>
          </span>
          {clears > 0 && (
            <span className="text-white/75 tabular-nums inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              <strong className="text-white">{clears}</strong> clear{clears === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Icon Color Presets */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/10">
            {ICON_PRESETS.map((p) => {
              const active = presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  title={p.label}
                  onClick={() => setPresetId(p.id)}
                  className={`w-6 h-6 rounded-md flex items-center justify-center transition-all cursor-pointer ${
                    active
                      ? 'ring-2 ring-white scale-105'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: p.primaryHex,
                    border: `2px solid ${p.secondaryHex}`,
                  }}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowHitboxes((v) => !v)}
            title="Toggle collision hitboxes"
            className={`h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              showHitboxes
                ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-200'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-white/75'
            }`}
          >
            {showHitboxes ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">Hitboxes</span>
          </button>

          {phase === 'PLAYING' || phase === 'PAUSED' ? (
            <>
              <button
                type="button"
                onClick={togglePause}
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {phase === 'PAUSED' ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
                <span>{phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={restartRun}
                title="Quick Restart (R)"
                className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Restart</span>
              </button>
            </>
          ) : null}
        </div>
      </div>

      {/* Main Game Viewport */}
      <div className="relative w-full aspect-[1138/640] rounded-2xl overflow-hidden border border-white/15 bg-[#0a1340] shadow-2xl select-none">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          onPointerCancel={handleCanvasPointerUp}
          onPointerLeave={handleCanvasPointerUp}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Loading / Error State */}
        {!assetsReady && !loadError && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center gap-3 text-white">
            <div className="w-9 h-9 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm font-semibold tracking-wide">
              Loading Stereo Madness assets...
            </p>
          </div>
        )}

        {loadError && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-6 text-center gap-2">
            <p className="text-sm font-bold text-rose-300">
              Could not load Geometry Dash assets
            </p>
            <p className="text-xs text-white/60">{loadError}</p>
          </div>
        )}

        {/* Title Menu Overlay */}
        {assetsReady && phase === 'TITLE_MENU' && (
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-end pb-[10%] sm:pb-[11%]">
            <div className="pointer-events-auto flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={startGame}
                className="group relative active:scale-95 hover:scale-105 transition-transform cursor-pointer focus:outline-none"
                aria-label="Play Stereo Madness"
              >
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-gradient-to-b from-[#8cff47] to-[#23ad00] border-4 border-white shadow-[0_6px_0_rgba(0,0,0,0.45),0_12px_32px_rgba(0,0,0,0.5)] flex items-center justify-center">
                  <Play className="w-11 h-11 sm:w-12 sm:h-12 text-white fill-white ml-1 drop-shadow-[0_2px_2px_rgba(0,0,0,0.6)]" />
                </div>
              </button>

              <div className="px-4 py-2 rounded-xl bg-black/55 backdrop-blur-md border border-white/20 text-center space-y-0.5">
                <p className="text-sm sm:text-base font-extrabold text-white tracking-wide">
                  STEREO MADNESS{' '}
                  <span className="text-emerald-300 font-bold">· 1:1 Replica</span>
                </p>
                <p className="text-[11px] sm:text-xs text-white/75">
                  Press <kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono">Space</kbd> /{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-white/15 font-mono">W</kbd> / Tap to Jump &amp; Fly
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Pause Menu Overlay */}
        {phase === 'PAUSED' && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-2xl border-2 border-white/25 bg-[#0f172a]/95 p-5 text-center space-y-4 shadow-2xl">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-widest text-emerald-300 font-bold">
                  Paused · Normal Mode
                </p>
                <h3 className="text-xl font-extrabold text-white">
                  Stereo Madness
                </h3>
                <p className="text-sm font-bold text-amber-300 tabular-nums">
                  {hudPercent}% · Attempt {hudAttempts}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2">
                {hudCoins.map((got, idx) => (
                  <img
                    key={idx}
                    src={
                      got
                        ? '/games/geometrydash/sprites/secretCoin_01_001.png'
                        : '/games/geometrydash/sprites/secretCoin_b_01_001.png'
                    }
                    alt=""
                    className={`w-7 h-7 object-contain ${got ? '' : 'opacity-45'}`}
                  />
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={togglePause}
                  className="h-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-black" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={restartRun}
                  className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart</span>
                </button>
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="h-10 rounded-xl bg-white/10 hover:bg-rose-500/30 text-white font-bold text-xs flex items-center justify-center cursor-pointer"
                >
                  Menu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Level Complete Overlay */}
        {phase === 'LEVEL_COMPLETE' && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl border-2 border-amber-300/60 bg-gradient-to-b from-[#1e1038]/95 to-[#0b0f26]/95 p-5 sm:p-6 text-center space-y-4 shadow-[0_0_50px_rgba(255,215,0,0.25)]">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                  {completeSummary?.taunt ?? 'Awesome!'}
                </p>
                <h2 className="text-2xl font-black text-amber-300 tracking-tight drop-shadow">
                  LEVEL COMPLETE!
                </h2>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-black/35 border border-white/10 p-3 text-xs">
                <div>
                  <p className="text-white/50">Attempts</p>
                  <p className="text-sm font-bold text-white tabular-nums">
                    {completeSummary?.attempts ?? hudAttempts}
                  </p>
                </div>
                <div>
                  <p className="text-white/50">Jumps</p>
                  <p className="text-sm font-bold text-white tabular-nums">
                    {completeSummary?.jumps ?? 0}
                  </p>
                </div>
                <div>
                  <p className="text-white/50">Time</p>
                  <p className="text-sm font-bold text-white tabular-nums">
                    {Math.floor((completeSummary?.timeSec ?? 0) / 60)}:
                    {String((completeSummary?.timeSec ?? 0) % 60).padStart(2, '0')}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                {[0, 1, 2].map((idx) => {
                  const got = idx < (completeSummary?.coins ?? 0);
                  return (
                    <img
                      key={idx}
                      src={
                        got
                          ? '/games/geometrydash/sprites/secretCoin_01_001.png'
                          : '/games/geometrydash/sprites/secretCoin_b_01_001.png'
                      }
                      alt=""
                      className={`w-9 h-9 object-contain ${got ? 'drop-shadow-[0_0_10px_rgba(255,215,0,0.8)]' : 'opacity-35'}`}
                    />
                  );
                })}
              </div>

              {completeSummary?.result && completeSummary.result.starsEarned > 0 && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-500/20 border border-amber-300/40 text-amber-200 text-xs font-bold tabular-nums">
                  <img src="/stars.png" alt="" className="w-4 h-4 object-contain" />
                  <span>
                    +{completeSummary.result.starsEarned.toLocaleString()} Stars earned!
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={restartRun}
                  className="h-10 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={returnToTitle}
                  className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center justify-center cursor-pointer"
                >
                  Title Menu
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer Star Payout & Controls Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55 px-1">
        <span>
          Controls: <strong className="text-white/80">Space / Up / W / Click / Hold</strong> to jump &amp; steer ship · <strong className="text-white/80">R</strong> quick restart · <strong className="text-white/80">P</strong> pause
        </span>
        <span className="tabular-nums">
          Stars: +1 per 2% · +15 per Secret Coin · +75 Clear · +25 PB
        </span>
      </div>
    </div>
  );
}
