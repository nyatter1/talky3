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
    const drop = i % 2 === 0 ? 4 : 6;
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
      className={`pointer-events-none select-none w-full h-3.5 overflow-hidden relative ${className}`}
    >
      {/* Draped dark pine wire */}
      <svg
        viewBox="0 0 1200 16"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <path
          d="M0,1 Q150,8 300,2.5 T600,2.5 T900,2.5 T1200,2"
          fill="none"
          stroke="rgba(167, 243, 208, 0.22)"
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
