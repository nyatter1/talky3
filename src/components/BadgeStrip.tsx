import type { GlobalBadge } from '../lib/badges';
import { Tooltip } from './Tooltip';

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
      className={`inline-flex items-center gap-1 shrink-0 align-middle leading-none ${className}`}
    >
      {badges.map((badge) => (
        <Tooltip key={badge.id} content={badge.name} side="top">
          <span
            tabIndex={0}
            aria-label={badge.name}
            className="inline-flex items-center justify-center rounded-[4px] shrink-0 p-[1px] hover:scale-110 transition-transform cursor-default"
          >
            <img
              src={badge.imageUrl}
              alt={badge.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className={`${iconClass} object-contain pointer-events-none select-none block`}
            />
          </span>
        </Tooltip>
      ))}
    </span>
  );
}
