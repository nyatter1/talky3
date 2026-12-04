import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Link2,
  Loader2,
  Trash2,
} from 'lucide-react';
import {
  MAX_PROFILE_GALLERY,
  normalizeGalleryImageUrl,
  type ProfileGalleryItem,
} from '../lib/profileExtras';
import {
  isSupportedChatImage,
  uploadProfileGalleryImage,
} from '../lib/cloudinary';

interface ProfileGalleryEditorProps {
  gallery: ProfileGalleryItem[];
  onChange: (next: ProfileGalleryItem[]) => void;
}

export function ProfileGalleryEditor({
  gallery,
  onChange,
}: ProfileGalleryEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState('');

  const remainingSlots = Math.max(0, MAX_PROFILE_GALLERY - gallery.length);

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (remainingSlots <= 0) {
      setError(`Gallery is full (${MAX_PROFILE_GALLERY} / ${MAX_PROFILE_GALLERY} images max).`);
      return;
    }

    const picked = Array.from(files).slice(0, remainingSlots);
    const ignoredCount = Math.max(0, files.length - picked.length);

    setError('');
    setUploading(true);
    const added: ProfileGalleryItem[] = [];

    try {
      for (let i = 0; i < picked.length; i++) {
        const file = picked[i];
        if (!isSupportedChatImage(file)) {
          setError(`Skipped "${file.name}" — only PNG, JPG, WEBP, or GIF images are allowed.`);
          continue;
        }
        setUploadStatusText(
          `Uploading ${i + 1} of ${picked.length}...`,
        );
        const res = await uploadProfileGalleryImage(file, (pct) => {
          setUploadStatusText(`Uploading ${i + 1} of ${picked.length} (${pct}%)`);
        });
        if (gallery.some((g) => g.url === res.url) || added.some((g) => g.url === res.url)) {
          continue;
        }
        added.push({
          id: `gal_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          url: res.url,
          createdAt: Date.now(),
        });
      }

      if (added.length > 0) {
        onChange([...gallery, ...added].slice(0, MAX_PROFILE_GALLERY));
      }
      if (ignoredCount > 0) {
        setError(
          `Added up to the ${MAX_PROFILE_GALLERY}-image limit (${ignoredCount} extra file${ignoredCount === 1 ? '' : 's'} skipped).`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
      setUploadStatusText('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleAddImageUrl() {
    if (remainingSlots <= 0) {
      setError(`Maximum ${MAX_PROFILE_GALLERY} images allowed.`);
      return;
    }
    const clean = normalizeGalleryImageUrl(urlInput);
    if (!clean) {
      setError('Enter a valid image URL starting with https:// or http://.');
      return;
    }
    if (gallery.some((item) => item.url === clean)) {
      setError('That image is already in your gallery.');
      return;
    }
    const nextItem: ProfileGalleryItem = {
      id: `gal_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      url: clean,
      createdAt: Date.now(),
    };
    onChange([...gallery, nextItem].slice(0, MAX_PROFILE_GALLERY));
    setUrlInput('');
    setError('');
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= gallery.length) return;
    const copy = [...gallery];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChange(copy);
  }

  function removeItem(id: string) {
    onChange(gallery.filter((item) => item.id !== id));
  }

  function updateCaption(id: string, caption: string) {
    onChange(
      gallery.map((item) =>
        item.id === id ? { ...item, caption: caption.slice(0, 80) } : item,
      ),
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Profile Gallery</h2>
          <p className="text-xs text-white/50 mt-0.5">
            Showcase up to {MAX_PROFILE_GALLERY} photos or GIFs on your profile card.
          </p>
        </div>
        <span className="text-xs font-medium text-white/60 tabular-nums">
          {gallery.length} / {MAX_PROFILE_GALLERY} images
        </span>
      </div>

      {/* Upload & URL Controls */}
      <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => void handleFilesSelected(e.target.files)}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={uploading || remainingSlots <= 0}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 sm:h-9 w-full sm:w-auto px-4 rounded-lg bg-white text-black hover:bg-neutral-200 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            ) : (
              <ImagePlus className="w-4 h-4 shrink-0" />
            )}
            <span>
              {uploading
                ? uploadStatusText || 'Uploading...'
                : remainingSlots <= 0
                  ? 'Gallery Full (10/10)'
                  : 'Upload Images'}
            </span>
          </button>

          <span className="text-xs text-white/45">
            PNG, JPG, WEBP, GIF · {remainingSlots} slot{remainingSlots === 1 ? '' : 's'} remaining
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-2 pt-1">
          <div className="flex-1 min-w-0 relative">
            <Link2 className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              disabled={uploading || remainingSlots <= 0}
              onChange={(e) => {
                setUrlInput(e.target.value);
                setError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddImageUrl();
                }
              }}
              placeholder="Or paste an image URL (https://...)"
              className="w-full h-11 sm:h-9 pl-8 pr-3 rounded-lg discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45 disabled:opacity-45"
            />
          </div>
          <button
            type="button"
            disabled={uploading || remainingSlots <= 0 || !urlInput.trim()}
            onClick={handleAddImageUrl}
            className="h-11 sm:h-9 w-full sm:w-auto px-4 sm:px-3.5 rounded-lg bg-white/[0.08] hover:bg-white/[0.16] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Add URL
          </button>
        </div>

        {error && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-400/25 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
      </div>

      {/* Gallery Grid */}
      {gallery.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-white/[0.015] py-10 px-4 text-center space-y-2">
          <ImagePlus className="w-7 h-7 text-white/30 mx-auto" />
          <p className="text-sm font-medium text-white/75">No gallery images yet</p>
          <p className="text-xs text-white/45 max-w-sm mx-auto">
            Upload photos so anyone viewing your profile can browse your gallery in full resolution.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {gallery.map((item, idx) => (
            <div
              key={item.id}
              className="rounded-xl border border-white/12 bg-white/[0.025] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] bg-black/60 overflow-hidden group">
                <img
                  src={item.url}
                  alt={item.caption || `Gallery photo ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-white/15 text-[11px] font-mono tabular-nums text-white/90">
                  #{idx + 1}
                </div>
                <div className="absolute top-2 right-2 flex items-center gap-1.5 sm:gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move image earlier"
                    title="Move earlier"
                    className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg sm:rounded-md bg-black/75 hover:bg-black border border-white/15 text-white/80 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === gallery.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move image later"
                    title="Move later"
                    className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg sm:rounded-md bg-black/75 hover:bg-black border border-white/15 text-white/80 hover:text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove image"
                    title="Remove image"
                    className="w-9 h-9 sm:w-7 sm:h-7 rounded-lg sm:rounded-md bg-black/75 hover:bg-rose-500/85 border border-white/15 text-white/80 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-3 sm:p-2.5 border-t border-white/[0.08]">
                <input
                  type="text"
                  maxLength={80}
                  value={item.caption ?? ''}
                  onChange={(e) => updateCaption(item.id, e.target.value)}
                  placeholder="Optional caption..."
                  aria-label={`Caption for image ${idx + 1}`}
                  className="w-full h-10 sm:h-8 px-3 sm:px-2.5 rounded-md discord-glass-input text-[16px] sm:text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/45"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
