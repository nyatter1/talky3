import { useEffect, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Crown,
  Flame,
  GripVertical,
  Hash,
  Headphones,
  Image as ImageIcon,
  Lock,
  Megaphone,
  MicOff,
  Pencil,
  Shield,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import type { UserProfile } from '../lib/storage';
import type { VoiceParticipantState } from '../lib/voice';
import {
  buildChannelTextPresentation,
  buildServerNameTextPresentation,
  hexToRgba,
  type ChannelIconType,
  type ChannelRowStyle,
  type DividerIconType,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';
import { AvatarMedia } from './ProfileMedia';

export type DropPosition = 'before' | 'after';

function TempChannelTimerBadge({ expiresAt }: { expiresAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  const remMs = Math.max(0, expiresAt - now);
  const label =
    remMs <= 0
      ? 'exp'
      : remMs < 60_000
        ? `${Math.ceil(remMs / 1000)}s`
        : remMs < 3_600_000
          ? `${Math.ceil(remMs / 60_000)}m`
          : `${Math.floor(remMs / 3_600_000)}h`;
  return (
    <span
      title={`Temporary channel expires in ${label}`}
      className="inline-flex items-center gap-0.5 text-[9.5px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/25 shrink-0 tabular-nums"
    >
      <Clock className="w-2.5 h-2.5" />
      {label}
    </span>
  );
}

export function reorderSidebarItems(
  items: ServerSidebarItem[],
  dragId: string,
  targetId: string,
  position: DropPosition,
): ServerSidebarItem[] {
  if (dragId === targetId) return items;
  const fromIndex = items.findIndex((i) => i.id === dragId);
  const toIndex = items.findIndex((i) => i.id === targetId);
  if (fromIndex === -1 || toIndex === -1) return items;

  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  const adjustedTarget = next.findIndex((i) => i.id === targetId);
  if (adjustedTarget === -1) return items;

  const insertIndex = position === 'after' ? adjustedTarget + 1 : adjustedTarget;
  next.splice(insertIndex, 0, moved);
  return next.map((item, idx) => ({ ...item, order: idx }));
}

export function duplicateSidebarItemInList(
  items: ServerSidebarItem[],
  targetId: string,
): { nextItems: ServerSidebarItem[]; duplicated: ServerSidebarItem | null } {
  const idx = items.findIndex((i) => i.id === targetId);
  if (idx === -1) return { nextItems: items, duplicated: null };

  const source = items[idx];
  const uid = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const copy: ServerSidebarItem =
    source.type === 'channel'
      ? {
          ...source,
          id: `ch_${uid}`,
          name: `${source.name}-copy`.slice(0, 48),
        }
      : {
          ...source,
          id: `div_${uid}`,
          label: source.label.trim() ? `${source.label.trim()} Copy`.slice(0, 40) : '',
        };

  const next = [...items];
  next.splice(idx + 1, 0, copy);
  const normalized = next.map((item, i) => ({ ...item, order: i }));
  return {
    nextItems: normalized,
    duplicated: normalized[idx + 1] ?? copy,
  };
}

function renderDividerIcon(icon: DividerIconType | undefined, color: string) {
  if (!icon || icon === 'none') return null;
  const props = { className: 'w-3 h-3 shrink-0', style: { color } };
  switch (icon) {
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'star':
      return <Star {...props} />;
    case 'bolt':
      return <Zap {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'crown':
      return <Crown {...props} />;
    default:
      return null;
  }
}

export function renderChannelGlyph(
  item: Pick<ServerChannelItem, 'emojiUrl' | 'kind' | 'iconStyle' | 'iconColor'>,
  sizeClass = 'w-4 h-4',
) {
  if (item.emojiUrl) {
    return (
      <img
        src={item.emojiUrl}
        alt=""
        referrerPolicy="no-referrer"
        draggable={false}
        className={`${sizeClass} rounded-[3px] object-contain shrink-0 pointer-events-none`}
      />
    );
  }

  const iconStyle: ChannelIconType = item.iconStyle || 'default';
  if (iconStyle === 'none') {
    return null;
  }

  const colorStyle: CSSProperties | undefined = item.iconColor
    ? { color: item.iconColor }
    : undefined;
  const baseClass = `${sizeClass} shrink-0 ${item.iconColor ? '' : 'text-white/50'}`;

  if (iconStyle === 'dot') {
    return (
      <span
        aria-hidden="true"
        className="w-2 h-2 rounded-full shrink-0"
        style={{ backgroundColor: item.iconColor || 'rgba(255,255,255,0.55)' }}
      />
    );
  }
  if (iconStyle === 'sparkles') return <Sparkles className={baseClass} style={colorStyle} />;
  if (iconStyle === 'star') return <Star className={baseClass} style={colorStyle} />;
  if (iconStyle === 'bolt') return <Zap className={baseClass} style={colorStyle} />;
  if (iconStyle === 'shield') return <Shield className={baseClass} style={colorStyle} />;
  if (iconStyle === 'flame') return <Flame className={baseClass} style={colorStyle} />;
  if (iconStyle === 'terminal') return <Terminal className={baseClass} style={colorStyle} />;
  if (iconStyle === 'lock') return <Lock className={baseClass} style={colorStyle} />;
  if (iconStyle === 'compass') return <Compass className={baseClass} style={colorStyle} />;

  if (item.kind === 'announcement') {
    return <Megaphone className={baseClass} style={colorStyle} />;
  }
  if (item.kind === 'media') {
    return <ImageIcon className={baseClass} style={colorStyle} />;
  }
  if (item.kind === 'voice') {
    return <Volume2 className={baseClass} style={colorStyle} />;
  }
  return <Hash className={baseClass} style={colorStyle} />;
}

interface DragProps {
  onDragStart?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLDivElement>) => void;
  dropIndicator?: DropPosition | null;
  isDragging?: boolean;
}

interface DividerRowProps extends DragProps {
  item: ServerDividerItem;
  collapsed?: boolean;
  hiddenCount?: number;
  onToggleCollapse?: () => void;
  editable?: boolean;
  showMobileActions?: boolean;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  contextMenuProps?: HTMLAttributes<HTMLElement>;
}

export function DividerRowView({
  item,
  collapsed = false,
  hiddenCount = 0,
  onToggleCollapse,
  editable = false,
  showMobileActions = false,
  onEdit,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  dropIndicator = null,
  isDragging = false,
  contextMenuProps,
}: DividerRowProps) {
  const hasLabel = item.label.trim().length > 0;
  const textPresentation = buildServerNameTextPresentation({
    font: item.font,
    fillMode: item.fillMode,
    colorStart: item.colorStart,
    colorEnd: item.colorEnd,
    gradientAngle: item.gradientAngle ?? 90,
    animated: Boolean(item.animated),
    glowEnabled: item.glowEnabled,
    glowColor: item.glowColor,
    glowIntensity: item.glowIntensity,
    letterSpacing: item.letterSpacing,
    textTransform: item.uppercase ? 'uppercase' : 'none',
  });

  const labelEl = hasLabel ? (
    <span
      className={`text-[11px] font-bold tracking-wider truncate ${
        item.uppercase ? 'uppercase' : ''
      } ${textPresentation.className}`}
      style={textPresentation.style}
    >
      {item.label}
    </span>
  ) : null;

  const lineGlow =
    item.glowEnabled && item.glowIntensity > 0
      ? `0 0 ${Math.max(4, item.glowIntensity)}px ${item.glowColor}`
      : undefined;

  const thickness = item.lineThickness ?? 1;
  const lineOpacity = item.lineOpacity ?? 0.5;
  const lineColor = item.lineColor || '#ffffff';

  const solidLineStyle: CSSProperties = {
    height: `${thickness}px`,
    backgroundColor: lineColor,
    opacity: lineOpacity,
    boxShadow: lineGlow,
  };

  const gradientLineStyle: CSSProperties = {
    height: `${Math.max(1, thickness)}px`,
    background: `linear-gradient(90deg, transparent, ${item.colorStart}, ${item.colorEnd}, transparent)`,
    opacity: Math.min(1, lineOpacity + 0.25),
    boxShadow: lineGlow,
  };

  const dashedLineStyle: CSSProperties = {
    height: 0,
    borderTopWidth: `${thickness}px`,
    borderTopStyle: 'dashed',
    borderTopColor: lineColor,
    opacity: lineOpacity,
    filter: lineGlow ? `drop-shadow(${lineGlow})` : undefined,
  };

  const chevronEl = onToggleCollapse ? (
    <ChevronDown
      className={`w-3 h-3 text-white/55 shrink-0 transition-transform duration-150 ${
        collapsed ? '-rotate-90' : ''
      } ${!hasLabel ? 'opacity-40 group-hover:opacity-100' : ''}`}
    />
  ) : null;

  const iconEl = renderDividerIcon(item.icon, item.colorStart || '#ffffff');

  const countBadge =
    (collapsed || item.showCount) && hiddenCount > 0 ? (
      <span className="text-[10px] font-semibold text-white/45 bg-white/[0.08] px-1.5 py-0.2 rounded-full tabular-nums shrink-0">
        {hiddenCount}
      </span>
    ) : null;

  const spacingClass =
    item.spacingTop === 'compact'
      ? 'pt-1.5 pb-0.5'
      : item.spacingTop === 'spacious'
        ? 'pt-5 pb-1.5'
        : 'pt-3 pb-1';

  return (
    <div
      draggable={editable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative ${spacingClass} px-2 select-none transition-opacity ${
        isDragging ? 'opacity-40' : 'opacity-100'
      }`}
    >
      {dropIndicator === 'before' && (
        <div className="pointer-events-none absolute inset-x-2 top-0.5 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-30" />
      )}

      <div
        {...contextMenuProps}
        onClick={onToggleCollapse}
        role={onToggleCollapse ? 'button' : undefined}
        tabIndex={onToggleCollapse ? 0 : undefined}
        onKeyDown={
          onToggleCollapse
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onToggleCollapse();
                }
              }
            : undefined
        }
        title={
          onToggleCollapse
            ? collapsed
              ? 'Expand section'
              : 'Collapse section'
            : undefined
        }
        className={`context-menu-target flex items-center gap-1.5 min-h-[22px] ${
          onToggleCollapse ? 'cursor-pointer' : ''
        }`}
      >
        {editable && (
          <GripVertical className="w-3 h-3 text-white/30 group-hover:text-white/70 shrink-0 cursor-grab active:cursor-grabbing -ml-0.5" />
        )}

        {item.dividerStyle === 'classic' && (
          <div
            className={`flex items-center gap-1.5 flex-1 min-w-0 ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {chevronEl}
            {iconEl}
            {labelEl || <div className="w-full rounded-full" style={solidLineStyle} />}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'line' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div className="flex-1 rounded-full" style={solidLineStyle} />
            )}
            {iconEl}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div className="flex-1 rounded-full" style={solidLineStyle} />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'double-line' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div className="flex-1 space-y-[3px]">
                <div className="w-full rounded-full" style={solidLineStyle} />
                <div className="w-full rounded-full" style={solidLineStyle} />
              </div>
            )}
            {iconEl}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div className="flex-1 space-y-[3px]">
                <div className="w-full rounded-full" style={solidLineStyle} />
                <div className="w-full rounded-full" style={solidLineStyle} />
              </div>
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'dashed' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div className="flex-1" style={dashedLineStyle} />
            )}
            {iconEl}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div className="flex-1" style={dashedLineStyle} />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'gradient-line' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div
                className={`flex-1 rounded-full ${item.animated ? 'animate-text-shimmer' : ''}`}
                style={gradientLineStyle}
              />
            )}
            {iconEl}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div
                className={`flex-1 rounded-full ${item.animated ? 'animate-text-shimmer' : ''}`}
                style={gradientLineStyle}
              />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'pill' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {item.align !== 'left' && <div className="flex-1" style={solidLineStyle} />}
            {hasLabel ? (
              <span
                className="px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-white/15 inline-flex items-center gap-1 max-w-full"
                style={{ boxShadow: lineGlow }}
              >
                {iconEl}
                {labelEl}
              </span>
            ) : (
              <div className="h-1.5 w-12 rounded-full bg-white/20 mx-auto" />
            )}
            {item.align !== 'right' && <div className="flex-1" style={solidLineStyle} />}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'minimal-dots' && (
          <div
            className={`flex items-center gap-1.5 flex-1 min-w-0 ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {chevronEl}
            <span
              className="text-[10px] opacity-70 shrink-0"
              style={{ color: item.colorStart }}
            >
              ✦
            </span>
            {iconEl}
            {labelEl}
            <span
              className="text-[10px] opacity-70 shrink-0"
              style={{ color: item.colorEnd || item.colorStart }}
            >
              · · ✦
            </span>
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'fade-banner' && (
          <div
            className={`flex items-center gap-1.5 flex-1 min-w-0 px-2 py-1 rounded-md border border-white/[0.08] ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
            style={{
              background: `linear-gradient(90deg, ${hexToRgba(item.colorStart, 0.16)}, ${hexToRgba(item.colorEnd, 0.06)})`,
              boxShadow: lineGlow,
            }}
          >
            {chevronEl}
            {iconEl}
            {labelEl}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'brackets' && (
          <div
            className={`flex items-center gap-1.5 flex-1 min-w-0 ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {chevronEl}
            {item.align !== 'left' && <div className="flex-1" style={solidLineStyle} />}
            <span
              className="text-[11px] font-bold opacity-60 shrink-0"
              style={{ color: lineColor }}
            >
              [
            </span>
            {iconEl}
            {labelEl}
            <span
              className="text-[11px] font-bold opacity-60 shrink-0"
              style={{ color: lineColor }}
            >
              ]
            </span>
            {item.align !== 'right' && <div className="flex-1" style={solidLineStyle} />}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'neon-bar' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            <span
              aria-hidden="true"
              className="w-1 h-3.5 rounded-full shrink-0"
              style={{
                backgroundColor: item.colorStart,
                boxShadow: lineGlow || `0 0 8px ${item.colorStart}`,
              }}
            />
            {iconEl}
            {labelEl}
            <div className="flex-1 rounded-full" style={gradientLineStyle} />
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'chevron-ribbon' && (
          <div
            className={`flex items-center gap-1.5 flex-1 min-w-0 ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {chevronEl}
            {item.align !== 'left' && <div className="flex-1" style={solidLineStyle} />}
            <span className="text-[11px] opacity-65 shrink-0" style={{ color: item.colorStart }}>
              »
            </span>
            {iconEl}
            {labelEl}
            <span
              className="text-[11px] opacity-65 shrink-0"
              style={{ color: item.colorEnd || item.colorStart }}
            >
              «
            </span>
            {item.align !== 'right' && <div className="flex-1" style={solidLineStyle} />}
            {countBadge}
          </div>
        )}
      </div>

      {editable && (
        <div
          className={`absolute right-1.5 top-2 flex items-center gap-0.5 transition-opacity discord-glass-popover rounded-md px-1 py-0.5 z-20 ${
            showMobileActions
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          } md:opacity-0 md:pointer-events-none md:group-hover:opacity-100 md:group-hover:pointer-events-auto`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            title="Edit Divider"
            className="p-1 text-white/65 hover:text-white cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>
          {onDuplicate && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
              title="Duplicate Divider"
              className="p-1 text-white/65 hover:text-white cursor-pointer"
            >
              <Copy className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
            title="Delete Divider"
            className="p-1 text-rose-400/80 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      )}

      {dropIndicator === 'after' && (
        <div className="pointer-events-none absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-30" />
      )}
    </div>
  );
}

export interface SidebarVoiceParticipant {
  user: UserProfile;
  state: VoiceParticipantState;
}

interface ChannelRowProps extends DragProps {
  item: ServerChannelItem;
  active?: boolean;
  connectedVoice?: boolean;
  voiceLocked?: boolean;
  voiceParticipants?: SidebarVoiceParticipant[];
  unreadMentions?: number;
  rowStyle?: ChannelRowStyle;
  accentColor?: string;
  compact?: boolean;
  onSelect?: () => void;
  editable?: boolean;
  showMobileActions?: boolean;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  contextMenuProps?: HTMLAttributes<HTMLElement>;
}

export function ChannelRowView({
  item,
  active = false,
  connectedVoice = false,
  voiceLocked = false,
  voiceParticipants = [],
  unreadMentions = 0,
  rowStyle = 'classic',
  accentColor = '#ffffff',
  compact = false,
  onSelect,
  editable = false,
  showMobileActions = false,
  onEdit,
  onDuplicate,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  dropIndicator = null,
  isDragging = false,
  contextMenuProps,
}: ChannelRowProps) {
  const presentation = buildChannelTextPresentation(item);

  const shapeClass =
    rowStyle === 'pill'
      ? 'rounded-full'
      : rowStyle === 'minimal'
        ? 'rounded-sm'
        : 'rounded-md';

  const padClass = compact ? 'px-2.5 py-2 md:px-2 md:py-1' : 'px-3 py-2.5 md:px-2 md:py-1.5';

  const customRowStyle: CSSProperties = {};
  if (item.rowBgColor) {
    customRowStyle.backgroundColor = hexToRgba(
      item.rowBgColor,
      active ? Math.min(0.45, (item.rowBgOpacity ?? 0.14) + 0.12) : item.rowBgOpacity ?? 0.14,
    );
  } else if (active) {
    if (rowStyle === 'glass') {
      customRowStyle.backgroundColor = hexToRgba(accentColor, 0.14);
      customRowStyle.boxShadow = `inset 0 1px 0 rgba(255,255,255,0.16), 0 4px 14px rgba(0,0,0,0.35)`;
    } else if (rowStyle === 'left-accent') {
      customRowStyle.backgroundColor = hexToRgba(accentColor, 0.12);
    } else if (accentColor.toLowerCase() !== '#ffffff') {
      customRowStyle.backgroundColor = hexToRgba(accentColor, 0.15);
    }
  }

  const effectiveBorderColor = item.borderColor || accentColor || '#ffffff';
  if (item.borderStyle === 'subtle') {
    customRowStyle.border = `1px solid ${hexToRgba(effectiveBorderColor, 0.28)}`;
  } else if (item.borderStyle === 'solid') {
    customRowStyle.border = `1px solid ${hexToRgba(effectiveBorderColor, 0.65)}`;
  } else if (item.borderStyle === 'glow') {
    customRowStyle.border = `1px solid ${hexToRgba(effectiveBorderColor, 0.6)}`;
    customRowStyle.boxShadow = `0 0 12px ${hexToRgba(effectiveBorderColor, 0.35)}`;
  } else if (rowStyle === 'glass' && active && !item.borderStyle) {
    customRowStyle.border = `1px solid ${hexToRgba(accentColor, 0.32)}`;
  }

  const showLeftAccentBar =
    item.borderStyle === 'left-bar' || (rowStyle === 'left-accent' && active);

  const glyph = renderChannelGlyph(item, 'w-4 h-4');

  return (
    <div
      draggable={editable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative px-2 transition-opacity ${
        isDragging ? 'opacity-40' : 'opacity-100'
      }`}
    >
      {dropIndicator === 'before' && (
        <div className="pointer-events-none absolute inset-x-2 -top-0.5 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-30" />
      )}

      <button
        type="button"
        {...contextMenuProps}
        onClick={onSelect}
        style={customRowStyle}
        className={`context-menu-target relative w-full ${padClass} ${shapeClass} flex items-center gap-2 text-left transition-colors cursor-pointer ${
          active
            ? 'bg-white/[0.12] text-white'
            : 'text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
        }`}
      >
        {showLeftAccentBar && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1 bottom-1 w-[3px] rounded-r-full"
            style={{ backgroundColor: item.borderColor || accentColor }}
          />
        )}

        {editable && (
          <GripVertical className="w-3 h-3 text-white/25 group-hover:text-white/65 shrink-0 cursor-grab active:cursor-grabbing -ml-1" />
        )}

        {glyph}

        {item.prefixSymbol && (
          <span className="text-[12px] text-white/75 shrink-0">{item.prefixSymbol}</span>
        )}

        <span
          className={`text-[14px] font-medium truncate flex-1 ${presentation.className}`}
          style={presentation.style}
        >
          {item.name}
        </span>

        {(item.locked || voiceLocked) && (
          <Lock
            className="w-3 h-3 text-white/40 shrink-0"
            aria-label={voiceLocked ? 'Connect restricted' : 'Read-only channel'}
          />
        )}

        {item.isTemporary && item.expiresAt && (
          <TempChannelTimerBadge expiresAt={item.expiresAt} />
        )}

        {item.badgeText && (
          <span
            className="text-[9.5px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded shrink-0 tabular-nums"
            style={{
              color: item.badgeColor || 'rgba(255,255,255,0.72)',
              backgroundColor: item.badgeColor
                ? hexToRgba(item.badgeColor, 0.14)
                : 'rgba(255,255,255,0.08)',
            }}
          >
            {item.badgeText}
          </span>
        )}

        {item.kind === 'voice' && voiceParticipants.length > 0 && (
          <span className="text-[10px] font-semibold text-white/50 tabular-nums shrink-0">
            {voiceParticipants.length}
          </span>
        )}

        {connectedVoice && (
          <span
            className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0"
            title="Voice Connected"
          />
        )}

        {unreadMentions > 0 && !active && (
          <span
            aria-label={`${unreadMentions} unread mention${unreadMentions === 1 ? '' : 's'}`}
            className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0"
          >
            {unreadMentions > 99 ? '99+' : unreadMentions}
          </span>
        )}
      </button>

      {item.kind === 'voice' && voiceParticipants.length > 0 && (
        <div className="mt-0.5 ml-4 pl-2 border-l border-white/10 space-y-0.5 pb-1">
          {voiceParticipants.map(({ user: pUser, state }) => (
            <div
              key={pUser.id}
              onClick={onSelect}
              className="flex items-center justify-between gap-2 px-2 py-1 rounded-md text-xs text-white/75 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`rounded-full shrink-0 transition-shadow ${
                    state.speaking ? 'ring-2 ring-emerald-400' : ''
                  }`}
                >
                  <AvatarMedia
                    avatarUrl={pUser.avatarUrl}
                    avatarColor={pUser.avatarColor}
                    avatarCrop={pUser.avatarCrop}
                    sizeClass="w-5 h-5"
                    logoClass="w-3.5 h-3.5"
                  />
                </div>
                <span className="truncate font-medium">
                  {pUser.displayName || pUser.username}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {state.screenSharing && (
                  <span className="px-1 py-0.2 rounded bg-rose-500/90 text-white text-[8.5px] font-extrabold uppercase tracking-wider leading-tight">
                    {state.streamQuality === '4k60' ? '4K LIVE' : 'LIVE'}
                  </span>
                )}
                {state.deafened ? (
                  <Headphones className="w-3 h-3 text-rose-400/90" />
                ) : state.muted ? (
                  <MicOff className="w-3 h-3 text-white/45" />
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {editable && (
        <div
          className={`absolute right-2.5 top-3.5 -translate-y-1/2 flex items-center gap-0.5 transition-opacity discord-glass-popover rounded-md px-1 py-0.5 z-20 ${
            showMobileActions
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          } md:opacity-0 md:pointer-events-none md:group-hover:opacity-100 md:group-hover:pointer-events-auto`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.();
            }}
            title="Edit Channel"
            className="p-1 text-white/65 hover:text-white cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>
          {onDuplicate && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate();
              }}
              title="Duplicate Channel"
              className="p-1 text-white/65 hover:text-white cursor-pointer"
            >
              <Copy className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
            title="Delete Channel"
            className="p-1 text-rose-400/80 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      )}

      {dropIndicator === 'after' && (
        <div className="pointer-events-none absolute inset-x-2 -bottom-0.5 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-30" />
      )}
    </div>
  );
}
