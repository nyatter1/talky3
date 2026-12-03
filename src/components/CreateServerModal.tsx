import { useRef, useState } from 'react';
import { Camera, Globe, Lock, X } from 'lucide-react';
import { DEFAULT_CROP, type MediaCrop, type UserProfile } from '../lib/storage';
import {
  createPersonalServer,
  isTalkyHqName,
  type ServerProfile,
} from '../lib/servers';
import { uploadMediaToCloudinary } from '../lib/cloudinary';
import { MediaCropModal, type CropApplyResult } from './MediaCropModal';

interface CreateServerModalProps {
  user: UserProfile;
  onCancel: () => void;
  onCreated: (server: ServerProfile) => void;
}

export function CreateServerModal({
  user,
  onCancel,
  onCreated,
}: CreateServerModalProps) {
  const [name, setName] = useState(`${user.displayName || user.username}'s Server`);
  const [isPrivate, setIsPrivate] = useState(false);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [iconCrop, setIconCrop] = useState<MediaCrop>({ ...DEFAULT_CROP });
  const [pendingUpload, setPendingUpload] = useState<Promise<string> | null>(null);
  const [cropSrc, setCropSrc] = useState<{
    src: string;
    isGif: boolean;
    fileName: string;
  } | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function handlePickIcon(file: File | undefined) {
    if (!file) return;
    const isGif = file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
    if (!file.type.startsWith('image/') && !isGif) {
      setError('Please pick a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCropSrc({ src: reader.result, isGif, fileName: file.name });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleApplyCrop(result: CropApplyResult, fileName: string) {
    if (iconPreview && iconPreview.startsWith('blob:')) {
      URL.revokeObjectURL(iconPreview);
    }
    setIconPreview(result.previewUrl);
    setIconCrop(result.crop);
    const uploadPromise = uploadMediaToCloudinary(
      result.blob,
      'server-icon',
      result.isGif,
      fileName,
    );
    uploadPromise.catch(() => {});
    setPendingUpload(uploadPromise);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (creating) return;
    if (!name.trim()) {
      setError('Server name is required.');
      return;
    }

    setCreating(true);
    setError('');

    try {
      let resolvedIconUrl: string | null = null;
      if (pendingUpload) {
        resolvedIconUrl = await pendingUpload;
      }

      const res = await createPersonalServer(user, {
        name,
        iconUrl: resolvedIconUrl,
        iconCrop,
        isPrivate,
      });

      if (!res.ok || !res.server) {
        setError(res.error || 'Could not create server.');
        setCreating(false);
        return;
      }

      if (iconPreview && iconPreview.startsWith('blob:')) {
        URL.revokeObjectURL(iconPreview);
      }
      onCreated(res.server);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create server.');
      setCreating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 select-none"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !cropSrc) {
          onCancel();
        }
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,.gif"
        className="hidden"
        onChange={(e) => {
          handlePickIcon(e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
      />

      <div className="discord-glass-popover w-full max-w-[440px] max-h-[92dvh] overflow-y-auto rounded-2xl shadow-2xl">
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 sm:pb-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div>
            <h2
              className="text-lg font-bold text-white"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Create Your Server
            </h2>
            <p className="text-xs text-white/55 mt-0.5">
              Give your new server a personality with a name and an icon.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.1] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          {/* Optional Server Icon Picker */}
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative w-20 h-20 rounded-full border-2 border-dashed border-white/25 hover:border-white/55 bg-black/40 overflow-hidden flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              title="Upload server icon"
            >
              {iconPreview ? (
                <img
                  src={iconPreview}
                  alt="Server icon preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  style={{
                    transform: `translate(${iconCrop.x}%, ${iconCrop.y}%) scale(${iconCrop.scale})`,
                    transformOrigin: 'center center',
                  }}
                />
              ) : (
                <>
                  <Camera className="w-5 h-5 text-white/75 group-hover:text-white" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/60">
                    Upload
                  </span>
                </>
              )}
            </button>
            {iconPreview && (
              <button
                type="button"
                onClick={() => {
                  if (iconPreview.startsWith('blob:')) {
                    URL.revokeObjectURL(iconPreview);
                  }
                  setIconPreview(null);
                  setIconCrop({ ...DEFAULT_CROP });
                  setPendingUpload(null);
                }}
                className="text-[11px] text-white/50 hover:text-white cursor-pointer"
              >
                Remove icon
              </button>
            )}
          </div>

          {/* Server Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="create-server-name"
              className="block text-[11px] font-bold uppercase tracking-wider text-white/70"
            >
              Server Name
            </label>
            <input
              id="create-server-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="My Awesome Server"
              className="w-full h-11 sm:h-10 px-3 rounded-lg discord-glass-input border text-[16px] sm:text-sm text-white placeholder:text-white/35 transition-colors"
            />
            {isTalkyHqName(name) && (
              <p className="text-[11px] text-emerald-300/90 leading-snug pt-0.5">
                Every existing account and any new account created later will
                automatically join Talky HQ (offline accounts stay offline).
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-white/70">
              Visibility
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsPrivate(false)}
                className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  !isPrivate
                    ? 'bg-white/[0.13] border-white/40 text-white'
                    : 'bg-white/[0.04] border-white/12 text-white/65 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Globe className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Public</p>
                  <p className="text-[11px] text-white/50">Listed in Global List</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setIsPrivate(true)}
                className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isPrivate
                    ? 'bg-white/[0.13] border-white/40 text-white'
                    : 'bg-white/[0.04] border-white/12 text-white/65 hover:text-white hover:bg-white/[0.08]'
                }`}
              >
                <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold">Private</p>
                  <p className="text-[11px] text-white/50">Only visible to you</p>
                </div>
              </button>
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-300">{error}</p>}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg text-xs font-medium text-white/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-black bg-white hover:bg-white/90 border border-white shadow-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </div>

      {cropSrc && (
        <MediaCropModal
          kind="server-icon"
          src={cropSrc.src}
          isGif={cropSrc.isGif}
          onCancel={() => setCropSrc(null)}
          onApply={(result) => {
            const fileName = cropSrc.fileName;
            setCropSrc(null);
            handleApplyCrop(result, fileName);
          }}
        />
      )}
    </div>
  );
}
