import React, { useMemo, useRef, useState } from 'react';
import { Pipette, Plus, Trash2, X } from 'lucide-react';
import type { FillStyle, FillType } from '../types/editor';
import {
  buildFillBackground,
  clamp,
  contrastRatio,
  hexToHsv,
  hsvToHex,
  normalizeHex,
} from '../utils/geometry';
import { useFloating } from '../utils/useFloating';

interface ColorPickerPopoverProps {
  title: string;
  fill?: FillStyle;
  solidColor?: string;
  solidOpacity?: number;
  allowGradient?: boolean;
  pageColors: string[];
  onChangeFill?: (next: FillStyle) => void;
  onChangeSolid?: (color: string, opacity: number) => void;
  onPickImage?: () => void;
  onClose: () => void;
}

const FILL_TYPES: Array<{ id: FillType; label: string }> = [
  { id: 'solid', label: 'Sólido' },
  { id: 'linear', label: 'Linear' },
  { id: 'radial', label: 'Radial' },
  { id: 'angular', label: 'Angular' },
  { id: 'diamond', label: 'Diamante' },
];

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  title,
  fill,
  solidColor,
  solidOpacity = 100,
  allowGradient = true,
  pageColors,
  onChangeFill,
  onChangeSolid,
  onPickImage,
  onClose,
}) => {
  const [stopIdx, setStopIdx] = useState(0);
  const svRef = useRef<HTMLDivElement>(null);
  const floatRef = useFloating('color-picker', onClose);

  const isGradient = allowGradient && fill && (fill.type ?? (fill.gradient ? 'linear' : 'solid')) !== 'solid';
  const stops = useMemo(
    () =>
      fill?.stops && fill.stops.length >= 2
        ? fill.stops
        : [
            { c: fill?.color || '#0D99FF', a: (fill?.opacity ?? 100) / 100, p: 0 },
            { c: fill?.color2 || '#7C3AED', a: 1, p: 100 },
          ],
    [fill]
  );

  const activeStop = isGradient ? stops[clamp(stopIdx, 0, stops.length - 1)] : null;
  const currentHex = normalizeHex(isGradient ? activeStop?.c : fill?.color || solidColor, '#0D99FF');
  const currentAlpha = isGradient ? Math.round((activeStop?.a ?? 1) * 100) : Math.round(fill?.opacity ?? solidOpacity);
  const [h, s, v] = hexToHsv(currentHex);
  const cr = contrastRatio(currentHex, '#1E1E1E');

  const applyColor = (hex: string, alphaPct: number) => {
    const cleanHex = normalizeHex(hex, currentHex);
    const a = clamp(alphaPct, 0, 100);
    if (allowGradient && fill && onChangeFill) {
      if (isGradient) {
        const nextStops = stops.map((st, idx) =>
          idx === clamp(stopIdx, 0, stops.length - 1) ? { ...st, c: cleanHex, a: a / 100 } : st
        );
        onChangeFill({
          ...fill,
          enabled: true,
          gradient: true,
          stops: nextStops,
          color: nextStops[0].c,
          color2: nextStops[nextStops.length - 1].c,
        });
      } else {
        onChangeFill({
          ...fill,
          enabled: true,
          gradient: false,
          type: 'solid',
          color: cleanHex,
          opacity: a,
        });
      }
    } else if (onChangeSolid) {
      onChangeSolid(cleanHex, a);
    }
  };

  const handleSvPointer = (e: React.PointerEvent) => {
    const el = svRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const update = (cx: number, cy: number) => {
      const ns = clamp((cx - rect.left) / rect.width, 0, 1);
      const nv = 1 - clamp((cy - rect.top) / rect.height, 0, 1);
      applyColor(hsvToHex(h, ns, nv), currentAlpha);
    };
    update(e.clientX, e.clientY);
    const mv = (ev: PointerEvent) => update(ev.clientX, ev.clientY);
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  const supportsEyeDropper = typeof window !== 'undefined' && 'EyeDropper' in window;

  const openEyeDropper = async () => {
    try {
      const EyeDropperCtor = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
      const res = await new EyeDropperCtor().open();
      if (res?.sRGBHex) applyColor(res.sRGBHex, currentAlpha);
    } catch {
      // cancelled
    }
  };

  return (
    <div
      ref={floatRef}
      className="studio-popover fixed right-[304px] top-16 w-64 p-3 z-[900] space-y-3"
      role="dialog"
      aria-label={title}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        data-float-handle
        className="flex items-center justify-between cursor-move select-none pb-1 border-b border-[var(--border-subtle)]"
      >
        <span className="text-[12px] font-semibold">{title}</span>
        <button
          type="button"
          aria-label="Fechar seletor de cor"
          onClick={onClose}
          className="w-6 h-6 rounded-full hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Fill type tabs */}
      {allowGradient && fill && onChangeFill && (
        <div className="grid grid-cols-3 gap-1">
          {FILL_TYPES.map((ft) => {
            const active = (fill.type ?? (fill.gradient ? 'linear' : 'solid')) === ft.id;
            return (
              <button
                key={ft.id}
                type="button"
                onClick={() => {
                  onChangeFill({
                    ...fill,
                    enabled: true,
                    type: ft.id,
                    gradient: ft.id !== 'solid',
                    stops: ft.id !== 'solid' ? stops : undefined,
                  });
                  setStopIdx(0);
                }}
                className={`h-6 rounded text-[10px] font-medium transition-colors ${
                  active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:text-[var(--text)]'
                }`}
                style={active ? { backgroundColor: 'var(--accent)' } : undefined}
              >
                {ft.label}
              </button>
            );
          })}
          {onPickImage && (
            <button
              type="button"
              onClick={onPickImage}
              className="h-6 rounded text-[10px] font-medium bg-[var(--bg-input)] text-[var(--text-sec)] hover:text-[var(--text)]"
            >
              Imagem
            </button>
          )}
        </div>
      )}

      {/* Gradient stops bar */}
      {isGradient && fill && onChangeFill && (
        <div className="space-y-2">
          <div
            className="h-4 rounded border border-[var(--border)]"
            style={{ background: buildFillBackground({ ...fill, type: 'linear', angle: 90, stops }) }}
          />
          <div className="flex items-center gap-1.5 flex-wrap">
            {stops.map((st, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Parada ${idx + 1}`}
                onClick={() => setStopIdx(idx)}
                className={`w-6 h-6 rounded border-2 ${
                  idx === clamp(stopIdx, 0, stops.length - 1) ? 'border-[var(--accent)]' : 'border-white/50'
                }`}
                style={{ backgroundColor: st.c }}
              />
            ))}
            <button
              type="button"
              aria-label="Adicionar parada"
              onClick={() => {
                const next = [...stops, { c: currentHex, a: currentAlpha / 100, p: 50 }];
                onChangeFill({ ...fill, stops: next });
                setStopIdx(next.length - 1);
              }}
              className="w-6 h-6 rounded bg-[var(--bg-input)] flex items-center justify-center"
            >
              <Plus className="w-3 h-3" />
            </button>
            {stops.length > 2 && (
              <button
                type="button"
                aria-label="Remover parada"
                onClick={() => {
                  const next = stops.filter((_, i) => i !== clamp(stopIdx, 0, stops.length - 1));
                  onChangeFill({ ...fill, stops: next });
                  setStopIdx(0);
                }}
                className="w-6 h-6 rounded bg-[var(--bg-input)] flex items-center justify-center text-red-400"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[10px] text-[var(--text-sec)] space-y-1">
              <span>Posição ({activeStop?.p ?? 0}%)</span>
              <input
                type="range"
                min={0}
                max={100}
                value={activeStop?.p ?? 0}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  const next = stops.map((st, idx) =>
                    idx === clamp(stopIdx, 0, stops.length - 1) ? { ...st, p } : st
                  );
                  onChangeFill({ ...fill, stops: next });
                }}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <label className="text-[10px] text-[var(--text-sec)] space-y-1">
              <span>Ângulo ({fill.angle ?? 135}°)</span>
              <input
                type="range"
                min={0}
                max={360}
                value={fill.angle ?? 135}
                onChange={(e) => onChangeFill({ ...fill, angle: Number(e.target.value) })}
                className="w-full accent-[var(--accent)]"
              />
            </label>
          </div>
        </div>
      )}

      {/* SV Canvas */}
      <div
        ref={svRef}
        onPointerDown={handleSvPointer}
        className="relative h-36 rounded-lg cursor-crosshair select-none overflow-hidden border border-[var(--border)]"
        style={{
          background: `linear-gradient(transparent, #000), linear-gradient(90deg, #fff, ${hsvToHex(h, 1, 1)})`,
        }}
      >
        <div
          className="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full border-2 border-white shadow pointer-events-none"
          style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%` }}
        />
      </div>

      {/* Hue */}
      <label className="block space-y-1">
        <span className="text-[10px] text-[var(--text-muted)]">Matiz ({Math.round(h)}°)</span>
        <input
          type="range"
          min={0}
          max={359}
          value={Math.round(h)}
          onChange={(e) => applyColor(hsvToHex(Number(e.target.value), s, v), currentAlpha)}
          className="w-full h-2.5 rounded-full appearance-none cursor-pointer"
          style={{
            background: 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)',
          }}
        />
      </label>

      {/* Opacity */}
      <label className="block space-y-1">
        <span className="text-[10px] text-[var(--text-muted)]">Opacidade ({currentAlpha}%)</span>
        <input
          type="range"
          min={0}
          max={100}
          value={currentAlpha}
          onChange={(e) => applyColor(currentHex, Number(e.target.value))}
          className="w-full accent-[var(--accent)]"
        />
      </label>

      {/* Hex + Eyedropper */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          aria-label="Código hexadecimal"
          defaultValue={currentHex}
          key={currentHex}
          onBlur={(e) => applyColor(e.target.value, currentAlpha)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') applyColor((e.target as HTMLInputElement).value, currentAlpha);
          }}
          className="studio-input h-7 font-mono-num uppercase flex-1"
        />
        {supportsEyeDropper && (
          <button
            type="button"
            aria-label="Conta-gotas"
            onClick={openEyeDropper}
            className="h-7 w-8 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-center"
          >
            <Pipette className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Contrast indicator */}
      <div className="text-[10px] text-[var(--text-muted)] font-mono-num">
        Contraste vs escuro: {cr.toFixed(1)}:1 · {cr >= 4.5 ? 'AA OK' : 'Abaixo de AA'}
      </div>

      {/* Page swatches */}
      {pageColors.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] text-[var(--text-muted)]">Cores nesta página</div>
          <div className="flex flex-wrap gap-1.5">
            {pageColors.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Usar cor ${hex}`}
                onClick={() => applyColor(hex, currentAlpha)}
                className="w-5 h-5 rounded border border-[var(--border)] hover:scale-110 transition-transform"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
