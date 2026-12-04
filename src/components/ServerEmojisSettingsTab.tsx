import { useRef, useState } from 'react';
import { ImagePlus, Sparkles, Trash2, Upload } from 'lucide-react';
import {
  MAX_BOOSTED_SERVER_EMOJIS,
  MAX_SERVER_EMOJIS,
  sanitizeEmojiShortcode,
  type ServerCustomEmoji,
} from '../lib/emojis';
import { uploadMediaToCloudinary } from '../lib/cloudinary';
import {
  compressChannelEmojiImage,
  compressGifFromUrl,
} from '../lib/mediaCompression';

interface ServerEmojisSettingsTabProps {
  serverName: string;
  userId: string;
  emojis: ServerCustomEmoji[];
  isOwner: boolean;
  maxEmojis?: number;
  boostLevel?: number;
  onOpenBoosts?: () => void;
  onChangeEmojis: (nextEmojis: ServerCustomEmoji[]) => void;
  onTrackUploadedUrl?: (url: string) => void;
  onDiscardUploadedUrl?: (url: string) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read image file.'));
      }
    };
    reader.onerror = () => reject(reader.error || new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

function buildUniqueShortcode(
  rawBase: string,
  existingNames: Set<string>,
  fallbackIndex: number,
): string {
  let base = sanitizeEmojiShortcode(rawBase);
  if (base.length < 2) {
    base = `emoji_${fallbackIndex}`;
  }
  if (!existingNames.has(base)) {
    return base;
  }
  let suffix = 2;
  while (existingNames.has(`${base.slice(0, 28)}_${suffix}`)) {
    suffix += 1;
  }
  return `${base.slice(0, 28)}_${suffix}`;
}

export function ServerEmojisSettingsTab({
  serverName,
  userId,
  emojis,
  isOwner,
  maxEmojis = MAX_SERVER_EMOJIS,
  boostLevel = 0,
  onOpenBoosts,
  onChangeEmojis,
  onTrackUploadedUrl,
  onDiscardUploadedUrl,
}: ServerEmojisSettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');

  const effectiveMaxEmojis = Math.max(MAX_SERVER_EMOJIS, Math.min(MAX_BOOSTED_SERVER_EMOJIS, maxEmojis));
  const remainingSlots = Math.max(0, effectiveMaxEmojis - emojis.length);

  async function handleFiles(fileList: FileList | File[]) {
    if (!isOwner || uploading) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    if (emojis.length >= effectiveMaxEmojis) {
      setError(`This server already uses all ${effectiveMaxEmojis} custom emoji slots.`);
      return;
    }

    const slice = files.slice(0, effectiveMaxEmojis - emojis.length);
    setError('');
    setUploading(true);

    try {
      const nextList = [...emojis];
      const usedNames = new Set(nextList.map((e) => e.name.toLowerCase()));

      for (const file of slice) {
        const isGif =
          file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
        if (!file.type.startsWith('image/') && !isGif) {
          setError(`"${file.name}" is not a supported image (PNG, JPG, WebP, or GIF).`);
          continue;
        }
        if (file.size > 6 * 1024 * 1024) {
          setError(`"${file.name}" is too large. Please keep emojis under 6 MB.`);
          continue;
        }

        const dataUrl = await readFileAsDataUrl(file);
        const blob = isGif
          ? await compressGifFromUrl(dataUrl, 'channel-emoji')
          : await compressChannelEmojiImage(dataUrl);

        const cloudUrl = await uploadMediaToCloudinary(
          blob,
          'channel-emoji',
          isGif,
          file.name,
        );
        onTrackUploadedUrl?.(cloudUrl);

        const rawStem = file.name.replace(/\.[^.]+$/, '');
        const shortcode = buildUniqueShortcode(
          rawStem,
          usedNames,
          nextList.length + 1,
        );
        usedNames.add(shortcode);

        const newEmoji: ServerCustomEmoji = {
          id: `ce_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: shortcode,
          url: cloudUrl,
          ...(isGif ? { animated: true } : {}),
          createdBy: userId,
          createdAt: Date.now(),
        };
        nextList.push(newEmoji);
      }

      onChangeEmojis(nextList.slice(0, effectiveMaxEmojis));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not upload custom emoji.',
      );
    } finally {
      setUploading(false);
    }
  }

  function handleRename(id: string, rawInput: string) {
    const cleaned = rawInput
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 32);
    onChangeEmojis(
      emojis.map((e) => (e.id === id ? { ...e, name: cleaned } : e)),
    );
  }

  function handleBlurName(id: string) {
    const used = new Set(
      emojis
        .filter((e) => e.id !== id)
        .map((e) => e.name.toLowerCase()),
    );
    const target = emojis.find((e) => e.id === id);
    if (!target) return;
    const finalized = buildUniqueShortcode(target.name, used, 1);
    if (finalized !== target.name) {
      onChangeEmojis(
        emojis.map((e) => (e.id === id ? { ...e, name: finalized } : e)),
      );
    }
  }

  function handleDelete(emoji: ServerCustomEmoji) {
    onDiscardUploadedUrl?.(emoji.url);
    onChangeEmojis(emojis.filter((e) => e.id !== emoji.id));
  }

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void handleFiles(e.target.files);
          }
          e.currentTarget.value = '';
        }}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1
            className="text-[18px] font-bold uppercase tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Server Emojis
          </h1>
          <p className="text-xs text-white/60 mt-1 max-w-xl leading-relaxed">
            Upload up to {effectiveMaxEmojis} custom emojis for{' '}
            <span className="text-white font-medium">{serverName}</span>. Members can use
            them in messages, reactions, and <span className="font-mono text-white/80">:shortcode:</span>{' '}
            autocomplete inside this server.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {boostLevel < 5 && onOpenBoosts && (
            <button
              type="button"
              onClick={onOpenBoosts}
              className="h-8 px-2.5 rounded-lg border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-white/85 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Boost for up to 50 slots
            </button>
          )}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg discord-glass-input">
            <Sparkles className="w-3.5 h-3.5 text-white/70" />
            <span className="text-xs font-bold tabular-nums text-white">
              {emojis.length} / {effectiveMaxEmojis}
            </span>
            <span className="text-[11px] text-white/50">slots used</span>
          </div>
        </div>
      </div>

      {/* Slot Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
        <div
          className="h-full rounded-full bg-white/80 transition-all duration-300"
          style={{ width: `${Math.min(100, (emojis.length / effectiveMaxEmojis) * 100)}%` }}
        />
      </div>

      {!isOwner ? (
        <div className="mac-glass-subtle rounded-xl p-5 text-xs text-white/70">
          Only the server owner can add, rename, or remove custom emojis for this server.
        </div>
      ) : (
        <>
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (remainingSlots > 0 && !uploading) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (e.dataTransfer.files?.length) {
                void handleFiles(e.dataTransfer.files);
              }
            }}
            className={`rounded-xl border border-dashed p-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
              dragOver
                ? 'border-white/70 bg-white/[0.09]'
                : remainingSlots > 0
                  ? 'border-white/20 bg-white/[0.03]'
                  : 'border-white/10 bg-white/[0.02] opacity-70'
            }`}
          >
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl discord-glass-input flex items-center justify-center shrink-0">
                <ImagePlus className="w-5 h-5 text-white/80" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  {remainingSlots > 0
                    ? `Upload custom emoji (${remainingSlots} slot${remainingSlots === 1 ? '' : 's'} left)`
                    : `All ${effectiveMaxEmojis} custom emoji slots are in use`}
                </p>
                <p className="text-xs text-white/50 mt-0.5">
                  PNG, JPG, WebP, or animated GIF · Automatically resized to 96×96 for crisp chat &amp; reactions.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={uploading || remainingSlots === 0}
              onClick={() => fileInputRef.current?.click()}
              className="mac-glass-button glass-sheen-layer h-11 sm:h-9 w-full sm:w-auto px-4 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload Emoji'}</span>
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-400/30 bg-rose-500/12 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}
        </>
      )}

      {/* Emoji List */}
      <div className="mac-glass-subtle rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-white/45">
          <span>Emoji</span>
          <span>Shortcode</span>
          <span className="hidden sm:inline">Preview</span>
          <span className="w-9 text-right">Action</span>
        </div>

        {emojis.length === 0 ? (
          <div className="px-6 py-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-white/80">No custom emojis yet</p>
            <p className="text-xs text-white/45">
              Upload up to {effectiveMaxEmojis} emojis to give {serverName} its own reactions and inline emotes.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {emojis.map((emoji) => (
              <div
                key={emoji.id}
                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-3 shrink-0">
                  <div className="w-10 h-10 rounded-lg bg-black/45 border border-white/10 flex items-center justify-center overflow-hidden">
                    <img
                      src={emoji.url}
                      alt={`:${emoji.name}:`}
                      className="w-7 h-7 object-contain"
                      draggable={false}
                    />
                  </div>
                  {emoji.animated && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-white/[0.1] text-white/70">
                      GIF
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0 max-w-[230px]">
                  <div className="flex items-center rounded-lg discord-glass-input px-2.5 h-11 sm:h-9 focus-within:border-white/40">
                    <span className="text-xs font-mono text-white/40 select-none">:</span>
                    <input
                      type="text"
                      value={emoji.name}
                      disabled={!isOwner}
                      maxLength={32}
                      onChange={(e) => handleRename(emoji.id, e.target.value)}
                      onBlur={() => handleBlurName(emoji.id)}
                      aria-label="Emoji shortcode"
                      className="w-full bg-transparent px-1 text-[16px] sm:text-xs font-mono text-white focus:outline-none disabled:opacity-60"
                    />
                    <span className="text-xs font-mono text-white/40 select-none">:</span>
                  </div>
                </div>

                {/* Inline Chat + Reaction Pill Preview */}
                <div className="hidden sm:flex items-center gap-2 shrink-0">
                  <div className="px-2 py-1 rounded-md bg-white/[0.07] border border-white/10 inline-flex items-center gap-1.5">
                    <img
                      src={emoji.url}
                      alt=""
                      className="w-4 h-4 object-contain"
                      draggable={false}
                    />
                    <span className="text-[11px] font-semibold text-white/80 tabular-nums">
                      1
                    </span>
                  </div>
                </div>

                <div className="w-10 sm:w-9 flex justify-end shrink-0">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(emoji)}
                      title={`Delete :${emoji.name}:`}
                      aria-label={`Delete ${emoji.name}`}
                      className="w-10 h-10 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-white/45 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
