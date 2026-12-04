import { memo } from 'react';
import { optimizeCloudinaryUrlForDisplay } from '../lib/cloudinary';
import {
  getProfileFrameLayerUrl,
  type RawProfileFrameProduct,
} from '../lib/vitroCatalog';

interface ProfileFrameOverlayProps {
  frame: RawProfileFrameProduct | null;
  order: 'front' | 'back';
  targetWidth?: number;
}

function ChristmasFrameLayer({
  skuId,
  order,
  scale,
}: {
  skuId: string;
  order: 'front' | 'back';
  scale: number;
}) {
  const isMini = scale < 0.55;
  const radius = isMini ? '10px' : '18px';
  const strokeWidth = isMini ? 3 : 4;

  if (order === 'back') {
    const glowById: Record<string, string> = {
      christmas_holly_wreath:
        '0 0 22px rgba(16, 185, 129, 0.45), 0 0 42px rgba(225, 29, 72, 0.25)',
      christmas_candy_cane:
        '0 0 22px rgba(244, 63, 94, 0.45), 0 0 40px rgba(255, 255, 255, 0.22)',
      christmas_fairy_lights:
        '0 0 24px rgba(251, 191, 36, 0.42), 0 0 42px rgba(56, 189, 248, 0.22)',
      christmas_ice_crystal:
        '0 0 24px rgba(56, 189, 248, 0.5), 0 0 44px rgba(186, 230, 253, 0.28)',
      christmas_velvet_ribbon:
        '0 0 24px rgba(225, 29, 72, 0.48), 0 0 40px rgba(251, 191, 36, 0.25)',
      christmas_aurora_snow:
        '0 0 24px rgba(52, 211, 153, 0.48), 0 0 44px rgba(56, 189, 248, 0.32)',
    };

    return (
      <div
        className="pointer-events-none absolute -inset-[3px] z-0"
        style={{
          borderRadius: radius,
          boxShadow: glowById[skuId] || glowById.christmas_aurora_snow,
        }}
      />
    );
  }

  // Front decorative holiday frame borders & corner ornaments
  if (skuId === 'christmas_candy_cane') {
    return (
      <div
        className="pointer-events-none absolute -inset-[3px] z-30"
        style={{
          borderRadius: radius,
          padding: `${strokeWidth}px`,
          background:
            'repeating-linear-gradient(135deg, #f43f5e 0px, #f43f5e 8px, #ffffff 8px, #ffffff 16px, #e11d48 16px, #e11d48 24px, #f8fafc 24px, #f8fafc 32px)',
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          boxShadow: 'inset 0 0 10px rgba(255,255,255,0.45)',
        }}
      />
    );
  }

  if (skuId === 'christmas_holly_wreath') {
    const cornerSize = isMini ? 18 : 28;
    return (
      <div
        className="pointer-events-none absolute -inset-[3px] z-30"
        style={{
          borderRadius: radius,
          border: `${strokeWidth}px solid rgba(16, 185, 129, 0.85)`,
          boxShadow:
            'inset 0 0 12px rgba(6, 78, 59, 0.75), 0 0 14px rgba(16, 185, 129, 0.35)',
        }}
      >
        {[
          { cls: '-top-2 -left-2', rot: '0deg' },
          { cls: '-top-2 -right-2', rot: '90deg' },
          { cls: '-bottom-2 -right-2', rot: '180deg' },
          { cls: '-bottom-2 -left-2', rot: '270deg' },
        ].map((c, idx) => (
          <svg
            key={idx}
            width={cornerSize}
            height={cornerSize}
            viewBox="0 0 32 32"
            style={{ transform: `rotate(${c.rot})` }}
            className={`absolute ${c.cls}`}
          >
            <path
              d="M4,16 Q10,4 22,6 Q16,14 4,16 Z"
              fill="#059669"
              stroke="#6ee7b7"
              strokeWidth="1"
            />
            <path
              d="M16,4 Q28,10 26,22 Q18,16 16,4 Z"
              fill="#047857"
              stroke="#6ee7b7"
              strokeWidth="1"
            />
            <circle cx="14" cy="14" r="3" fill="#f43f5e" />
            <circle cx="19" cy="11" r="2.3" fill="#fb7185" />
            <circle cx="11" cy="19" r="2.3" fill="#e11d48" />
          </svg>
        ))}
      </div>
    );
  }

  if (skuId === 'christmas_fairy_lights') {
    const bulbs = isMini ? 6 : 11;
    const palette = ['#fb7185', '#34d399', '#fbbf24', '#38bdf8'];
    return (
      <div
        className="pointer-events-none absolute -inset-[2px] z-30"
        style={{
          borderRadius: radius,
          border: `${isMini ? 2 : 2.5}px solid rgba(251, 191, 36, 0.55)`,
          boxShadow: 'inset 0 0 12px rgba(251, 191, 36, 0.16)',
        }}
      >
        {Array.from({ length: bulbs }).map((_, i) => {
          const left = `${((i + 0.5) / bulbs) * 100}%`;
          const color = palette[i % palette.length];
          return (
            <span
              key={`top-${i}`}
              style={{
                left,
                backgroundColor: color,
                boxShadow: `0 0 8px 1.5px ${color}`,
                animationDelay: `${(i % 4) * 0.45}s`,
              }}
              className="absolute -top-[4px] -translate-x-1/2 w-[6px] h-[8px] rounded-full animate-christmas-bulb"
            />
          );
        })}
        {Array.from({ length: bulbs }).map((_, i) => {
          const left = `${((i + 0.5) / bulbs) * 100}%`;
          const color = palette[(i + 2) % palette.length];
          return (
            <span
              key={`bot-${i}`}
              style={{
                left,
                backgroundColor: color,
                boxShadow: `0 0 8px 1.5px ${color}`,
                animationDelay: `${((i + 2) % 4) * 0.45}s`,
              }}
              className="absolute -bottom-[4px] -translate-x-1/2 w-[6px] h-[8px] rounded-full animate-christmas-bulb"
            />
          );
        })}
      </div>
    );
  }

  if (skuId === 'christmas_ice_crystal') {
    const crystalSize = isMini ? 16 : 26;
    return (
      <div
        className="pointer-events-none absolute -inset-[2px] z-30"
        style={{
          borderRadius: radius,
          border: `${isMini ? 2 : 3}px solid rgba(186, 230, 253, 0.82)`,
          boxShadow:
            'inset 0 0 16px rgba(56, 189, 248, 0.35), 0 0 14px rgba(125, 211, 252, 0.45)',
        }}
      >
        {['-top-2 -left-2', '-top-2 -right-2', '-bottom-2 -left-2', '-bottom-2 -right-2'].map(
          (pos, idx) => (
            <svg
              key={idx}
              width={crystalSize}
              height={crystalSize}
              viewBox="0 0 28 28"
              className={`absolute ${pos}`}
            >
              <g stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round">
                <line x1="14" y1="2" x2="14" y2="26" />
                <line x1="3.6" y1="8" x2="24.4" y2="20" />
                <line x1="24.4" y1="8" x2="3.6" y2="20" />
              </g>
              <circle cx="14" cy="14" r="3" fill="#bae6fd" />
            </svg>
          ),
        )}
      </div>
    );
  }

  if (skuId === 'christmas_velvet_ribbon') {
    const bowSize = isMini ? 24 : 42;
    return (
      <div
        className="pointer-events-none absolute -inset-[2px] z-30"
        style={{
          borderRadius: radius,
          border: `${isMini ? 2.5 : 3.5}px solid #e11d48`,
          boxShadow:
            'inset 0 0 0 1px rgba(251, 191, 36, 0.72), 0 0 14px rgba(225, 29, 72, 0.4)',
        }}
      >
        <svg
          width={bowSize}
          height={Math.round(bowSize * 0.6)}
          viewBox="0 0 60 36"
          className="absolute -top-3 left-1/2 -translate-x-1/2 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]"
        >
          <path
            d="M30,18 C18,4 4,8 8,20 C12,28 24,24 30,18 Z"
            fill="#f43f5e"
            stroke="#fde68a"
            strokeWidth="1.6"
          />
          <path
            d="M30,18 C42,4 56,8 52,20 C48,28 36,24 30,18 Z"
            fill="#f43f5e"
            stroke="#fde68a"
            strokeWidth="1.6"
          />
          <path d="M26,20 L18,34 L25,31 Z" fill="#be123c" />
          <path d="M34,20 L42,34 L35,31 Z" fill="#be123c" />
          <circle cx="30" cy="18" r="5" fill="#fbbf24" stroke="#fffbeb" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  // Default: christmas_aurora_snow
  return (
    <div
      className="pointer-events-none absolute -inset-[3px] z-30"
      style={{
        borderRadius: radius,
        padding: `${isMini ? 2.5 : 3.5}px`,
        background:
          'linear-gradient(125deg, #34d399, #38bdf8, #f472b6, #fbbf24, #34d399)',
        backgroundSize: '240% 240%',
        WebkitMask:
          'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      }}
    />
  );
}

export const ProfileFrameOverlay = memo(function ProfileFrameOverlay({
  frame,
  order,
  targetWidth = 340,
}: ProfileFrameOverlayProps) {
  const item = frame?.items?.[0];
  if (!frame || !item || !item.layers?.length) return null;

  const innerWidth = item.inner_width || 1200;
  const scale = targetWidth / innerWidth;

  if (frame.sku_id.startsWith('christmas_')) {
    return <ChristmasFrameLayer skuId={frame.sku_id} order={order} scale={scale} />;
  }

  if (frame.sku_id.startsWith('custom_')) {
    if (order !== 'front') return null;
    const customUrl = frame.items?.[0]?.layers?.[0]?.id;
    if (!customUrl) return null;
    const clean = customUrl.split('?')[0].toLowerCase();
    const isVideo =
      clean.endsWith('.webm') ||
      clean.endsWith('.mp4') ||
      customUrl.includes('/video/upload/');
    const insetPx = scale < 0.55 ? 2 : 5;
    return (
      <div
        className="pointer-events-none absolute overflow-hidden rounded-xl z-30"
        style={{
          inset: `-${insetPx}px`,
        }}
        aria-hidden="true"
      >
        {isVideo ? (
          <video
            src={optimizeCloudinaryUrlForDisplay(customUrl, 'video')}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            disablePictureInPicture
            className="w-full h-full object-fill pointer-events-none select-none"
          />
        ) : (
          <img
            src={optimizeCloudinaryUrlForDisplay(customUrl, 'accessory')}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-full h-full object-fill pointer-events-none select-none"
          />
        )}
      </div>
    );
  }

  const layers = item.layers.filter((l) => l.order === order);
  if (layers.length === 0) return null;

  const overflowTop = (item.overflow_top ?? 0) * scale;
  const overflowBottom = (item.overflow_bottom ?? 0) * scale;
  const overflowHorizontal = (item.overflow_horizontal ?? 0) * scale;

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-visible ${
        order === 'front' ? 'z-30' : 'z-0'
      }`}
      aria-hidden="true"
    >
      <div
        className="relative h-full mx-auto overflow-visible flex justify-center"
        style={{
          width: `calc(100% + ${overflowHorizontal * 2}px)`,
          marginLeft: `-${overflowHorizontal}px`,
        }}
      >
        {layers.map((layer) => {
          const src = getProfileFrameLayerUrl(frame.sku_id, layer.id);
          const posStyle: React.CSSProperties = {
            width: '100%',
            height: 'auto',
          };

          if (layer.type === 'rail') {
            const topOffset = layer.anchor === 'top' ? overflowTop : overflowTop * 0.08;
            const bottomOffset =
              layer.anchor === 'bottom' ? overflowBottom : overflowBottom * 0.08;
            posStyle.top = `-${topOffset}px`;
            posStyle.height = `calc(100% + ${topOffset + bottomOffset}px)`;
            posStyle.objectFit = 'cover';
            posStyle.objectPosition =
              layer.anchor === 'bottom' ? 'bottom center' : 'top center';
          } else if (layer.type === 'border') {
            posStyle.top = `-${overflowTop * 0.08}px`;
            posStyle.height = `calc(100% + ${overflowTop * 0.08 + overflowBottom * 0.08}px)`;
            posStyle.objectFit = 'fill';
          } else if (layer.anchor === 'top') {
            posStyle.top = `-${overflowTop}px`;
          } else if (layer.anchor === 'bottom') {
            posStyle.bottom = `-${overflowBottom}px`;
          } else {
            posStyle.top = '0px';
          }

          return (
            <img
              key={`${frame.sku_id}_${layer.id}`}
              src={src}
              alt=""
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              draggable={false}
              className="absolute left-0 pointer-events-none select-none"
              style={posStyle}
            />
          );
        })}
      </div>
    </div>
  );
});
