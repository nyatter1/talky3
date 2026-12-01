interface ChristmasLightsBarProps {
  className?: string;
  bulbCount?: number;
}

const BULB_PALETTE = [
  { fill: '#fb7185', glow: 'rgba(251, 113, 133, 0.72)' },
  { fill: '#34d399', glow: 'rgba(52, 211, 153, 0.72)' },
  { fill: '#fbbf24', glow: 'rgba(251, 191, 36, 0.78)' },
  { fill: '#38bdf8', glow: 'rgba(56, 189, 248, 0.72)' },
];

export function ChristmasLightsBar({
  className = '',
  bulbCount = 18,
}: ChristmasLightsBarProps) {
  const bulbs = Array.from({ length: bulbCount }, (_, i) => {
    const color = BULB_PALETTE[i % BULB_PALETTE.length];
    const xPct = ((i + 0.5) / bulbCount) * 100;
    const drop = i % 2 === 0 ? 7 : 10;
    return {
      id: i,
      color,
      xPct,
      drop,
      delay: `${(i % 4) * 0.55}s`,
    };
  });

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none w-full h-5 overflow-hidden relative ${className}`}
    >
      {/* Draped dark pine wire */}
      <svg
        viewBox="0 0 1200 22"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <path
          d="M0,2 Q150,12 300,4 T600,4 T900,4 T1200,3"
          fill="none"
          stroke="rgba(167, 243, 208, 0.24)"
          strokeWidth="1.5"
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
              boxShadow: `0 0 8px 1.5px ${b.color.glow}`,
              animationDelay: b.delay,
            }}
            className="absolute -translate-x-1/2 w-[6px] h-[9px] rounded-full animate-christmas-bulb"
          >
            <span className="absolute -top-[3px] left-1/2 -translate-x-1/2 w-[5px] h-[3px] rounded-t-[2px] bg-emerald-950/95 border border-white/20" />
          </span>
        ))}
      </div>
    </div>
  );
}
