import React, { useEffect, useRef, useState } from 'react';
import {
  BringToFront,
  CheckCheck,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Image as ImageIcon,
  LayoutGrid,
  Maximize2,
  Paintbrush,
  RotateCcw,
  Scissors,
  SendToBack,
  Sparkles,
  Undo2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CanvasObject } from '../types/editor';
import { childrenOf } from '../utils/frames';
import { Library } from './Library';

type Box = { l: number; t: number; w: number; h: number };
type ToolObj = CanvasObject & { originalSrc?: string; cut?: Box };
type UpdateFn = (ids: string[], fn: (o: ToolObj) => void, commit?: boolean) => void;

const HF_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';

let segmenterPromise: Promise<(src: string) => Promise<unknown>> | null = null;

async function loadSegmenter() {
  const lib = (await import(/* @vite-ignore */ HF_CDN)) as {
    pipeline: (task: string, model: string, opts: { device: string; dtype: string }) => Promise<(src: string) => Promise<unknown>>;
  };
  const make = (device: string, dtype: string) => lib.pipeline('background-removal', 'briaai/RMBG-1.4', { device, dtype });
  try {
    if (!(navigator as Navigator & { gpu?: unknown }).gpu) throw new Error('no-webgpu');
    return await make('webgpu', 'fp32');
  } catch {
    return await make('wasm', 'q8');
  }
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

async function runAutoCutout(src: string): Promise<string> {
  segmenterPromise ||= loadSegmenter().catch((err) => {
    segmenterPromise = null;
    throw err;
  });
  const seg = await segmenterPromise;
  const raw = await seg(src);
  const im = (Array.isArray(raw) ? raw[0] : raw) as { width: number; height: number; data: Uint8ClampedArray };
  const c = makeCanvas(im.width, im.height);
  const ctx = c.getContext('2d')!;
  const imgData = ctx.createImageData(im.width, im.height);
  imgData.data.set(im.data);
  for (let i = 3; i < imgData.data.length; i += 4) {
    imgData.data[i] = Math.max(0, Math.min(255, ((imgData.data[i] - 16) * 255) / 224));
  }
  ctx.putImageData(imgData, 0, 0);
  return c.toDataURL('image/png');
}

function trimAlphaBox(img: HTMLImageElement): Box {
  const c = makeCanvas(img.width, img.height);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, width0(img), height0(img));
  let l = width;
  let t = height;
  let r = -1;
  let b = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 10) {
        if (x < l) l = x;
        if (x > r) r = x;
        if (y < t) t = y;
        if (y > b) b = y;
      }
    }
  }
  if (r < l || b < t) return { l: 0, t: 0, w: width, h: height };
  return { l, t, w: r - l + 1, h: b - t + 1 };
}

function width0(img: HTMLImageElement) {
  return img.naturalWidth || img.width;
}
function height0(img: HTMLImageElement) {
  return img.naturalHeight || img.height;
}

interface StudioModalProps {
  object: ToolObj;
  onSave: (src: string, cut: Box | undefined, originalSrc: string) => void;
  onClose: () => void;
}

const StudioModal: React.FC<StudioModalProps> = ({ object, onSave, onClose }) => {
  const originalSrc = object.originalSrc || object.src || '';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const maskRef = useRef<Uint8Array | null>(null);
  const undoStackRef = useRef<Uint8Array[]>([]);
  const dimsRef = useRef({ w: 0, h: 0 });

  const [mode, setMode] = useState<'erase' | 'restore' | 'wand'>('erase');
  const [brush, setBrush] = useState(28);
  const [tolerance, setTolerance] = useState(32);
  const [bgPreview, setBgPreview] = useState<'checker' | 'dark' | 'light'>('checker');
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Pronto — pinte ou use a varinha mágica para ajustar.');

  const paintPreview = () => {
    const out = canvasRef.current;
    const orig = origCanvasRef.current;
    const mask = maskRef.current;
    if (!out || !orig || !mask) return;
    const { w, h } = dimsRef.current;
    const octx = orig.getContext('2d')!;
    const srcData = octx.getImageData(0, 0, w, h);
    const outCtx = out.getContext('2d')!;
    const next = outCtx.createImageData(w, h);
    next.data.set(srcData.data);
    for (let i = 0; i < mask.length; i++) {
      next.data[i * 4 + 3] = Math.round((next.data[i * 4 + 3] * mask[i]) / 255);
    }
    outCtx.putImageData(next, 0, 0);
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const img = await loadImg(originalSrc);
        const cur = object.src && object.src !== originalSrc ? await loadImg(object.src) : null;
        if (!alive) return;
        const maxSide = 760;
        const scale = Math.min(1, maxSide / Math.max(width0(img), height0(img), 1));
        const w = Math.max(1, Math.round(width0(img) * scale));
        const h = Math.max(1, Math.round(height0(img) * scale));
        dimsRef.current = { w, h };

        const origC = makeCanvas(w, h);
        const octx = origC.getContext('2d')!;
        octx.drawImage(img, 0, 0, w, h);
        origCanvasRef.current = origC;

        const mask = new Uint8Array(w * h);
        if (cur) {
          const curC = makeCanvas(w, h);
          const cctx = curC.getContext('2d')!;
          cctx.drawImage(cur, 0, 0, w, h);
          const d = cctx.getImageData(0, 0, w, h).data;
          for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3];
        } else {
          mask.fill(255);
        }
        maskRef.current = mask;

        if (canvasRef.current) {
          canvasRef.current.width = w;
          canvasRef.current.height = h;
          paintPreview();
        }
      } catch {
        setStatus('Não foi possível carregar a imagem.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [originalSrc, object.src]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pushUndo = () => {
    if (!maskRef.current) return;
    undoStackRef.current.push(new Uint8Array(maskRef.current));
    if (undoStackRef.current.length > 15) undoStackRef.current.shift();
  };

  const applyWand = (px: number, py: number) => {
    const orig = origCanvasRef.current;
    const mask = maskRef.current;
    if (!orig || !mask) return;
    const { w, h } = dimsRef.current;
    const data = orig.getContext('2d')!.getImageData(0, 0, w, h).data;
    const sx = Math.max(0, Math.min(w - 1, Math.round(px)));
    const sy = Math.max(0, Math.min(h - 1, Math.round(py)));
    const si = (sy * w + sx) * 4;
    const sr = data[si];
    const sg = data[si + 1];
    const sb = data[si + 2];
    const tolSq = tolerance * tolerance * 3;
    pushUndo();
    const seen = new Uint8Array(w * h);
    const stack: number[] = [sy * w + sx];
    while (stack.length) {
      const idx = stack.pop()!;
      if (seen[idx]) continue;
      seen[idx] = 1;
      const p = idx * 4;
      const dr = data[p] - sr;
      const dg = data[p + 1] - sg;
      const db = data[p + 2] - sb;
      if (dr * dr + dg * dg + db * db > tolSq) continue;
      mask[idx] = 0;
      const x = idx % w;
      const y = (idx / w) | 0;
      if (x > 0) stack.push(idx - 1);
      if (x + 1 < w) stack.push(idx + 1);
      if (y > 0) stack.push(idx - w);
      if (y + 1 < h) stack.push(idx + w);
    }
    paintPreview();
    setStatus('Área removida com varinha mágica.');
  };

  const dab = (px: number, py: number) => {
    const mask = maskRef.current;
    if (!mask) return;
    const { w, h } = dimsRef.current;
    const r = Math.max(2, brush / 2);
    const rSq = r * r;
    const x0 = Math.max(0, Math.floor(px - r));
    const x1 = Math.min(w - 1, Math.ceil(px + r));
    const y0 = Math.max(0, Math.floor(py - r));
    const y1 = Math.min(h - 1, Math.ceil(py + r));
    const val = mode === 'restore' ? 255 : 0;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - px;
        const dy = y - py;
        if (dx * dx + dy * dy <= rSq) {
          mask[y * w + x] = val;
        }
      }
    }
    paintPreview();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = canvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const toCanvas = (cx: number, cy: number) => ({
      x: ((cx - rect.left) / rect.width) * c.width,
      y: ((cy - rect.top) / rect.height) * c.height,
    });
    const pt = toCanvas(e.clientX, e.clientY);
    if (mode === 'wand') {
      applyWand(pt.x, pt.y);
      return;
    }
    pushUndo();
    dab(pt.x, pt.y);
    const onMove = (ev: PointerEvent) => {
      const p = toCanvas(ev.clientX, ev.clientY);
      dab(p.x, p.y);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleAutoRemove = async () => {
    setBusy(true);
    setStatus('Analisando imagem (pode levar alguns segundos na primeira vez)...');
    try {
      const outUrl = await runAutoCutout(originalSrc);
      const cutImg = await loadImg(outUrl);
      const { w, h } = dimsRef.current;
      const tmp = makeCanvas(w, h);
      const ctx = tmp.getContext('2d')!;
      ctx.drawImage(cutImg, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data;
      pushUndo();
      const mask = new Uint8Array(w * h);
      for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3];
      maskRef.current = mask;
      paintPreview();
      setStatus('Fundo removido automaticamente.');
    } catch {
      setStatus('Remoção automática indisponível offline. Use a varinha ou pincel.');
    } finally {
      setBusy(false);
    }
  };

  const handleApply = async () => {
    const out = canvasRef.current;
    if (!out) return;
    const dataUrl = out.toDataURL('image/png');
    try {
      const img = await loadImg(dataUrl);
      const box = trimAlphaBox(img);
      onSave(dataUrl, box, originalSrc);
    } catch {
      onSave(dataUrl, undefined, originalSrc);
    }
  };

  const bgStyle: React.CSSProperties =
    bgPreview === 'dark'
      ? { background: '#111827' }
      : bgPreview === 'light'
        ? { background: '#f8fafc' }
        : {
            backgroundImage:
              'linear-gradient(45deg,#cbd5e1 25%,transparent 25%),linear-gradient(-45deg,#cbd5e1 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#cbd5e1 75%),linear-gradient(-45deg,transparent 75%,#cbd5e1 75%)',
            backgroundSize: '16px 16px',
            backgroundPosition: '0 0,0 8px,8px -8px,-8px 0',
            backgroundColor: '#e2e8f0',
          };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/55 backdrop-blur-sm flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Estúdio de recorte de imagem"
      onClick={onClose}
    >
      <div
        className="studio-popover w-full max-w-[920px] max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Scissors className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-[13px] font-semibold">Estúdio de Recorte</h2>
          </div>
          <button
            type="button"
            aria-label="Fechar estúdio"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2 border-b border-[var(--border-subtle)] flex flex-wrap items-center gap-2 bg-[var(--bg-panel-alt)]">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleAutoRemove()}
            className="h-8 px-3 rounded-full text-[11px] font-semibold text-white flex items-center gap-1.5 disabled:opacity-50"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{busy ? 'Processando...' : 'Remover fundo'}</span>
          </button>

          <button
            type="button"
            onClick={() => setMode('erase')}
            className={`h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 border ${
              mode === 'erase'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-sec)]'
            }`}
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Apagar</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('restore')}
            className={`h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 border ${
              mode === 'restore'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-sec)]'
            }`}
          >
            <Paintbrush className="w-3.5 h-3.5" />
            <span>Restaurar</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('wand')}
            className={`h-8 px-3 rounded-full text-[11px] font-medium flex items-center gap-1.5 border ${
              mode === 'wand'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                : 'border-[var(--border)] text-[var(--text-sec)]'
            }`}
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>Varinha</span>
          </button>

          {mode === 'wand' ? (
            <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-sec)]">
              <span>Tol.</span>
              <input
                type="range"
                min={5}
                max={95}
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="w-20 accent-[var(--accent)]"
              />
            </label>
          ) : (
            <label className="flex items-center gap-1.5 text-[10.5px] text-[var(--text-sec)]">
              <span>Pincel</span>
              <input
                type="range"
                min={6}
                max={96}
                value={brush}
                onChange={(e) => setBrush(Number(e.target.value))}
                className="w-20 accent-[var(--accent)]"
              />
            </label>
          )}

          <div className="flex items-center gap-1 ml-auto">
            <button
              type="button"
              aria-label="Desfazer recorte"
              onClick={() => {
                const prev = undoStackRef.current.pop();
                if (!prev) return;
                maskRef.current = prev;
                paintPreview();
              }}
              className="w-7 h-7 rounded-full border border-[var(--border)] flex items-center justify-center"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Diminuir zoom"
              onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              className="w-7 h-7 rounded-full border border-[var(--border)] flex items-center justify-center"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Aumentar zoom"
              onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
              className="w-7 h-7 rounded-full border border-[var(--border)] flex items-center justify-center"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <select
              aria-label="Fundo de pré-visualização"
              value={bgPreview}
              onChange={(e) => setBgPreview(e.target.value as 'checker' | 'dark' | 'light')}
              className="studio-input h-7 w-24 text-[11px]"
            >
              <option value="checker">Grade</option>
              <option value="dark">Escuro</option>
              <option value="light">Claro</option>
            </select>
          </div>
        </div>

        <div className="flex-1 min-h-[260px] overflow-auto flex items-center justify-center p-6" style={bgStyle}>
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            className="max-w-full rounded-lg shadow-lg cursor-crosshair origin-center"
            style={{ transform: `scale(${zoom})` }}
          />
        </div>

        <div className="px-4 py-2.5 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-panel)]">
          <span className="text-[11px] text-[var(--text-muted)]">{status}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3.5 rounded-full text-[11.5px] font-medium border border-[var(--border)] hover:bg-[var(--bg-hover)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleApply()}
              className="h-8 px-4 rounded-full text-[11.5px] font-semibold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Aplicar recorte
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface SelectionToolsProps {
  selected: ToolObj[];
  objects: ToolObj[];
  onUpdate: UpdateFn;
  onSetObjects: (fn: (prev: CanvasObject[]) => CanvasObject[]) => void;
  onSelect: (ids: string[]) => void;
  onOrder: (mode: 'front' | 'back') => void;
  onWrapFrame: () => void;
  onMatchSize: () => void;
  onCropImage: () => void;
  onFeedback?: (msg: string) => void;
}

export const SelectionTools: React.FC<SelectionToolsProps> = ({
  selected,
  objects,
  onUpdate,
  onSetObjects,
  onSelect,
  onOrder,
  onWrapFrame,
  onMatchSize,
  onCropImage,
  onFeedback,
}) => {
  const [studioOpen, setStudioOpen] = useState(false);
  const first = selected[0];
  const isImage = Boolean(first?.src);
  const ids = selected.map((o) => o.id);
  const actionBtn =
    'min-h-[38px] px-2.5 rounded-full text-[11px] font-medium border border-[var(--border)] bg-[var(--float)] hover:border-[var(--accent)] disabled:opacity-40 flex items-center gap-1.5 justify-center transition-all whitespace-nowrap';

  return (
    <div className="flex-1 overflow-y-auto p-3 space-y-3">
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-[var(--text-muted)] px-0.5">Imagem</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!isImage}
            onClick={() => setStudioOpen(true)}
            className={actionBtn}
          >
            <Scissors className="w-3.5 h-3.5 shrink-0" />
            <span>Recortar fundo</span>
          </button>
          <button
            type="button"
            disabled={!isImage}
            onClick={onCropImage}
            className={actionBtn}
          >
            <Crop className="w-3.5 h-3.5 shrink-0" />
            <span>Ajustar corte</span>
          </button>
          {first?.originalSrc && (
            <button
              type="button"
              onClick={() => {
                onUpdate([first.id], (o) => {
                  o.src = o.originalSrc;
                  delete o.cut;
                });
                onFeedback?.('Imagem original restaurada');
              }}
              className={`${actionBtn} col-span-2`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>Restaurar original</span>
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-[11px] font-semibold text-[var(--text-muted)] px-0.5">Transformar e ordem</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!selected.length}
            onClick={() => onUpdate(ids, (o) => { o.flipX = !o.flipX; })}
            className={actionBtn}
          >
            <FlipHorizontal2 className="w-3.5 h-3.5 shrink-0" />
            <span>Espelhar H</span>
          </button>
          <button
            type="button"
            disabled={!selected.length}
            onClick={() => onUpdate(ids, (o) => { o.flipY = !o.flipY; })}
            className={actionBtn}
          >
            <FlipVertical2 className="w-3.5 h-3.5 shrink-0" />
            <span>Espelhar V</span>
          </button>
          <button
            type="button"
            disabled={!selected.length}
            onClick={() => onOrder('front')}
            className={actionBtn}
          >
            <BringToFront className="w-3.5 h-3.5 shrink-0" />
            <span>Frente</span>
          </button>
          <button
            type="button"
            disabled={!selected.length}
            onClick={() => onOrder('back')}
            className={actionBtn}
          >
            <SendToBack className="w-3.5 h-3.5 shrink-0" />
            <span>Trás</span>
          </button>
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-[var(--border-subtle)]">
        <div className="text-[11px] font-semibold text-[var(--text-muted)] px-0.5">Frames e seleção</div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!selected.length}
            onClick={onWrapFrame}
            className={actionBtn}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>Criar frame</span>
          </button>
          <button
            type="button"
            disabled={selected.length < 2}
            onClick={onMatchSize}
            className={actionBtn}
          >
            <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            <span>Igualar tam.</span>
          </button>
          <button
            type="button"
            disabled={!first || first.type !== 'frame'}
            onClick={() => {
              if (!first) return;
              const kids = childrenOf(first, objects);
              if (!kids.length) {
                onFeedback?.('Este frame não tem camadas filhas');
                return;
              }
              onSelect(kids.map((k) => k.id));
              onFeedback?.(`${kids.length} camada(s) selecionada(s)`);
            }}
            className={`${actionBtn} col-span-2`}
          >
            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
            <span>Selecionar conteúdo do frame</span>
          </button>
          <button
            type="button"
            disabled={!objects.length}
            onClick={() => onSelect(objects.filter((o) => !o.locked).map((o) => o.id))}
            className={`${actionBtn} col-span-2`}
          >
            <CheckCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Selecionar tudo</span>
          </button>
        </div>
      </div>

      <Library
        selected={selected}
        objects={objects}
        onSetObjects={onSetObjects}
        onSelect={onSelect}
        onFeedback={onFeedback}
      />

      {studioOpen && first && isImage && (
        <StudioModal
          object={first}
          onClose={() => setStudioOpen(false)}
          onSave={(newSrc, cut, origSrc) => {
            onUpdate([first.id], (o) => {
              o.originalSrc = origSrc;
              o.src = newSrc;
              if (cut) o.cut = cut;
            });
            setStudioOpen(false);
            onFeedback?.('Recorte aplicado');
          }}
        />
      )}
    </div>
  );
};
