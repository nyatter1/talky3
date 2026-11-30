import {
  getProfileFrameLayerUrl,
  type RawProfileFrameProduct,
} from '../lib/vitroCatalog';

interface ProfileFrameOverlayProps {
  frame: RawProfileFrameProduct | null;
  order: 'front' | 'back';
  targetWidth?: number;
}

export function ProfileFrameOverlay({
  frame,
  order,
  targetWidth = 340,
}: ProfileFrameOverlayProps) {
  const item = frame?.items?.[0];
  if (!frame || !item || !item.layers?.length) return null;

  const layers = item.layers.filter((l) => l.order === order);
  if (layers.length === 0) return null;

  const innerWidth = item.inner_width || 1200;
  const scale = targetWidth / innerWidth;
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
}
