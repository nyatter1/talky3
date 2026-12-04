import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BACKROOMS_STARS_PER_KEY,
  type MinigameRunMeta,
  type RecordMinigameRunResult,
} from '../lib/minigames';

interface BackroomsPsxGameProps {
  bestKeys: number;
  totalKeys: number;
  muted: boolean;
  onRunComplete: (
    score: number,
    runId: string,
    meta?: MinigameRunMeta,
  ) => Promise<RecordMinigameRunResult | null>;
}

const GRID_SIZE = 13;
const CELL_SIZE = 3.4;
const WALL_HEIGHT = 3.15;
const PLAYER_EYE_HEIGHT = 1.62;
const PLAYER_RADIUS = 0.36;
const ACTIVE_KEY_COUNT = 3;

const ASSET_URLS = {
  flashlightModel:
    'https://cdn.jsdelivr.net/gh/Hazenhower-IT/vanilla-threejs-vr-template-4-Flashlight-CONTROLLER@master/public/assets/flashlight.glb',
  keyModel:
    'https://cdn.jsdelivr.net/gh/shorepine/kenney@master/3d/platformer/key.glb',
  lampModel:
    'https://cdn.jsdelivr.net/gh/shorepine/kenney@master/3d/furniture/lampSquareCeiling.glb',
  outletModel:
    'https://cdn.jsdelivr.net/gh/dirien/backrooms@main/public/models/wall_outlet_american.glb',
  wallpaperTex:
    'https://cdn.jsdelivr.net/gh/dirien/backrooms@main/public/graphics/wallpaper.webp',
  carpetTexPrimary:
    'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/dirty_carpet/dirty_carpet_diff_1k.jpg',
  carpetTexFallback:
    'https://cdn.jsdelivr.net/gh/dirien/backrooms@main/public/graphics/hotel/carpet.webp',
  ceilingTex:
    'https://cdn.jsdelivr.net/gh/dirien/backrooms@main/public/graphics/ceiling-tile.webp',
} as const;

interface GridCell {
  gx: number;
  gz: number;
}

interface PsxUniforms {
  uPsxSnap: { value: number };
  uPsxEnabled: { value: number };
}

function cellToWorld(gx: number, gz: number): [number, number] {
  return [(gx + 0.5) * CELL_SIZE, (gz + 0.5) * CELL_SIZE];
}

function generateBackroomsMaze(size: number): {
  grid: number[][];
  walkableCells: GridCell[];
} {
  // 1 = wall, 0 = walkable floor
  const grid: number[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => 1),
  );

  const inBounds = (x: number, z: number) =>
    x >= 1 && x < size - 1 && z >= 1 && z < size - 1;

  // Randomized iterative DFS on odd coordinates
  const stack: GridCell[] = [{ gx: 1, gz: 1 }];
  grid[1][1] = 0;

  const dirs: [number, number][] = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const candidates: { nx: number; nz: number; mx: number; mz: number }[] = [];
    for (const [dx, dz] of dirs) {
      const nx = cur.gx + dx;
      const nz = cur.gz + dz;
      if (inBounds(nx, nz) && grid[nz][nx] === 1) {
        candidates.push({
          nx,
          nz,
          mx: cur.gx + dx / 2,
          mz: cur.gz + dz / 2,
        });
      }
    }
    if (candidates.length === 0) {
      stack.pop();
    } else {
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      grid[pick.mz][pick.mx] = 0;
      grid[pick.nz][pick.nx] = 0;
      stack.push({ gx: pick.nx, gz: pick.nz });
    }
  }

  // Open a 2x2 starting room at (1..2, 1..2) so the player spawns in a dark open room facing the flashlight
  for (let z = 1; z <= 2; z += 1) {
    for (let x = 1; x <= 2; x += 1) {
      grid[z][x] = 0;
    }
  }

  // Carve ~28% extra interior loops / pillar halls for genuine Backrooms open layout
  for (let z = 2; z < size - 2; z += 1) {
    for (let x = 2; x < size - 2; x += 1) {
      if (grid[z][x] === 1) {
        const horizPassage = grid[z][x - 1] === 0 && grid[z][x + 1] === 0;
        const vertPassage = grid[z - 1][x] === 0 && grid[z + 1][x] === 0;
        if ((horizPassage || vertPassage) && Math.random() < 0.28) {
          grid[z][x] = 0;
        }
      }
    }
  }

  const walkableCells: GridCell[] = [];
  for (let z = 1; z < size - 1; z += 1) {
    for (let x = 1; x < size - 1; x += 1) {
      if (grid[z][x] === 0) {
        walkableCells.push({ gx: x, gz: z });
      }
    }
  }

  return { grid, walkableCells };
}

function createProceduralCanvasTexture(
  kind: 'wallpaper' | 'carpet' | 'ceiling',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (kind === 'wallpaper') {
      ctx.fillStyle = '#aba058';
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#978c49';
      for (let x = 0; x < 128; x += 16) {
        ctx.fillRect(x, 0, 4, 128);
      }
      ctx.strokeStyle = '#796f37';
      ctx.lineWidth = 1.5;
      for (let y = 16; y < 128; y += 32) {
        for (let x = 16; x < 128; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, y - 9);
          ctx.lineTo(x + 7, y);
          ctx.lineTo(x, y + 9);
          ctx.lineTo(x - 7, y);
          ctx.closePath();
          ctx.stroke();
        }
      }
    } else if (kind === 'carpet') {
      ctx.fillStyle = '#75693c';
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 1600; i += 1) {
        const px = Math.floor(Math.random() * 128);
        const py = Math.floor(Math.random() * 128);
        ctx.fillStyle = i % 3 === 0 ? '#5c522c' : i % 2 === 0 ? '#857847' : '#6a5e34';
        ctx.fillRect(px, py, 2, 2);
      }
    } else {
      ctx.fillStyle = '#b4b1a0';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#6f6d61';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, 124, 124);
      ctx.fillStyle = '#8b8879';
      for (let i = 0; i < 400; i += 1) {
        ctx.fillRect(
          6 + Math.floor(Math.random() * 116),
          6 + Math.floor(Math.random() * 116),
          1,
          1,
        );
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function loadTextureWithFallbacks(
  loader: THREE.TextureLoader,
  urls: string[],
  repeatX: number,
  repeatY: number,
  fallbackKind: 'wallpaper' | 'carpet' | 'ceiling',
  onResolved: (tex: THREE.Texture, source: 'online' | 'fallback') => void,
): THREE.Texture {
  const placeholder = createProceduralCanvasTexture(fallbackKind);
  placeholder.repeat.set(repeatX, repeatY);

  let idx = 0;
  const tryNext = () => {
    if (idx >= urls.length) {
      onResolved(placeholder, 'fallback');
      return;
    }
    const url = urls[idx++];
    loader.load(
      url,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.repeat.set(repeatX, repeatY);
        loaded.minFilter = THREE.NearestFilter;
        loaded.magFilter = THREE.NearestFilter;
        loaded.generateMipmaps = false;
        loaded.needsUpdate = true;
        onResolved(loaded, 'online');
      },
      undefined,
      () => {
        tryNext();
      },
    );
  };

  tryNext();
  return placeholder;
}

function applyPsxVertexSnap<T extends THREE.Material>(
  material: T,
  psxUniforms: PsxUniforms,
): T {
  material.customProgramCacheKey = () => 'psx-vertex-snap-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPsxSnap = psxUniforms.uPsxSnap;
    shader.uniforms.uPsxEnabled = psxUniforms.uPsxEnabled;

    shader.vertexShader = `
      uniform float uPsxSnap;
      uniform float uPsxEnabled;
      ${shader.vertexShader}
    `.replace(
      '#include <project_vertex>',
      `
      #include <project_vertex>
      if (uPsxEnabled > 0.5 && gl_Position.w > 0.001) {
        vec4 psxSnapped = gl_Position;
        vec3 ndcPos = psxSnapped.xyz / psxSnapped.w;
        ndcPos.x = floor(uPsxSnap * ndcPos.x + 0.5) / uPsxSnap;
        ndcPos.y = floor((uPsxSnap * 0.75) * ndcPos.y + 0.5) / (uPsxSnap * 0.75);
        psxSnapped.xyz = ndcPos * psxSnapped.w;
        gl_Position = psxSnapped;
      }
      `,
    );
  };
  return material;
}

function buildFallbackFlashlightGroup(psxUniforms: PsxUniforms): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = applyPsxVertexSnap(
    new THREE.MeshStandardMaterial({
      color: 0x20242a,
      roughness: 0.42,
      metalness: 0.72,
    }),
    psxUniforms,
  );
  const accentMat = applyPsxVertexSnap(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      roughness: 0.35,
      metalness: 0.6,
    }),
    psxUniforms,
  );
  const lensMat = new THREE.MeshBasicMaterial({ color: 0xfff2bf });

  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.032, 0.24, 10),
    bodyMat,
  );
  handle.rotation.x = Math.PI / 2;
  group.add(handle);

  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.032, 0.075, 12),
    bodyMat,
  );
  head.rotation.x = Math.PI / 2;
  head.position.z = -0.145;
  group.add(head);

  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.049, 0.049, 0.014, 12),
    accentMat,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.z = -0.175;
  group.add(ring);

  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.04, 12), lensMat);
  lens.rotation.y = Math.PI;
  lens.position.z = -0.184;
  group.add(lens);

  return group;
}

function buildFallbackKeyGroup(psxUniforms: PsxUniforms): THREE.Group {
  const group = new THREE.Group();
  const goldMat = applyPsxVertexSnap(
    new THREE.MeshStandardMaterial({
      color: 0xffd24a,
      emissive: 0x7a5100,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.8,
    }),
    psxUniforms,
  );

  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 14), goldMat);
  bow.position.y = 0.14;
  group.add(bow);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.28, 8),
    goldMat,
  );
  shaft.position.y = -0.06;
  group.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.03), goldMat);
  tooth1.position.set(0.055, -0.14, 0);
  group.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.035, 0.03), goldMat);
  tooth2.position.set(0.045, -0.19, 0);
  group.add(tooth2);

  return group;
}

function normalizeModelToExtent(
  root: THREE.Object3D,
  targetMaxExtent: number,
): THREE.Group {
  const wrapper = new THREE.Group();
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const scale = targetMaxExtent / maxDim;
  root.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
  root.scale.setScalar(scale);
  wrapper.add(root);
  return wrapper;
}

function buildCratePedestal(psxUniforms: PsxUniforms): THREE.Group {
  const crate = new THREE.Group();
  const mat = applyPsxVertexSnap(
    new THREE.MeshStandardMaterial({
      color: 0x4b402c,
      roughness: 0.92,
      metalness: 0.05,
    }),
    psxUniforms,
  );
  const trimMat = applyPsxVertexSnap(
    new THREE.MeshStandardMaterial({
      color: 0x332b1c,
      roughness: 0.95,
    }),
    psxUniforms,
  );

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.64, 0.76), mat);
  base.position.y = 0.32;
  base.castShadow = true;
  base.receiveShadow = true;
  crate.add(base);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.07, 0.82), trimMat);
  lid.position.y = 0.66;
  lid.castShadow = true;
  lid.receiveShadow = true;
  crate.add(lid);

  return crate;
}

export function BackroomsPsxGame({
  bestKeys,
  totalKeys,
  muted,
  onRunComplete,
}: BackroomsPsxGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onRunCompleteRef = useRef(onRunComplete);
  onRunCompleteRef.current = onRunComplete;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const [isTouchDevice] = useState(() =>
    typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)),
  );
  const [sessionKeys, setSessionKeys] = useState(0);
  const [sessionShards, setSessionShards] = useState(0);
  const [hasFlashlight, setHasFlashlight] = useState(false);
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [nearFlashlight, setNearFlashlight] = useState(false);
  const [psxFilterOn, setPsxFilterOn] = useState(true);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [hudExpanded, setHudExpanded] = useState(true);
  const [touchPadOpen, setTouchPadOpen] = useState(() =>
    typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)),
  );
  const [touchSprintOn, setTouchSprintOn] = useState(false);
  const [isXboxBrowser] = useState(() =>
    typeof navigator !== 'undefined' && /\bXbox\b/i.test(navigator.userAgent),
  );
  const [gamepadConnected, setGamepadConnected] = useState(false);
  const [pickupBanner, setPickupBanner] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const psxFilterRef = useRef(true);
  const toggleFlashlightRef = useRef<() => void>(() => {});
  const grabFlashlightRef = useRef<() => void>(() => {});
  const joystickKnobRef = useRef<HTMLDivElement | null>(null);
  const joystickPointerIdRef = useRef<number | null>(null);
  const touchInputRef = useRef({
    forward: 0,
    strafe: 0,
    turn: 0,
    sprint: false,
    joystickSprint: false,
  });

  useEffect(() => {
    touchInputRef.current.sprint = touchSprintOn;
  }, [touchSprintOn]);

  useEffect(() => {
    psxFilterRef.current = psxFilterOn;
  }, [psxFilterOn]);

  useEffect(() => {
    if (!pickupBanner) return;
    const t = window.setTimeout(() => setPickupBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [pickupBanner]);

  const togglePsxFilter = useCallback(() => {
    setPsxFilterOn((prev) => {
      const next = !prev;
      psxFilterRef.current = next;
      return next;
    });
  }, []);

  const resetTouchJoystick = useCallback(() => {
    joystickPointerIdRef.current = null;
    touchInputRef.current.forward = 0;
    touchInputRef.current.strafe = 0;
    touchInputRef.current.joystickSprint = false;
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }, []);

  const updateTouchJoystick = useCallback((el: HTMLDivElement, clientX: number, clientY: number) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxRadius = Math.max(24, rect.width * 0.38);
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxRadius);
    const angle = dist > 0.001 ? Math.atan2(dy, dx) : 0;
    const knobX = Math.cos(angle) * clamped;
    const knobY = Math.sin(angle) * clamped;
    const normX = clamped / maxRadius;
    const mag = normX < 0.14 ? 0 : (normX - 0.14) / 0.86;
    touchInputRef.current.strafe = mag > 0 ? Math.cos(angle) * mag : 0;
    touchInputRef.current.forward = mag > 0 ? -Math.sin(angle) * mag : 0;
    touchInputRef.current.joystickSprint = normX > 0.84;
    if (joystickKnobRef.current) {
      joystickKnobRef.current.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0px)`;
    }
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    // Detect software WebGL rasterizers (SwiftShader / llvmpipe)
    let isSoftwareGl = false;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const glRendererStr = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '');
      isSoftwareGl = /swiftshader|llvmpipe|softpipe/i.test(glRendererStr);
    } catch {
      isSoftwareGl = false;
    }

    THREE.ColorManagement.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const maxNativeDpr = isTouchDevice ? 1.25 : 1.5;
    const syncRendererPixelRatio = (psxActive: boolean) => {
      const targetDpr = psxActive
        ? 1
        : Math.min(window.devicePixelRatio || 1, maxNativeDpr);
      if (renderer.getPixelRatio() !== targetDpr) {
        renderer.setPixelRatio(targetDpr);
      }
    };
    syncRendererPixelRatio(psxFilterRef.current);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'crosshair';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.tabIndex = 0;

    container.appendChild(renderer.domElement);
    try {
      renderer.domElement.focus({ preventScroll: true });
    } catch {
      // Ignore focus restriction
    }

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D viewport context was lost. Reopen the game to reload.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    // Subtle low-intensity PMREM so metallic gold keys catch specular glint in flashlight beam
    const pmremGen = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRt = pmremGen.fromScene(roomEnv, 0.04);

    // Main 3D Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030302);
    scene.fog = new THREE.FogExp2(0x030302, 0.145);
    scene.environment = envRt.texture;
    scene.environmentIntensity = 0.1;

    const camera = new THREE.PerspectiveCamera(72, 16 / 9, 0.08, 48);
    camera.rotation.order = 'YXZ';
    scene.add(camera);

    const psxUniforms: PsxUniforms = {
      uPsxSnap: { value: 165.0 },
      uPsxEnabled: { value: 1.0 },
    };

    // Low-resolution PSX RenderTarget + Ordered Dithering Post-Process Quad
    const psxVerticalRes = 240;
    const rtPsx = new THREE.WebGLRenderTarget(426, psxVerticalRes, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
      type: THREE.UnsignedByteType,
    });
    rtPsx.texture.colorSpace = THREE.SRGBColorSpace;

    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: rtPsx.texture },
        uRes: { value: new THREE.Vector2(426, psxVerticalRes) },
        uColorDepth: { value: 31.0 },
        uDither: { value: 0.9 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uRes;
        uniform float uColorDepth;
        uniform float uDither;
        varying vec2 vUv;

        float bayer4x4(vec2 p) {
          int x = int(mod(p.x, 4.0));
          int y = int(mod(p.y, 4.0));
          int idx = x + y * 4;
          if (idx == 0) return -0.4375;
          if (idx == 1) return 0.0625;
          if (idx == 2) return -0.3125;
          if (idx == 3) return 0.1875;
          if (idx == 4) return 0.3125;
          if (idx == 5) return -0.1875;
          if (idx == 6) return 0.4375;
          if (idx == 7) return -0.0625;
          if (idx == 8) return -0.25;
          if (idx == 9) return 0.25;
          if (idx == 10) return -0.375;
          if (idx == 11) return 0.125;
          if (idx == 12) return 0.49;
          if (idx == 13) return -0.01;
          if (idx == 14) return 0.375;
          return -0.125;
        }

        void main() {
          vec4 col = texture2D(tDiffuse, vUv);
          vec2 pix = floor(vUv * uRes);
          float dither = bayer4x4(pix) * (uDither / uColorDepth);
          vec3 q = clamp(floor((col.rgb + dither) * uColorDepth + 0.5) / uColorDepth, 0.0, 1.0);

          // Subtle CRT scanline & PS1 corner vignette
          float scan = 0.94 + 0.06 * sin(vUv.y * uRes.y * 3.1415926);
          vec2 centered = vUv * 2.0 - 1.0;
          float vig = clamp(1.0 - dot(centered, centered) * 0.22, 0.45, 1.0);
          gl_FragColor = vec4(q * scan * vig, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
    postScene.add(postQuad);

    // Backrooms Level 0 Maze Generation
    const { grid, walkableCells } = generateBackroomsMaze(GRID_SIZE);

    // Load real online textures (with procedural canvas fallback strictly on error)
    const texLoader = new THREE.TextureLoader();
    texLoader.setCrossOrigin('anonymous');

    const wallMat = applyPsxVertexSnap(
      new THREE.MeshStandardMaterial({
        color: 0xd9cf82,
        roughness: 0.9,
        metalness: 0.02,
      }),
      psxUniforms,
    );
    const floorMat = applyPsxVertexSnap(
      new THREE.MeshStandardMaterial({
        color: 0xc2b26e,
        roughness: 0.96,
        metalness: 0.0,
      }),
      psxUniforms,
    );
    const ceilingMat = applyPsxVertexSnap(
      new THREE.MeshStandardMaterial({
        color: 0xcbc6ae,
        roughness: 0.94,
        metalness: 0.02,
      }),
      psxUniforms,
    );

    const trackedTextures: THREE.Texture[] = [];
    const worldSpan = GRID_SIZE * CELL_SIZE;

    const wallTexInit = loadTextureWithFallbacks(
      texLoader,
      [ASSET_URLS.wallpaperTex],
      1,
      1,
      'wallpaper',
      (tex) => {
        trackedTextures.push(tex);
        wallMat.map = tex;
        wallMat.needsUpdate = true;
      },
    );
    trackedTextures.push(wallTexInit);
    wallMat.map = wallTexInit;

    const carpetTexInit = loadTextureWithFallbacks(
      texLoader,
      [ASSET_URLS.carpetTexPrimary, ASSET_URLS.carpetTexFallback],
      GRID_SIZE * 1.4,
      GRID_SIZE * 1.4,
      'carpet',
      (tex) => {
        trackedTextures.push(tex);
        floorMat.map = tex;
        floorMat.needsUpdate = true;
      },
    );
    trackedTextures.push(carpetTexInit);
    floorMat.map = carpetTexInit;

    const ceilingTexInit = loadTextureWithFallbacks(
      texLoader,
      [ASSET_URLS.ceilingTex],
      GRID_SIZE * 1.5,
      GRID_SIZE * 1.5,
      'ceiling',
      (tex) => {
        trackedTextures.push(tex);
        ceilingMat.map = tex;
        ceilingMat.needsUpdate = true;
      },
    );
    trackedTextures.push(ceilingTexInit);
    ceilingMat.map = ceilingTexInit;

    // Build Floor & Ceiling Planes
    const floorGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 16, 16);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(worldSpan / 2, 0, worldSpan / 2);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const ceilGeo = new THREE.PlaneGeometry(worldSpan, worldSpan, 14, 14);
    ceilGeo.rotateX(Math.PI / 2);
    const ceilMesh = new THREE.Mesh(ceilGeo, ceilingMat);
    ceilMesh.position.set(worldSpan / 2, WALL_HEIGHT, worldSpan / 2);
    scene.add(ceilMesh);

    // Merge all maze wall cells into one draw call for crisp performance
    const wallParts: THREE.BufferGeometry[] = [];
    const baseboardParts: THREE.BufferGeometry[] = [];
    const outletAnchors: { x: number; y: number; z: number; rotY: number }[] = [];

    for (let gz = 0; gz < GRID_SIZE; gz += 1) {
      for (let gx = 0; gx < GRID_SIZE; gx += 1) {
        if (grid[gz][gx] !== 1) continue;
        const [wx, wz] = cellToWorld(gx, gz);

        const wallBox = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
        wallBox.translate(wx, WALL_HEIGHT / 2, wz);
        wallParts.push(wallBox);

        const trimBox = new THREE.BoxGeometry(
          CELL_SIZE + 0.04,
          0.14,
          CELL_SIZE + 0.04,
        );
        trimBox.translate(wx, 0.07, wz);
        baseboardParts.push(trimBox);

        // Candidate wall outlet locations facing adjacent walkable corridor
        if (gx > 0 && grid[gz][gx - 1] === 0 && Math.random() < 0.18) {
          outletAnchors.push({
            x: wx - CELL_SIZE / 2 - 0.025,
            y: 0.38,
            z: wz,
            rotY: -Math.PI / 2,
          });
        } else if (gx < GRID_SIZE - 1 && grid[gz][gx + 1] === 0 && Math.random() < 0.18) {
          outletAnchors.push({
            x: wx + CELL_SIZE / 2 + 0.025,
            y: 0.38,
            z: wz,
            rotY: Math.PI / 2,
          });
        }
      }
    }

    const mergedWallsGeo =
      wallParts.length > 0 ? mergeGeometries(wallParts, false) : null;
    wallParts.forEach((g) => g.dispose());
    if (mergedWallsGeo) {
      const wallsMesh = new THREE.Mesh(mergedWallsGeo, wallMat);
      wallsMesh.castShadow = true;
      wallsMesh.receiveShadow = true;
      scene.add(wallsMesh);
    }

    const trimMat = applyPsxVertexSnap(
      new THREE.MeshStandardMaterial({
        color: 0x4f4627,
        roughness: 0.92,
      }),
      psxUniforms,
    );
    const mergedTrimGeo =
      baseboardParts.length > 0 ? mergeGeometries(baseboardParts, false) : null;
    baseboardParts.forEach((g) => g.dispose());
    if (mergedTrimGeo) {
      const trimMesh = new THREE.Mesh(mergedTrimGeo, trimMat);
      trimMesh.receiveShadow = true;
      scene.add(trimMesh);
    }

    // Dark Lighting Setup: keeps hallways genuinely dark until the flashlight sweeps them
    const ambientHemi = new THREE.HemisphereLight(0x6c6548, 0x16140c, 0.14);
    scene.add(ambientHemi);

    // Weak close-range dark-adaptation light before player grabs flashlight
    const playerDimAura = new THREE.PointLight(0xd9d2b0, 0.55, 3.6, 2.0);
    camera.add(playerDimAura);

    // Handheld Flashlight Beam (enabled once flashlight is picked up)
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, -0.08, -10);
    camera.add(beamTarget);

    const flashlightSpot = new THREE.SpotLight(
      0xfff0c4,
      0,
      30,
      0.48,
      0.56,
      1.35,
    );
    flashlightSpot.position.set(0.2, -0.16, -0.24);
    flashlightSpot.target = beamTarget;
    flashlightSpot.castShadow = !isSoftwareGl;
    const shadowSize = isTouchDevice ? 256 : 512;
    flashlightSpot.shadow.mapSize.set(shadowSize, shadowSize);
    flashlightSpot.shadow.camera.near = 0.25;
    flashlightSpot.shadow.camera.far = 28;
    flashlightSpot.shadow.bias = -0.0015;
    camera.add(flashlightSpot);

    // Faint warm bounce light at the lens so nearby wall reveals softly when held
    const lensBounce = new THREE.PointLight(0xffe9ad, 0, 5.5, 2.0);
    lensBounce.position.set(0.22, -0.18, -0.45);
    camera.add(lensBounce);

    // Faint starter crate lamp above flashlight pickup so player immediately spots the flashlight in the dark room
    const [crateX, crateZ] = cellToWorld(2, 2);
    const starterCrate = buildCratePedestal(psxUniforms);
    starterCrate.position.set(crateX, 0, crateZ);
    scene.add(starterCrate);

    const pickupBeaconLight = new THREE.PointLight(0xffcf7a, 1.35, 5.2, 2.0);
    pickupBeaconLight.position.set(crateX, 1.6, crateZ);
    scene.add(pickupBeaconLight);

    // Scattered dim dying ceiling fluorescent lights across far hallways
    const flickerLights: {
      light: THREE.PointLight;
      baseIntensity: number;
      phase: number;
    }[] = [];
    const lampCells = walkableCells.filter(
      (c, i) => !(c.gx <= 2 && c.gz <= 2) && i % 7 === 3,
    );
    const lampAnchors: { x: number; z: number; lit: boolean }[] = [];
    lampCells.forEach((cell, idx) => {
      const [lx, lz] = cellToWorld(cell.gx, cell.gz);
      const isLit = idx % 3 === 0;
      lampAnchors.push({ x: lx, z: lz, lit: isLit });
      if (isLit) {
        const l = new THREE.PointLight(0xf6df8b, 0.35, 6.8, 2.0);
        l.position.set(lx, WALL_HEIGHT - 0.3, lz);
        scene.add(l);
        flickerLights.push({
          light: l,
          baseIntensity: 0.32,
          phase: idx * 2.1,
        });
      }
    });

    // Player Initial Spawn at (1, 1) facing directly toward starter crate & flashlight at (2, 2)
    const [spawnX, spawnZ] = cellToWorld(1, 1);
    const playerState = {
      pos: new THREE.Vector3(spawnX, PLAYER_EYE_HEIGHT, spawnZ),
      yaw: -Math.PI * 0.75, // facing (+X, +Z) toward crate (2, 2)
      pitch: -0.14,
      walkPhase: 0,
      stepTimer: 0,
      hasFlashlight: false,
      flashlightOn: false,
      draggingLook: false,
      lastPointerX: 0,
      lastPointerY: 0,
    };

    // Flashlight Pickup Object & Viewmodel Containers
    const pickupFlashlightPivot = new THREE.Group();
    pickupFlashlightPivot.position.set(crateX, 0.79, crateZ);
    scene.add(pickupFlashlightPivot);

    const viewModelHolder = new THREE.Group();
    viewModelHolder.position.set(0.28, -0.25, -0.42);
    viewModelHolder.rotation.set(0.03, -0.06, 0);
    viewModelHolder.visible = false;
    camera.add(viewModelHolder);

    const applyFlashlightVisual = (modelProto: THREE.Group) => {
      if (disposed) return;
      pickupFlashlightPivot.clear();
      viewModelHolder.clear();

      const pickupCopy = modelProto.clone(true);
      pickupCopy.scale.setScalar(1.35);
      pickupCopy.rotation.set(0, Math.PI * 0.25, 0.08);
      pickupFlashlightPivot.add(pickupCopy);

      const handCopy = modelProto.clone(true);
      viewModelHolder.add(handCopy);
    };

    // Start immediately with fallback flashlight geometry, replace cleanly once GLB resolves
    applyFlashlightVisual(buildFallbackFlashlightGroup(psxUniforms));

    // Three Spawned Keys State (+100 Shards each, respawn randomly on collect)
    interface ActiveKeySlot {
      id: number;
      cell: GridCell;
      group: THREE.Group;
      meshSlot: THREE.Group;
      glintLight: THREE.PointLight;
      phase: number;
    }

    const keySlots: ActiveKeySlot[] = [];
    let keyProto: THREE.Group = buildFallbackKeyGroup(psxUniforms);

    const goldKeyMat = applyPsxVertexSnap(
      new THREE.MeshStandardMaterial({
        color: 0xffd54a,
        emissive: 0x7a5000,
        emissiveIntensity: 0.42,
        roughness: 0.24,
        metalness: 0.78,
      }),
      psxUniforms,
    );

    const pickRandomFreeKeyCell = (avoidSlotId?: number): GridCell => {
      const candidates = walkableCells.filter((c) => {
        if (c.gx <= 2 && c.gz <= 2) return false;
        const [wx, wz] = cellToWorld(c.gx, c.gz);
        const distPlayer = Math.hypot(
          wx - playerState.pos.x,
          wz - playerState.pos.z,
        );
        if (distPlayer < 8.5) return false;
        for (const other of keySlots) {
          if (other.id === avoidSlotId) continue;
          if (other.cell.gx === c.gx && other.cell.gz === c.gz) return false;
        }
        return true;
      });
      if (candidates.length > 0) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
      const fallbackPool = walkableCells.filter((c) => !(c.gx <= 2 && c.gz <= 2));
      return fallbackPool[Math.floor(Math.random() * fallbackPool.length)] || { gx: 6, gz: 6 };
    };

    for (let i = 0; i < ACTIVE_KEY_COUNT; i += 1) {
      const cell = pickRandomFreeKeyCell(i);
      const [kx, kz] = cellToWorld(cell.gx, cell.gz);
      const group = new THREE.Group();
      group.position.set(kx, 0.92, kz);

      const meshSlot = new THREE.Group();
      meshSlot.add(keyProto.clone(true));
      group.add(meshSlot);

      const glintLight = new THREE.PointLight(0xffd24c, 1.15, 4.4, 2.0);
      glintLight.position.set(0, 0.25, 0);
      group.add(glintLight);

      scene.add(group);
      keySlots.push({
        id: i,
        cell,
        group,
        meshSlot,
        glintLight,
        phase: i * 1.9,
      });
    }

    // Load Real Online GLB Models via GLTFLoader
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');

    // 1) Online Flashlight GLB
    gltfLoader.load(
      ASSET_URLS.flashlightModel,
      (gltf) => {
        if (disposed) return;
        const raw = gltf.scene;
        raw.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.castShadow = false;
            if (m.material && !Array.isArray(m.material)) {
              applyPsxVertexSnap(m.material, psxUniforms);
            }
          }
        });
        // Rotate raw model (whose length lies along Y) onto -Z camera axis
        raw.rotation.x = Math.PI / 2;
        const normalized = normalizeModelToExtent(raw, 0.34);
        applyFlashlightVisual(normalized);
      },
      undefined,
      () => {
        // Procedural flashlight already attached as seamless fallback
      },
    );

    // 2) Online Golden Key GLB
    gltfLoader.load(
      ASSET_URLS.keyModel,
      (gltf) => {
        if (disposed) return;
        const raw = gltf.scene;
        raw.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            m.material = goldKeyMat;
          }
        });
        raw.rotation.z = Math.PI / 6;
        keyProto = normalizeModelToExtent(raw, 0.48);
        keySlots.forEach((slot) => {
          slot.meshSlot.clear();
          slot.meshSlot.add(keyProto.clone(true));
        });
      },
      undefined,
      () => {
        // Fallback key already active
      },
    );

    // 3) Online Ceiling Fluorescent Lamp GLB
    gltfLoader.load(
      ASSET_URLS.lampModel,
      (gltf) => {
        if (disposed) return;
        const proto = normalizeModelToExtent(gltf.scene, 0.85);
        const litMat = applyPsxVertexSnap(
          new THREE.MeshBasicMaterial({ color: 0xf9eaab }),
          psxUniforms,
        );
        const deadMat = applyPsxVertexSnap(
          new THREE.MeshStandardMaterial({ color: 0x343630, roughness: 0.85 }),
          psxUniforms,
        );
        lampAnchors.slice(0, 14).forEach((anchor) => {
          const clone = proto.clone(true);
          clone.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              (obj as THREE.Mesh).material = anchor.lit ? litMat : deadMat;
            }
          });
          clone.position.set(anchor.x, WALL_HEIGHT - 0.08, anchor.z);
          scene.add(clone);
        });
      },
      undefined,
      () => {},
    );

    // 4) Online Wall Outlet GLB
    gltfLoader.load(
      ASSET_URLS.outletModel,
      (gltf) => {
        if (disposed) return;
        const raw = gltf.scene;
        raw.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const m = obj as THREE.Mesh;
            if (m.material && !Array.isArray(m.material)) {
              applyPsxVertexSnap(m.material, psxUniforms);
            }
          }
        });
        const proto = normalizeModelToExtent(raw, 0.16);
        outletAnchors.slice(0, 14).forEach((anchor) => {
          const clone = proto.clone(true);
          clone.position.set(anchor.x, anchor.y, anchor.z);
          clone.rotation.y = anchor.rotY;
          scene.add(clone);
        });
      },
      undefined,
      () => {},
    );

    // Procedural Web Audio (Low 60Hz fluorescent hum, footsteps, flashlight click, key chime)
    let audioCtx: AudioContext | null = null;
    let humGain: GainNode | null = null;
    let humStarted = false;

    const ensureAudio = () => {
      if (mutedRef.current) return null;
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return null;
        if (!audioCtx) {
          audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => {});
        }
        if (!humStarted) {
          humStarted = true;
          const osc = audioCtx.createOscillator();
          const osc2 = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = 60;
          osc2.type = 'sine';
          osc2.frequency.value = 120;
          const filter = audioCtx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.value = 180;
          gain.gain.value = 0.018;
          osc.connect(filter);
          osc2.connect(filter);
          filter.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc2.start();
          humGain = gain;
        }
        return audioCtx;
      } catch {
        return null;
      }
    };

    const playFx = (kind: 'click' | 'pickup' | 'step' | 'flashlightGrab') => {
      if (mutedRef.current) return;
      const ctx = ensureAudio();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        if (kind === 'step') {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(92 + Math.random() * 16, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.07);
          g.gain.setValueAtTime(0.025, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.08);
        } else if (kind === 'click' || kind === 'flashlightGrab') {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(kind === 'flashlightGrab' ? 520 : 1240, now);
          osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
          g.gain.setValueAtTime(0.05, now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.055);
        } else {
          // Crystal PS1 Key Pickup Chime
          const notes = [659.25, 880, 1174.66, 1567.98];
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            const t0 = now + i * 0.055;
            osc.frequency.setValueAtTime(freq, t0);
            g.gain.setValueAtTime(0.001, t0);
            g.gain.linearRampToValueAtTime(0.085, t0 + 0.015);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
            osc.connect(g);
            g.connect(ctx.destination);
            osc.start(t0);
            osc.stop(t0 + 0.45);
          });
        }
      } catch {
        // Ignore audio blocks
      }
    };

    const syncFlashlightPower = (on: boolean) => {
      playerState.flashlightOn = on && playerState.hasFlashlight;
      flashlightSpot.intensity = playerState.flashlightOn ? 9.5 : 0;
      lensBounce.intensity = playerState.flashlightOn ? 1.1 : 0;
      setFlashlightOn(playerState.flashlightOn);
    };

    const equipFlashlight = () => {
      if (playerState.hasFlashlight) return;
      playerState.hasFlashlight = true;
      pickupFlashlightPivot.visible = false;
      pickupBeaconLight.intensity = 0.25;
      viewModelHolder.visible = true;
      setHasFlashlight(true);
      setNearFlashlight(false);
      syncFlashlightPower(true);
      playFx('flashlightGrab');
      setPickupBanner(
        lastGamepadConnected || isXboxBrowser
          ? 'Flashlight equipped · Press X or RT to toggle beam'
          : 'Flashlight equipped · Press F to toggle beam',
      );
    };

    grabFlashlightRef.current = equipFlashlight;
    toggleFlashlightRef.current = () => {
      if (!playerState.hasFlashlight) {
        const dist = Math.hypot(
          crateX - playerState.pos.x,
          crateZ - playerState.pos.z,
        );
        if (dist <= 3.8) {
          equipFlashlight();
        }
        return;
      }
      playFx('click');
      syncFlashlightPower(!playerState.flashlightOn);
    };

    // Keyboard & Pointer Input State
    const keysDown = new Set<string>();
    const sessionRunIdRef = {
      count: 0,
      hasLoggedFirstKey: false,
      nonce: Math.random().toString(36).slice(2, 8),
    };
    let localKeysFound = 0;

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
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }
      keysDown.add(e.code);

      if (e.code === 'KeyF') {
        e.preventDefault();
        toggleFlashlightRef.current();
      } else if (e.code === 'KeyE' && !playerState.hasFlashlight) {
        const dist = Math.hypot(
          crateX - playerState.pos.x,
          crateZ - playerState.pos.z,
        );
        if (dist <= 3.8) {
          e.preventDefault();
          equipFlashlight();
        }
      } else if (e.code === 'KeyP') {
        e.preventDefault();
        setPsxFilterOn((prev) => {
          const next = !prev;
          psxFilterRef.current = next;
          return next;
        });
      } else if (e.code === 'KeyH') {
        e.preventDefault();
        setHudExpanded((prev) => !prev);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    // Pointer Lock + Multi-Touch Drag Look + Xbox Gamepad Tracking
    let activeLookPointerId: number | null = null;
    let lookLastX = 0;
    let lookLastY = 0;

    const onCanvasPointerDown = (e: PointerEvent) => {
      ensureAudio();
      if (e.pointerType === 'mouse') {
        renderer.domElement.focus();
        playerState.draggingLook = true;
        playerState.lastPointerX = e.clientX;
        playerState.lastPointerY = e.clientY;
        if (!document.pointerLockElement) {
          try {
            const promise = renderer.domElement.requestPointerLock?.() as
              | Promise<void>
              | undefined;
            if (promise && typeof promise.catch === 'function') {
              promise.catch(() => {});
            }
          } catch {
            // Drag look still works cleanly in restricted iframes
          }
        }
        return;
      }

      if (activeLookPointerId === null) {
        activeLookPointerId = e.pointerId;
        lookLastX = e.clientX;
        lookLastY = e.clientY;
        try {
          renderer.domElement.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback if pointer capture is unavailable
        }
      }
    };

    const onWindowPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        playerState.draggingLook = false;
      }
      if (activeLookPointerId === e.pointerId) {
        activeLookPointerId = null;
        try {
          if (renderer.domElement.hasPointerCapture(e.pointerId)) {
            renderer.domElement.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore release failure
        }
      }
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (document.pointerLockElement === renderer.domElement) {
        playerState.yaw -= e.movementX * 0.0024;
        playerState.pitch = Math.max(
          -1.25,
          Math.min(1.25, playerState.pitch - e.movementY * 0.0024),
        );
        return;
      }
      if (e.pointerType !== 'mouse' && activeLookPointerId === e.pointerId) {
        const dx = e.clientX - lookLastX;
        const dy = e.clientY - lookLastY;
        lookLastX = e.clientX;
        lookLastY = e.clientY;
        playerState.yaw -= dx * 0.0055;
        playerState.pitch = Math.max(
          -1.25,
          Math.min(1.25, playerState.pitch - dy * 0.0046),
        );
        return;
      }
      if (e.pointerType === 'mouse' && playerState.draggingLook) {
        const dx = e.clientX - playerState.lastPointerX;
        const dy = e.clientY - playerState.lastPointerY;
        playerState.lastPointerX = e.clientX;
        playerState.lastPointerY = e.clientY;
        playerState.yaw -= dx * 0.0042;
        playerState.pitch = Math.max(
          -1.25,
          Math.min(1.25, playerState.pitch - dy * 0.0042),
        );
      }
    };

    const onPointerLockChange = () => {
      setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    let preferredGamepadIdx = -1;
    const isGamepadBusy = (pad: Gamepad): boolean => {
      for (let i = 0; i < Math.min(pad.axes.length, 4); i += 1) {
        if (Math.abs(pad.axes[i] ?? 0) > 0.14) return true;
      }
      for (let i = 0; i < pad.buttons.length; i += 1) {
        if (pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.25) {
          return true;
        }
      }
      return false;
    };

    const checkConnectedGamepad = (): Gamepad | null => {
      const pads = navigator.getGamepads?.();
      if (!pads) return null;
      let firstConnected: Gamepad | null = null;
      let preferredPad: Gamepad | null = null;
      for (let i = 0; i < pads.length; i += 1) {
        const pad = pads[i];
        if (!pad || !pad.connected) continue;
        if (!firstConnected) firstConnected = pad;
        if (pad.index === preferredGamepadIdx) preferredPad = pad;
        if (isGamepadBusy(pad)) {
          preferredGamepadIdx = pad.index;
          return pad;
        }
      }
      return preferredPad || firstConnected;
    };

    let lastGamepadConnected = Boolean(checkConnectedGamepad());
    if (lastGamepadConnected) {
      setGamepadConnected(true);
    }

    const onGamepadConnected = (e: GamepadEvent) => {
      preferredGamepadIdx = e.gamepad.index;
      if (!lastGamepadConnected) {
        lastGamepadConnected = true;
        setGamepadConnected(true);
      }
    };
    const onGamepadDisconnected = () => {
      const stillConnected = Boolean(checkConnectedGamepad());
      if (stillConnected !== lastGamepadConnected) {
        lastGamepadConnected = stillConnected;
        setGamepadConnected(stillConnected);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('pointerup', onWindowPointerUp);
    window.addEventListener('pointercancel', onWindowPointerUp);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);

    // ResizeObserver updates both Canvas size and PSX RenderTarget aspect ratio
    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(200, Math.round(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      const rtW = Math.max(240, Math.round(psxVerticalRes * (w / h)));
      rtPsx.setSize(rtW, psxVerticalRes);
      postMat.uniforms.uRes.value.set(rtW, psxVerticalRes);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    // Circle vs Maze Grid Wall Sliding Collision
    const canOccupy = (nx: number, nz: number): boolean => {
      const minGx = Math.floor((nx - PLAYER_RADIUS) / CELL_SIZE);
      const maxGx = Math.floor((nx + PLAYER_RADIUS) / CELL_SIZE);
      const minGz = Math.floor((nz - PLAYER_RADIUS) / CELL_SIZE);
      const maxGz = Math.floor((nz + PLAYER_RADIUS) / CELL_SIZE);

      for (let gz = minGz; gz <= maxGz; gz += 1) {
        for (let gx = minGx; gx <= maxGx; gx += 1) {
          if (gx < 0 || gz < 0 || gx >= GRID_SIZE || gz >= GRID_SIZE) {
            return false;
          }
          if (grid[gz][gx] === 1) {
            return false;
          }
        }
      }
      // Also collide smoothly with starter crate base
      if (
        Math.abs(nx - crateX) < 0.42 + PLAYER_RADIUS &&
        Math.abs(nz - crateZ) < 0.42 + PLAYER_RADIUS
      ) {
        return false;
      }
      return true;
    };

    // Preallocated vectors outside render loop (zero GC churn)
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _move = new THREE.Vector3();
    const prevGpButtons = new Uint8Array(24);
    let lastResizePsx = psxFilterRef.current;

    const applyDeadzone = (v: number, dz: number): number => {
      const av = Math.abs(v);
      if (av <= dz) return 0;
      const scaled = (av - dz) / (1 - dz);
      return Math.sign(v) * scaled;
    };

    let rafId = 0;
    let pacingTimer = 0;
    let lastTime = performance.now();
    let elapsedTotal = 0;
    let lastNearCheck = false;

    const afterDraw = (nextFn: () => void) => {
      if (isSoftwareGl) {
        pacingTimer = window.setTimeout(nextFn, 16);
      } else {
        rafId = window.requestAnimationFrame(nextFn);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsedTotal += dt;

      // Sync audio mute state cleanly
      if (humGain && audioCtx) {
        humGain.gain.setTargetAtTime(
          mutedRef.current ? 0 : 0.018,
          audioCtx.currentTime,
          0.08,
        );
      }

      // Poll Xbox / Xbox Edge / Standard Gamepad API across all slots
      let gpMoveFwd = 0;
      let gpMoveStrafe = 0;
      let gpLookYaw = 0;
      let gpLookPitch = 0;
      let gpSprint = false;
      const gp = checkConnectedGamepad();
      if (Boolean(gp) !== lastGamepadConnected) {
        lastGamepadConnected = Boolean(gp);
        setGamepadConnected(lastGamepadConnected);
      }
      if (gp) {
        const lx = applyDeadzone(gp.axes[0] ?? 0, 0.16);
        const ly = applyDeadzone(gp.axes[1] ?? 0, 0.16);
        const rx = applyDeadzone(gp.axes[2] ?? 0, 0.14);
        const ry = applyDeadzone(gp.axes[3] ?? 0, 0.14);

        const dpadUp = Boolean(gp.buttons[12]?.pressed);
        const dpadDown = Boolean(gp.buttons[13]?.pressed);
        const dpadLeft = Boolean(gp.buttons[14]?.pressed);
        const dpadRight = Boolean(gp.buttons[15]?.pressed);

        gpMoveStrafe = lx + (dpadRight ? 1 : 0) - (dpadLeft ? 1 : 0);
        gpMoveFwd = -ly + (dpadUp ? 1 : 0) - (dpadDown ? 1 : 0);
        // Smooth precision response curve on right thumbstick look
        gpLookYaw = Math.sign(rx) * Math.pow(Math.abs(rx), 1.32);
        gpLookPitch = Math.sign(ry) * Math.pow(Math.abs(ry), 1.32);

        gpSprint =
          Boolean(gp.buttons[10]?.pressed) ||
          Boolean(gp.buttons[4]?.pressed) ||
          Boolean(gp.buttons[6]?.pressed) ||
          (gp.buttons[6]?.value ?? 0) > 0.35;

        const btnLen = Math.min(prevGpButtons.length, gp.buttons.length);
        let anyNewPress = false;
        for (let i = 0; i < btnLen; i += 1) {
          const btn = gp.buttons[i];
          const pressed =
            Boolean(btn?.pressed) ||
            ((i === 6 || i === 7) && (btn?.value ?? 0) > 0.35);
          const rising = pressed && prevGpButtons[i] === 0;
          prevGpButtons[i] = pressed ? 1 : 0;
          if (!rising) continue;
          anyNewPress = true;
          // X (2): Pick up flashlight when near crate, or toggle flashlight once picked up
          // A (0), RB (5), RT (7): Also pick up / toggle flashlight cleanly
          if (i === 2 || i === 0 || i === 5 || i === 7) {
            toggleFlashlightRef.current();
          } else if (i === 11) {
            // R3: Level look pitch back to horizon
            playerState.pitch = 0;
          } else if (i === 3 || i === 8) {
            // Y (3) or View/Back (8): toggle PSX CRT filter
            setPsxFilterOn((prev) => {
              const next = !prev;
              psxFilterRef.current = next;
              return next;
            });
          } else if (i === 9) {
            // Menu/Start (9): toggle HUD controls dock
            setHudExpanded((prev) => !prev);
          }
        }
        if (
          anyNewPress ||
          Math.abs(lx) > 0.2 ||
          Math.abs(ly) > 0.2 ||
          Math.abs(rx) > 0.2 ||
          Math.abs(ry) > 0.2
        ) {
          ensureAudio();
        }
      }

      // Apply Right-Stick Xbox Look
      if (gpLookYaw !== 0) {
        playerState.yaw -= gpLookYaw * 2.55 * dt;
      }
      if (gpLookPitch !== 0) {
        playerState.pitch = Math.max(
          -1.25,
          Math.min(1.25, playerState.pitch - gpLookPitch * 1.85 * dt),
        );
      }

      // Yaw Turn via Q/E/Arrows or Touch Buttons
      const turnInput =
        (keysDown.has('KeyQ') || keysDown.has('ArrowLeft') ? 1 : 0) -
        (keysDown.has('KeyE') && playerState.hasFlashlight
          ? 1
          : 0) -
        (keysDown.has('ArrowRight') ? 1 : 0) +
        touchInputRef.current.turn;
      playerState.yaw += turnInput * 2.15 * dt;

      // Forward / Strafe Input (Keyboard + Touch Joystick + Xbox Left Stick)
      const moveFwd =
        (keysDown.has('KeyW') || keysDown.has('ArrowUp') ? 1 : 0) -
        (keysDown.has('KeyS') || keysDown.has('ArrowDown') ? 1 : 0) +
        touchInputRef.current.forward +
        gpMoveFwd;
      const moveStrafe =
        (keysDown.has('KeyD') ? 1 : 0) -
        (keysDown.has('KeyA') ? 1 : 0) +
        touchInputRef.current.strafe +
        gpMoveStrafe;

      _fwd.set(-Math.sin(playerState.yaw), 0, -Math.cos(playerState.yaw));
      _right.set(Math.cos(playerState.yaw), 0, -Math.sin(playerState.yaw));
      _move.set(0, 0, 0);
      _move.addScaledVector(_fwd, moveFwd);
      _move.addScaledVector(_right, moveStrafe);

      const moveLenSq = _move.lengthSq();
      const isMoving = moveLenSq > 0.001;
      const isSprinting =
        keysDown.has('ShiftLeft') ||
        keysDown.has('ShiftRight') ||
        touchInputRef.current.sprint ||
        touchInputRef.current.joystickSprint ||
        gpSprint;
      const speed = isSprinting ? 4.8 : 3.25;

      if (isMoving) {
        // Respect analog magnitude (0..1) while preventing diagonal faster-than-1 speed
        const mag = Math.min(1, Math.sqrt(moveLenSq));
        _move.normalize().multiplyScalar(speed * mag * dt);
        const nextX = playerState.pos.x + _move.x;
        const nextZ = playerState.pos.z + _move.z;
        if (canOccupy(nextX, playerState.pos.z)) {
          playerState.pos.x = nextX;
        }
        if (canOccupy(playerState.pos.x, nextZ)) {
          playerState.pos.z = nextZ;
        }

        playerState.walkPhase += dt * (isSprinting ? 13.5 : 9.5);
        playerState.stepTimer -= dt;
        if (playerState.stepTimer <= 0) {
          playerState.stepTimer = isSprinting ? 0.34 : 0.48;
          playFx('step');
        }
      }

      // Camera Pose + Head Bob + Handheld Flashlight Sway
      const bobY = isMoving ? Math.sin(playerState.walkPhase) * 0.045 : Math.sin(elapsedTotal * 1.4) * 0.006;
      camera.position.set(
        playerState.pos.x,
        PLAYER_EYE_HEIGHT + bobY,
        playerState.pos.z,
      );
      camera.rotation.y = playerState.yaw;
      camera.rotation.x = playerState.pitch;

      if (playerState.hasFlashlight) {
        const swayX = isMoving
          ? Math.cos(playerState.walkPhase * 0.5) * 0.018
          : Math.cos(elapsedTotal * 1.2) * 0.003;
        const swayY = isMoving
          ? Math.abs(Math.sin(playerState.walkPhase)) * 0.016
          : Math.sin(elapsedTotal * 1.6) * 0.003;
        viewModelHolder.position.set(0.28 + swayX, -0.25 - swayY, -0.42);
      } else {
        // Animate resting flashlight above starter crate
        pickupFlashlightPivot.rotation.y += dt * 0.85;
        pickupFlashlightPivot.position.y =
          0.79 + Math.sin(elapsedTotal * 2.2) * 0.03;

        const crateDist = Math.hypot(
          crateX - playerState.pos.x,
          crateZ - playerState.pos.z,
        );
        const isNear = crateDist <= 3.8;
        if (isNear !== lastNearCheck) {
          lastNearCheck = isNear;
          setNearFlashlight(isNear);
        }
        // Auto-grab only when stepping right up against the flashlight
        if (crateDist <= 1.15) {
          equipFlashlight();
        }
      }

      // Subtle sputtering ceiling fluorescents
      for (const f of flickerLights) {
        const n = Math.sin(elapsedTotal * 11 + f.phase) * Math.sin(elapsedTotal * 27 + f.phase * 0.5);
        f.light.intensity = n > 0.72 ? f.baseIntensity * 0.2 : f.baseIntensity;
      }

      // Rotate & Check Key Collection + Random Respawn
      for (const slot of keySlots) {
        slot.group.rotation.y += dt * 1.8;
        slot.group.position.y =
          0.92 + Math.sin(elapsedTotal * 2.6 + slot.phase) * 0.09;

        const keyDist = Math.hypot(
          slot.group.position.x - playerState.pos.x,
          slot.group.position.z - playerState.pos.z,
        );
        if (keyDist <= 1.45) {
          playFx('pickup');
          localKeysFound += 1;
          sessionRunIdRef.count += 1;
          const isNewSession = !sessionRunIdRef.hasLoggedFirstKey;
          sessionRunIdRef.hasLoggedFirstKey = true;

          setSessionKeys(localKeysFound);
          setSessionShards(localKeysFound * BACKROOMS_STARS_PER_KEY);
          setPickupBanner(
            `Key Collected · +${BACKROOMS_STARS_PER_KEY} Shards (+${BACKROOMS_STARS_PER_KEY} ⭐)`,
          );

          const uniqueRunId = `backrooms_${sessionRunIdRef.nonce}_${sessionRunIdRef.count}`;
          void onRunCompleteRef.current(localKeysFound, uniqueRunId, {
            keysDelta: 1,
            isNewSession,
          });

          // Immediately respawn this key at a new random walkable room far from the player
          const nextCell = pickRandomFreeKeyCell(slot.id);
          slot.cell = nextCell;
          const [nx, nz] = cellToWorld(nextCell.gx, nextCell.gz);
          slot.group.position.set(nx, 0.92, nz);
        }
      }

      // Sync PSX Vertex Snap uniform + adaptive pixelRatio
      const psxActive = psxFilterRef.current;
      psxUniforms.uPsxEnabled.value = psxActive ? 1.0 : 0.0;
      if (psxActive !== lastResizePsx) {
        lastResizePsx = psxActive;
        syncRendererPixelRatio(psxActive);
        resize();
      }

      if (psxActive) {
        renderer.setRenderTarget(rtPsx);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCam);
      } else {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }

      afterDraw(tick);
    };

    afterDraw(tick);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (pacingTimer) window.clearTimeout(pacingTimer);
      ro.disconnect();

      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointerup', onWindowPointerUp);
      window.removeEventListener('pointercancel', onWindowPointerUp);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.domElement.removeEventListener('pointerdown', onCanvasPointerDown);
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        onContextLost,
      );

      if (document.pointerLockElement === renderer.domElement) {
        document.exitPointerLock?.();
      }

      if (audioCtx) {
        void audioCtx.close().catch(() => {});
      }

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });

      trackedTextures.forEach((t) => t.dispose());
      postQuad.geometry.dispose();
      postMat.dispose();
      rtPsx.dispose();
      envRt.dispose();
      roomEnv.dispose();
      pmremGen.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-[520px] rounded-2xl border border-rose-400/25 bg-[#09090b] flex flex-col items-center justify-center p-6 text-center gap-3">
        <p className="text-sm font-semibold text-rose-200">{webglError}</p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[520px] sm:h-[62vh] min-h-[460px] rounded-2xl overflow-hidden border border-white/15 bg-[#040402] select-none">
      {/* Isolated WebGL Mount Point (Zero React children inside ref node) */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Center Minimal Reticle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div
          className={`w-1.5 h-1.5 rounded-full transition-colors ${
            nearFlashlight && !hasFlashlight
              ? 'bg-amber-300 scale-150 shadow-[0_0_8px_rgba(252,211,77,0.9)]'
              : 'bg-white/45'
          }`}
        />
      </div>

      {/* Top-Left Compact PSX Counters (No backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-1.5">
        <div className="bg-[#09090b]/85 border border-white/15 rounded-lg px-3 py-1.5 flex items-center gap-4 text-xs tabular-nums">
          <div className="flex items-center gap-1.5">
            <span className="text-white/55">Keys</span>
            <span className="font-bold text-amber-300">{sessionKeys}</span>
          </div>
          <div className="w-px h-3.5 bg-white/15" />
          <div className="flex items-center gap-1.5">
            <span className="text-white/55">Shards</span>
            <span className="font-bold text-emerald-300">
              +{sessionShards.toLocaleString()}
            </span>
          </div>
          <div className="hidden sm:block w-px h-3.5 bg-white/15" />
          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-white/55">Best</span>
            <span className="font-semibold text-white/90">
              {Math.max(bestKeys, sessionKeys)}
            </span>
          </div>
          <div className="hidden md:block w-px h-3.5 bg-white/15" />
          <div className="hidden md:flex items-center gap-1.5">
            <span className="text-white/55">Career</span>
            <span className="font-semibold text-white/90">
              {totalKeys + sessionKeys}
            </span>
          </div>
        </div>

        <div className="text-[11px] font-medium text-white/60 px-1">
          {!hasFlashlight
            ? gamepadConnected || isXboxBrowser
              ? 'Walk to the crate and press X to pick up the flashlight (+100 Shards/key)'
              : 'Find the flashlight ahead on the crate (+100 Shards per key)'
            : '3 keys active · Collecting one spawns a new random key (+100 Shards)'}
        </div>
        {isXboxBrowser && !gamepadConnected && (
          <div className="text-[10px] font-medium text-emerald-300/85 bg-[#09090b]/85 border border-emerald-400/30 rounded-md px-2 py-0.5 max-w-fit">
            Xbox Edge: Press Menu (☰) → Use game controls if sticks move cursor
          </div>
        )}
      </div>

      {/* Top-Right Compact Mode / Input Status */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 sm:gap-2">
        {(gamepadConnected || isXboxBrowser) && (
          <span
            title="Xbox Controller: LS Move · RS Look · X Pick Up / Light · RT/A Light · LT/L3 Sprint · Y PSX"
            className="px-2 py-1 rounded-lg border border-emerald-400/45 bg-emerald-500/20 text-[11px] font-semibold text-emerald-200 select-none"
          >
            {gamepadConnected ? 'Xbox Pad' : 'Xbox Edge'}
          </span>
        )}
        <button
          type="button"
          onClick={togglePsxFilter}
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
            psxFilterOn
              ? 'bg-amber-400/20 border-amber-300/45 text-amber-200'
              : 'bg-[#09090b]/85 border-white/15 text-white/75 hover:text-white'
          }`}
          title="Toggle PSX / PS1 filter (P)"
        >
          PSX: {psxFilterOn ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={() => setTouchPadOpen((v) => !v)}
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
            touchPadOpen
              ? 'bg-sky-400/20 border-sky-300/45 text-sky-200'
              : 'bg-[#09090b]/85 border-white/15 text-white/75 hover:text-white'
          }`}
          title="Toggle on-screen touch controls"
        >
          Pad
        </button>
      </div>

      {/* Flashlight Pickup Prompt */}
      {!hasFlashlight && nearFlashlight && (
        <div className="absolute inset-x-0 bottom-20 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => grabFlashlightRef.current()}
            className="pointer-events-auto px-4 py-2 rounded-lg bg-[#09090b]/95 border border-amber-300/60 text-xs font-semibold text-amber-200 hover:bg-amber-400/20 transition-colors cursor-pointer shadow-lg inline-flex items-center gap-2"
          >
            {(gamepadConnected || isXboxBrowser) ? (
              <>
                <span className="w-5 h-5 rounded-full bg-[#1d7ff2] text-white font-black text-[11px] inline-flex items-center justify-center shadow">
                  X
                </span>
                <span>Press X to Pick Up Flashlight</span>
              </>
            ) : isTouchDevice ? (
              <span>Tap to Grab Flashlight</span>
            ) : (
              <span>Press E or Click to Grab Flashlight</span>
            )}
          </button>
        </div>
      )}

      {/* Key / Flashlight Collection Toast */}
      {pickupBanner && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg bg-[#09090b]/90 border border-amber-400/50 text-xs font-semibold text-amber-200 shadow-lg whitespace-nowrap">
          {pickupBanner}
        </div>
      )}

      {/* Multi-Touch Virtual Joystick (Left) + Action Controls (Right) */}
      {touchPadOpen && (
        <>
          <div
            role="application"
            aria-label="Virtual movement joystick"
            onPointerDown={(e) => {
              e.stopPropagation();
              joystickPointerIdRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if unsupported
              }
              updateTouchJoystick(e.currentTarget, e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              updateTouchJoystick(e.currentTarget, e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              e.stopPropagation();
              resetTouchJoystick();
            }}
            onPointerCancel={(e) => {
              if (joystickPointerIdRef.current !== e.pointerId) return;
              resetTouchJoystick();
            }}
            style={{ touchAction: 'none' }}
            className="absolute bottom-14 left-3 w-28 h-28 rounded-full bg-[#09090b]/70 border border-white/20 flex items-center justify-center select-none"
          >
            <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none flex items-center justify-center">
              <div
                ref={joystickKnobRef}
                className="w-11 h-11 rounded-full bg-white/25 border border-white/45 shadow-md will-change-transform pointer-events-none"
              />
            </div>
          </div>

          <div
            style={{ touchAction: 'none' }}
            className="absolute bottom-14 right-3 flex flex-col items-end gap-2 select-none"
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchInputRef.current.turn = 1;
                }}
                onPointerUp={() => {
                  touchInputRef.current.turn = 0;
                }}
                onPointerCancel={() => {
                  touchInputRef.current.turn = 0;
                }}
                onPointerLeave={() => {
                  touchInputRef.current.turn = 0;
                }}
                className="w-10 h-10 rounded-xl bg-[#09090b]/80 border border-white/20 text-sm font-bold text-white active:bg-white/25 cursor-pointer"
                aria-label="Turn left"
              >
                ↺
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchInputRef.current.turn = -1;
                }}
                onPointerUp={() => {
                  touchInputRef.current.turn = 0;
                }}
                onPointerCancel={() => {
                  touchInputRef.current.turn = 0;
                }}
                onPointerLeave={() => {
                  touchInputRef.current.turn = 0;
                }}
                className="w-10 h-10 rounded-xl bg-[#09090b]/80 border border-white/20 text-sm font-bold text-white active:bg-white/25 cursor-pointer"
                aria-label="Turn right"
              >
                ↻
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTouchSprintOn((v) => !v);
                }}
                className={`h-11 px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                  touchSprintOn
                    ? 'bg-sky-400/25 border-sky-300/60 text-sky-100'
                    : 'bg-[#09090b]/80 border-white/20 text-white/85 active:bg-white/20'
                }`}
              >
                {touchSprintOn ? 'Sprint: ON' : 'Sprint'}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFlashlightRef.current();
                }}
                disabled={!hasFlashlight && !nearFlashlight}
                className={`h-11 px-3.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  !hasFlashlight && nearFlashlight
                    ? 'bg-amber-400/25 border-amber-300/70 text-amber-100'
                    : flashlightOn
                      ? 'bg-amber-300 text-black border-amber-200'
                      : 'bg-[#09090b]/80 border-white/20 text-white active:bg-white/20'
                }`}
              >
                {!hasFlashlight
                  ? nearFlashlight
                    ? 'Grab Light'
                    : 'No Light'
                  : flashlightOn
                    ? 'Light: ON'
                    : 'Light: OFF'}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 max-w-[calc(100%-1.5rem)]">
        {hudExpanded ? (
          <div className="bg-[#09090b]/85 border border-white/15 rounded-xl px-3 py-1.5 flex flex-wrap items-center justify-center gap-2.5 text-[11px] text-white/85 whitespace-nowrap">
            <button
              type="button"
              onClick={() => toggleFlashlightRef.current()}
              disabled={!hasFlashlight}
              className={`px-2.5 py-1 rounded-md border font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                flashlightOn
                  ? 'bg-amber-300 text-black border-amber-200'
                  : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
              }`}
            >
              {hasFlashlight
                ? `Flashlight: ${flashlightOn ? 'ON' : 'OFF'} (F)`
                : 'No Flashlight Yet'}
            </button>

            <span className="hidden sm:inline text-white/65">
              {gamepadConnected || isXboxBrowser
                ? 'LS Move · RS Look · X Pick Up/Light · RT/A Light · LT/L3 Sprint · Y PSX'
                : pointerLocked
                  ? 'WASD Move · Mouse Look · ESC Release'
                  : touchPadOpen && isTouchDevice
                    ? 'Stick Move · Drag Screen Look'
                    : 'Click / Drag Look · WASD Move · Shift Sprint'}
            </span>

            <button
              type="button"
              onClick={() => setHudExpanded(false)}
              className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white/75 text-[10px] font-medium cursor-pointer"
              title="Collapse controls (H)"
            >
              Hide
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setHudExpanded(true)}
            className="bg-[#09090b]/85 border border-white/15 rounded-lg px-3 py-1 text-[11px] font-medium text-white/80 hover:text-white cursor-pointer"
          >
            Controls (H)
          </button>
        )}
      </div>
    </div>
  );
}
