import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type TouchEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { SmilePlus } from 'lucide-react';
import { TwemojiImg } from './Twemoji';

export type ContextMenuEntry =
  | {
      type: 'item';
      id: string;
      label: string;
      icon?: ReactNode;
      danger?: boolean;
      disabled?: boolean;
      hint?: string;
      onSelect: () => void;
    }
  | {
      type: 'separator';
      id: string;
    }
  | {
      type: 'label';
      id: string;
      text: string;
    }
  | {
      type: 'reactions';
      id: string;
      emojis: string[];
      onReact: (emoji: string) => void;
      onOpenMore?: () => void;
    }
  | {
      type: 'actions-row';
      id: string;
      label: string;
      icon?: ReactNode;
      actions: {
        id: string;
        label: string;
        danger?: boolean;
        onSelect: () => void;
      }[];
    };

export interface ContextMenuState {
  x: number;
  y: number;
  title?: string;
  subtitle?: string;
  items: ContextMenuEntry[];
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return Boolean(
    el.closest('input, textarea, select, [contenteditable="true"]'),
  );
}

let globalLastLongPressAt = 0;

export function hasRecentLongPress(windowMs = 600): boolean {
  return Date.now() - globalLastLongPressAt < windowMs;
}

export function useContextMenuBinder() {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const firedLocalRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const consumeLongPressClick = useCallback(() => {
    if (firedLocalRef.current || Date.now() - globalLastLongPressAt < 500) {
      firedLocalRef.current = false;
      return true;
    }
    return false;
  }, []);

  const bind = useCallback(
    (
      onOpen: (coords: { x: number; y: number }) => void,
      options?: {
        disabled?: boolean;
        stopPropagation?: boolean;
        allowOnEditable?: boolean;
      },
    ) => {
      return {
        onContextMenu: (e: ReactMouseEvent<HTMLElement>) => {
          if (options?.disabled) return;
          if (!options?.allowOnEditable && isEditableTarget(e.target)) return;
          e.preventDefault();
          if (options?.stopPropagation) {
            e.stopPropagation();
          }
          onOpen({ x: e.clientX, y: e.clientY });
        },
        onTouchStart: (e: TouchEvent<HTMLElement>) => {
          if (options?.disabled) return;
          if (e.touches.length !== 1) {
            clearTimer();
            return;
          }
          if (!options?.allowOnEditable && isEditableTarget(e.target)) return;
          if (options?.stopPropagation) {
            e.stopPropagation();
          }
          const touch = e.touches[0];
          const x = touch.clientX;
          const y = touch.clientY;
          clearTimer();
          firedLocalRef.current = false;
          startPosRef.current = { x, y };
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null;
            startPosRef.current = null;
            firedLocalRef.current = true;
            globalLastLongPressAt = Date.now();
            try {
              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                navigator.vibrate(12);
              }
            } catch {
              // Ignore vibration errors
            }
            onOpen({ x, y });
          }, 430);
        },
        onTouchMove: (e: TouchEvent<HTMLElement>) => {
          if (!startPosRef.current || e.touches.length !== 1) return;
          const touch = e.touches[0];
          const dx = touch.clientX - startPosRef.current.x;
          const dy = touch.clientY - startPosRef.current.y;
          if (Math.hypot(dx, dy) > 10) {
            clearTimer();
          }
        },
        onTouchEnd: (e: TouchEvent<HTMLElement>) => {
          if (timerRef.current !== null) {
            clearTimer();
          }
          if (firedLocalRef.current) {
            e.preventDefault();
            if (options?.stopPropagation) {
              e.stopPropagation();
            }
            window.setTimeout(() => {
              firedLocalRef.current = false;
            }, 350);
          }
        },
        onTouchCancel: () => {
          clearTimer();
        },
      };
    },
    [clearTimer],
  );

  return { bind, consumeLongPressClick };
}

export function ContextMenu({ menu, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    function handleResize() {
      setIsMobileViewport(window.innerWidth < 640);
      if (menu) onClose();
    }
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [menu, onClose]);

  useLayoutEffect(() => {
    if (!menu || isMobileViewport) {
      setCoords(null);
      return;
    }
    const el = menuRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 8;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    setCoords({
      left: Math.min(Math.max(pad, menu.x), maxLeft),
      top: Math.min(Math.max(pad, menu.y), maxTop),
    });
  }, [menu, isMobileViewport]);

  useEffect(() => {
    if (!menu) return;
    function handlePointerDown(e: MouseEvent | globalThis.TouchEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-context-menu="true"]')) return;
      onClose();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    }
    function handleScroll(e: Event) {
      const target = e.target as HTMLElement | null;
      if (target && menuRef.current?.contains(target)) return;
      onClose();
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [menu, onClose]);

  if (!menu || typeof document === 'undefined') return null;

  const content = (
    <div className="space-y-0.5">
      {(menu.title || menu.subtitle) && (
        <div className="px-2.5 pt-1.5 pb-1.5 mb-1 border-b border-white/[0.08]">
          {menu.title && (
            <p className="text-xs font-bold text-white truncate">{menu.title}</p>
          )}
          {menu.subtitle && (
            <p className="text-[11px] text-white/45 truncate">{menu.subtitle}</p>
          )}
        </div>
      )}

      {menu.items.map((entry) => {
        if (entry.type === 'separator') {
          return (
            <div
              key={entry.id}
              className="my-1 border-t border-white/[0.08]"
              role="separator"
            />
          );
        }

        if (entry.type === 'label') {
          return (
            <p
              key={entry.id}
              className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-white/40"
            >
              {entry.text}
            </p>
          );
        }

        if (entry.type === 'reactions') {
          return (
            <div
              key={entry.id}
              className="px-1.5 py-1 flex items-center justify-between gap-1"
            >
              {entry.emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    onClose();
                    entry.onReact(emoji);
                  }}
                  aria-label={`React with ${emoji}`}
                  className="flex-1 h-9 sm:h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.14] active:scale-95 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <TwemojiImg emoji={emoji} className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              ))}
              {entry.onOpenMore && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    entry.onOpenMore?.();
                  }}
                  title="More reactions"
                  aria-label="More reactions"
                  className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.14] text-white/75 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                >
                  <SmilePlus className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        }

        if (entry.type === 'actions-row') {
          return (
            <div key={entry.id} className="px-2.5 py-1.5 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium text-white/70">
                {entry.icon && <span className="shrink-0">{entry.icon}</span>}
                <span>{entry.label}</span>
              </div>
              <div className="flex items-center gap-1">
                {entry.actions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      act.onSelect();
                    }}
                    className={`flex-1 py-1.5 sm:py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      act.danger
                        ? 'bg-rose-500/15 hover:bg-rose-500/30 text-rose-200 border border-rose-400/20'
                        : 'bg-white/[0.07] hover:bg-white/[0.16] text-white/85 border border-white/10'
                    }`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          );
        }

        return (
          <button
            key={entry.id}
            type="button"
            disabled={entry.disabled}
            onClick={() => {
              if (entry.disabled) return;
              onClose();
              entry.onSelect();
            }}
            className={`w-full px-2.5 py-2.5 sm:py-1.5 rounded-lg flex items-center justify-between gap-3 text-left text-[14px] sm:text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              entry.danger
                ? 'text-rose-300 hover:bg-rose-500/20 hover:text-rose-200'
                : 'text-white/85 hover:bg-white/[0.13] hover:text-white'
            }`}
          >
            <span className="truncate">{entry.label}</span>
            <span className="flex items-center gap-2 shrink-0">
              {entry.hint && (
                <span className="text-[10px] font-mono text-white/40">
                  {entry.hint}
                </span>
              )}
              {entry.icon && (
                <span
                  className={
                    entry.danger ? 'text-rose-300' : 'text-white/65'
                  }
                >
                  {entry.icon}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  if (isMobileViewport) {
    return createPortal(
      <div
        className="fixed inset-0 z-[90] flex flex-col justify-end bg-black/65"
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          ref={menuRef}
          data-context-menu="true"
          role="menu"
          className="discord-glass-popover rounded-t-2xl border-b-0 px-3 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] max-h-[82dvh] overflow-y-auto shadow-2xl"
        >
          <div className="w-10 h-1 rounded-full bg-white/25 mx-auto mb-2.5" />
          {content}
        </div>
      </div>,
      document.body,
    );
  }

  return createPortal(
    <div
      ref={menuRef}
      data-context-menu="true"
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        left: coords ? coords.left : menu.x,
        top: coords ? coords.top : menu.y,
        visibility: coords ? 'visible' : 'hidden',
      }}
      className="fixed z-[90] w-[228px] max-h-[calc(100dvh-16px)] overflow-y-auto discord-glass-popover rounded-xl p-1.5 shadow-2xl select-none"
    >
      {content}
    </div>,
    document.body,
  );
}
