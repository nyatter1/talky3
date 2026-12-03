import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { decompressFrames, parseGIF } from 'gifuct-js';

export type MediaKind =
  | 'avatar'
  | 'banner'
  | 'profile-bg'
  | 'server-bg'
  | 'server-icon'
  | 'channel-emoji'
  | 'badge';

export interface StaticCropParams {
  img: HTMLImageElement;
  kind: MediaKind;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export async function compressStaticCropToBlob({
  img,
  kind,
  scale,
  offsetX,
  offsetY,
}: StaticCropParams): Promise<Blob> {
  const outW =
    kind === 'server-bg'
      ? 1440
      : kind === 'banner'
        ? 680
        : kind === 'profile-bg'
          ? 540
          : kind === 'channel-emoji' || kind === 'badge'
            ? 96
            : 256;
  const outH =
    kind === 'server-bg'
      ? 900
      : kind === 'banner'
        ? 240
        : kind === 'profile-bg'
          ? 600
          : kind === 'channel-emoji' || kind === 'badge'
            ? 96
            : 256;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const natW = img.naturalWidth || outW;
  const natH = img.naturalHeight || outH;
  const coverScale = Math.max(outW / natW, outH / natH);
  const drawW = natW * coverScale * scale;
  const drawH = natH * coverScale * scale;
  const centerX = outW / 2 + (offsetX / 100) * outW;
  const centerY = outH / 2 + (offsetY / 100) * outH;

  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.82),
  );
  if (webpBlob && webpBlob.size > 0) {
    return webpBlob;
  }

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!pngBlob) {
    throw new Error('Could not encode image.');
  }
  return pngBlob;
}

export async function compressChannelEmojiImage(srcUrl: string): Promise<Blob> {
  const img = new Image();
  img.src = srcUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load emoji image.'));
  });

  const maxDim = 96;
  const natW = img.naturalWidth || maxDim;
  const natH = img.naturalHeight || maxDim;
  const scale = Math.min(1, maxDim / Math.max(natW, natH));
  const outW = Math.max(16, Math.round(natW * scale));
  const outH = Math.max(16, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return dataUrlToBlob(srcUrl);
  }
  ctx.clearRect(0, 0, outW, outH);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, outW, outH);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.84),
  );
  return blob && blob.size > 0 ? blob : dataUrlToBlob(srcUrl);
}

export type BadgeBackgroundType = 'white' | 'green' | 'black';

function classifyOuterBgPixel(
  r: number,
  g: number,
  b: number,
): BadgeBackgroundType | null {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;

  if (g >= 75 && g - Math.max(r, b) >= 26 && g > r * 1.22 && g > b * 1.22) {
    return 'green';
  }
  if (min >= 212 && chroma <= 40) {
    return 'white';
  }
  if (max <= 48 && chroma <= 32) {
    return 'black';
  }
  return null;
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function matchesDetectedBg(
  r: number,
  g: number,
  b: number,
  bgType: BadgeBackgroundType,
  bgRef: [number, number, number],
): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const dist = colorDistance(r, g, b, bgRef[0], bgRef[1], bgRef[2]);

  if (bgType === 'white') {
    return (
      (min >= 195 && chroma <= 48) ||
      (dist <= 64 && chroma <= 52 && min >= 180)
    );
  }
  if (bgType === 'black') {
    return (
      (max <= 58 && chroma <= 38) ||
      (dist <= 62 && chroma <= 42 && max <= 72)
    );
  }
  return (
    (g >= 65 && g - Math.max(r, b) >= 20 && g > r * 1.15 && g > b * 1.15) ||
    (dist <= 72 && g > Math.max(r, b) + 12)
  );
}

export function detectOuterBadgeBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { bgType: BadgeBackgroundType; bgRef: [number, number, number] } | null {
  if (width < 2 || height < 2) return null;

  let totalPerimeter = 0;
  let transparentPerimeter = 0;
  let opaquePerimeter = 0;

  const counts: Record<BadgeBackgroundType, number> = {
    white: 0,
    green: 0,
    black: 0,
  };
  const sums: Record<BadgeBackgroundType, [number, number, number]> = {
    white: [0, 0, 0],
    green: [0, 0, 0],
    black: [0, 0, 0],
  };

  const inspect = (x: number, y: number) => {
    totalPerimeter += 1;
    const o = (y * width + x) * 4;
    const a = data[o + 3];
    if (a < 140) {
      transparentPerimeter += 1;
      return;
    }
    opaquePerimeter += 1;
    const r = data[o];
    const g = data[o + 1];
    const b = data[o + 2];
    const kind = classifyOuterBgPixel(r, g, b);
    if (kind) {
      counts[kind] += 1;
      sums[kind][0] += r;
      sums[kind][1] += g;
      sums[kind][2] += b;
    }
  };

  for (let x = 0; x < width; x++) {
    inspect(x, 0);
    if (height > 1) inspect(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    inspect(0, y);
    if (width > 1) inspect(width - 1, y);
  }

  if (totalPerimeter === 0 || opaquePerimeter === 0) return null;
  if (transparentPerimeter / totalPerimeter >= 0.85) return null;

  const candidates: BadgeBackgroundType[] = ['green', 'white', 'black'];
  let bestType: BadgeBackgroundType | null = null;
  let bestCount = 0;
  for (const t of candidates) {
    if (counts[t] > bestCount) {
      bestCount = counts[t];
      bestType = t;
    }
  }

  if (!bestType || bestCount / opaquePerimeter < 0.25) {
    return null;
  }

  const s = sums[bestType];
  return {
    bgType: bestType,
    bgRef: [
      Math.round(s[0] / bestCount),
      Math.round(s[1] / bestCount),
      Math.round(s[2] / bestCount),
    ],
  };
}

/**
 * Removes ONLY the edge-connected outer background (white, green, or black) via 4-way
 * flood-fill starting from the image perimeter. Any matching colors enclosed inside the
 * badge artwork are preserved intact.
 */
export function removeOuterBadgeBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  forcedConfig?: { bgType: BadgeBackgroundType; bgRef: [number, number, number] } | null,
): BadgeBackgroundType | null {
  const detected =
    forcedConfig !== undefined
      ? forcedConfig
      : detectOuterBadgeBackground(data, width, height);
  if (!detected) return null;

  const { bgType, bgRef } = detected;
  const total = width * height;
  const visited = new Uint8Array(total);
  const removedMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const tryEnqueue = (x: number, y: number) => {
    const idx = y * width + x;
    if (visited[idx]) return;
    const o = idx * 4;
    const a = data[o + 3];
    if (a < 20) {
      visited[idx] = 1;
      queue[tail++] = idx;
      return;
    }
    if (matchesDetectedBg(data[o], data[o + 1], data[o + 2], bgType, bgRef)) {
      visited[idx] = 1;
      removedMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    tryEnqueue(x, 0);
    if (height > 1) tryEnqueue(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    tryEnqueue(0, y);
    if (width > 1) tryEnqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;

    if (x > 0) tryEnqueue(x - 1, y);
    if (x + 1 < width) tryEnqueue(x + 1, y);
    if (y > 0) tryEnqueue(x, y - 1);
    if (y + 1 < height) tryEnqueue(x, y + 1);
  }

  let removedCount = 0;
  for (let i = 0; i < total; i++) {
    if (removedMask[i]) {
      data[i * 4 + 3] = 0;
      removedCount += 1;
    }
  }

  if (removedCount === 0) return null;

  // Clean 1px anti-aliased fringe & color spill strictly on boundary pixels touching removed background
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (removedMask[idx]) continue;
      const o = idx * 4;
      const a = data[o + 3];
      if (a < 20) continue;

      const touchesRemoved =
        (x > 0 && removedMask[idx - 1] === 1) ||
        (x + 1 < width && removedMask[idx + 1] === 1) ||
        (y > 0 && removedMask[idx - width] === 1) ||
        (y + 1 < height && removedMask[idx + width] === 1);

      if (!touchesRemoved) continue;

      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const dist = colorDistance(r, g, b, bgRef[0], bgRef[1], bgRef[2]);

      if (bgType === 'green') {
        const maxRB = Math.max(r, b);
        if (g > maxRB) {
          data[o + 1] = Math.round(maxRB + (g - maxRB) * 0.2);
        }
        if (dist < 105 && g > maxRB + 6) {
          const factor = Math.min(1, Math.max(0.22, (dist - 40) / 65));
          data[o + 3] = Math.round(a * factor);
        }
      } else {
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        if (chroma <= 45 && dist < 85) {
          const factor = Math.min(1, Math.max(0.2, (dist - 28) / 57));
          data[o + 3] = Math.round(a * factor);
        }
      }
    }
  }

  return bgType;
}

export async function compressBadgeImage(srcUrl: string): Promise<{
  blob: Blob;
  removedBackground: BadgeBackgroundType | null;
}> {
  const img = new Image();
  img.src = srcUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not load badge image.'));
  });

  const natW = img.naturalWidth || 96;
  const natH = img.naturalHeight || 96;

  // Step 1: work at up to 256px for accurate perimeter flood-fill before downsampling
  const workScale = Math.min(1, 256 / Math.max(natW, natH));
  const workW = Math.max(16, Math.round(natW * workScale));
  const workH = Math.max(16, Math.round(natH * workScale));

  const workCanvas = document.createElement('canvas');
  workCanvas.width = workW;
  workCanvas.height = workH;
  const workCtx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!workCtx) {
    return { blob: await dataUrlToBlob(srcUrl), removedBackground: null };
  }

  workCtx.clearRect(0, 0, workW, workH);
  workCtx.imageSmoothingEnabled = true;
  workCtx.imageSmoothingQuality = 'high';
  workCtx.drawImage(img, 0, 0, workW, workH);

  const imgData = workCtx.getImageData(0, 0, workW, workH);
  const removedBackground = removeOuterBadgeBackground(
    imgData.data,
    workW,
    workH,
  );
  if (removedBackground) {
    workCtx.putImageData(imgData, 0, 0);
  }

  // Step 2: downsample cleanly to <= 96px PNG to preserve crisp lossless alpha edges
  const outScale = Math.min(1, 96 / Math.max(workW, workH));
  const outW = Math.max(16, Math.round(workW * outScale));
  const outH = Math.max(16, Math.round(workH * outScale));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) {
    return { blob: await dataUrlToBlob(srcUrl), removedBackground };
  }

  outCtx.clearRect(0, 0, outW, outH);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(workCanvas, 0, 0, outW, outH);

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob(resolve, 'image/png'),
  );
  if (pngBlob && pngBlob.size > 0) {
    return { blob: pngBlob, removedBackground };
  }

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    outCanvas.toBlob(resolve, 'image/webp', 0.92),
  );
  return {
    blob: webpBlob && webpBlob.size > 0 ? webpBlob : await dataUrlToBlob(srcUrl),
    removedBackground,
  };
}

export async function dataUrlToBlob(srcUrl: string): Promise<Blob> {
  const response = await fetch(srcUrl);
  return await response.blob();
}

/**
 * Downscales and quantizes animated GIFs when oversized to save storage & bandwidth,
 * while preserving animation frames and returning the smaller blob.
 * When kind === 'badge', also auto-removes detected outer white/green/black backgrounds.
 */
export async function compressGifFromUrl(
  srcUrl: string,
  kind: MediaKind,
): Promise<Blob> {
  const originalBlob = await dataUrlToBlob(srcUrl);

  try {
    const buffer = await originalBlob.arrayBuffer();
    const gif = parseGIF(buffer);
    const frames = decompressFrames(gif, true);
    if (!frames || frames.length === 0) {
      return originalBlob;
    }

    const srcW = gif.lsd.width || frames[0].dims.width;
    const srcH = gif.lsd.height || frames[0].dims.height;
    const maxDim =
      kind === 'server-bg'
        ? 720
        : kind === 'banner' || kind === 'profile-bg'
          ? 480
          : kind === 'channel-emoji' || kind === 'badge'
            ? 96
            : 240;
    const needsResize = srcW > maxDim || srcH > maxDim;
    const needsSizeTrim = originalBlob.size > 450 * 1024;
    const isBadge = kind === 'badge';

    const downScale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const dstW = Math.max(32, Math.round(srcW * downScale));
    const dstH = Math.max(32, Math.round(srcH * downScale));

    const compCanvas = document.createElement('canvas');
    compCanvas.width = srcW;
    compCanvas.height = srcH;
    const compCtx = compCanvas.getContext('2d');

    const outCanvas = document.createElement('canvas');
    outCanvas.width = dstW;
    outCanvas.height = dstH;
    const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });

    const patchCanvas = document.createElement('canvas');
    const patchCtx = patchCanvas.getContext('2d');

    if (!compCtx || !outCtx || !patchCtx) {
      return originalBlob;
    }

    // For badges, inspect frame 0 first to detect outer white/green/black background
    let badgeBgConfig:
      | { bgType: BadgeBackgroundType; bgRef: [number, number, number] }
      | null = null;
    if (isBadge) {
      const f0 = frames[0];
      patchCanvas.width = f0.dims.width;
      patchCanvas.height = f0.dims.height;
      const f0Patch = patchCtx.createImageData(f0.dims.width, f0.dims.height);
      f0Patch.data.set(f0.patch);
      patchCtx.putImageData(f0Patch, 0, 0);
      compCtx.clearRect(0, 0, srcW, srcH);
      compCtx.drawImage(patchCanvas, f0.dims.left, f0.dims.top);
      outCtx.clearRect(0, 0, dstW, dstH);
      outCtx.drawImage(compCanvas, 0, 0, dstW, dstH);
      const f0Data = outCtx.getImageData(0, 0, dstW, dstH);
      badgeBgConfig = detectOuterBadgeBackground(f0Data.data, dstW, dstH);
      compCtx.clearRect(0, 0, srcW, srcH);
    }

    if (!needsResize && !needsSizeTrim && !badgeBgConfig) {
      return originalBlob;
    }

    const encoder = GIFEncoder();
    const step = frames.length > 48 ? 2 : 1;
    let accumulatedDelay = 0;

    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      const { width, height, left, top } = frame.dims;

      patchCanvas.width = width;
      patchCanvas.height = height;
      const patchImageData = patchCtx.createImageData(width, height);
      patchImageData.data.set(frame.patch);
      patchCtx.putImageData(patchImageData, 0, 0);

      let prevSnapshot: ImageData | null = null;
      if (frame.disposalType === 3) {
        prevSnapshot = compCtx.getImageData(0, 0, srcW, srcH);
      }

      compCtx.drawImage(patchCanvas, left, top);
      accumulatedDelay += Math.max(20, frame.delay || 80);

      const isLast = i === frames.length - 1;
      if (i % step === 0 || isLast) {
        outCtx.clearRect(0, 0, dstW, dstH);
        outCtx.imageSmoothingEnabled = true;
        outCtx.imageSmoothingQuality = 'medium';
        outCtx.drawImage(compCanvas, 0, 0, dstW, dstH);

        const imgData = outCtx.getImageData(0, 0, dstW, dstH);
        if (badgeBgConfig) {
          removeOuterBadgeBackground(imgData.data, dstW, dstH, badgeBgConfig);
        }
        const rgba = imgData.data;
        const palette = quantize(rgba, 128, {
          format: 'rgba4444',
          clearAlpha: true,
        });
        const indexed = applyPalette(rgba, palette, 'rgba4444');
        const transparentIndex = palette.findIndex((c) => c[3] === 0);

        encoder.writeFrame(indexed, dstW, dstH, {
          palette,
          delay: Math.max(40, accumulatedDelay),
          transparent: transparentIndex >= 0,
          transparentIndex: transparentIndex >= 0 ? transparentIndex : 0,
          dispose: 2,
        });
        accumulatedDelay = 0;
      }

      if (frame.disposalType === 2) {
        compCtx.clearRect(left, top, width, height);
      } else if (frame.disposalType === 3 && prevSnapshot) {
        compCtx.putImageData(prevSnapshot, 0, 0);
      }
    }

    encoder.finish();
    const bytes = encoder.bytes();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const compressedBlob = new Blob([copy], { type: 'image/gif' });
    if (badgeBgConfig) {
      return compressedBlob;
    }
    return compressedBlob.size < originalBlob.size ? compressedBlob : originalBlob;
  } catch {
    return originalBlob;
  }
}

export async function compressChatImageFile(file: File): Promise<{
  blob: Blob;
  isGif: boolean;
  width?: number;
  height?: number;
}> {
  const isGif =
    file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');

  if (isGif) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = objectUrl;
      await new Promise<void>((resolve) => {
        img.onload = () => resolve();
        img.onerror = () => resolve();
      });
      const width = img.naturalWidth || undefined;
      const height = img.naturalHeight || undefined;
      if (file.size <= 4 * 1024 * 1024) {
        return { blob: file, isGif: true, width, height };
      }
      const compressed = await compressGifFromUrl(objectUrl, 'banner');
      return { blob: compressed, isGif: true, width, height };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = objectUrl;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not decode image file.'));
    });

    const natW = img.naturalWidth || 1200;
    const natH = img.naturalHeight || 1200;
    const maxDim = 1600;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const outW = Math.max(1, Math.round(natW * scale));
    const outH = Math.max(1, Math.round(natH * scale));

    // Skip re-encoding reasonably sized WebP/JPEG/PNG files unless oversized
    if (scale === 1 && file.size <= 1.2 * 1024 * 1024) {
      return { blob: file, isGif: false, width: natW, height: natH };
    }

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { blob: file, isGif: false, width: natW, height: natH };
    }

    ctx.clearRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, outW, outH);

    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', 0.86),
    );
    if (webpBlob && webpBlob.size > 0 && webpBlob.size < file.size) {
      return { blob: webpBlob, isGif: false, width: outW, height: outH };
    }

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (pngBlob && pngBlob.size > 0 && pngBlob.size < file.size) {
      return { blob: pngBlob, isGif: false, width: outW, height: outH };
    }

    return { blob: file, isGif: false, width: natW, height: natH };
  } catch {
    return { blob: file, isGif: false };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

