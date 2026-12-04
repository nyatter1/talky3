import { memo, useEffect, useState } from 'react';
import { optimizeCloudinaryUrlForDisplay } from '../lib/cloudinary';
import {
  getNameplateGradient,
  getNameplateStaticUrl,
  getNameplateVideoUrl,
  type RawNameplateProduct,
} from '../lib/nameplates';
import { isDirectAssetUrl, isVideoAssetUrl } from '../lib/customAccessoryRegistry';

interface NameplateBackdropProps {
  nameplate: RawNameplateProduct | null;
  animate?: boolean;
  roundedClass?: string;
  className?: string;
}

export const NameplateBackdrop = memo(function NameplateBackdrop({
  nameplate,
  animate = false,
  roundedClass = 'rounded-md',
  className = '',
}: NameplateBackdropProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const item = nameplate?.items?.[0];
  const rawAsset = item?.asset ?? '';
  const isCustomDirect = isDirectAssetUrl(rawAsset);
  const isDirectVideo = isCustomDirect && isVideoAssetUrl(rawAsset);
  const rawVideoUrl = rawAsset ? getNameplateVideoUrl(rawAsset) : '';
  const videoUrl = isDirectVideo
    ? optimizeCloudinaryUrlForDisplay(rawVideoUrl, 'video')
    : rawVideoUrl;

  useEffect(() => {
    setVideoFailed(false);
  }, [videoUrl]);

  if (!nameplate || !rawAsset) return null;

  const rawStaticUrl = getNameplateStaticUrl(rawAsset);
  const staticUrl = isCustomDirect
    ? optimizeCloudinaryUrlForDisplay(rawStaticUrl, 'accessory')
    : rawStaticUrl;
  const bgGradient = getNameplateGradient(item?.palette);
  const showDirectVideo = isDirectVideo && !videoFailed;
  const showBuiltInVideo = !isCustomDirect && animate && !videoFailed;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClass} ${className}`}
      style={{ backgroundImage: bgGradient }}
    >
      {!isDirectVideo && (
        <img
          src={staticUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          className={`pointer-events-none select-none absolute right-0 top-0 h-full object-cover ${
            isCustomDirect ? 'w-full' : 'w-auto max-w-none'
          }`}
          style={{
            WebkitMaskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
            maskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
          }}
        />
      )}
      {(showDirectVideo || showBuiltInVideo) && (
        <video
          key={videoUrl}
          src={videoUrl}
          poster={isDirectVideo ? undefined : staticUrl}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          disablePictureInPicture
          onError={() => setVideoFailed(true)}
          className={`pointer-events-none select-none absolute right-0 top-0 h-full object-cover ${
            isCustomDirect ? 'w-full' : 'w-auto max-w-none'
          }`}
          style={{
            WebkitMaskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
            maskImage:
              'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
          }}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(0, 0, 0, 0.48) 0%, rgba(0, 0, 0, 0.22) 48%, rgba(0, 0, 0, 0) 82%)',
        }}
      />
    </div>
  );
});
