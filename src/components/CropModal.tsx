import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { CanvasObject } from '../types/editor';
import { clamp } from '../utils/geometry';

interface CropModalProps {
  object: CanvasObject | null;
  onApply: (crop: { x: number; y: number; w: number; h: number }) => void;
  onClose: () => void;
}

export const CropModal: React.FC<CropModalProps> = ({ object, onApply, onClose }) => {
  const [crop, setCrop] = useState(object?.crop || { x: 0, y: 0, w: 1, h: 1 });
  const areaRef = useRef<HTMLDivElement>(null);

  if (!object?.src) return null;

  const onPointerDown = (e: React.PointerEvent) => {
    const area = areaRef.current;
    if (!area) return;
    const rect = area.getBoundingClientRect();
    const pt = (ev: PointerEvent) => ({
      x: clamp((ev.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((ev.clientY - rect.top) / rect.height, 0, 1),
    });
    const start = {
      x: clamp((e.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((e.clientY - rect.top) / rect.height, 0, 1),
    };
    const onMove = (ev: PointerEvent) => {
      const cur = pt(ev);
      setCrop({
        x: Math.min(start.x, cur.x),
        y: Math.min(start.y, cur.y),
        w: Math.max(0.05, Math.abs(cur.x - start.x)),
        h: Math.max(0.05, Math.abs(cur.y - start.y)),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      className="fixed inset-0 z-[1060] bg-black/80 flex flex-col items-center justify-center gap-4 p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Cortar imagem"
    >
      <div className="w-full max-w-2xl flex items-center justify-between text-white">
        <span className="text-[14px] font-semibold">Arraste sobre a imagem para cortar</span>
        <button type="button" onClick={onClose} aria-label="Cancelar corte" className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div
        ref={areaRef}
        onPointerDown={onPointerDown}
        className="relative overflow-hidden cursor-crosshair select-none rounded-lg"
      >
        <img src={object.src} alt={object.name} draggable={false} className="max-w-[80vw] max-h-[68vh] block" />
        <div
          className="absolute border-2 border-[#0D99FF] pointer-events-none"
          style={{
            left: `${crop.x * 100}%`,
            top: `${crop.y * 100}%`,
            width: `${crop.w * 100}%`,
            height: `${crop.h * 100}%`,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.58)',
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onApply({ x: 0, y: 0, w: 1, h: 1 })}
          className="h-9 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px]"
        >
          Imagem inteira
        </button>
        <button
          type="button"
          onClick={onClose}
          className="h-9 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[12px]"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => onApply(crop)}
          className="h-9 px-5 rounded-lg text-white text-[12px] font-semibold"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          Aplicar corte
        </button>
      </div>
    </div>
  );
};
