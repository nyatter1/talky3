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
import type { UserStatusMode } from '../lib/storage';
import type { RoleIconId } from '../lib/roles';

export const STATUS_OPTIONS: {
  id: UserStatusMode;
  label: string;
  description: string;
}[] = [
  { id: 'online', label: 'Online', description: 'Active and visible to everyone' },
  { id: 'idle', label: 'Idle', description: 'Stepped away for a bit' },
  { id: 'dnd', label: 'Do Not Disturb', description: 'Busy — quiet mode' },
  { id: 'invisible', label: 'Invisible', description: 'Appear offline to other members' },
];

export function getEffectiveStatus(
  rawStatus: UserStatusMode | undefined,
  isOnline: boolean,
): 'online' | 'idle' | 'dnd' | 'offline' {
  if (!isOnline || rawStatus === 'invisible') return 'offline';
  if (rawStatus === 'idle') return 'idle';
  if (rawStatus === 'dnd') return 'dnd';
  return 'online';
}

export function StatusDot({
  status,
  size = 'sm',
  ringColor = '#131313',
  className = '',
}: {
  status: 'online' | 'idle' | 'dnd' | 'offline';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  ringColor?: string;
  className?: string;
}) {
  const sizeClass =
    size === 'xs'
      ? 'w-2.5 h-2.5'
      : size === 'sm'
        ? 'w-3 h-3'
        : size === 'md'
          ? 'w-3.5 h-3.5'
          : 'w-4 h-4';

  if (status === 'online') {
    return (
      <span
        aria-label="Online"
        className={`inline-block rounded-full bg-[#23a55a] shrink-0 ${sizeClass} ${className}`}
        style={{ boxShadow: `0 0 0 2.5px ${ringColor}` }}
      />
    );
  }

  if (status === 'idle') {
    return (
      <span
        aria-label="Idle"
        className={`relative inline-flex items-center justify-center rounded-full bg-[#f0b232] shrink-0 overflow-hidden ${sizeClass} ${className}`}
        style={{ boxShadow: `0 0 0 2.5px ${ringColor}` }}
      >
        <span
          aria-hidden="true"
          className="absolute -top-[22%] -left-[22%] w-[64%] h-[64%] rounded-full"
          style={{ backgroundColor: ringColor }}
        />
      </span>
    );
  }

  if (status === 'dnd') {
    return (
      <span
        aria-label="Do Not Disturb"
        className={`relative inline-flex items-center justify-center rounded-full bg-[#f23f43] shrink-0 ${sizeClass} ${className}`}
        style={{ boxShadow: `0 0 0 2.5px ${ringColor}` }}
      >
        <span
          aria-hidden="true"
          className="w-[58%] h-[22%] rounded-full"
          style={{ backgroundColor: ringColor }}
        />
      </span>
    );
  }

  return (
    <span
      aria-label="Offline"
      className={`relative inline-flex items-center justify-center rounded-full bg-[#80848e] shrink-0 ${sizeClass} ${className}`}
      style={{ boxShadow: `0 0 0 2.5px ${ringColor}` }}
    >
      <span
        aria-hidden="true"
        className="w-[46%] h-[46%] rounded-full"
        style={{ backgroundColor: ringColor }}
      />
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
