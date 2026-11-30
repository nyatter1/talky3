declare module 'gifenc' {
  export interface GifEncoderOptions {
    auto?: boolean;
  }

  export interface FrameOptions {
    delay?: number;
    transparent?: boolean;
    transparentIndex?: number;
    dispose?: number;
    palette?: number[][];
  }

  export interface GifEncoder {
    writeFrame(
      index: Uint8Array,
      width: number,
      height: number,
      options?: FrameOptions,
    ): void;
    finish(): void;
    bytes(): Uint8Array;
  }

  export function GIFEncoder(options?: GifEncoderOptions): GifEncoder;
  export function quantize(
    rgba: Uint8ClampedArray | Uint8Array,
    maxColors: number,
    options?: { format?: string; clearAlpha?: boolean; clearAlphaThreshold?: number },
  ): number[][];
  export function applyPalette(
    rgba: Uint8ClampedArray | Uint8Array,
    palette: number[][],
    format?: string,
  ): Uint8Array;
}

declare module 'gifuct-js' {
  export interface ParsedGif {
    lsd: {
      width: number;
      height: number;
    };
  }

  export interface DecodedGifFrame {
    dims: {
      width: number;
      height: number;
      top: number;
      left: number;
    };
    delay: number;
    disposalType: number;
    patch: Uint8ClampedArray;
    transparentIndex?: number;
  }

  export function parseGIF(arrayBuffer: ArrayBuffer): ParsedGif;
  export function decompressFrames(
    gif: ParsedGif,
    buildImagePatch?: boolean,
  ): DecodedGifFrame[];
}
