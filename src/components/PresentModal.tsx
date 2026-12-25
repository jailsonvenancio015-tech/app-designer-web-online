import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { EditorPage } from '../types/editor';
import { buildFillBackground, buildObjectClip, getBounds, hexToRgba } from '../utils/geometry';
import { getClippingAncestors, getFrameBorderRadiusCSS, paintOrder } from '../utils/frames';

interface PresentModalProps {
  open: boolean;
  pages: EditorPage[];
  initialPageId: string;
  onClose: () => void;
}

export const PresentModal: React.FC<PresentModalProps> = ({ open, pages, initialPageId, onClose }) => {
  const [pageId, setPageId] = useState(initialPageId);

  if (!open) return null;

  const pageIndex = Math.max(
    0,
    pages.findIndex((p) => p.id === pageId)
  );
  const current = pages[pageIndex] || pages[0];
  const visible = paintOrder(current.objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice'));
  const b = visible.length ? getBounds(visible) : { x: 0, y: 0, w: 900, h: 540 };
  const scale = Math.min(1, 1120 / Math.max(1, b.w), 720 / Math.max(1, b.h));

  return (
    <div className="fixed inset-0 z-[1100] bg-[#0b0b0d] text-white flex flex-col" role="dialog" aria-modal="true" aria-label="Modo apresentação">
      <div className="h-12 px-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-[13px]">{current.name}</span>
          <span className="text-[11px] font-mono-num text-white/60">
            {pageIndex + 1} / {pages.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Página anterior"
            disabled={pageIndex === 0}
            onClick={() => setPageId(pages[pageIndex - 1].id)}
            className="h-8 px-2.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Próxima página"
            disabled={pageIndex >= pages.length - 1}
            onClick={() => setPageId(pages[pageIndex + 1].id)}
            className="h-8 px-2.5 rounded-md bg-white/10 hover:bg-white/20 disabled:opacity-35 flex items-center"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Fechar apresentação"
            onClick={onClose}
            className="h-8 px-3 rounded-md bg-white/10 hover:bg-white/20 flex items-center gap-1.5 text-[12px]"
          >
            <X className="w-4 h-4" />
            <span>Sair</span>
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center overflow-auto p-8">
        <div
          className="relative"
          style={{
            width: `${Math.max(100, b.w) * scale}px`,
            height: `${Math.max(100, b.h) * scale}px`,
          }}
        >
          <div
            className="relative origin-top-left"
            style={{
              width: `${b.w}px`,
              height: `${b.h}px`,
              transform: `scale(${scale})`,
            }}
          >
            {visible.map((o) => {
              const clip = buildObjectClip(o);
              const glass = o.effects.find((f) => f.enabled && f.type === 'glass');
              const linked = o.prototype?.targetPageId;
              const ancestors = getClippingAncestors(o, visible);
              const innermost = ancestors.length ? ancestors[ancestors.length - 1] : null;
              let node: React.ReactElement = (
                <div
                  key={ancestors.length ? undefined : o.id}
                  onClick={linked ? () => setPageId(linked) : undefined}
                  style={{
                    position: 'absolute',
                    left: `${innermost ? o.x - innermost.x : o.x - b.x}px`,
                    top: `${innermost ? o.y - innermost.y : o.y - b.y}px`,
                    width: `${o.w}px`,
                    height: `${o.h}px`,
                    opacity: (o.opacity ?? 100) / 100,
                    transform: `rotate(${o.rotation || 0}deg)`,
                    borderRadius: o.corners
                      ? o.corners.map((c) => `${c}px`).join(' ')
                      : o.type === 'ellipse'
                        ? '9999px'
                        : `${o.radius || 0}px`,
                    clipPath: clip ? `polygon(${clip})` : undefined,
                    background: o.type === 'text' ? undefined : buildFillBackground(o.fill),
                    border: o.stroke?.enabled && o.stroke.width ? `${o.stroke.width}px ${o.stroke.style} ${o.stroke.color}` : undefined,
                    backdropFilter: glass ? `blur(${((glass.frost ?? 6) * 2 + 4).toFixed(0)}px) saturate(${glass.sat ?? 145}%)` : undefined,
                    cursor: linked ? 'pointer' : 'default',
                    pointerEvents: 'auto',
                    color: o.type === 'text' ? hexToRgba(o.fill?.color || '#FFFFFF', (o.fill?.opacity ?? 100) / 100) : undefined,
                    fontFamily: o.type === 'text' ? o.ts?.font || 'Plus Jakarta Sans, sans-serif' : undefined,
                    fontSize: o.type === 'text' ? `${o.ts?.size || o.fontSize || 16}px` : undefined,
                    fontWeight: o.type === 'text' ? o.ts?.weight || o.fontWeight || 400 : undefined,
                    lineHeight: o.type === 'text' ? (o.ts?.lh || 135) / 100 : undefined,
                    textAlign: o.type === 'text' ? o.ts?.align || 'left' : undefined,
                    whiteSpace: o.type === 'text' ? 'pre-wrap' : undefined,
                  }}
                >
                  {o.src && <img src={o.src} alt={o.name} className="w-full h-full object-cover rounded-[inherit]" />}
                  {o.type === 'text' && (o.text || '')}
                </div>
              );
              for (let idx = ancestors.length - 1; idx >= 0; idx--) {
                const anc = ancestors[idx];
                const outer = idx > 0 ? ancestors[idx - 1] : null;
                node = (
                  <div
                    key={idx === 0 ? o.id : `${o.id}-pclip-${anc.id}`}
                    style={{
                      position: 'absolute',
                      left: `${outer ? anc.x - outer.x : anc.x - b.x}px`,
                      top: `${outer ? anc.y - outer.y : anc.y - b.y}px`,
                      width: `${anc.w}px`,
                      height: `${anc.h}px`,
                      borderRadius: getFrameBorderRadiusCSS(anc),
                      overflow: 'hidden',
                      pointerEvents: 'none',
                    }}
                  >
                    {node}
                  </div>
                );
              }
              return node;
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
