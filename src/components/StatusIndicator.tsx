import {
  Bolt,
  Crown,
  Flame,
  Gem,
  Heart,
  Shield,
  Sparkles,
  Star,
  Terminal,
} from 'lucide-react';
import type { RoleIconId } from '../lib/roles';
import type { EffectiveStatus } from '../lib/servers';

export const STATUS_LABELS: Record<EffectiveStatus, string> = {
  online: 'Online',
  idle: 'Idle',
  dnd: 'Do Not Disturb',
  offline: 'Offline',
};

export const STATUS_COLORS: Record<EffectiveStatus, string> = {
  online: '#22c55e',
  idle: '#f59e0b',
  dnd: '#ef4444',
  offline: '#737373',
};

export function PresenceDot({
  status,
  size = 'sm',
  ringColor = '#0a0a0a',
  className = '',
  title,
}: {
  status: EffectiveStatus;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ringColor?: string;
  className?: string;
  title?: string;
}) {
  const px =
    size === 'xs'
      ? 9
      : size === 'sm'
        ? 11
        : size === 'md'
          ? 14
          : 18;
  const strokeWidth = size === 'xs' || size === 'sm' ? 2 : 2.5;
  const label = title || STATUS_LABELS[status];

  return (
    <span
      title={label}
      aria-label={label}
      className={`pointer-events-none inline-flex items-center justify-center rounded-full shrink-0 z-30 select-none ${className}`}
      style={{
        width: px,
        height: px,
        backgroundColor: ringColor,
        boxShadow: `0 0 0 ${strokeWidth}px ${ringColor}`,
      }}
    >
      {status === 'online' ? (
        <span
          className="block w-full h-full rounded-full"
          style={{ backgroundColor: '#22c55e' }}
        />
      ) : status === 'idle' ? (
        <svg viewBox="0 0 16 16" className="w-full h-full">
          <path
            d="M11.6 10.7A5.6 5.6 0 0 1 5.3 4.4a5.6 5.6 0 0 1 .7-2.7A6.2 6.2 0 1 0 14.3 10a5.6 5.6 0 0 1-2.7.7Z"
            fill="#f59e0b"
          />
        </svg>
      ) : status === 'dnd' ? (
        <svg viewBox="0 0 16 16" className="w-full h-full">
          <circle cx="8" cy="8" r="7.5" fill="#ef4444" />
          <rect x="3.5" y="6.6" width="9" height="2.8" rx="1.4" fill={ringColor} />
        </svg>
      ) : (
        <span
          className="block w-full h-full rounded-full"
          style={{
            backgroundColor: ringColor,
            border: `${Math.max(2, Math.round(px * 0.23))}px solid #737373`,
          }}
        />
      )}
    </span>
  );
}

export function RoleIconGlyph({
  icon,
  color,
  className = 'w-3.5 h-3.5',
}: {
  icon: RoleIconId;
  color?: string;
  className?: string;
}) {
  if (!icon || icon === 'none') return null;
  const style = color ? { color } : undefined;
  switch (icon) {
    case 'crown':
      return <Crown className={`${className} shrink-0`} style={style} />;
    case 'shield':
      return <Shield className={`${className} shrink-0`} style={style} />;
    case 'sparkles':
      return <Sparkles className={`${className} shrink-0`} style={style} />;
    case 'star':
      return <Star className={`${className} shrink-0`} style={style} />;
    case 'bolt':
      return <Bolt className={`${className} shrink-0`} style={style} />;
    case 'flame':
      return <Flame className={`${className} shrink-0`} style={style} />;
    case 'terminal':
      return <Terminal className={`${className} shrink-0`} style={style} />;
    case 'heart':
      return <Heart className={`${className} shrink-0`} style={style} />;
    case 'gem':
      return <Gem className={`${className} shrink-0`} style={style} />;
    default:
      return null;
  }
}
