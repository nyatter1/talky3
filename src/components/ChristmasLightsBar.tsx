import { useMemo } from 'react';

interface ChristmasLightsBarProps {
  className?: string;
  bulbCount?: number;
}

const BULB_PALETTE = [
  { fill: '#ffffff', glow: 'rgba(255, 255, 255, 0.72)' },
  { fill: '#d4d4d8', glow: 'rgba(212, 212, 216, 0.65)' },
  { fill: '#a3a3a3', glow: 'rgba(163, 163, 163, 0.55)' },
  { fill: '#e5e5e5', glow: 'rgba(229, 229, 229, 0.68)' },
];

export function ChristmasLightsBar({
  className = '',
  bulbCount = 18,
}: ChristmasLightsBarProps) {
  const bulbs = useMemo(
    () =>
      Array.from({ length: bulbCount }, (_, i) => {
        const color = BULB_PALETTE[i % BULB_PALETTE.length];
        const xPct = ((i + 0.5) / bulbCount) * 100;
        const drop = i % 2 === 0 ? 4 : 6;
        return {
          id: i,
          color,
          xPct,
          drop,
          delay: `${(i % 4) * 0.55}s`,
        };
      }),
    [bulbCount],
  );

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none w-full h-3.5 overflow-hidden relative ${className}`}
    >
      {/* Draped monochrome frosted wire */}
      <svg
        viewBox="0 0 1200 16"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <path
          d="M0,1 Q150,8 300,2.5 T600,2.5 T900,2.5 T1200,2"
          fill="none"
          stroke="rgba(255, 255, 255, 0.22)"
          strokeWidth="1.2"
        />
      </svg>

      {/* Glowing Holiday Bulbs */}
      <div className="absolute inset-0">
        {bulbs.map((b) => (
          <span
            key={b.id}
            style={{
              left: `${b.xPct}%`,
              top: `${b.drop}px`,
              backgroundColor: b.color.fill,
              boxShadow: `0 0 5px ${b.color.glow}`,
              animationDelay: b.delay,
            }}
            className="absolute -translate-x-1/2 w-[5px] h-[7px] rounded-full animate-christmas-bulb"
          />
        ))}
      </div>
    </div>
  );
}
