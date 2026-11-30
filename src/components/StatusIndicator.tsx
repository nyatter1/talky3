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
