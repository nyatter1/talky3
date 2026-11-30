import type { GlobalBadge } from '../lib/badges';

interface UserBadgesInlineProps {
  badges: GlobalBadge[];
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
};

export function UserBadgesInline({
  badges,
  size = 'sm',
  className = '',
}: UserBadgesInlineProps) {
  if (!badges.length) return null;

  const iconClass = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
    >
      {badges.map((badge) => (
        <span
          key={badge.id}
          title={badge.name}
          aria-label={badge.name}
          className="inline-flex items-center justify-center rounded-[4px] shrink-0"
        >
          <img
            src={badge.imageUrl}
            alt={badge.name}
            referrerPolicy="no-referrer"
            draggable={false}
            className={`${iconClass} object-contain pointer-events-none select-none`}
          />
        </span>
      ))}
    </span>
  );
}
