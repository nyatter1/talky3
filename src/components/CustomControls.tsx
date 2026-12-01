import { useCallback, useEffect, useRef, useState } from 'react';

interface HsvColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function normalizeHex(raw: string, fallback = '#ffffff'): string {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.split('');
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return fallback.toLowerCase();
}

function hexToHsv(hexInput: string): HsvColor {
  const hex = normalizeHex(hexInput).slice(1);
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

function hsvToHex({ h, s, v }: HsvColor): string {
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const hn = ((h % 360) + 360) % 360;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hn < 60) {
    rp = c;
    gp = x;
  } else if (hn < 120) {
    rp = x;
    gp = c;
  } else if (hn < 180) {
    gp = c;
    bp = x;
  } else if (hn < 240) {
    gp = x;
    bp = c;
  } else if (hn < 300) {
    rp = x;
    bp = c;
  } else {
    rp = c;
    bp = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');

  return `#${toHex(rp)}${toHex(gp)}${toHex(bp)}`;
}

const QUICK_SWATCHES = [
  '#ffffff',
  '#a3a3a3',
  '#191919',
  '#0f1620',
  '#22d3ee',
  '#38bdf8',
  '#a855f7',
  '#f43f5e',
  '#fbbf24',
  '#34d399',
];

export interface CustomSliderProps {
  label?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  displayValue?: string;
  onChange: (next: number) => void;
  ariaLabel?: string;
}

export function CustomSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  displayValue,
  onChange,
  ariaLabel,
}: CustomSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = clamp(value, min, max);
  const span = max - min || 1;
  const pct = ((clamped - min) / span) * 100;

  const commitFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      const raw = min + ratio * span;
      const stepped = Math.round(raw / step) * step;
      const decimals = String(step).includes('.')
        ? String(step).split('.')[1].length
        : 0;
      const rounded = Number(clamp(stepped, min, max).toFixed(decimals));
      onChange(rounded);
    },
    [min, max, span, step, onChange],
  );

  return (
    <div className="space-y-1.5 select-none">
      {label && (
        <div className="flex items-center justify-between text-xs text-white/65">
          <span>{label}</span>
          <span className="tabular-nums font-mono text-[11px] text-white/65">
            {displayValue ?? `${clamped}${unit}`}
          </span>
        </div>
      )}

      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel || label || 'Slider'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={clamped}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(clamp(Number((clamped + step).toFixed(4)), min, max));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(clamp(Number((clamped - step).toFixed(4)), min, max));
          } else if (e.key === 'Home') {
            e.preventDefault();
            onChange(min);
          } else if (e.key === 'End') {
            e.preventDefault();
            onChange(max);
          }
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          commitFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          commitFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          if (dragging) {
            setDragging(false);
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              e.currentTarget.releasePointerCapture(e.pointerId);
            }
          }
        }}
        onPointerCancel={() => setDragging(false)}
        className="group relative h-8 sm:h-6 flex items-center cursor-pointer touch-none focus:outline-none"
      >
        {/* Groove */}
        <div className="w-full h-1.5 rounded-full bg-white/[0.1] border border-white/[0.08] overflow-hidden relative">
          <div
            className="h-full rounded-full bg-gradient-to-r from-white/75 to-white transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Handle */}
        <div
          className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 sm:w-3.5 sm:h-3.5 rounded-full bg-white border border-black/30 shadow-[0_1px_6px_rgba(0,0,0,0.65)] transition-transform duration-100 ${
            dragging ? 'scale-125 ring-4 ring-white/20' : 'group-hover:scale-110'
          }`}
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export interface CustomColorPickerProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
  ariaLabel?: string;
  align?: 'left' | 'right';
}

export function CustomColorPicker({
  label,
  value,
  onChange,
  ariaLabel,
  align = 'left',
}: CustomColorPickerProps) {
  const safeHex = normalizeHex(value, '#ffffff');
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState<HsvColor>(() => hexToHsv(safeHex));
  const [hexDraft, setHexDraft] = useState(safeHex.toUpperCase());
  const [draggingSv, setDraggingSv] = useState(false);
  const [draggingHue, setDraggingHue] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const svRef = useRef<HTMLDivElement>(null);
  const hueRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setHexDraft(safeHex.toUpperCase());
    const parsed = hexToHsv(safeHex);
    setHsv((prev) => ({
      // Preserve hue when color is desaturated/black so the gradient square doesn't jump to red
      h: parsed.s === 0 ? prev.h : parsed.h,
      s: parsed.s,
      v: parsed.v,
    }));
  }, [safeHex]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [open]);

  const updateFromHsv = useCallback(
    (next: HsvColor) => {
      setHsv(next);
      const nextHex = hsvToHex(next);
      setHexDraft(nextHex.toUpperCase());
      onChange(nextHex);
    },
    [onChange],
  );

  const handleSvPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = svRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const s = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
      const v = clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100);
      updateFromHsv({ h: hsv.h, s, v });
    },
    [hsv.h, updateFromHsv],
  );

  const handleHuePointer = useCallback(
    (clientX: number) => {
      const el = hueRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0) return;
      const h = clamp(((clientX - rect.left) / rect.width) * 360, 0, 359.9);
      updateFromHsv({ h, s: hsv.s, v: hsv.v });
    },
    [hsv.s, hsv.v, updateFromHsv],
  );

  const hueHex = hsvToHex({ h: hsv.h, s: 100, v: 100 });

  return (
    <div ref={rootRef} className="relative space-y-1.5">
      {label && <span className="block text-xs text-white/65">{label}</span>}

      <button
        type="button"
        aria-label={ariaLabel || label || 'Pick color'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-9 px-2.5 rounded-lg bg-black/40 border transition-colors flex items-center gap-2.5 cursor-pointer ${
          open
            ? 'border-white/45 bg-white/[0.06]'
            : 'border-white/12 hover:border-white/28'
        }`}
      >
        <span
          className="w-5 h-5 rounded-md border border-white/25 shrink-0 shadow-inner"
          style={{ backgroundColor: safeHex }}
        />
        <span className="text-[11px] font-mono uppercase text-white/80 tabular-nums truncate">
          {safeHex.toUpperCase()}
        </span>
      </button>

      {open && (
        <div
          className={`absolute top-full mt-2 z-50 w-[232px] max-w-[calc(100vw-2rem)] rounded-xl bg-[#121316]/98 backdrop-blur-2xl border border-white/15 p-3 shadow-[0_18px_48px_rgba(0,0,0,0.75)] space-y-3 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {/* Saturation / Brightness Canvas */}
          <div
            ref={svRef}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingSv(true);
              handleSvPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (draggingSv) handleSvPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              setDraggingSv(false);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => setDraggingSv(false)}
            className="relative h-32 w-full rounded-lg overflow-hidden cursor-crosshair border border-white/10 touch-none"
            style={{ backgroundColor: hueHex }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))',
              }}
            />
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              style={{
                left: `${hsv.s}%`,
                top: `${100 - hsv.v}%`,
                backgroundColor: safeHex,
              }}
            />
          </div>

          {/* Hue Strip */}
          <div
            ref={hueRef}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDraggingHue(true);
              handleHuePointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (draggingHue) handleHuePointer(e.clientX);
            }}
            onPointerUp={(e) => {
              setDraggingHue(false);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={() => setDraggingHue(false)}
            className="relative h-3 w-full rounded-full cursor-pointer border border-white/15 touch-none"
            style={{
              background:
                'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
            }}
          >
            <div
              className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border border-black/40 shadow"
              style={{ left: `${(hsv.h / 360) * 100}%` }}
            />
          </div>

          {/* Hex Input */}
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-md border border-white/20 shrink-0"
              style={{ backgroundColor: safeHex }}
            />
            <input
              type="text"
              maxLength={7}
              value={hexDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setHexDraft(raw.toUpperCase());
                const cleaned = raw.trim().replace(/^#/, '');
                if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
                  onChange(`#${cleaned.toLowerCase()}`);
                }
              }}
              onBlur={() => setHexDraft(safeHex.toUpperCase())}
              spellCheck={false}
              className="flex-1 min-w-0 h-8 sm:h-7 px-2 rounded-md bg-black/55 border border-white/15 text-[16px] sm:text-[11px] font-mono uppercase text-white focus:outline-none focus:border-white/45"
            />
          </div>

          {/* Quick Swatches */}
          <div className="grid grid-cols-5 gap-1.5 pt-0.5">
            {QUICK_SWATCHES.map((sw) => (
              <button
                key={sw}
                type="button"
                onClick={() => onChange(sw)}
                aria-label={`Select color ${sw}`}
                className={`h-5 rounded border transition-transform hover:scale-105 cursor-pointer ${
                  safeHex === sw ? 'border-white ring-1 ring-white/40' : 'border-white/20'
                }`}
                style={{ backgroundColor: sw }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
