import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { decompressFrames, parseGIF } from 'gifuct-js';

export type MediaKind = 'avatar' | 'banner' | 'server-icon' | 'channel-emoji' | 'badge';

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
    kind === 'banner'
      ? 680
      : kind === 'channel-emoji' || kind === 'badge'
        ? 96
        : 256;
  const outH =
    kind === 'banner'
      ? 240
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

export async function dataUrlToBlob(srcUrl: string): Promise<Blob> {
  const response = await fetch(srcUrl);
  return await response.blob();
}

/**
 * Downscales and quantizes animated GIFs when oversized to save storage & bandwidth,
 * while preserving animation frames and returning the smaller blob.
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
      kind === 'banner'
        ? 480
        : kind === 'channel-emoji' || kind === 'badge'
          ? 96
          : 240;
    const needsResize = srcW > maxDim || srcH > maxDim;
    const needsSizeTrim = originalBlob.size > 450 * 1024;

    if (!needsResize && !needsSizeTrim) {
      return originalBlob;
    }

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

        const rgba = outCtx.getImageData(0, 0, dstW, dstH).data;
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
    return compressedBlob.size < originalBlob.size ? compressedBlob : originalBlob;
  } catch {
    return originalBlob;
  }
}
