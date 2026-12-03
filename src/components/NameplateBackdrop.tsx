import { useEffect, useState } from 'react';
import {
  getNameplateGradient,
  getNameplateStaticUrl,
  getNameplateVideoUrl,
  type RawNameplateProduct,
} from '../lib/nameplates';

interface NameplateBackdropProps {
  nameplate: RawNameplateProduct | null;
  animate?: boolean;
  roundedClass?: string;
  className?: string;
}

export function NameplateBackdrop({
  nameplate,
  animate = false,
  roundedClass = 'rounded-md',
  className = '',
}: NameplateBackdropProps) {
  const [videoFailed, setVideoFailed] = useState(false);
  const item = nameplate?.items?.[0];
  const videoUrl = item?.asset ? getNameplateVideoUrl(item.asset) : '';

  useEffect(() => {
    setVideoFailed(false);
  }, [videoUrl]);

  if (!nameplate || !item?.asset) return null;

  const staticUrl = getNameplateStaticUrl(item.asset);
  const bgGradient = getNameplateGradient(item.palette);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClass} ${className}`}
      style={{ backgroundImage: bgGradient }}
    >
      <img
        src={staticUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        draggable={false}
        className="pointer-events-none select-none absolute right-0 top-0 h-full w-auto max-w-none object-cover"
        style={{
          WebkitMaskImage:
            'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
          maskImage:
            'linear-gradient(90deg, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.72) 28%, rgba(0,0,0,1) 60%)',
        }}
      />
      {animate && !videoFailed && (
        <video
          key={videoUrl}
          src={videoUrl}
          poster={staticUrl}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          onError={() => setVideoFailed(true)}
          className="pointer-events-none select-none absolute right-0 top-0 h-full w-auto max-w-none object-cover"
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
}
