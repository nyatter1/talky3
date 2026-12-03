import { type MediaCrop } from '../lib/storage';
import { getAvatarDecorationUrl } from '../lib/vitroCatalog';

interface AvatarMediaProps {
  avatarUrl: string | null;
  avatarColor: string;
  avatarCrop: MediaCrop;
  sizeClass?: string;
  logoClass?: string;
  decorationAsset?: string | null;
  decorationAnimate?: boolean;
}

export function AvatarMedia({
  avatarUrl,
  avatarColor,
  avatarCrop,
  sizeClass = 'w-9 h-9',
  logoClass = 'w-7 h-7',
  decorationAsset = null,
  decorationAnimate = true,
}: AvatarMediaProps) {
  return (
    <div className={`${sizeClass} relative shrink-0 select-none`}>
      <div
        className="w-full h-full rounded-full flex items-center justify-center overflow-hidden relative"
        style={{ backgroundColor: avatarUrl ? '#0c0c0c' : avatarColor }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Avatar"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-cover pointer-events-none"
            style={{
              transform: `translate(${avatarCrop.x}%, ${avatarCrop.y}%) scale(${avatarCrop.scale})`,
              transformOrigin: 'center center',
            }}
          />
        ) : (
          <img
            src="/logo.png?v=5"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className={`${logoClass} object-contain pointer-events-none`}
          />
        )}
      </div>

      {decorationAsset && (() => {
        const resolvedUrl = getAvatarDecorationUrl(decorationAsset, decorationAnimate);
        const lower = resolvedUrl.split('?')[0].toLowerCase();
        const isVideo =
          lower.endsWith('.webm') ||
          lower.endsWith('.mp4') ||
          resolvedUrl.includes('/video/upload/');
        if (isVideo) {
          return (
            <video
              src={resolvedUrl}
              autoPlay
              loop
              muted
              playsInline
              disablePictureInPicture
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20"
              style={{
                transform: 'scale(1.2)',
                transformOrigin: 'center center',
              }}
            />
          );
        }
        return (
          <img
            src={resolvedUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            draggable={false}
            className="pointer-events-none absolute inset-0 w-full h-full object-contain z-20"
            style={{
              transform: 'scale(1.2)',
              transformOrigin: 'center center',
            }}
          />
        );
      })()}
    </div>
  );
}

interface BannerMediaProps {
  bannerUrl: string | null;
  bannerColor: string;
  bannerCrop: MediaCrop;
  heightClass?: string;
}

export function BannerMedia({
  bannerUrl,
  bannerColor,
  bannerCrop,
  heightClass = 'h-[108px]',
}: BannerMediaProps) {
  return (
    <div
      className={`w-full ${heightClass} relative overflow-hidden select-none`}
      style={{ backgroundColor: bannerColor }}
    >
      {bannerUrl && (
        <img
          src={bannerUrl}
          alt="Profile banner"
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover pointer-events-none"
          style={{
            transform: `translate(${bannerCrop.x}%, ${bannerCrop.y}%) scale(${bannerCrop.scale})`,
            transformOrigin: 'center center',
          }}
        />
      )}
    </div>
  );
}
