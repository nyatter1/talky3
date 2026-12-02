import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

interface TooltipProps {
  content: ReactNode;
  side?: TooltipSide;
  delayMs?: number;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function Tooltip({
  content,
  side = 'top',
  delayMs = 140,
  disabled = false,
  className = '',
  children,
}: TooltipProps) {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number; actualSide: TooltipSide }>({
    left: 0,
    top: 0,
    actualSide: side,
  });

  function clearTimer() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }

  function updatePosition() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let actualSide = side;
    if (side === 'top' && rect.top < 44) actualSide = 'bottom';
    else if (side === 'bottom' && vh - rect.bottom < 44) actualSide = 'top';
    else if (side === 'left' && rect.left < 120) actualSide = 'right';
    else if (side === 'right' && vw - rect.right < 120) actualSide = 'left';

    let left = rect.left + rect.width / 2;
    let top = rect.top - gap;

    if (actualSide === 'bottom') {
      left = rect.left + rect.width / 2;
      top = rect.bottom + gap;
    } else if (actualSide === 'left') {
      left = rect.left - gap;
      top = rect.top + rect.height / 2;
    } else if (actualSide === 'right') {
      left = rect.right + gap;
      top = rect.top + rect.height / 2;
    }

    if (actualSide === 'top' || actualSide === 'bottom') {
      left = Math.max(48, Math.min(vw - 48, left));
    } else {
      top = Math.max(24, Math.min(vh - 24, top));
    }

    setCoords({ left, top, actualSide });
  }

  function canHoverDesktop(): boolean {
    if (typeof window === 'undefined') return false;
    if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) {
      return false;
    }
    return true;
  }

  function handleShow() {
    if (disabled || !content || !canHoverDesktop()) return;
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      updatePosition();
      setOpen(true);
    }, delayMs);
  }

  function handleHide() {
    clearTimer();
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const handleScrollOrResize = () => setOpen(false);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open]);

  useEffect(() => () => clearTimer(), []);

  if (!content || disabled) {
    return <>{children}</>;
  }

  const transformStyle =
    coords.actualSide === 'top'
      ? 'translate(-50%, -100%)'
      : coords.actualSide === 'bottom'
        ? 'translate(-50%, 0)'
        : coords.actualSide === 'left'
          ? 'translate(-100%, -50%)'
          : 'translate(0, -50%)';

  return (
    <>
      <span
        ref={triggerRef}
        className={`inline-flex ${className}`}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={handleShow}
        onMouseLeave={handleHide}
        onMouseDown={handleHide}
        onFocus={handleShow}
        onBlur={handleHide}
      >
        {children}
      </span>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            id={tooltipId}
            role="tooltip"
            style={{
              left: coords.left,
              top: coords.top,
              transform: transformStyle,
            }}
            className="fixed z-[120] pointer-events-none px-2.5 py-1.5 rounded-lg discord-glass-popover text-[11px] font-semibold text-white tracking-tight whitespace-nowrap shadow-xl border border-white/15 animate-in fade-in duration-100"
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
