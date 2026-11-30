import {
  ChevronDown,
  GripVertical,
  Hash,
  Megaphone,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  buildServerNameTextPresentation,
  getFontFamily,
  type ServerChannelItem,
  type ServerDividerItem,
  type ServerSidebarItem,
} from '../lib/serverStyles';

export type DropPosition = 'before' | 'after';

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
  onEdit?: () => void;
  onDelete?: () => void;
}

export function DividerRowView({
  item,
  collapsed = false,
  hiddenCount = 0,
  onToggleCollapse,
  editable = false,
  onEdit,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  dropIndicator = null,
  isDragging = false,
}: DividerRowProps) {
  const hasLabel = item.label.trim().length > 0;
  const textPresentation = buildServerNameTextPresentation({
    font: item.font,
    fillMode: item.fillMode,
    colorStart: item.colorStart,
    colorEnd: item.colorEnd,
    gradientAngle: 90,
    animated: false,
    glowEnabled: item.glowEnabled,
    glowColor: item.glowColor,
    glowIntensity: item.glowIntensity,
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

  const solidLineStyle = {
    backgroundColor: item.lineColor || 'rgba(255,255,255,0.22)',
    opacity: 0.5,
    boxShadow: lineGlow,
  };

  const gradientLineStyle = {
    background: `linear-gradient(90deg, transparent, ${item.colorStart}, ${item.colorEnd}, transparent)`,
    boxShadow: lineGlow,
  };

  const chevronEl = onToggleCollapse ? (
    <ChevronDown
      className={`w-3 h-3 text-white/55 shrink-0 transition-transform duration-150 ${
        collapsed ? '-rotate-90' : ''
      } ${!hasLabel ? 'opacity-40 group-hover:opacity-100' : ''}`}
    />
  ) : null;

  const countBadge =
    collapsed && hiddenCount > 0 ? (
      <span className="text-[10px] font-semibold text-white/45 bg-white/[0.08] px-1.5 py-0.2 rounded-full tabular-nums shrink-0">
        {hiddenCount}
      </span>
    ) : null;

  return (
    <div
      draggable={editable}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative pt-3 pb-1 px-2 select-none transition-opacity ${
        isDragging ? 'opacity-40' : 'opacity-100'
      }`}
    >
      {dropIndicator === 'before' && (
        <div className="pointer-events-none absolute inset-x-2 top-0.5 h-[2px] rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-30" />
      )}

      <div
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
        className={`flex items-center gap-1.5 min-h-[22px] ${
          onToggleCollapse ? 'cursor-pointer' : ''
        }`}
      >
        {editable && (
          <GripVertical className="w-3 h-3 text-white/30 group-hover:text-white/70 shrink-0 cursor-grab active:cursor-grabbing -ml-0.5" />
        )}

        {item.dividerStyle === 'classic' && (
          <div
            className={`flex items-center gap-1 flex-1 min-w-0 ${
              item.align === 'center'
                ? 'justify-center'
                : item.align === 'right'
                  ? 'justify-end'
                  : 'justify-start'
            }`}
          >
            {chevronEl}
            {labelEl || (
              <div className="h-px w-full rounded-full" style={solidLineStyle} />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'line' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div className="h-px flex-1 rounded-full" style={solidLineStyle} />
            )}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div className="h-px flex-1 rounded-full" style={solidLineStyle} />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'gradient-line' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {(!hasLabel || item.align !== 'left') && (
              <div className="h-[2px] flex-1 rounded-full" style={gradientLineStyle} />
            )}
            {labelEl}
            {hasLabel && item.align !== 'right' && (
              <div className="h-[2px] flex-1 rounded-full" style={gradientLineStyle} />
            )}
            {countBadge}
          </div>
        )}

        {item.dividerStyle === 'pill' && (
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {chevronEl}
            {item.align !== 'left' && <div className="h-px flex-1 bg-white/15" />}
            {hasLabel ? (
              <span
                className="px-2.5 py-0.5 rounded-full bg-white/[0.07] border border-white/15 inline-flex items-center max-w-full"
                style={{ boxShadow: lineGlow }}
              >
                {labelEl}
              </span>
            ) : (
              <div className="h-1.5 w-12 rounded-full bg-white/20 mx-auto" />
            )}
            {item.align !== 'right' && <div className="h-px flex-1 bg-white/15" />}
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
              className="text-[10px] opacity-65 shrink-0"
              style={{ color: item.colorStart }}
            >
              ✦
            </span>
            {labelEl}
            <span
              className="text-[10px] opacity-65 shrink-0"
              style={{ color: item.colorEnd || item.colorStart }}
            >
              · · ✦
            </span>
            {countBadge}
          </div>
        )}
      </div>

      {editable && (
        <div className="absolute right-1.5 top-2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0d0e10]/95 border border-white/15 rounded-md px-1 py-0.5 shadow-lg z-20">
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

interface ChannelRowProps extends DragProps {
  item: ServerChannelItem;
  active?: boolean;
  onSelect?: () => void;
  editable?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function ChannelRowView({
  item,
  active = false,
  onSelect,
  editable = false,
  onEdit,
  onDelete,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  dropIndicator = null,
  isDragging = false,
}: ChannelRowProps) {
  const fontFamily = getFontFamily(item.font);
  const customColor = item.color?.trim() ? item.color : undefined;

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
        onClick={onSelect}
        className={`w-full px-2 py-1.5 rounded-md flex items-center gap-2 text-left transition-colors cursor-pointer ${
          active
            ? 'bg-white/[0.12] text-white'
            : 'text-white/60 hover:text-white/95 hover:bg-white/[0.06]'
        }`}
      >
        {editable && (
          <GripVertical className="w-3 h-3 text-white/25 group-hover:text-white/65 shrink-0 cursor-grab active:cursor-grabbing -ml-1" />
        )}

        {item.emojiUrl ? (
          <img
            src={item.emojiUrl}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            className="w-4 h-4 rounded-[3px] object-contain shrink-0 pointer-events-none"
          />
        ) : item.kind === 'announcement' ? (
          <Megaphone className="w-4 h-4 shrink-0 text-white/50" />
        ) : (
          <Hash className="w-4 h-4 shrink-0 text-white/50" />
        )}

        <span
          className="text-[14px] font-medium truncate flex-1"
          style={{
            fontFamily,
            color: customColor,
          }}
        >
          {item.name}
        </span>
      </button>

      {editable && (
        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity bg-[#0d0e10]/95 border border-white/15 rounded-md px-1 py-0.5 shadow-lg z-20">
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
