import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bold,
  Check,
  Italic,
  List,
  ListOrdered,
  Minus,
  Plus,
  Strikethrough,
  Sun,
  Underline,
} from 'lucide-react';
import type {
  CanvasGuide,
  CanvasObject,
  EffectItem,
  GridStyle,
  ToolType,
  VectorNode,
} from '../types/editor';
import {
  buildFillBackground,
  buildLongShadowCSS,
  buildObjectClip,
  buildVectorSvgPath,
  clamp,
  computeMeasureMetrics,
  computeSmartResizeSnap,
  computeSmartSnap,
  findNearestSegmentIndex,
  GapCallout,
  GuideLine,
  hexToRgba,
  ResizeMatchBracket,
  sanitizeRichTextHtml,
  simplifyPolyline,
  snapPointAngle45,
  uid,
} from '../utils/geometry';
import { computeGlassVisuals } from '../utils/glass';
import { loadGoogleFont } from '../utils/fonts';
import { makeBaseObject } from '../utils/store';
import {
  childrenOf,
  findDropTargetFrame,
  frameLocalInsetClip,
  getClippingAncestors,
  getFrameBorderRadiusCSS,
  needsFrameClipWrapper,
  paintOrder,
} from '../utils/frames';
import { perFrame } from '../utils/perFrame';
import {
  computeWorldViewport,
  getRenderQualityTier,
  isObjectInViewport,
} from '../utils/perf';
import type {
  DoubleClickCanvasMode,
  DragQualityMode,
  MiddleButtonMode,
  WheelMode,
} from '../types/editor';

export interface VectorEditState {
  nodes: VectorNode[];
  closed: boolean;
  targetId: string | null;
  activeIdx: number;
}

interface CanvasStageProps {
  objects: CanvasObject[];
  guides: CanvasGuide[];
  selectedIds: string[];
  activeTool: ToolType;
  zoom: number;
  panX: number;
  panY: number;
  gridStyle: GridStyle;
  showRulers: boolean;
  snapEnabled: boolean;
  snapThreshold: number;
  showSmartDistances: boolean;
  highQualityGlassWhileDragging: boolean;
  dragQuality?: DragQualityMode;
  viewportCulling?: boolean;
  defaultFont: string;
  vectorEdit: VectorEditState | null;
  editingTextId: string | null;
  onSetEditingTextId: (id: string | null) => void;
  onSetVectorEdit: (next: VectorEditState | null) => void;
  onFinishVector: (state: VectorEditState) => void;
  onSetView: (zoom: number, panX: number, panY: number) => void;
  onSetTool: (tool: ToolType) => void;
  onSelectObjects: (ids: string[]) => void;
  onAddObject: (obj: CanvasObject, startEditing?: boolean) => void;
  onUpdateObjects: (ids: string[], updater: (o: CanvasObject) => void, commit?: boolean) => void;
  onCommitHistory: () => void;
  onOpenContextMenu: (x: number, y: number, targetId: string | null) => void;
  onDropImageFiles: (files: FileList, wx: number, wy: number) => void;
  formatPainterArmed?: boolean;
  onApplyFormatPainter?: (targetId: string) => void;
  onDeleteObjectById?: (id: string) => void;
  wheelMode?: WheelMode;
  invertWheel?: boolean;
  middleButtonMode?: MiddleButtonMode;
  doubleClickCanvas?: DoubleClickCanvasMode;
  onMiddleDoubleClick?: () => void;
  onDoubleClickCanvas?: (wx: number, wy: number) => void;
}

function getGlassEffect(obj: CanvasObject | undefined): EffectItem | undefined {
  return obj?.effects?.find((f) => f.enabled && f.type === 'glass');
}

function buildObjectVisuals(
  obj: CanvasObject,
  isDragging: boolean,
  highQualityDrag: boolean,
  reducedMode = false
) {
  const shadows: string[] = [];
  const filters: string[] = [];
  const backdrops: string[] = [];
  const overlays: Array<{ className?: string; style: React.CSSProperties }> = [];
  const svgFilters: string[] = [];
  let borderOverride: string | undefined;

  if (reducedMode) {
    // Lightweight fast preview for margin/far-zoomed objects (zero SVG/backdrop filters)
    return { shadows, filters, backdrops, overlays, svgFilters, borderOverride };
  }

  for (const fx of obj.effects || []) {
    if (!fx.enabled) continue;
    if (fx.type === 'drop-shadow') {
      shadows.push(
        `${fx.x ?? 0}px ${fx.y ?? 12}px ${fx.blur ?? 28}px ${fx.spread ?? 0}px ${hexToRgba(fx.color || '#000000', (fx.opacity ?? 40) / 100)}`
      );
    } else if (fx.type === 'inner-shadow') {
      shadows.push(
        `inset ${fx.x ?? 0}px ${fx.y ?? 2}px ${fx.blur ?? 8}px ${fx.spread ?? 0}px ${hexToRgba(fx.color || '#FFFFFF', (fx.opacity ?? 25) / 100)}`
      );
    } else if (fx.type === 'layer-blur') {
      filters.push(`blur(${fx.amount ?? 8}px)`);
    } else if (fx.type === 'background-blur') {
      const bAmt = fx.amount ?? 18;
      const bSat = fx.sat ?? 130;
      const bBri = fx.bright ?? 105;
      const bCon = fx.contrast ?? 100;
      const bHue = fx.hue ?? 0;
      const bdStr = `blur(${bAmt}px) saturate(${bSat}%) brightness(${bBri}%) contrast(${bCon}%)${bHue ? ` hue-rotate(${bHue}deg)` : ''}`;
      if (fx.progressive) {
        const ang = fx.angle ?? 180;
        overlays.push({
          style: {
            backdropFilter: bdStr,
            WebkitBackdropFilter: bdStr,
            maskImage: `linear-gradient(${ang}deg, transparent 0%, black 100%)`,
            WebkitMaskImage: `linear-gradient(${ang}deg, transparent 0%, black 100%)`,
          },
        });
      } else {
        backdrops.push(bdStr);
      }
      if ((fx.tintAmount ?? 0) > 0) {
        overlays.push({
          style: {
            backgroundColor: hexToRgba(fx.tint || '#FFFFFF', clamp((fx.tintAmount ?? 0) / 100, 0, 1)),
          },
        });
      }
    } else if (fx.type === 'outline-glow') {
      const col = hexToRgba(fx.color || '#00F5D4', clamp((fx.opacity ?? 90) / 100, 0, 1));
      const sp = fx.spread ?? 2;
      const bl = fx.blur ?? 14;
      shadows.push(`0 0 0 ${sp}px ${col}`);
      shadows.push(`0 0 ${bl}px ${sp}px ${hexToRgba(fx.color || '#00F5D4', clamp(((fx.opacity ?? 90) * 0.65) / 100, 0, 1))}`);
    } else if (fx.type === 'benday') {
      const sz = Math.max(3, fx.dotSize ?? 8);
      const col = hexToRgba(fx.color || '#0D99FF', clamp((fx.opacity ?? 38) / 100, 0, 1));
      const ang = fx.angle ?? 45;
      overlays.push({
        style: {
          backgroundImage: `radial-gradient(${col} 30%, transparent 31%)`,
          backgroundSize: `${sz}px ${sz}px`,
          transform: `rotate(${ang}deg) scale(1.6)`,
        },
      });
    } else if (fx.type === 'rgb-split') {
      const ox = fx.offsetX ?? 4;
      const oy = fx.offsetY ?? 0;
      const op = clamp((fx.opacity ?? 75) / 100, 0, 1);
      shadows.push(`${-ox}px ${-oy}px 0 rgba(255,0,60,${op.toFixed(2)})`);
      shadows.push(`${ox}px ${oy}px 0 rgba(0,229,255,${op.toFixed(2)})`);
    } else if (fx.type === 'vignette') {
      const col = hexToRgba(fx.color || '#000000', clamp((fx.intensity ?? 48) / 100, 0, 1));
      const spread = clamp(fx.spread ?? 35, 0, 80);
      overlays.push({
        style: {
          background: `radial-gradient(ellipse at center, transparent ${spread}%, ${col} 100%)`,
        },
      });
    } else if (fx.type === 'glass') {
      const g = computeGlassVisuals(obj, fx, { isDragging, highQualityDrag });
      if (g.svgFilter) svgFilters.push(g.svgFilter);
      if (g.backdropFilter) backdrops.push(g.backdropFilter);
      shadows.push(...g.shadows);
      if (g.borderOverride) borderOverride = g.borderOverride;
      overlays.push(...g.overlays);
    } else if (fx.type === 'glow') {
      const col = hexToRgba(fx.color || '#0D99FF', (fx.opacity ?? 80) / 100);
      const colSoft = hexToRgba(fx.color || '#0D99FF', ((fx.opacity ?? 80) * 0.55) / 100);
      const b = fx.blur ?? 28;
      const sp = fx.spread ?? 6;
      shadows.push(`0 0 ${Math.round(b * 0.45)}px ${Math.round(sp * 0.4)}px ${col}`);
      shadows.push(`0 0 ${b}px ${sp}px ${colSoft}`);
    } else if (fx.type === 'long-shadow') {
      shadows.push(buildLongShadowCSS(fx.angle ?? 135, fx.length ?? 18, fx.color || '#000000', fx.opacity ?? 32));
    } else if (fx.type === 'progressive-blur') {
      const ang = fx.angle ?? 180;
      const amt = fx.amount ?? 18;
      overlays.push({
        style: {
          backdropFilter: `blur(${amt}px)`,
          WebkitBackdropFilter: `blur(${amt}px)`,
          maskImage: `linear-gradient(${ang}deg, transparent 0%, black 100%)`,
          WebkitMaskImage: `linear-gradient(${ang}deg, transparent 0%, black 100%)`,
        },
      });
    } else if (fx.type === 'noise') {
      const nid = `noise-${obj.id}-${fx.id}`;
      const freq = Math.max(0.2, 0.9 / Math.max(0.5, fx.scale || 1));
      svgFilters.push(
        `<filter id="${nid}"><feTurbulence type="fractalNoise" baseFrequency="${freq.toFixed(2)}" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`
      );
      overlays.push({
        style: {
          opacity: clamp((fx.intensity ?? 14) / 100, 0, 1),
          filter: `url(#${nid})`,
          background: '#808080',
          mixBlendMode: 'overlay',
        },
      });
    } else if (fx.type === 'grain') {
      const gid = `grain-${obj.id}-${fx.id}`;
      const freq = Math.max(0.3, 1.3 / Math.max(0.4, fx.scale || 1.4));
      svgFilters.push(
        `<filter id="${gid}"><feTurbulence type="turbulence" baseFrequency="${freq.toFixed(2)}" numOctaves="2" seed="11" stitchTiles="stitch"/><feColorMatrix type="matrix" values="1 0 0 0 0.05  0 0.95 0 0 0.03  0 0 0.85 0 0  0 0 0 1 0"/></filter>`
      );
      overlays.push({
        style: {
          opacity: clamp((fx.intensity ?? 28) / 100, 0, 1),
          filter: `url(#${gid})`,
          background: '#8c7a6b',
          mixBlendMode: 'soft-light',
        },
      });
    } else if (fx.type === 'texture') {
      const patternMap: Record<string, string> = {
        dots: 'texture-dots',
        lines: 'texture-lines',
        grid: 'texture-grid',
        halftone: 'texture-halftone',
        cross: 'texture-cross',
        waves: 'texture-waves',
        checker: 'texture-checker',
      };
      const cls = patternMap[fx.pattern || 'dots'] || 'texture-dots';
      const sz = Math.max(4, fx.scale || 12);
      overlays.push({
        className: cls,
        style: {
          opacity: clamp((fx.opacity ?? 25) / 100, 0, 1),
          backgroundSize: `${sz}px ${sz}px`,
        },
      });
    } else if (fx.type === 'halftone') {
      const sz = Math.max(4, fx.dotSize || 10);
      const col = hexToRgba(fx.color || '#000000', clamp((fx.opacity ?? 40) / 100, 0, 1));
      overlays.push({
        style: {
          backgroundImage: `radial-gradient(${col} 32%, transparent 33%), radial-gradient(${col} 32%, transparent 33%)`,
          backgroundSize: `${sz}px ${sz}px`,
          backgroundPosition: `0 0, ${sz / 2}px ${sz / 2}px`,
        },
      });
    } else if (fx.type === 'duotone') {
      const did = `duotone-${obj.id}-${fx.id}`;
      const c1 = fx.color || '#1E1B4B';
      const c2 = fx.color2 || '#EC4899';
      const p1 = [
        parseInt(c1.slice(1, 3) || '1e', 16) / 255,
        parseInt(c1.slice(3, 5) || '1b', 16) / 255,
        parseInt(c1.slice(5, 7) || '4b', 16) / 255,
      ];
      const p2 = [
        parseInt(c2.slice(1, 3) || 'ec', 16) / 255,
        parseInt(c2.slice(3, 5) || '48', 16) / 255,
        parseInt(c2.slice(5, 7) || '99', 16) / 255,
      ];
      svgFilters.push(
        `<filter id="${did}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="${p1[0].toFixed(3)} ${p2[0].toFixed(3)}"/><feFuncG type="table" tableValues="${p1[1].toFixed(3)} ${p2[1].toFixed(3)}"/><feFuncB type="table" tableValues="${p1[2].toFixed(3)} ${p2[2].toFixed(3)}"/></feComponentTransfer></filter>`
      );
      if ((fx.intensity ?? 85) >= 20) {
        filters.push(`url(#${did})`);
      }
    } else if (fx.type === 'glitch') {
      const ox = fx.offsetX ?? 5;
      const oy = fx.offsetY ?? 1;
      const op = clamp((fx.opacity ?? 80) / 100, 0, 1);
      shadows.push(`${-ox}px ${-oy}px 0 rgba(0,255,255,${op.toFixed(2)})`);
      shadows.push(`${ox}px ${oy}px 0 rgba(255,0,85,${op.toFixed(2)})`);
      if (fx.scanlines) {
        overlays.push({
          className: 'glitch-scanlines',
          style: { opacity: op * 0.45 },
        });
      }
    } else if (fx.type === 'color-overlay') {
      overlays.push({
        style: {
          backgroundColor: fx.color || '#7C3AED',
          opacity: clamp((fx.opacity ?? 35) / 100, 0, 1),
          mixBlendMode: fx.blendMode || 'overlay',
        },
      });
    } else if (fx.type === 'bevel') {
      const rad = ((fx.angle ?? -45) * Math.PI) / 180;
      const d = fx.depth ?? 6;
      const op = clamp((fx.opacity ?? 55) / 100, 0, 1);
      const hx = Math.cos(rad) * d;
      const hy = Math.sin(rad) * d;
      shadows.push(`inset ${hx.toFixed(1)}px ${hy.toFixed(1)}px ${Math.round(d * 1.4)}px rgba(255,255,255,${(op * 0.85).toFixed(2)})`);
      shadows.push(`inset ${(-hx).toFixed(1)}px ${(-hy).toFixed(1)}px ${Math.round(d * 1.6)}px rgba(0,0,0,${(op * 0.72).toFixed(2)})`);
    } else if (fx.type === 'reflection') {
      const ang = fx.angle ?? 135;
      const op = clamp((fx.opacity ?? 38) / 100, 0, 1);
      overlays.push({
        style: {
          background: `linear-gradient(${ang}deg, rgba(255,255,255,${(op * 0.85).toFixed(2)}) 0%, rgba(255,255,255,${(op * 0.25).toFixed(2)}) 32%, transparent 33%, transparent 62%, rgba(255,255,255,${(op * 0.18).toFixed(2)}) 68%, transparent 78%)`,
          mixBlendMode: 'screen',
        },
      });
    } else if (fx.type === 'shader') {
      const palettes: Record<string, string> = {
        aurora: 'linear-gradient(120deg,#00F5D4,#7B2CBF,#00BBF9,#F15BB5)',
        sunset: 'linear-gradient(120deg,#FF512F,#DD2476,#FF9966,#F09819)',
        cyber: 'linear-gradient(120deg,#00FFFF,#0D99FF,#A259FF,#00FFFF)',
        ocean: 'linear-gradient(120deg,#0284C7,#06B6D4,#0F766E,#1D4ED8)',
        neon: 'linear-gradient(120deg,#A3E635,#22D3EE,#E879F9,#FACC15)',
        holo: 'linear-gradient(120deg,#C4B5FD,#67E8F9,#F9A8D4,#FDE68A)',
      };
      overlays.push({
        className: 'shader-anim',
        style: {
          background: palettes[fx.palette || 'aurora'] || palettes.aurora,
          opacity: clamp((fx.intensity ?? 65) / 100, 0, 1),
          mixBlendMode: 'screen',
          ['--shader-speed' as string]: `${Math.max(1, 10 - (fx.speed ?? 4))}s`,
        },
      });
    } else if (fx.type === 'emboss') {
      const ang = ((fx.angle ?? 135) * Math.PI) / 180;
      const d = Math.max(1, fx.depth ?? 5);
      const op = clamp((fx.opacity ?? 65) / 100, 0, 1);
      const hx = Math.cos(ang) * d;
      const hy = Math.sin(ang) * d;
      shadows.push(`inset ${(-hx).toFixed(1)}px ${(-hy).toFixed(1)}px ${Math.round(d * 1.4)}px rgba(255,255,255,${(op * 0.85).toFixed(2)})`);
      shadows.push(`inset ${hx.toFixed(1)}px ${hy.toFixed(1)}px ${Math.round(d * 1.4)}px rgba(0,0,0,${(op * 0.7).toFixed(2)})`);
      shadows.push(`${(hx * 0.45).toFixed(1)}px ${(hy * 0.45).toFixed(1)}px ${Math.round(d)}px rgba(0,0,0,${(op * 0.35).toFixed(2)})`);
    } else if (fx.type === 'chrome') {
      const ang = fx.angle ?? 130;
      const op = clamp((fx.opacity ?? 70) / 100, 0, 1);
      overlays.push({
        style: {
          background: `linear-gradient(${ang}deg, rgba(255,255,255,${(op * 0.9).toFixed(2)}) 0%, rgba(148,163,184,${(op * 0.5).toFixed(2)}) 22%, rgba(15,23,42,${(op * 0.55).toFixed(2)}) 46%, rgba(255,255,255,${(op * 0.92).toFixed(2)}) 50%, rgba(71,85,105,${(op * 0.55).toFixed(2)}) 68%, rgba(226,232,240,${(op * 0.75).toFixed(2)}) 100%)`,
          mixBlendMode: 'hard-light',
        },
      });
    } else if (fx.type === 'prism-border') {
      const sp = Math.max(1, fx.spread ?? 3);
      const op = clamp((fx.opacity ?? 90) / 100, 0, 1);
      const speed = Math.max(1, 10 - (fx.speed ?? 5));
      overlays.push({
        className: 'prism-border-anim',
        style: {
          padding: `${sp}px`,
          background: 'conic-gradient(#00F5D4, #0D99FF, #A259FF, #EC4899, #F59E0B, #00F5D4)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          opacity: op,
          ['--prism-speed' as string]: `${speed}s`,
        },
      });
    } else if (fx.type === 'spotlight') {
      const cx = clamp(fx.x ?? 50, 0, 100);
      const cy = clamp(fx.y ?? 25, 0, 100);
      const sp = clamp(fx.spread ?? 60, 10, 100);
      const col = hexToRgba(fx.color || '#FFFFFF', clamp((fx.opacity ?? 55) / 100, 0, 1));
      overlays.push({
        style: {
          background: `radial-gradient(circle at ${cx}% ${cy}%, ${col} 0%, transparent ${sp}%)`,
          mixBlendMode: 'screen',
        },
      });
    } else if (fx.type === 'neon-grid') {
      const step = Math.max(6, fx.scale ?? 22);
      const col = hexToRgba(fx.color || '#00F5D4', clamp((fx.opacity ?? 35) / 100, 0, 1));
      overlays.push({
        style: {
          backgroundImage: `linear-gradient(to right, ${col} 1px, transparent 1px), linear-gradient(to bottom, ${col} 1px, transparent 1px)`,
          backgroundSize: `${step}px ${step}px`,
          mixBlendMode: 'screen',
        },
      });
    } else if (fx.type === 'sepia-film') {
      const amt = clamp(fx.intensity ?? 60, 0, 100);
      const ct = clamp(fx.contrast ?? 112, 50, 200);
      filters.push(`sepia(${amt}%) contrast(${ct}%)`);
      overlays.push({
        style: {
          background: 'radial-gradient(ellipse at center, transparent 48%, rgba(62,36,12,0.45) 100%)',
          mixBlendMode: 'multiply',
        },
      });
    }
  }

  if (obj.adj) {
    const a = obj.adj;
    if (a.brightness != null && a.brightness !== 100) filters.push(`brightness(${a.brightness}%)`);
    if (a.contrast != null && a.contrast !== 100) filters.push(`contrast(${a.contrast}%)`);
    if (a.saturate != null && a.saturate !== 100) filters.push(`saturate(${a.saturate}%)`);
    if (a.hueRotate) filters.push(`hue-rotate(${a.hueRotate}deg)`);
    if (a.grayscale) filters.push(`grayscale(${a.grayscale}%)`);
    if (a.sepia) filters.push(`sepia(${a.sepia}%)`);
    if (a.invert) filters.push(`invert(${a.invert}%)`);
    if (a.blur) filters.push(`blur(${a.blur}px)`);
    if (a.vignette) shadows.push(`inset 0 0 ${a.vignette * 2}px ${a.vignette / 2}px rgba(0,0,0,0.65)`);
  }

  return { shadows, filters, backdrops, overlays, svgFilters, borderOverride };
}

export const CanvasStage: React.FC<CanvasStageProps> = ({
  objects,
  guides,
  selectedIds,
  activeTool,
  zoom,
  panX,
  panY,
  gridStyle,
  showRulers,
  snapEnabled,
  snapThreshold,
  showSmartDistances,
  highQualityGlassWhileDragging,
  dragQuality = 'ultra-fast',
  viewportCulling = true,
  defaultFont,
  vectorEdit,
  editingTextId,
  onSetEditingTextId,
  onSetVectorEdit,
  onFinishVector,
  onSetView,
  onSetTool,
  onSelectObjects,
  onAddObject,
  onUpdateObjects,
  onCommitHistory,
  onOpenContextMenu,
  onDropImageFiles,
  formatPainterArmed = false,
  onApplyFormatPainter,
  onDeleteObjectById,
  wheelMode = 'pan',
  invertWheel = false,
  middleButtonMode = 'pan',
  doubleClickCanvas = 'text',
  onMiddleDoubleClick,
  onDoubleClickCanvas,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const inlineTextRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const spaceDownRef = useRef(false);
  const lastMiddleClickRef = useRef(0);
  const lastGuideSigRef = useRef('');

  const [isDragging, setIsDragging] = useState(false);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const effectiveDragQuality: DragQualityMode = highQualityGlassWhileDragging ? 'full' : dragQuality;

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const syncSize = () => {
      const r = vp.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setViewportSize((prev) =>
          Math.abs(prev.w - r.width) > 4 || Math.abs(prev.h - r.height) > 4
            ? { w: Math.round(r.width), h: Math.round(r.height) }
            : prev
        );
      }
    };
    syncSize();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(syncSize);
      ro.observe(vp);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', syncSize);
    return () => window.removeEventListener('resize', syncSize);
  }, []);

  const [smartGuides, setSmartGuides] = useState<GuideLine[]>([]);
  const [resizeBrackets, setResizeBrackets] = useState<ResizeMatchBracket[]>([]);
  const [gapCallouts, setGapCallouts] = useState<GapCallout[]>([]);
  const [resizeMatchState, setResizeMatchState] = useState<{ w: boolean; h: boolean } | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [pencilPts, setPencilPts] = useState<Array<{ x: number; y: number }>>([]);
  const [penCursor, setPenCursor] = useState<{ x: number; y: number } | null>(null);
  const [measureLine, setMeasureLine] = useState<{ a: { x: number; y: number }; b: { x: number; y: number } } | null>(null);
  const [brushColor, setBrushColor] = useState('#FACC15');
  const [brushSize, setBrushSize] = useState(14);
  const [brushOpacity, setBrushOpacity] = useState(65);
  const [brushPreviewPts, setBrushPreviewPts] = useState<Array<{ x: number; y: number }>>([]);
  const [eraserHoverId, setEraserHoverId] = useState<string | null>(null);
  const [distanceTip, setDistanceTip] = useState<{ x: number; y: number; text: string } | null>(null);

  const selectedObjects = useMemo(
    () => objects.filter((o) => selectedIds.includes(o.id) && o.visible),
    [objects, selectedIds]
  );
  const primaryObj = selectedObjects.length === 1 ? selectedObjects[0] : null;
  const editingObj = useMemo(
    () => objects.find((o) => o.id === editingTextId) || null,
    [objects, editingTextId]
  );

  // Clear temporary measurement ruler when switching tools
  useEffect(() => {
    if (activeTool !== 'measure' && measureLine) {
      setMeasureLine(null);
    }
  }, [activeTool, measureLine]);

  // Sync space key for pan & vector edit keyboard shortcuts (Delete/Backspace/Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      if (e.code === 'Space') {
        spaceDownRef.current = true;
        return;
      }
      if (vectorEdit) {
        if ((e.key === 'Delete' || e.key === 'Backspace') && vectorEdit.nodes.length > 2) {
          const idx = vectorEdit.activeIdx;
          if (idx >= 0 && idx < vectorEdit.nodes.length) {
            e.preventDefault();
            const nodes = vectorEdit.nodes.filter((_, i) => i !== idx);
            onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: Math.max(0, idx - 1) });
          }
          return;
        }
        if (e.key.startsWith('Arrow') && vectorEdit.activeIdx >= 0 && vectorEdit.nodes[vectorEdit.activeIdx]) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          const idx = vectorEdit.activeIdx;
          const nodes = vectorEdit.nodes.map((node, i) => {
            if (i !== idx) return node;
            return {
              ...node,
              x: node.x + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
              y: node.y + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0),
            };
          });
          onSetVectorEdit({ ...vectorEdit, nodes });
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [vectorEdit, onSetVectorEdit]);

  // Track text selection inside inline editor for rich-text toolbar buttons
  useEffect(() => {
    const onSelChange = () => {
      if (!editingTextId || !inlineTextRef.current) return;
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && inlineTextRef.current.contains(sel.anchorNode)) {
        savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => document.removeEventListener('selectionchange', onSelChange);
  }, [editingTextId]);

  // Focus inline text editor when opened
  useEffect(() => {
    if (!editingObj || !inlineTextRef.current) return;
    const el = inlineTextRef.current;
    if (editingObj.html && editingObj.htmlText === editingObj.text) {
      el.innerHTML = sanitizeRichTextHtml(editingObj.html);
    } else {
      el.textContent = editingObj.text || '';
    }
    el.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(el);
      if ((editingObj.text || '').length > 0) {
        range.collapse(false);
      }
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }, [editingTextId]);

  const screenToWorld = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - panX) / zoom,
      y: (clientY - rect.top - panY) / zoom,
    };
  };

  // Smooth wheel zoom / pan respecting user mouse preferences
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = vp.getBoundingClientRect();
      const dir = invertWheel ? -1 : 1;
      const dy = e.deltaY * dir;
      const dx = e.deltaX * dir;
      const shouldZoom =
        e.ctrlKey || e.metaKey || e.altKey || (wheelMode === 'zoom' && !e.shiftKey);
      if (shouldZoom) {
        const factor = Math.exp(-clamp(dy, -60, 60) * 0.0045);
        const nextZoom = clamp(zoom * factor, 0.1, 8);
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const nextPanX = mx - ((mx - panX) * nextZoom) / zoom;
        const nextPanY = my - ((my - panY) * nextZoom) / zoom;
        onSetView(nextZoom, nextPanX, nextPanY);
      } else {
        onSetView(zoom, panX - (e.shiftKey ? dy : dx), panY - (e.shiftKey ? 0 : dy));
      }
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [zoom, panX, panY, onSetView, wheelMode, invertWheel]);

  const execFormat = (cmd: string, value?: string) => {
    const el = inlineTextRef.current;
    if (!el || !editingObj) return;
    el.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
    }
    document.execCommand(cmd, false, value);
    syncInlineText(el, editingObj);
  };

  const adjustSelectionFontSize = (delta: number) => {
    const el = inlineTextRef.current;
    if (!el || !editingObj) return;
    el.focus();
    if (savedRangeRef.current) {
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(savedRangeRef.current);
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      const nextSize = clamp((editingObj.ts?.size || editingObj.fontSize || 16) + delta, 6, 240);
      onUpdateObjects([editingObj.id], (o) => {
        o.fontSize = nextSize;
        o.ts = { ...(o.ts || {}), size: nextSize };
      }, false);
      return;
    }
    const range = sel.getRangeAt(0);
    const parentEl = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement) as HTMLElement | null;
    const baseSize = parentEl ? parseFloat(getComputedStyle(parentEl).fontSize) : editingObj.ts?.size || editingObj.fontSize || 16;
    const span = document.createElement('span');
    span.style.fontSize = `${clamp(baseSize + delta, 6, 240)}px`;
    const frag = range.extractContents();
    frag.querySelectorAll<HTMLElement>('*').forEach((n) => { n.style.fontSize = ''; });
    span.appendChild(frag);
    range.insertNode(span);
    range.selectNodeContents(span);
    sel.removeAllRanges();
    sel.addRange(range);
    savedRangeRef.current = range.cloneRange();
    syncInlineText(el, editingObj);
  };

  const syncInlineText = (el: HTMLDivElement, obj: CanvasObject) => {
    const plain = el.innerText.replace(/\n$/, '');
    const cleanHtml = sanitizeRichTextHtml(el.innerHTML);
    const mode = obj.ts?.auto || 'h';
    onUpdateObjects(
      [obj.id],
      (o) => {
        o.text = plain;
        o.html = cleanHtml;
        o.htmlText = plain;
        if (mode === 'w') {
          o.w = Math.max(24, Math.ceil(el.scrollWidth) + 8);
          o.h = Math.max(20, Math.ceil(el.scrollHeight) + 2);
        } else if (mode === 'h') {
          o.h = Math.max(20, Math.ceil(el.scrollHeight) + 2);
        }
      },
      false
    );
  };

  const finishTextEditing = () => {
    if (!editingTextId) return;
    onSetEditingTextId(null);
    savedRangeRef.current = null;
    onCommitHistory();
  };

  // Start dragging an object
  const handleObjectPointerDown = (e: React.PointerEvent, obj: CanvasObject) => {
    if (e.button === 1 || spaceDownRef.current || activeTool === 'hand') return;
    if (editingTextId === obj.id) {
      e.stopPropagation();
      return;
    }
    if (vectorEdit) return;
    if (formatPainterArmed && onApplyFormatPainter) {
      e.stopPropagation();
      e.preventDefault();
      onApplyFormatPainter(obj.id);
      return;
    }
    if (activeTool === 'eraser' && onDeleteObjectById) {
      e.stopPropagation();
      e.preventDefault();
      setEraserHoverId(null);
      onDeleteObjectById(obj.id);
      return;
    }
    if (activeTool === 'measure' || activeTool === 'brush') {
      // Let viewport handler run measurement / brush stroke across layers
      return;
    }
    if (activeTool === 'eyedropper') {
      e.stopPropagation();
      const sampledColor = obj.fill?.color || obj.stroke?.color || '#0D99FF';
      if (selectedIds.length > 0) {
        onUpdateObjects(selectedIds, (target) => {
          target.fill = { ...(target.fill || { enabled: true, opacity: 100 }), enabled: true, color: sampledColor, gradient: false, type: 'solid' };
        }, true);
      }
      onSetTool('select');
      return;
    }
    if (activeTool === 'zoom') {
      e.stopPropagation();
      const rect = viewportRef.current?.getBoundingClientRect();
      if (rect) {
        const factor = e.altKey ? 0.72 : 1.38;
        const nextZoom = clamp(zoom * factor, 0.1, 8);
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        onSetView(nextZoom, mx - ((mx - panX) * nextZoom) / zoom, my - ((my - panY) * nextZoom) / zoom);
      }
      return;
    }
    if (activeTool !== 'select' && activeTool !== 'scale') return;
    e.stopPropagation();
    if (editingTextId) finishTextEditing();

    let nextSel = selectedIds;
    if (e.shiftKey) {
      nextSel = selectedIds.includes(obj.id) ? selectedIds.filter((id) => id !== obj.id) : [...selectedIds, obj.id];
    } else if (!selectedIds.includes(obj.id)) {
      nextSel = obj.groupId ? objects.filter((o) => o.groupId === obj.groupId).map((o) => o.id) : [obj.id];
    }
    onSelectObjects(nextSel);
    if (obj.locked || obj.pin) return;

    const startWorld = screenToWorld(e.clientX, e.clientY);
    // Figma-style parenting: moving a frame also drags all its child layers
    const expanded = new Set(nextSel);
    const queue = objects.filter((o) => nextSel.includes(o.id) && o.type === 'frame');
    while (queue.length) {
      const f = queue.shift()!;
      for (const kid of childrenOf(f, objects)) {
        if (!expanded.has(kid.id)) {
          expanded.add(kid.id);
          if (kid.type === 'frame') queue.push(kid);
        }
      }
    }
    const movingItems = objects
      .filter((o) => expanded.has(o.id) && !o.locked && !o.pin)
      .map((o) => ({ id: o.id, x: o.x, y: o.y, w: o.w, h: o.h }));
    let moved = false;

    const others = objects.filter((o) => !expanded.has(o.id) && o.visible);
    const extraV = guides.filter((g) => g.orientation === 'v').map((g) => g.position);
    const extraH = guides.filter((g) => g.orientation === 'h').map((g) => g.position);

    // Cache DOM elements + base transforms for zero-rerender GPU translate3d dragging + LOD proxy
    const vpEl = viewportRef.current;
    const objEls = movingItems.map((m) => {
      const origObj = objects.find((o) => o.id === m.id) || null;
      const outerClipWrap = vpEl?.querySelector<HTMLElement>(`[data-clip-for="${m.id}"]`) || null;
      const clipOwnerId = outerClipWrap?.getAttribute('data-clip-owner') || null;
      // If a child's outermost clip wrapper belongs to a moving parent frame, move the wrapper instead
      // so child + frame move 1:1 with zero double translation!
      const moveWrapWithFrame = Boolean(outerClipWrap && clipOwnerId && expanded.has(clipOwnerId));
      const directEl = vpEl?.querySelector<HTMLElement>(`[data-obj-id="${m.id}"]`) || null;
      const moveEl = moveWrapWithFrame ? outerClipWrap : directEl;
      return {
        id: m.id,
        x: m.x,
        y: m.y,
        w: m.w,
        h: m.h,
        origObj,
        el: moveEl,
        lodEl: directEl,
        usesDirectClip: Boolean(!outerClipWrap && origObj && getClippingAncestors(origObj, objects).length > 0),
        baseTransform: moveEl ? moveEl.style.transform : '',
        baseClipPath: directEl ? directEl.style.clipPath : '',
        prevLod: directEl ? directEl.getAttribute('data-lod') : null,
      };
    });
    const selEls = nextSel.map((id) => {
      const el = vpEl?.querySelector<HTMLElement>(`[data-sel-overlay="${id}"]`) || null;
      return {
        id,
        el,
        baseTransform: el ? el.style.transform : '',
      };
    });

    // Track drop-target frame highlight during drag (Figma-style blue frame ring)
    const primaryDragged = objects.find((o) => nextSel.includes(o.id)) || null;
    let activeDropFrameEl: HTMLElement | null = null;
    let activeDropFrameId: string | null = null;
    const setDropHighlight = (frameId: string | null) => {
      if (frameId === activeDropFrameId) return;
      if (activeDropFrameEl) {
        activeDropFrameEl.removeAttribute('data-frame-drop-target');
        activeDropFrameEl = null;
      }
      activeDropFrameId = frameId;
      if (frameId && vpEl) {
        const el = vpEl.querySelector<HTMLElement>(`[data-obj-id="${frameId}"]`);
        if (el) {
          el.setAttribute('data-frame-drop-target', '1');
          activeDropFrameEl = el;
        }
      }
    };

    let lastDx = 0;
    let lastDy = 0;
    lastGuideSigRef.current = '';

    const lodAttr =
      effectiveDragQuality === 'ultra-fast'
        ? 'proxy'
        : effectiveDragQuality === 'balanced'
          ? 'reduced'
          : null;

    const activateDragLod = () => {
      if (moved) return;
      moved = true;
      if (lodAttr) {
        objEls.forEach((item) => {
          if (item.lodEl) item.lodEl.setAttribute('data-lod', lodAttr);
          if (item.el) item.el.style.willChange = 'transform';
        });
      } else {
        objEls.forEach((item) => {
          if (item.el) item.el.style.willChange = 'transform';
        });
      }
      selEls.forEach((s) => {
        if (!s.el && vpEl) {
          s.el = vpEl.querySelector<HTMLElement>(`[data-sel-overlay="${s.id}"]`);
          s.baseTransform = s.el ? s.el.style.transform : '';
        }
        if (s.el) s.el.style.willChange = 'transform';
      });
    };

    const onMoveFrame = perFrame((ev: PointerEvent) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      let dx = cur.x - startWorld.x;
      let dy = cur.y - startWorld.y;
      if (!moved && Math.hypot(dx, dy) > 2) activateDragLod();
      if (!moved) return;

      if (snapEnabled && nextSel.length === 1) {
        const m = movingItems.find((item) => item.id === nextSel[0]) || movingItems[0];
        if (m) {
          const snap = computeSmartSnap(
            { x: m.x + dx, y: m.y + dy, w: m.w, h: m.h },
            others,
            snapThreshold / zoom,
            extraV,
            extraH
          );
          dx = snap.x - m.x;
          dy = snap.y - m.y;
          const sig = snap.guides.map((g) => `${g.orientation}:${Math.round(g.pos)}`).join('|');
          if (sig !== lastGuideSigRef.current) {
            lastGuideSigRef.current = sig;
            setSmartGuides(snap.guides);
          }
        }
      } else if (lastGuideSigRef.current !== '') {
        lastGuideSigRef.current = '';
        setSmartGuides([]);
      }

      lastDx = Math.round(dx);
      lastDy = Math.round(dy);

      // Pure GPU compositor translate3d — zero layout reflow, zero paint, zero React diff!
      const shift = `translate3d(${lastDx}px, ${lastDy}px, 0) `;
      for (const item of objEls) {
        if (item.el) {
          item.el.style.transform = item.baseTransform ? `${shift}${item.baseTransform}` : shift.trim();
        }
        // Live inset clip update for unwrapped (Liquid Glass) children moving inside a frame
        if (item.usesDirectClip && item.origObj && item.lodEl) {
          const liveClip = frameLocalInsetClip(
            item.origObj,
            objects,
            item.x + lastDx,
            item.y + lastDy
          );
          item.lodEl.style.clipPath = liveClip || '';
        }
      }
      for (const sel of selEls) {
        if (!sel.el && vpEl) {
          sel.el = vpEl.querySelector<HTMLElement>(`[data-sel-overlay="${sel.id}"]`);
          sel.baseTransform = sel.el ? sel.el.style.transform : '';
          if (sel.el) sel.el.style.willChange = 'transform';
        }
        if (sel.el) {
          sel.el.style.transform = sel.baseTransform ? `${shift}${sel.baseTransform}` : shift.trim();
        }
      }

      // Highlight the frame under the dragged object's center (Figma-style blue ring)
      if (primaryDragged) {
        const cx = primaryDragged.x + lastDx + primaryDragged.w / 2;
        const cy = primaryDragged.y + lastDy + primaryDragged.h / 2;
        const target = findDropTargetFrame(cx, cy, objects, expanded);
        setDropHighlight(target?.id ?? null);
      }
    });

    const onMove = (ev: PointerEvent) => {
      if (!moved) {
        const cur = screenToWorld(ev.clientX, ev.clientY);
        if (Math.hypot(cur.x - startWorld.x, cur.y - startWorld.y) > 2) {
          activateDragLod();
        }
      }
      onMoveFrame(ev);
    };

    const onUp = () => {
      onMoveFrame.flush();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setDropHighlight(null);
      objEls.forEach((item) => {
        if (item.el) {
          item.el.style.willChange = '';
          item.el.style.transform = item.baseTransform;
        }
        if (item.lodEl) {
          if (item.usesDirectClip) item.lodEl.style.clipPath = item.baseClipPath;
          if (item.prevLod) item.lodEl.setAttribute('data-lod', item.prevLod);
          else item.lodEl.removeAttribute('data-lod');
        }
      });
      selEls.forEach((s) => {
        if (s.el) {
          s.el.style.willChange = '';
          s.el.style.transform = s.baseTransform;
        }
      });
      setIsDragging(false);
      lastGuideSigRef.current = '';
      setSmartGuides([]);
      if (moved && (lastDx !== 0 || lastDy !== 0)) {
        const finalDx = lastDx;
        const finalDy = lastDy;
        const ids = movingItems.map((m) => m.id);
        // Compute updated parentId for top-level dragged objects (enter/exit frames like Figma)
        const reparentMap = new Map<string, string | null>();
        const movingOriginById = new Map(movingItems.map((m) => [m.id, m]));
        for (const id of nextSel) {
          const m = movingOriginById.get(id);
          if (!m) continue;
          const cx = Math.round(m.x + finalDx) + m.w / 2;
          const cy = Math.round(m.y + finalDy) + m.h / 2;
          const targetFrame = findDropTargetFrame(cx, cy, objects, expanded);
          reparentMap.set(id, targetFrame?.id ?? null);
        }
        onUpdateObjects(
          ids,
          (o) => {
            const orig = movingOriginById.get(o.id);
            if (orig) {
              o.x = Math.round(orig.x + finalDx);
              o.y = Math.round(orig.y + finalDy);
            }
            if (reparentMap.has(o.id)) {
              o.parentId = reparentMap.get(o.id) ?? null;
            }
          },
          true
        );
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Resize handle with Figma-exact Smart Snap, Equal-Size Matching & Gap Callouts
  const startResize = (e: React.PointerEvent, obj: CanvasObject, pos: string) => {
    e.stopPropagation();
    e.preventDefault();
    if (obj.locked) return;
    const start = screenToWorld(e.clientX, e.clientY);
    const orig = { x: obj.x, y: obj.y, w: obj.w, h: obj.h };
    const others = objects.filter((o) => o.visible && o.id !== obj.id);
    const extraV = guides.filter((g) => g.orientation === 'v').map((g) => g.position);
    const extraH = guides.filter((g) => g.orientation === 'h').map((g) => g.position);
    const objEl = viewportRef.current?.querySelector<HTMLElement>(`[data-obj-id="${obj.id}"]`) || null;
    const prevLod = objEl?.getAttribute('data-lod') || null;
    if (objEl && effectiveDragQuality !== 'full') {
      objEl.setAttribute('data-lod', effectiveDragQuality === 'ultra-fast' ? 'proxy' : 'reduced');
    }
    setIsDragging(effectiveDragQuality !== 'full');

    const onMove = perFrame((ev: PointerEvent) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      const mult = ev.altKey ? 2 : 1;
      let w = orig.w + (pos.includes('e') ? cur.x - start.x : pos.includes('w') ? start.x - cur.x : 0) * mult;
      let h = orig.h + (pos.includes('s') ? cur.y - start.y : pos.includes('n') ? start.y - cur.y : 0) * mult;
      const lockRatio = !!(obj.lockRatio || ev.shiftKey);

      if (lockRatio) {
        if (pos === 'n' || pos === 's') w = (h * orig.w) / Math.max(1, orig.h);
        else h = (w * orig.h) / Math.max(1, orig.w);
      }

      let nw = Math.max(8, Math.round(w));
      let nh = Math.max(8, Math.round(h));
      let nx = Math.round(ev.altKey ? orig.x + (orig.w - nw) / 2 : pos.includes('w') ? orig.x + orig.w - nw : orig.x);
      let ny = Math.round(ev.altKey ? orig.y + (orig.h - nh) / 2 : pos.includes('n') ? orig.y + orig.h - nh : orig.y);

      if (snapEnabled) {
        const res = computeSmartResizeSnap(
          orig,
          { x: nx, y: ny, w: nw, h: nh },
          pos,
          others,
          {
            threshold: Math.max(6, snapThreshold / zoom),
            altCenter: ev.altKey,
            lockRatio,
            extraV,
            extraH,
          }
        );
        nx = res.x;
        ny = res.y;
        nw = res.w;
        nh = res.h;
        setSmartGuides(res.guides);
        setResizeBrackets(res.sizeBrackets);
        setGapCallouts(res.gapCallouts);
        setResizeMatchState(res.matchedW || res.matchedH ? { w: res.matchedW, h: res.matchedH } : null);
      } else {
        setSmartGuides([]);
        setResizeBrackets([]);
        setGapCallouts([]);
        setResizeMatchState(null);
      }

      onUpdateObjects(
        [obj.id],
        (o) => {
          o.x = nx;
          o.y = ny;
          o.w = nw;
          o.h = nh;
        },
        false
      );
    });

    const onUp = () => {
      onMove.flush();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (objEl) {
        if (prevLod) objEl.setAttribute('data-lod', prevLod);
        else objEl.removeAttribute('data-lod');
      }
      setIsDragging(false);
      setSmartGuides([]);
      setResizeBrackets([]);
      setGapCallouts([]);
      setResizeMatchState(null);
      onCommitHistory();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Rotation handle (zero-rerender GPU rotation, commits once on pointerup)
  const startRotate = (e: React.PointerEvent, obj: CanvasObject) => {
    e.stopPropagation();
    e.preventDefault();
    const cx = obj.x + obj.w / 2;
    const cy = obj.y + obj.h / 2;
    const vpEl = viewportRef.current;
    const objEl = vpEl?.querySelector<HTMLElement>(`[data-obj-id="${obj.id}"]`) || null;
    const selEl = vpEl?.querySelector<HTMLElement>(`[data-sel-overlay="${obj.id}"]`) || null;
    const skewX = (obj.skewX || 0) + (obj.adj?.skew || 0);
    const skewY = obj.skewY || 0;
    const has3D = Boolean(obj.rotateX || obj.rotateY);
    const persp = has3D ? `perspective(${obj.perspective || 900}px) ` : '';
    const rot3d = `${obj.rotateX ? ` rotateX(${obj.rotateX}deg)` : ''}${obj.rotateY ? ` rotateY(${obj.rotateY}deg)` : ''}`;
    const tail = `${rot3d}${obj.flipX || obj.flipY ? ` scale(${obj.flipX ? -1 : 1}, ${obj.flipY ? -1 : 1})` : ''}${skewX ? ` skewX(${skewX}deg)` : ''}${skewY ? ` skewY(${skewY}deg)` : ''}`;
    let lastDeg = obj.rotation || 0;

    const prevLod = objEl?.getAttribute('data-lod') || null;
    if (objEl && effectiveDragQuality !== 'full') {
      objEl.setAttribute('data-lod', effectiveDragQuality === 'ultra-fast' ? 'proxy' : 'reduced');
    }
    const onMove = perFrame((ev: PointerEvent) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      let deg = Math.round((Math.atan2(cur.y - cy, cur.x - cx) * 180) / Math.PI + 90);
      if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
      lastDeg = deg;
      if (objEl) objEl.style.transform = `${persp}rotate(${deg}deg)${tail}`;
      if (selEl) selEl.style.transform = `rotate(${deg}deg)`;
    });
    const onUp = () => {
      onMove.flush();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (objEl) {
        if (prevLod) objEl.setAttribute('data-lod', prevLod);
        else objEl.removeAttribute('data-lod');
      }
      if (lastDeg !== (obj.rotation || 0)) {
        const finalDeg = lastDeg;
        onUpdateObjects([obj.id], (o) => { o.rotation = finalDeg; }, true);
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Live Figma corner-radius drag handle
  const startCornerDrag = (e: React.PointerEvent, obj: CanvasObject, cornerIdx: number) => {
    e.stopPropagation();
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const baseVal = obj.corners?.[cornerIdx] ?? obj.radius ?? 0;
    const maxR = Math.round(Math.min(obj.w, obj.h) / 2);

    const onMove = (ev: PointerEvent) => {
      const signX = cornerIdx === 0 || cornerIdx === 3 ? 1 : -1;
      const signY = cornerIdx === 0 || cornerIdx === 1 ? 1 : -1;
      const delta = ((ev.clientX - startX) * signX + (ev.clientY - startY) * signY) / (2 * zoom);
      const nextVal = clamp(Math.round(baseVal + delta), 0, maxR);
      onUpdateObjects(
        [obj.id],
        (o) => {
          if (ev.altKey) {
            const c: [number, number, number, number] = o.corners
              ? [...o.corners]
              : [o.radius || 0, o.radius || 0, o.radius || 0, o.radius || 0];
            c[cornerIdx] = nextVal;
            o.corners = c;
          } else {
            o.radius = nextVal;
            delete o.corners;
          }
        },
        false
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onCommitHistory();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Draggable Liquid Glass Sun Light handle
  const startSunDrag = (e: React.PointerEvent, obj: CanvasObject) => {
    e.stopPropagation();
    e.preventDefault();
    const cx = obj.x + obj.w / 2;
    const cy = obj.y + obj.h / 2;

    const onMove = (ev: PointerEvent) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      const nx = (cur.x - cx) / Math.max(1, obj.w);
      const ny = (cur.y - cy) / Math.max(1, obj.h);
      const lightAngle = Math.round((Math.atan2(nx, -ny) * 180) / Math.PI);
      const lightDist = Math.round(clamp((Math.hypot(nx, ny) - 0.3) / 0.5, 0, 1) * 100);
      onUpdateObjects(
        [obj.id],
        (o) => {
          o.effects = o.effects.map((fx) =>
            fx.type === 'glass' && fx.enabled ? { ...fx, lightAngle, lightDist } : fx
          );
        },
        false
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      onCommitHistory();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Canvas viewport pointerdown (pan, marquee, shape draw, text click/drag, pen, pencil)
  const handleViewportPointerDown = (e: React.PointerEvent) => {
    // Middle-button click / double-click custom behaviors
    if (e.button === 1) {
      e.preventDefault();
      const now = Date.now();
      if (now - lastMiddleClickRef.current < 320 && onMiddleDoubleClick) {
        lastMiddleClickRef.current = 0;
        onMiddleDoubleClick();
        return;
      }
      lastMiddleClickRef.current = now;
      if (middleButtonMode === 'fit' && onMiddleDoubleClick) {
        onMiddleDoubleClick();
        return;
      }
      if (middleButtonMode === 'reset') {
        onSetView(1, 290, 108);
        return;
      }
    }

    // Pan with Middle Mouse, Space, or Hand Tool (GPU-composited 120fps + zero-rerender LOD)
    if (e.button === 1 || spaceDownRef.current || activeTool === 'hand') {
      e.preventDefault();
      const sx = e.clientX - panX;
      const sy = e.clientY - panY;
      let nextPanX = panX;
      let nextPanY = panY;
      const worldEl = worldRef.current;
      const vpEl = viewportRef.current;
      if (worldEl) worldEl.style.willChange = 'transform';
      if (vpEl && effectiveDragQuality !== 'full') vpEl.setAttribute('data-panning', '1');
      const mv = perFrame((ev: PointerEvent) => {
        nextPanX = ev.clientX - sx;
        nextPanY = ev.clientY - sy;
        if (worldEl) {
          worldEl.style.transform = `translate3d(${nextPanX}px, ${nextPanY}px, 0) scale(${zoom})`;
        }
      });
      const up = () => {
        mv.flush();
        if (worldEl) worldEl.style.willChange = '';
        if (vpEl) vpEl.removeAttribute('data-panning');
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        onSetView(zoom, nextPanX, nextPanY);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    if (e.button !== 0) return;
    if (editingTextId) {
      finishTextEditing();
      return;
    }

    // Zoom tool on empty viewport
    if (activeTool === 'zoom') {
      e.preventDefault();
      const rect = viewportRef.current?.getBoundingClientRect();
      if (rect) {
        const factor = e.altKey ? 0.72 : 1.38;
        const nextZoom = clamp(zoom * factor, 0.1, 8);
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        onSetView(nextZoom, mx - ((mx - panX) * nextZoom) / zoom, my - ((my - panY) * nextZoom) / zoom);
      }
      return;
    }

    // Eyedropper on empty viewport uses browser EyeDropper API when supported
    if (activeTool === 'eyedropper') {
      e.preventDefault();
      if ('EyeDropper' in window && selectedIds.length > 0) {
        const ED = (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper;
        new ED()
          .open()
          .then((res) => {
            onUpdateObjects(selectedIds, (o) => {
              o.fill = { ...(o.fill || { enabled: true, opacity: 100 }), enabled: true, color: res.sRGBHex, gradient: false, type: 'solid' };
            }, true);
          })
          .catch(() => {})
          .finally(() => onSetTool('select'));
      } else {
        onSetTool('select');
      }
      return;
    }

    // Vector editing / Pen tool
    if (vectorEdit || activeTool === 'pen') {
      e.preventDefault();
      let pt = screenToWorld(e.clientX, e.clientY);
      const baseState: VectorEditState = vectorEdit || { nodes: [], closed: false, targetId: null, activeIdx: -1 };
      const near = (x: number, y: number) => Math.hypot(x - pt.x, y - pt.y) < 10 / zoom;

      let idx = baseState.nodes.findIndex((n) => near(n.x, n.y));
      let mode: 'move' | 'handle' = 'move';
      let side = 1;

      const curNode = baseState.nodes[baseState.activeIdx];
      if (idx < 0 && curNode && (curNode.hx || curNode.hy)) {
        if (near(curNode.x + curNode.hx, curNode.y + curNode.hy)) {
          idx = baseState.activeIdx;
          mode = 'handle';
          side = 1;
        } else if (near(curNode.x - curNode.hx, curNode.y - curNode.hy)) {
          idx = baseState.activeIdx;
          mode = 'handle';
          side = -1;
        }
      }

      const nodes = baseState.nodes.map((n) => ({ ...n }));
      if (mode !== 'handle') {
        if (!baseState.targetId && idx === 0 && nodes.length > 2) {
          setPenCursor(null);
          onFinishVector({ ...baseState, nodes, closed: true });
          return;
        }
        // Double-click near an existing edge inserts a midpoint node
        if (idx < 0 && e.detail === 2 && nodes.length >= 2) {
          const segIdx = findNearestSegmentIndex(nodes, baseState.closed, pt, 14 / zoom);
          if (segIdx >= 0) {
            const a = nodes[segIdx];
            const b = nodes[(segIdx + 1) % nodes.length];
            const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hx: 0, hy: 0 };
            nodes.splice(segIdx + 1, 0, mid);
            onSetVectorEdit({ ...baseState, nodes, activeIdx: segIdx + 1 });
            return;
          }
        }
        if (idx < 0) {
          if (e.shiftKey && nodes.length > 0 && !baseState.closed) {
            pt = snapPointAngle45(nodes[nodes.length - 1], pt);
          }
          nodes.push({ x: pt.x, y: pt.y, hx: 0, hy: 0 });
          idx = nodes.length - 1;
          mode = 'handle';
          side = 1;
        } else if (e.altKey) {
          mode = 'handle';
          side = 1;
        }
      }

      let current: VectorEditState = { ...baseState, nodes, activeIdx: idx };
      onSetVectorEdit(current);

      const mv = (ev: PointerEvent) => {
        const raw = screenToWorld(ev.clientX, ev.clientY);
        const nextNodes = current.nodes.map((n, i) => {
          if (i !== idx) return n;
          if (mode === 'move') {
            const prev = i > 0 ? current.nodes[i - 1] : null;
            const q = ev.shiftKey && prev ? snapPointAngle45(prev, raw) : raw;
            return { ...n, x: q.x, y: q.y };
          }
          const q = ev.shiftKey ? snapPointAngle45(n, raw) : raw;
          return { ...n, hx: (q.x - n.x) * side, hy: (q.y - n.y) * side };
        });
        current = { ...current, nodes: nextNodes };
        onSetVectorEdit(current);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    // Measure / Ruler tool (M)
    if (activeTool === 'measure') {
      e.preventDefault();
      const a = screenToWorld(e.clientX, e.clientY);
      setMeasureLine({ a, b: a });
      const mv = (ev: PointerEvent) => {
        const raw = screenToWorld(ev.clientX, ev.clientY);
        const b = ev.shiftKey ? snapPointAngle45(a, raw) : raw;
        setMeasureLine({ a, b });
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    // Highlighter Brush tool (B)
    if (activeTool === 'brush') {
      e.preventDefault();
      const p0 = screenToWorld(e.clientX, e.clientY);
      const pts = [p0];
      setBrushPreviewPts(pts);
      const mv = (ev: PointerEvent) => {
        pts.push(screenToWorld(ev.clientX, ev.clientY));
        setBrushPreviewPts([...pts]);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        setBrushPreviewPts([]);
        if (pts.length > 1) {
          const simple = simplifyPolyline(pts, 2);
          const xs = simple.map((p) => p.x);
          const ys = simple.map((p) => p.y);
          const x = Math.round(Math.min(...xs));
          const y = Math.round(Math.min(...ys));
          const w = Math.max(12, Math.round(Math.max(...xs) - x));
          const h = Math.max(12, Math.round(Math.max(...ys) - y));
          onAddObject(
            makeBaseObject({
              type: 'path',
              name: 'Pincelada',
              x,
              y,
              w,
              h,
              opacity: brushOpacity,
              points: simple,
              fill: { enabled: false, color: brushColor, opacity: 100, type: 'solid' },
              stroke: {
                enabled: true,
                color: brushColor,
                width: brushSize,
                style: 'solid',
                cap: 'round',
                join: 'round',
              },
            })
          );
        }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    // Freehand Pencil tool
    if (activeTool === 'pencil') {
      e.preventDefault();
      const p0 = screenToWorld(e.clientX, e.clientY);
      const pts = [p0];
      setPencilPts(pts);
      const mv = (ev: PointerEvent) => {
        pts.push(screenToWorld(ev.clientX, ev.clientY));
        setPencilPts([...pts]);
      };
      const up = () => {
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
        setPencilPts([]);
        if (pts.length > 2) {
          const simple = simplifyPolyline(pts, 2.5);
          const xs = simple.map((p) => p.x);
          const ys = simple.map((p) => p.y);
          const x = Math.round(Math.min(...xs));
          const y = Math.round(Math.min(...ys));
          const w = Math.max(12, Math.round(Math.max(...xs) - x));
          const h = Math.max(12, Math.round(Math.max(...ys) - y));
          onAddObject(
            makeBaseObject({
              type: 'path',
              name: 'Traço livre',
              x,
              y,
              w,
              h,
              points: simple,
              fill: { enabled: false, color: '#0D99FF', opacity: 100, type: 'solid' },
              stroke: { enabled: true, color: '#0D99FF', width: 3, style: 'solid' },
            })
          );
          onSetTool('select');
        }
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    // Select tool -> Marquee selection
    if (activeTool === 'select' || activeTool === 'scale') {
      onSelectObjects([]);
      const startW = screenToWorld(e.clientX, e.clientY);
      const startClient = { x: e.clientX, y: e.clientY };

      const mv = (ev: PointerEvent) => {
        const curW = screenToWorld(ev.clientX, ev.clientY);
        setMarquee({
          x: Math.min(startClient.x, ev.clientX),
          y: Math.min(startClient.y, ev.clientY),
          w: Math.abs(ev.clientX - startClient.x),
          h: Math.abs(ev.clientY - startClient.y),
        });
        const minX = Math.min(startW.x, curW.x);
        const maxX = Math.max(startW.x, curW.x);
        const minY = Math.min(startW.y, curW.y);
        const maxY = Math.max(startW.y, curW.y);
        const hits = objects
          .filter((o) => o.visible && !o.locked && o.x < maxX && o.x + o.w > minX && o.y < maxY && o.y + o.h > minY)
          .map((o) => o.id);
        onSelectObjects(hits);
      };
      const up = () => {
        setMarquee(null);
        window.removeEventListener('pointermove', mv);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
      return;
    }

    // Text Tool -> Click creates Auto-Width, Drag creates Fixed-Size and enters inline edit!
    if (activeTool === 'text') {
      e.preventDefault();
      const start = screenToWorld(e.clientX, e.clientY);
      const onUp = (ev: PointerEvent) => {
        const end = screenToWorld(ev.clientX, ev.clientY);
        const dragged = Math.abs(end.x - start.x) > 12;
        const newText = makeBaseObject({
          id: uid('txt'),
          type: 'text',
          name: 'Texto',
          x: Math.round(dragged ? Math.min(start.x, end.x) : start.x),
          y: Math.round(dragged ? Math.min(start.y, end.y) : start.y - 12),
          w: dragged ? Math.max(60, Math.round(Math.abs(end.x - start.x))) : 160,
          h: dragged ? Math.max(28, Math.round(Math.abs(end.y - start.y))) : 28,
          text: '',
          fontSize: 18,
          fontWeight: '400',
          fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
          ts: {
            font: defaultFont,
            size: 18,
            weight: 400,
            lh: 135,
            ls: 0,
            align: 'left',
            va: 'flex-start',
            auto: dragged ? 'fixed' : 'w',
          },
        });
        onAddObject(newText, true);
        onSetTool('select');
      };
      window.addEventListener('pointerup', onUp, { once: true });
      return;
    }

    // Drawing Shapes / Frame / Section / Slice / Line / Arrow / Comment
    const start = screenToWorld(e.clientX, e.clientY);
    const type = activeTool === 'note' ? 'rect' : (activeTool as CanvasObject['type']);
    const isLine = type === 'line' || type === 'arrow';
    const newObj = makeBaseObject({
      type,
      name:
        type === 'frame'
          ? 'Frame'
          : type === 'section'
            ? 'Seção'
            : type === 'slice'
              ? 'Slice'
              : type === 'comment'
                ? 'Comentário'
                : type === 'rect'
                  ? 'Retângulo'
                  : type === 'ellipse'
                    ? 'Elipse'
                    : type === 'polygon'
                      ? 'Polígono'
                      : type === 'star'
                        ? 'Estrela'
                        : type === 'line'
                          ? 'Linha'
                          : 'Seta',
      x: Math.round(start.x),
      y: Math.round(start.y),
      w: type === 'comment' ? 140 : 120,
      h: type === 'comment' ? 38 : isLine ? 2 : 100,
      radius: type === 'ellipse' ? 999 : type === 'frame' ? 12 : 0,
      sides: type === 'star' ? 5 : type === 'polygon' ? 3 : undefined,
      innerRatio: type === 'star' ? 38 : undefined,
      text: type === 'comment' ? 'Comentário' : undefined,
      clipContent: type === 'frame',
      fill: {
        enabled: !isLine && type !== 'slice',
        color:
          type === 'frame'
            ? '#24242B'
            : type === 'section'
              ? '#27272A'
              : type === 'comment'
                ? '#0D99FF'
                : '#0D99FF',
        opacity: 100,
        type: 'solid',
      },
      stroke: {
        enabled: isLine || type === 'section',
        color: type === 'section' ? '#52525B' : '#FFFFFF',
        width: isLine ? 2 : 1,
        style: 'solid',
      },
    });
    onAddObject(newObj, false);

    const mv = (ev: PointerEvent) => {
      const cur = screenToWorld(ev.clientX, ev.clientY);
      let w = Math.abs(cur.x - start.x);
      let h = Math.abs(cur.y - start.y);
      if (ev.shiftKey && !isLine) {
        const s = Math.max(w, h);
        w = s;
        h = s;
      }
      onUpdateObjects(
        [newObj.id],
        (o) => {
          o.x = Math.round(ev.altKey ? start.x - w : Math.min(start.x, cur.x));
          o.y = Math.round(ev.altKey ? start.y - h : Math.min(start.y, cur.y));
          o.w = Math.max(16, Math.round(ev.altKey ? w * 2 : w));
          o.h = Math.max(isLine ? 2 : 16, Math.round(ev.altKey ? h * 2 : h));
        },
        false
      );
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
      const cur = screenToWorld(ev.clientX, ev.clientY);
      const nx = Math.round(ev.altKey ? start.x - Math.abs(cur.x - start.x) : Math.min(start.x, cur.x));
      const ny = Math.round(ev.altKey ? start.y - Math.abs(cur.y - start.y) : Math.min(start.y, cur.y));
      const nw = Math.max(16, Math.round(ev.altKey ? Math.abs(cur.x - start.x) * 2 : Math.abs(cur.x - start.x)));
      const nh = Math.max(isLine ? 2 : 16, Math.round(ev.altKey ? Math.abs(cur.y - start.y) * 2 : Math.abs(cur.y - start.y)));
      const target = findDropTargetFrame(nx + nw / 2, ny + nh / 2, objects, new Set([newObj.id]));
      if (target) {
        onUpdateObjects([newObj.id], (o) => { o.parentId = target.id; }, false);
      }
      onSetTool('select');
      onCommitHistory();
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  // Alt-hover smart distance indicator, live pen cursor & eraser hover highlight
  const handleViewportPointerMove = (e: React.PointerEvent) => {
    if (activeTool === 'eraser') {
      const target = (e.target as HTMLElement)?.closest('[data-obj-id]') as HTMLElement | null;
      const hoverId = target?.dataset.objId || null;
      if (hoverId !== eraserHoverId) setEraserHoverId(hoverId);
    } else if (eraserHoverId) {
      setEraserHoverId(null);
    }
    if (activeTool === 'pen' || vectorEdit) {
      const raw = screenToWorld(e.clientX, e.clientY);
      const last = vectorEdit && !vectorEdit.closed && vectorEdit.nodes.length > 0
        ? vectorEdit.nodes[vectorEdit.nodes.length - 1]
        : null;
      setPenCursor(e.shiftKey && last ? snapPointAngle45(last, raw) : raw);
    } else if (penCursor) {
      setPenCursor(null);
    }
    if (!showSmartDistances || !e.altKey || !primaryObj) {
      if (distanceTip) setDistanceTip(null);
      return;
    }
    const target = (e.target as HTMLElement)?.closest('[data-obj-id]') as HTMLElement | null;
    const otherId = target?.dataset.objId;
    const other = otherId && otherId !== primaryObj.id ? objects.find((o) => o.id === otherId) : null;
    if (!other) {
      if (distanceTip) setDistanceTip(null);
      return;
    }
    const gapX = Math.round(Math.max(other.x - primaryObj.x - primaryObj.w, primaryObj.x - other.x - other.w, 0));
    const gapY = Math.round(Math.max(other.y - primaryObj.y - primaryObj.h, primaryObj.y - other.y - other.h, 0));
    setDistanceTip({
      x: e.clientX + 14,
      y: e.clientY + 14,
      text: `↔ ${gapX} px · ↕ ${gapY} px`,
    });
  };

  const innerViewport = useMemo(
    () => computeWorldViewport(viewportSize.w, viewportSize.h, panX, panY, zoom, 80),
    [viewportSize.w, viewportSize.h, panX, panY, zoom]
  );
  const outerViewport = useMemo(
    () => computeWorldViewport(viewportSize.w, viewportSize.h, panX, panY, zoom, 420),
    [viewportSize.w, viewportSize.h, panX, panY, zoom]
  );

  const qualityTiers = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getRenderQualityTier>>();
    const selSet = new Set(selectedIds);
    for (const o of objects) {
      if (!o.visible) continue;
      const inOuter = isObjectInViewport(o, outerViewport);
      const inInner = inOuter && isObjectInViewport(o, innerViewport);
      map.set(
        o.id,
        getRenderQualityTier({
          inInnerViewport: inInner,
          inOuterViewport: inOuter,
          isHeld: false,
          isPanning: false,
          isSelected: selSet.has(o.id),
          zoom,
          viewportCulling,
          dragQuality: effectiveDragQuality,
        })
      );
    }
    return map;
  }, [objects, selectedIds, innerViewport, outerViewport, zoom, viewportCulling, effectiveDragQuality]);

  const globalSvgFilters = useMemo(() => {
    const arr: string[] = [];
    objects.forEach((o) => {
      if (!o.visible) return;
      const tier = qualityTiers.get(o.id) || 'full';
      // Skip expensive SVG filter compilation for off-screen / reduced objects
      if (tier !== 'full') return;
      const v = buildObjectVisuals(o, isDragging, effectiveDragQuality === 'full', false);
      arr.push(...v.svgFilters);
    });
    return arr.join('');
  }, [objects, qualityTiers, isDragging, effectiveDragQuality]);

  const rulerTicksH = useMemo(() => {
    if (!showRulers) return [];
    const step = zoom < 0.4 ? 200 : zoom < 0.8 ? 100 : zoom > 2 ? 25 : 50;
    const start = Math.floor(-panX / zoom / step) * step;
    const count = 42;
    return Array.from({ length: count }, (_, i) => start + i * step);
  }, [showRulers, zoom, panX]);

  const rulerTicksV = useMemo(() => {
    if (!showRulers) return [];
    const step = zoom < 0.4 ? 200 : zoom < 0.8 ? 100 : zoom > 2 ? 25 : 50;
    const start = Math.floor(-panY / zoom / step) * step;
    const count = 30;
    return Array.from({ length: count }, (_, i) => start + i * step);
  }, [showRulers, zoom, panY]);

  const gridClass =
    gridStyle === 'dots' ? 'canvas-grid-dots' : gridStyle === 'lines' ? 'canvas-grid-lines' : '';

  const cursorClass =
    activeTool === 'hand' || spaceDownRef.current
      ? 'cursor-grab'
      : activeTool === 'text'
        ? 'cursor-text'
        : activeTool === 'zoom'
          ? 'cursor-zoom-in'
          : activeTool === 'select' || activeTool === 'scale'
            ? 'cursor-default'
            : 'cursor-crosshair';

  return (
    <div
      ref={viewportRef}
      data-testid="canvas-viewport"
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files?.length) {
          const pt = screenToWorld(e.clientX, e.clientY);
          onDropImageFiles(e.dataTransfer.files, pt.x, pt.y);
        }
      }}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')) return;
        e.preventDefault();
        const target = (e.target as HTMLElement).closest('[data-obj-id]') as HTMLElement | null;
        onOpenContextMenu(e.clientX, e.clientY, target?.dataset.objId || null);
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest('[data-obj-id], input, textarea, [contenteditable="true"]')) return;
        if (doubleClickCanvas === 'none') return;
        if (doubleClickCanvas === 'fit' && onMiddleDoubleClick) {
          onMiddleDoubleClick();
          return;
        }
        if (doubleClickCanvas === 'text' && onDoubleClickCanvas) {
          const pt = screenToWorld(e.clientX, e.clientY);
          onDoubleClickCanvas(Math.round(pt.x), Math.round(pt.y));
        }
      }}
      className={`flex-1 relative overflow-hidden ${gridClass} ${cursorClass} no-select`}
      style={{ backgroundColor: 'var(--canvas-bg)' }}
    >
      {/* Hidden SVG filter defs */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs dangerouslySetInnerHTML={{ __html: globalSvgFilters }} />
      </svg>

      {/* Flush Figma-exact viewport rulers at top: 0 / left: 0 */}
      {showRulers && (
        <>
          <div
            className="canvas-ruler-h absolute top-0 left-5 right-0 h-5 z-30 border-b border-[var(--border)] overflow-hidden pointer-events-none"
            style={{ backgroundColor: 'var(--ruler-bg)' }}
          >
            {rulerTicksH.map((t) => {
              const sx = t * zoom + panX - 20;
              return (
                <div
                  key={t}
                  className="absolute top-0 bottom-0 flex flex-col justify-end"
                  style={{ left: `${sx}px` }}
                >
                  <span className="text-[9px] font-mono-num pl-1 pb-0.5" style={{ color: 'var(--ruler-text)' }}>
                    {t}
                  </span>
                  <div className="w-px h-1.5" style={{ backgroundColor: 'var(--ruler-tick)' }} />
                </div>
              );
            })}
          </div>
          <div
            className="canvas-ruler-v absolute top-5 left-0 bottom-0 w-5 z-30 border-r border-[var(--border)] overflow-hidden pointer-events-none"
            style={{ backgroundColor: 'var(--ruler-bg)' }}
          >
            {rulerTicksV.map((t) => {
              const sy = t * zoom + panY - 20;
              return (
                <div
                  key={t}
                  className="absolute left-0 right-0 flex items-start justify-end"
                  style={{ top: `${sy}px` }}
                >
                  <span
                    className="text-[9px] font-mono-num pr-0.5"
                    style={{ color: 'var(--ruler-text)', writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
                  >
                    {t}
                  </span>
                </div>
              );
            })}
          </div>
          <div
            className="canvas-ruler-corner absolute top-0 left-0 w-5 h-5 z-30 border-r border-b border-[var(--border)] pointer-events-none"
            style={{ backgroundColor: 'var(--ruler-bg)' }}
          />
        </>
      )}

      {/* World Container */}
      <div
        ref={worldRef}
        className="absolute inset-0 origin-top-left"
        style={{ transform: `translate3d(${panX}px, ${panY}px, 0) scale(${zoom})` }}
      >
        {/* Canvas Objects in Figma paint order — with Viewport Culling & NO clip-path wrapper divs so backdrop-filter liquid glass always refracts siblings cleanly! */}
        {paintOrder(objects).map((obj) => {
          if (!obj.visible) return null;
          const tier = qualityTiers.get(obj.id) || 'full';
          if (tier === 'culled') {
            return (
              <div
                key={obj.id}
                data-obj-id={obj.id}
                data-lod="culled"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: `${obj.x}px`,
                  top: `${obj.y}px`,
                  width: `${obj.w}px`,
                  height: `${obj.h}px`,
                  visibility: 'hidden',
                  pointerEvents: 'none',
                  contain: 'strict',
                  contentVisibility: 'auto',
                }}
              />
            );
          }
          const clip = buildObjectClip(obj);
          const hasOwnClipPath = Boolean(clip) || (obj.type === 'vector' && Boolean(obj.closed && obj.nodes?.length));
          const clipAncestors = getClippingAncestors(obj, objects);
          const useWrapperClip = needsFrameClipWrapper(obj, objects, hasOwnClipPath);
          const localInsetClip = useWrapperClip ? undefined : frameLocalInsetClip(obj, objects);

          /**
           * Wraps a rendered child inside exact frame-aligned `overflow: hidden` rounded clip container(s)
           * so ALL shapes, polygons, stars, rotated children, images, and text stay strictly clipped to
           * every clipping ancestor frame — while keeping selection handles OUTSIDE (exact Figma behavior)
           * and leaving unrotated Liquid Glass cards unwrapped for live backdrop-filter refraction!
           */
          const wrapClip = (node: React.ReactElement<{ style?: React.CSSProperties }>): React.ReactElement => {
            if (!useWrapperClip || !clipAncestors.length) return node;
            const innermost = clipAncestors[clipAncestors.length - 1];
            const innerRot = innermost.rotation || 0;
            const childStyle = node.props.style || {};

            // Position child inside innermost clipping frame
            let innerLeft = obj.x - innermost.x;
            let innerTop = obj.y - innermost.y;
            if (innerRot !== 0) {
              innerLeft = obj.x - (innermost.x + innermost.w / 2);
              innerTop = obj.y - (innermost.y + innermost.h / 2);
            }
            const positionedChild = React.cloneElement(node, {
              key: undefined,
              style: {
                ...childStyle,
                left: `${innerLeft}px`,
                top: `${innerTop}px`,
                pointerEvents: 'auto',
              },
            });

            let wrapped: React.ReactElement = positionedChild;
            for (let idx = clipAncestors.length - 1; idx >= 0; idx--) {
              const anc = clipAncestors[idx];
              const outer = idx > 0 ? clipAncestors[idx - 1] : null;
              const isOutermost = idx === 0;
              const ancRot = anc.rotation || 0;
              const outerRot = outer ? outer.rotation || 0 : 0;

              let wx = outer ? anc.x - outer.x : anc.x;
              let wy = outer ? anc.y - outer.y : anc.y;
              if (outer && outerRot !== 0) {
                wx = anc.x - (outer.x + outer.w / 2);
                wy = anc.y - (outer.y + outer.h / 2);
              }

              const innerContent =
                ancRot !== 0 ? (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${anc.w / 2}px`,
                      top: `${anc.h / 2}px`,
                      width: 0,
                      height: 0,
                      transform: `rotate(${-ancRot}deg)`,
                      pointerEvents: 'none',
                    }}
                  >
                    {wrapped}
                  </div>
                ) : (
                  wrapped
                );

              wrapped = (
                <div
                  key={isOutermost ? obj.id : `${obj.id}-clip-${anc.id}`}
                  data-frame-clip-wrap={anc.id}
                  data-clip-owner={isOutermost ? anc.id : undefined}
                  data-clip-for={isOutermost ? obj.id : undefined}
                  style={{
                    position: 'absolute',
                    left: `${wx}px`,
                    top: `${wy}px`,
                    width: `${anc.w}px`,
                    height: `${anc.h}px`,
                    borderRadius: getFrameBorderRadiusCSS(anc),
                    transform: ancRot !== 0 ? `rotate(${ancRot}deg)` : undefined,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                >
                  {innerContent}
                </div>
              );
            }
            return wrapped;
          };

          const v = buildObjectVisuals(
            obj,
            isDragging,
            effectiveDragQuality === 'full',
            tier === 'reduced'
          );
          const isEditingThis = editingTextId === obj.id;
          const borderRadius = obj.corners
            ? obj.corners.map((c) => `${c}px`).join(' ')
            : obj.type === 'ellipse'
              ? '9999px'
              : `${obj.radius || 0}px`;
          const skewX = (obj.skewX || 0) + (obj.adj?.skew || 0);
          const skewY = obj.skewY || 0;
          const has3D = Boolean(obj.rotateX || obj.rotateY);
          const persp = has3D ? `perspective(${obj.perspective || 900}px) ` : '';
          const rot3d = `${obj.rotateX ? ` rotateX(${obj.rotateX}deg)` : ''}${obj.rotateY ? ` rotateY(${obj.rotateY}deg)` : ''}`;
          const transform = `${persp}rotate(${obj.rotation || 0}deg)${rot3d}${obj.flipX || obj.flipY ? ` scale(${obj.flipX ? -1 : 1}, ${obj.flipY ? -1 : 1})` : ''}${skewX ? ` skewX(${skewX}deg)` : ''}${skewY ? ` skewY(${skewY}deg)` : ''}`;

          const commonStyle: React.CSSProperties = {
            position: 'absolute',
            left: `${obj.x}px`,
            top: `${obj.y}px`,
            width: `${obj.w}px`,
            height: `${obj.h}px`,
            opacity: obj.isMask ? 0.15 : clamp((obj.opacity ?? 100) / 100, 0, 1),
            mixBlendMode: obj.blendMode || 'normal',
            transform,
            borderRadius,
            filter: v.filters.length ? v.filters.join(' ') : undefined,
            clipPath: localInsetClip,
            outline: obj.outline?.enabled
              ? `${obj.outline.width}px ${obj.outline.style} ${obj.outline.color}`
              : undefined,
            outlineOffset: obj.outline?.enabled ? `${obj.outline.offset}px` : undefined,
            cursor: obj.cssCursor || undefined,
            visibility: isEditingThis ? 'hidden' : 'visible',
          };

          if (obj.type === 'text') {
            const t = obj.ts || {};
            if (t.font) loadGoogleFont(t.font);
            const hasRich = obj.html && obj.htmlText === obj.text;
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                onDoubleClick={(e) => {
                  if (!obj.locked) {
                    e.stopPropagation();
                    onSetEditingTextId(obj.id);
                  }
                }}
                className="rich-text-content"
                style={{
                  ...commonStyle,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: t.va || 'flex-start',
                  color: hexToRgba(obj.fill?.color || '#FFFFFF', (obj.fill?.opacity ?? 100) / 100),
                  fontFamily: t.font || defaultFont,
                  fontSize: `${t.size || obj.fontSize || 16}px`,
                  fontWeight: t.weight || obj.fontWeight || 400,
                  fontStyle: t.italic ? 'italic' : 'normal',
                  lineHeight: (t.lh || 135) / 100,
                  letterSpacing: `${t.ls || 0}px`,
                  textIndent: t.paragraphIndent ? `${t.paragraphIndent}px` : undefined,
                  fontVariantNumeric: t.tabularNums ? 'tabular-nums' : undefined,
                  fontVariantCaps: t.smallCaps ? 'small-caps' : undefined,
                  fontVariantLigatures: t.ligatures === false ? 'none' : undefined,
                  textAlign: t.align || 'left',
                  textDecoration: t.deco || 'none',
                  textTransform: t.tc || 'none',
                  whiteSpace: t.auto === 'w' ? 'pre' : 'pre-wrap',
                  wordBreak: 'break-word',
                  overflow: t.auto === 'fixed' ? 'hidden' : 'visible',
                  WebkitTextStroke: t.strokeWidth ? `${t.strokeWidth}px ${t.strokeColor || '#000000'}` : undefined,
                  textShadow: (() => {
                    const shadows: string[] = [];
                    if (t.textShadow) {
                      const ts = t.textShadow;
                      shadows.push(
                        `${ts.x}px ${ts.y}px ${ts.blur}px ${hexToRgba(ts.color || '#000000', clamp((ts.opacity ?? 50) / 100, 0, 1))}`
                      );
                    }
                    if (obj.effects?.length) {
                      obj.effects
                        .filter((fx) => fx.enabled)
                        .forEach((fx) => {
                          if (fx.type === 'drop-shadow') {
                            shadows.push(`${fx.x ?? 0}px ${fx.y ?? 2}px ${fx.blur ?? 8}px ${hexToRgba(fx.color || '#000', (fx.opacity ?? 40) / 100)}`);
                          } else if (fx.type === 'glow') {
                            const col = hexToRgba(fx.color || '#0D99FF', (fx.opacity ?? 80) / 100);
                            shadows.push(`0 0 ${fx.blur ?? 20}px ${col}`, `0 0 ${Math.round((fx.blur ?? 20) * 0.45)}px ${col}`);
                          } else if (fx.type === 'long-shadow') {
                            shadows.push(buildLongShadowCSS(fx.angle ?? 135, fx.length ?? 14, fx.color || '#000000', fx.opacity ?? 32));
                          } else if (fx.type === 'glitch') {
                            const ox = fx.offsetX ?? 4;
                            const oy = fx.offsetY ?? 1;
                            const op = clamp((fx.opacity ?? 85) / 100, 0, 1);
                            shadows.push(`${-ox}px ${-oy}px 0 rgba(0,255,255,${op.toFixed(2)})`, `${ox}px ${oy}px 0 rgba(255,0,85,${op.toFixed(2)})`);
                          }
                        });
                    }
                    return shadows.length ? shadows.join(', ') : undefined;
                  })(),
                }}
              >
                {hasRich ? (
                  <div dangerouslySetInnerHTML={{ __html: sanitizeRichTextHtml(obj.html || '') }} />
                ) : (
                  <div>{obj.text || ''}</div>
                )}
              </div>
            );
          }

          if (obj.type === 'line' || obj.type === 'arrow') {
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                style={commonStyle}
              >
                <svg
                  width="100%"
                  height="100%"
                  viewBox={`0 0 ${Math.max(1, obj.w)} ${Math.max(1, obj.h)}`}
                  preserveAspectRatio="none"
                  className="overflow-visible pointer-events-none"
                >
                  <line
                    x1="0"
                    y1={obj.h}
                    x2={obj.w}
                    y2="0"
                    stroke={obj.stroke?.color || '#FFFFFF'}
                    strokeWidth={obj.stroke?.width || 2}
                    strokeLinecap={obj.stroke?.cap || 'round'}
                    strokeDasharray={obj.stroke?.style === 'dashed' ? '8 6' : obj.stroke?.style === 'dotted' ? '2 5' : undefined}
                  />
                  {obj.type === 'arrow' && (
                    <circle cx={obj.w} cy="0" r={Math.max(4, (obj.stroke?.width || 2) * 1.6)} fill={obj.stroke?.color || '#FFFFFF'} />
                  )}
                </svg>
              </div>
            );
          }

          if (obj.type === 'path' && obj.points?.length) {
            const d = obj.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x - obj.x} ${p.y - obj.y}`).join(' ');
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                style={commonStyle}
              >
                <svg width="100%" height="100%" className="overflow-visible pointer-events-none">
                  <path
                    d={d}
                    fill="none"
                    stroke={obj.stroke?.color || '#0D99FF'}
                    strokeWidth={obj.stroke?.width || 3}
                    strokeLinecap={obj.stroke?.cap || 'round'}
                    strokeLinejoin={obj.stroke?.join || 'round'}
                    strokeDasharray={obj.stroke?.style === 'dashed' ? '8 6' : obj.stroke?.style === 'dotted' ? '2 5' : undefined}
                  />
                </svg>
              </div>
            );
          }

          if (obj.type === 'vector' && obj.nodes?.length) {
            const d = buildVectorSvgPath(obj.nodes, !!obj.closed, ([px, py]) => [px * obj.w, py * obj.h]);
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                style={{
                  ...commonStyle,
                  background: obj.closed && obj.fill?.enabled ? buildFillBackground(obj.fill) : 'transparent',
                  clipPath: obj.closed ? `path("${d}")` : undefined,
                }}
              >
                {obj.stroke?.enabled && (
                  <svg width={obj.w} height={obj.h} className="overflow-visible pointer-events-none absolute inset-0">
                    <path
                      d={d}
                      fill="none"
                      stroke={obj.stroke.color || '#FFFFFF'}
                      strokeWidth={obj.stroke.width || 2}
                      strokeLinecap={obj.stroke.cap || 'round'}
                      strokeLinejoin={obj.stroke.join || 'round'}
                      strokeDasharray={obj.stroke.style === 'dashed' ? '8 6' : obj.stroke.style === 'dotted' ? '2 5' : undefined}
                    />
                  </svg>
                )}
              </div>
            );
          }

          if (obj.type === 'comment') {
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                style={{
                  ...commonStyle,
                  background: '#0D99FF',
                  borderRadius: '16px 16px 16px 2px',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '0 12px',
                  boxShadow: '0 8px 24px rgba(13,153,255,0.35)',
                }}
              >
                {obj.text || 'Comentário'}
              </div>
            );
          }

          if (obj.type === 'slice') {
            return wrapClip(
              <div
                key={obj.id}
                data-obj-id={obj.id}
                onPointerDown={(e) => handleObjectPointerDown(e, obj)}
                style={{
                  ...commonStyle,
                  border: '1.5px dashed #F24E1E',
                  background: 'rgba(242,78,30,0.06)',
                }}
              >
                <span className="text-[10px] font-mono-num text-[#F24E1E] px-1.5 py-0.5 block">
                  {obj.name}
                </span>
              </div>
            );
          }

          const crop = obj.crop || { x: 0, y: 0, w: 1, h: 1 };
          return wrapClip(
            <div
              key={obj.id}
              data-obj-id={obj.id}
              onPointerDown={(e) => handleObjectPointerDown(e, obj)}
              style={{
                ...commonStyle,
                overflow: 'hidden',
                background: obj.src ? 'transparent' : buildFillBackground(obj.fill),
                border:
                  v.borderOverride ||
                  (obj.stroke?.enabled && obj.stroke.width > 0
                    ? `${obj.stroke.width}px ${obj.stroke.style || 'solid'} ${obj.stroke.color}`
                    : undefined),
                boxShadow: v.shadows.length ? v.shadows.join(', ') : undefined,
                backdropFilter: v.backdrops.length ? v.backdrops.join(' ') : undefined,
                WebkitBackdropFilter: v.backdrops.length ? v.backdrops.join(' ') : undefined,
                clipPath: clip ? `polygon(${clip})` : localInsetClip,
                maskImage: obj.shape || undefined,
                WebkitMaskImage: obj.shape || undefined,
                maskSize: obj.shape ? '100% 100%' : undefined,
                WebkitMaskSize: obj.shape ? '100% 100%' : undefined,
              }}
            >
              {obj.src && (
                <img
                  src={obj.src}
                  alt={obj.name}
                  draggable={false}
                  decoding="async"
                  loading="lazy"
                  style={{
                    position: 'absolute',
                    maxWidth: 'none',
                    width: `${100 / crop.w}%`,
                    height: `${100 / crop.h}%`,
                    left: `${(-crop.x / crop.w) * 100}%`,
                    top: `${(-crop.y / crop.h) * 100}%`,
                    objectFit: obj.fit || 'cover',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {v.overlays.map((ov, idx) => (
                <div
                  key={idx}
                  className={`fx-overlay absolute inset-0 pointer-events-none ${ov.className || ''}`}
                  style={{ ...ov.style, borderRadius: 'inherit' }}
                />
              ))}

              {/* Frame Layout Grid */}
              {obj.type === 'frame' && obj.layoutGrid?.enabled && (
                <div
                  className="absolute inset-y-0 pointer-events-none"
                  style={{
                    left: `${obj.layoutGrid.margin}px`,
                    right: `${obj.layoutGrid.margin}px`,
                    display: 'grid',
                    gridTemplateColumns: `repeat(${obj.layoutGrid.count}, 1fr)`,
                    gap: `${obj.layoutGrid.gap}px`,
                  }}
                >
                  {Array.from({ length: obj.layoutGrid.count }).map((_, i) => (
                    <div
                      key={i}
                      style={{
                        backgroundColor: hexToRgba(obj.layoutGrid!.color, obj.layoutGrid!.opacity / 100),
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Inline Figma-Style Text Editor */}
        {editingObj && (
          <div
            style={{
              position: 'absolute',
              left: `${editingObj.x}px`,
              top: `${editingObj.y}px`,
              width: editingObj.ts?.auto === 'w' ? 'auto' : `${editingObj.w}px`,
              minWidth: '24px',
              minHeight: `${editingObj.h}px`,
              transform: `rotate(${editingObj.rotation || 0}deg)`,
              outline: `${1.5 / zoom}px solid var(--accent)`,
              zIndex: 90,
            }}
          >
            <div
              ref={inlineTextRef}
              contentEditable
              suppressContentEditableWarning
              aria-label="Editor de texto inline"
              className="rich-text-content outline-none cursor-text"
              style={{
                minHeight: '1em',
                color: hexToRgba(editingObj.fill?.color || '#FFFFFF', (editingObj.fill?.opacity ?? 100) / 100),
                fontFamily: editingObj.ts?.font || defaultFont,
                fontSize: `${editingObj.ts?.size || editingObj.fontSize || 16}px`,
                fontWeight: editingObj.ts?.weight || editingObj.fontWeight || 400,
                fontStyle: editingObj.ts?.italic ? 'italic' : 'normal',
                lineHeight: (editingObj.ts?.lh || 135) / 100,
                letterSpacing: `${editingObj.ts?.ls || 0}px`,
                textAlign: editingObj.ts?.align || 'left',
                textDecoration: editingObj.ts?.deco || 'none',
                textTransform: editingObj.ts?.tc || 'none',
                whiteSpace: editingObj.ts?.auto === 'w' ? 'pre' : 'pre-wrap',
                wordBreak: 'break-word',
                userSelect: 'text',
              }}
              onInput={(e) => syncInlineText(e.currentTarget, editingObj)}
              onPaste={(e) => {
                e.preventDefault();
                const text = e.clipboardData.getData('text/plain');
                document.execCommand('insertText', false, text);
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                const mod = e.ctrlKey || e.metaKey;
                if (e.key === 'Escape' || (mod && e.key === 'Enter')) {
                  e.preventDefault();
                  finishTextEditing();
                } else if (mod && e.shiftKey && e.key.toLowerCase() === 'x') {
                  e.preventDefault();
                  execFormat('strikeThrough');
                } else if (mod && e.shiftKey && ['.', '>'].includes(e.key)) {
                  e.preventDefault();
                  adjustSelectionFontSize(1);
                } else if (mod && e.shiftKey && [',', '<'].includes(e.key)) {
                  e.preventDefault();
                  adjustSelectionFontSize(-1);
                }
              }}
            />
          </div>
        )}

        {/* Freehand Pencil Preview */}
        {pencilPts.length > 1 && (
          <svg className="absolute top-0 left-0 overflow-visible pointer-events-none" width="1" height="1">
            <path
              d={pencilPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={3 / zoom}
              strokeLinecap="round"
            />
          </svg>
        )}

        {/* Smart Guides */}
        {smartGuides.map((g, idx) =>
          g.orientation === 'v' ? (
            <div
              key={idx}
              className="absolute pointer-events-none z-50"
              style={{
                left: `${g.pos}px`,
                top: `${g.start}px`,
                width: `${1.25 / zoom}px`,
                height: `${g.end - g.start}px`,
                backgroundColor: 'var(--guide)',
              }}
            />
          ) : (
            <div
              key={idx}
              className="absolute pointer-events-none z-50"
              style={{
                top: `${g.pos}px`,
                left: `${g.start}px`,
                height: `${1.25 / zoom}px`,
                width: `${g.end - g.start}px`,
                backgroundColor: 'var(--guide)',
              }}
            />
          )
        )}

        {/* Figma-Exact Equal-Size Match Brackets while Resizing */}
        {resizeBrackets.map((b, idx) =>
          b.orientation === 'h' ? (
            <div
              key={`rb-h-${idx}`}
              className="absolute pointer-events-none z-[72]"
              style={{
                left: `${b.start}px`,
                top: `${b.anchor}px`,
                width: `${Math.max(1, b.end - b.start)}px`,
                height: `${1.5 / zoom}px`,
                backgroundColor: 'var(--guide)',
              }}
            >
              <div
                className="absolute left-0 -translate-y-1/2"
                style={{ width: `${1.5 / zoom}px`, height: `${8 / zoom}px`, backgroundColor: 'var(--guide)' }}
              />
              <div
                className="absolute right-0 -translate-y-1/2"
                style={{ width: `${1.5 / zoom}px`, height: `${8 / zoom}px`, backgroundColor: 'var(--guide)' }}
              />
              <div
                className="absolute left-1/2 -translate-x-1/2 top-1.5 text-white font-mono-num px-1.5 py-0.5 rounded shadow whitespace-nowrap"
                style={{
                  fontSize: `${10 / zoom}px`,
                  backgroundColor: 'var(--guide)',
                  fontWeight: b.isSource ? 700 : 600,
                }}
              >
                {b.isSource ? `= ${b.value}` : `${b.value}`}
              </div>
            </div>
          ) : (
            <div
              key={`rb-v-${idx}`}
              className="absolute pointer-events-none z-[72]"
              style={{
                top: `${b.start}px`,
                left: `${b.anchor}px`,
                height: `${Math.max(1, b.end - b.start)}px`,
                width: `${1.5 / zoom}px`,
                backgroundColor: 'var(--guide)',
              }}
            >
              <div
                className="absolute top-0 -translate-x-1/2"
                style={{ height: `${1.5 / zoom}px`, width: `${8 / zoom}px`, backgroundColor: 'var(--guide)' }}
              />
              <div
                className="absolute bottom-0 -translate-x-1/2"
                style={{ height: `${1.5 / zoom}px`, width: `${8 / zoom}px`, backgroundColor: 'var(--guide)' }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 left-1.5 text-white font-mono-num px-1.5 py-0.5 rounded shadow whitespace-nowrap"
                style={{
                  fontSize: `${10 / zoom}px`,
                  backgroundColor: 'var(--guide)',
                  fontWeight: b.isSource ? 700 : 600,
                }}
              >
                {b.isSource ? `= ${b.value}` : `${b.value}`}
              </div>
            </div>
          )
        )}

        {/* Equal-Gap Callouts while Resizing */}
        {gapCallouts.map((g, idx) =>
          g.orientation === 'h' ? (
            <div
              key={`gap-h-${idx}`}
              className="absolute pointer-events-none z-[71] flex items-center justify-center"
              style={{
                left: `${g.x}px`,
                top: `${g.y - 6 / zoom}px`,
                width: `${g.w}px`,
                height: `${12 / zoom}px`,
                backgroundColor: 'rgba(255,59,107,0.16)',
                borderLeft: `${1 / zoom}px solid var(--guide)`,
                borderRight: `${1 / zoom}px solid var(--guide)`,
              }}
            >
              <span
                className="text-white font-mono-num px-1 rounded shadow whitespace-nowrap"
                style={{ fontSize: `${9.5 / zoom}px`, backgroundColor: 'var(--guide)' }}
              >
                {g.value}
              </span>
            </div>
          ) : (
            <div
              key={`gap-v-${idx}`}
              className="absolute pointer-events-none z-[71] flex items-center justify-center"
              style={{
                left: `${g.x - 6 / zoom}px`,
                top: `${g.y}px`,
                width: `${12 / zoom}px`,
                height: `${g.h}px`,
                backgroundColor: 'rgba(255,59,107,0.16)',
                borderTop: `${1 / zoom}px solid var(--guide)`,
                borderBottom: `${1 / zoom}px solid var(--guide)`,
              }}
            >
              <span
                className="text-white font-mono-num px-1 rounded shadow whitespace-nowrap"
                style={{ fontSize: `${9.5 / zoom}px`, backgroundColor: 'var(--guide)' }}
              >
                {g.value}
              </span>
            </div>
          )
        )}

        {/* Brush Live Stroke Preview */}
        {brushPreviewPts.length > 1 && (
          <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[74]" width="1" height="1">
            <path
              d={brushPreviewPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
              fill="none"
              stroke={brushColor}
              strokeWidth={brushSize}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={brushOpacity / 100}
            />
          </svg>
        )}

        {/* Measure Ruler Line Overlay */}
        {measureLine && (() => {
          const metrics = computeMeasureMetrics(measureLine.a, measureLine.b);
          const midX = (measureLine.a.x + measureLine.b.x) / 2;
          const midY = (measureLine.a.y + measureLine.b.y) / 2;
          return (
            <>
              <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[78]" width="1" height="1">
                <line
                  x1={measureLine.a.x}
                  y1={measureLine.a.y}
                  x2={measureLine.b.x}
                  y2={measureLine.b.y}
                  stroke="var(--guide)"
                  strokeWidth={1.8 / zoom}
                  strokeDasharray={`${5 / zoom} ${3 / zoom}`}
                />
                <circle cx={measureLine.a.x} cy={measureLine.a.y} r={4 / zoom} fill="#FFFFFF" stroke="var(--guide)" strokeWidth={1.8 / zoom} />
                <circle cx={measureLine.b.x} cy={measureLine.b.y} r={4 / zoom} fill="var(--guide)" stroke="#FFFFFF" strokeWidth={1.4 / zoom} />
              </svg>
              <div
                className="absolute pointer-events-none z-[79] -translate-x-1/2 -translate-y-full text-white font-mono-num px-2 py-1 rounded-md shadow-lg whitespace-nowrap"
                style={{
                  left: `${midX}px`,
                  top: `${midY - 8 / zoom}px`,
                  backgroundColor: 'var(--guide)',
                  fontSize: `${10.5 / zoom}px`,
                }}
              >
                {metrics.dist} px · ΔX {metrics.dx} · ΔY {metrics.dy} · {metrics.angleDeg}°
              </div>
            </>
          );
        })()}

        {/* Eraser Red Hover Outline */}
        {activeTool === 'eraser' && eraserHoverId && (() => {
          const target = objects.find((o) => o.id === eraserHoverId && !o.locked);
          if (!target) return null;
          return (
            <div
              className="absolute pointer-events-none z-[76]"
              style={{
                left: `${target.x}px`,
                top: `${target.y}px`,
                width: `${target.w}px`,
                height: `${target.h}px`,
                transform: `rotate(${target.rotation || 0}deg)`,
                border: `${2 / zoom}px dashed #EF4444`,
                backgroundColor: 'rgba(239,68,68,0.12)',
              }}
            />
          );
        })()}

        {/* Selection Overlays & Interactive Handles */}
        {selectedObjects.map((obj) => {
          const isSingle = selectedObjects.length === 1;
          const glassFx = getGlassEffect(obj);
          const showCornerHandles = isSingle && !obj.locked && ['rect', 'frame'].includes(obj.type);
          const cornerInset = Math.max(12, Math.min(28, (obj.radius || 0) * 0.65 + 12));

          return (
            <div
              key={`sel-${obj.id}`}
              data-sel-overlay={obj.id}
              className="pointer-events-none"
              style={{
                position: 'absolute',
                left: `${obj.x}px`,
                top: `${obj.y}px`,
                width: `${obj.w}px`,
                height: `${obj.h}px`,
                transform: `rotate(${obj.rotation || 0}deg)`,
                border: `${1.5 / zoom}px solid var(--accent)`,
                zIndex: 60,
              }}
            >
              {/* Frame Name Label above frame */}
              {obj.type === 'frame' && (
                <div
                  className="absolute -top-5 left-0 text-[10px] font-medium whitespace-nowrap"
                  style={{ color: 'var(--accent)', transform: `scale(${1 / zoom})`, transformOrigin: 'bottom left' }}
                >
                  {obj.name}
                </div>
              )}

              {/* Dimension badge (turns magenta & flags = when matching sibling width/height!) */}
              {isSingle && (
                <div
                  className="absolute left-1/2 -translate-x-1/2 -bottom-6 text-white text-[10px] font-mono-num px-1.5 py-0.5 rounded whitespace-nowrap shadow"
                  style={{ backgroundColor: resizeMatchState ? 'var(--guide)' : 'var(--accent)' }}
                >
                  {resizeMatchState?.w ? `=${Math.round(obj.w)}` : Math.round(obj.w)} × {resizeMatchState?.h ? `=${Math.round(obj.h)}` : Math.round(obj.h)}
                </div>
              )}

              {isSingle && !obj.locked && (
                <>
                  {/* Rotate Stem & Handle */}
                  <div
                    className="absolute left-1/2 -translate-x-1/2 -top-4 w-px h-4"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                  <button
                    type="button"
                    aria-label="Girar camada"
                    onPointerDown={(e) => startRotate(e, obj)}
                    className="pointer-events-auto absolute left-1/2 -translate-x-1/2 -top-6 w-2.5 h-2.5 rounded-full bg-white cursor-grab"
                    style={{ border: '1.5px solid var(--accent)' }}
                  />

                  {/* 8 Resize Handles */}
                  {[
                    ['nw', '-4px', '-4px', 'nwse-resize'],
                    ['n', 'calc(50% - 4px)', '-4px', 'ns-resize'],
                    ['ne', 'calc(100% - 4px)', '-4px', 'nesw-resize'],
                    ['e', 'calc(100% - 4px)', 'calc(50% - 4px)', 'ew-resize'],
                    ['se', 'calc(100% - 4px)', 'calc(100% - 4px)', 'nwse-resize'],
                    ['s', 'calc(50% - 4px)', 'calc(100% - 4px)', 'ns-resize'],
                    ['sw', '-4px', 'calc(100% - 4px)', 'nesw-resize'],
                    ['w', '-4px', 'calc(50% - 4px)', 'ew-resize'],
                  ].map(([pos, left, top, cursor]) => (
                    <div
                      key={pos}
                      onPointerDown={(e) => startResize(e, obj, pos)}
                      className="pointer-events-auto absolute w-2 h-2 bg-white rounded-[1.5px]"
                      style={{ left, top, cursor, border: '1.5px solid var(--accent)' }}
                    />
                  ))}

                  {/* Figma Corner Radius Drag Handles */}
                  {showCornerHandles && obj.w > 64 && obj.h > 64 && (
                    <>
                      {[
                        [0, `${cornerInset}px`, `${cornerInset}px`],
                        [1, `calc(100% - ${cornerInset + 8}px)`, `${cornerInset}px`],
                        [2, `calc(100% - ${cornerInset + 8}px)`, `calc(100% - ${cornerInset + 8}px)`],
                        [3, `${cornerInset}px`, `calc(100% - ${cornerInset + 8}px)`],
                      ].map(([idx, left, top]) => (
                        <div
                          key={`cr-${idx}`}
                          title="Arraste para arredondar cantos (Alt: canto único)"
                          onPointerDown={(e) => startCornerDrag(e, obj, Number(idx))}
                          className="pointer-events-auto absolute w-2.5 h-2.5 rounded-full bg-white cursor-pointer opacity-75 hover:opacity-100"
                          style={{ left, top, border: '1.5px solid var(--accent)' }}
                        />
                      ))}
                    </>
                  )}

                  {/* Draggable Liquid Glass Sun Light Handle */}
                  {glassFx && (
                    <button
                      type="button"
                      aria-label="Arrastar direção da luz do vidro"
                      title="Arraste para girar a luz do vidro líquido"
                      onPointerDown={(e) => startSunDrag(e, obj)}
                      className="pointer-events-auto absolute w-7 h-7 -ml-3.5 -mt-3.5 rounded-full bg-amber-300 text-neutral-900 flex items-center justify-center shadow-lg cursor-grab"
                      style={{
                        left: `${50 + Math.sin(((glassFx.lightAngle ?? -45) * Math.PI) / 180) * (30 + ((glassFx.lightDist ?? 70) / 100) * 50)}%`,
                        top: `${50 - Math.cos(((glassFx.lightAngle ?? -45) * Math.PI) / 180) * (30 + ((glassFx.lightDist ?? 70) / 100) * 50)}%`,
                      }}
                    >
                      <Sun className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}

        {/* Interactive Vector Node Editor Overlay (Draggable Nodes, Bezier Handles & Live Rubber-band) */}
        {vectorEdit && (
          <svg className="absolute top-0 left-0 overflow-visible pointer-events-none z-[75]" width="1" height="1">
            <path
              d={buildVectorSvgPath(vectorEdit.nodes, vectorEdit.closed)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={1.6 / zoom}
            />
            {activeTool === 'pen' && !vectorEdit.closed && vectorEdit.nodes.length > 0 && penCursor && (() => {
              const last = vectorEdit.nodes[vectorEdit.nodes.length - 1];
              const first = vectorEdit.nodes[0];
              const snapClose = vectorEdit.nodes.length > 2 && Math.hypot(first.x - penCursor.x, first.y - penCursor.y) < 10 / zoom;
              const endPt = snapClose ? first : penCursor;
              const previewD = (last.hx || last.hy)
                ? `M ${last.x} ${last.y} C ${last.x + last.hx} ${last.y + last.hy} ${endPt.x} ${endPt.y} ${endPt.x} ${endPt.y}`
                : `M ${last.x} ${last.y} L ${endPt.x} ${endPt.y}`;
              return (
                <>
                  <path
                    d={previewD}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={1.25 / zoom}
                    strokeDasharray={`${5 / zoom} ${4 / zoom}`}
                    opacity={0.8}
                  />
                  {snapClose && (
                    <circle
                      cx={first.x}
                      cy={first.y}
                      r={9 / zoom}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth={1.8 / zoom}
                    />
                  )}
                </>
              );
            })()}
            {vectorEdit.nodes.map((n, i) => {
              const startDragNode = (e: React.PointerEvent, mode: 'node' | 'h1' | 'h2') => {
                e.stopPropagation();
                const startPt = screenToWorld(e.clientX, e.clientY);
                const base = { ...n };
                onSetVectorEdit({ ...vectorEdit, activeIdx: i });
                const onMove = (ev: PointerEvent) => {
                  const pt = screenToWorld(ev.clientX, ev.clientY);
                  const dx = pt.x - startPt.x;
                  const dy = pt.y - startPt.y;
                  const nodes = vectorEdit.nodes.map((node, idx) => {
                    if (idx !== i) return node;
                    if (mode === 'node') return { ...node, x: base.x + dx, y: base.y + dy };
                    if (mode === 'h1') return { ...node, hx: base.hx + dx, hy: base.hy + dy };
                    return { ...node, hx: base.hx - dx, hy: base.hy - dy };
                  });
                  onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: i });
                };
                const onUp = () => {
                  window.removeEventListener('pointermove', onMove);
                  window.removeEventListener('pointerup', onUp);
                };
                window.addEventListener('pointermove', onMove);
                window.addEventListener('pointerup', onUp);
              };

              return (
                <g key={i}>
                  {(n.hx !== 0 || n.hy !== 0) && (
                    <>
                      <line
                        x1={n.x - n.hx}
                        y1={n.y - n.hy}
                        x2={n.x + n.hx}
                        y2={n.y + n.hy}
                        stroke="#94A3B8"
                        strokeWidth={1 / zoom}
                      />
                      <circle
                        cx={n.x + n.hx}
                        cy={n.y + n.hy}
                        r={3.5 / zoom}
                        fill="var(--accent)"
                        stroke="#FFFFFF"
                        strokeWidth={1 / zoom}
                        style={{ pointerEvents: 'all', cursor: 'grab' }}
                        onPointerDown={(e) => startDragNode(e, 'h1')}
                      />
                      <circle
                        cx={n.x - n.hx}
                        cy={n.y - n.hy}
                        r={3.5 / zoom}
                        fill="var(--accent)"
                        stroke="#FFFFFF"
                        strokeWidth={1 / zoom}
                        style={{ pointerEvents: 'all', cursor: 'grab' }}
                        onPointerDown={(e) => startDragNode(e, 'h2')}
                      />
                    </>
                  )}
                  <circle
                    cx={n.x}
                    cy={n.y}
                    r={5 / zoom}
                    fill={i === vectorEdit.activeIdx ? 'var(--accent)' : '#FFFFFF'}
                    stroke="var(--accent)"
                    strokeWidth={1.6 / zoom}
                    style={{ pointerEvents: 'all', cursor: 'move' }}
                    onPointerDown={(e) => startDragNode(e, 'node')}
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Contextual Rich Text Editing Bar */}
      {editingObj && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="ui3-dock canvas-top-hud absolute top-[66px] left-1/2 -translate-x-1/2 px-2 py-1 flex items-center gap-0.5 z-50"
          role="toolbar"
          aria-label="Formatação de texto"
        >
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('bold'); }} aria-label="Negrito" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Bold className="w-3.5 h-3.5" /></button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('italic'); }} aria-label="Itálico" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Italic className="w-3.5 h-3.5" /></button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('underline'); }} aria-label="Sublinhado" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Underline className="w-3.5 h-3.5" /></button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('strikeThrough'); }} aria-label="Tachado" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Strikethrough className="w-3.5 h-3.5" /></button>
          <div className="w-px h-4 bg-[var(--border)] mx-1" />
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('insertUnorderedList'); }} aria-label="Lista com marcadores" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><List className="w-3.5 h-3.5" /></button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); execFormat('insertOrderedList'); }} aria-label="Lista numerada" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><ListOrdered className="w-3.5 h-3.5" /></button>
          <div className="w-px h-4 bg-[var(--border)] mx-1" />
          <button type="button" onMouseDown={(e) => { e.preventDefault(); adjustSelectionFontSize(-1); }} aria-label="Diminuir fonte" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
          <button type="button" onMouseDown={(e) => { e.preventDefault(); adjustSelectionFontSize(1); }} aria-label="Aumentar fonte" className="w-7 h-7 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
          <input
            type="color"
            aria-label="Cor do trecho selecionado"
            defaultValue={editingObj.fill?.color || '#FFFFFF'}
            onChange={(e) => execFormat('foreColor', e.target.value)}
            className="w-6 h-6 rounded cursor-pointer bg-transparent border border-[var(--border)] p-0.5 mx-1"
          />
          <button
            type="button"
            onClick={finishTextEditing}
            className="h-7 px-2.5 rounded-md text-white text-[11px] font-semibold flex items-center gap-1 ml-1"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            <Check className="w-3.5 h-3.5" />
            <span>Concluir</span>
          </button>
        </div>
      )}

      {/* Figma-Style Vector Editing Floating Toolbar */}
      {vectorEdit && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          role="toolbar"
          aria-label="Ferramentas de edição vetorial"
          className="ui3-dock absolute bottom-16 left-1/2 -translate-x-1/2 px-2.5 py-1.5 flex items-center gap-1 whitespace-nowrap z-50"
        >
          <span className="text-[10px] font-mono-num text-[var(--text-muted)] px-1.5 shrink-0">
            {vectorEdit.nodes.length} nós
          </span>
          <div className="w-px h-4 bg-[var(--border)]" />
          <button
            type="button"
            title="Curva suave no nó selecionado"
            onClick={() => {
              const idx = vectorEdit.activeIdx;
              if (idx < 0 || !vectorEdit.nodes[idx]) return;
              const nodes = vectorEdit.nodes.map((n, i) =>
                i === idx ? { ...n, hx: n.hx || 28, hy: n.hy || 0 } : n
              );
              onSetVectorEdit({ ...vectorEdit, nodes });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Curva
          </button>
          <button
            type="button"
            title="Canto reto no nó selecionado"
            onClick={() => {
              const idx = vectorEdit.activeIdx;
              if (idx < 0 || !vectorEdit.nodes[idx]) return;
              const nodes = vectorEdit.nodes.map((n, i) =>
                i === idx ? { ...n, hx: 0, hy: 0 } : n
              );
              onSetVectorEdit({ ...vectorEdit, nodes });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Canto
          </button>
          <button
            type="button"
            title="Inserir nó no meio do segmento"
            onClick={() => {
              if (vectorEdit.nodes.length < 2) return;
              const idx = Math.max(0, Math.min(vectorEdit.activeIdx, vectorEdit.nodes.length - 1));
              const nextIdx = (idx + 1) % vectorEdit.nodes.length;
              const a = vectorEdit.nodes[idx];
              const b = vectorEdit.nodes[nextIdx];
              const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, hx: 0, hy: 0 };
              const nodes = [...vectorEdit.nodes];
              nodes.splice(idx + 1, 0, mid);
              onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: idx + 1 });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            + Nó
          </button>
          <button
            type="button"
            title="Excluir nó selecionado"
            onClick={() => {
              const idx = vectorEdit.activeIdx;
              if (idx < 0 || vectorEdit.nodes.length <= 2) return;
              const nodes = vectorEdit.nodes.filter((_, i) => i !== idx);
              onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: Math.max(0, idx - 1) });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            − Nó
          </button>
          <button
            type="button"
            title="Fechar ou abrir caminho vetorial"
            onClick={() => onSetVectorEdit({ ...vectorEdit, closed: !vectorEdit.closed })}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            {vectorEdit.closed ? 'Abrir' : 'Fechar'}
          </button>
          <button
            type="button"
            title="Simplificar nós"
            onClick={() => {
              if (vectorEdit.nodes.length <= 3) return;
              const pts = simplifyPolyline(
                vectorEdit.nodes.map((n) => ({ x: n.x, y: n.y })),
                10
              );
              const nodes = pts.map((p) => ({ x: p.x, y: p.y, hx: 0, hy: 0 }));
              onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: Math.max(0, nodes.length - 1) });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Simplificar
          </button>
          <button
            type="button"
            title="Espelhar e suavizar alças do nó selecionado"
            onClick={() => {
              const idx = vectorEdit.activeIdx;
              const node = vectorEdit.nodes[idx];
              if (!node) return;
              const prev = vectorEdit.nodes[(idx - 1 + vectorEdit.nodes.length) % vectorEdit.nodes.length];
              const next = vectorEdit.nodes[(idx + 1) % vectorEdit.nodes.length];
              const tx = (next.x - prev.x) * 0.22;
              const ty = (next.y - prev.y) * 0.22;
              const nodes = vectorEdit.nodes.map((n, i) => (i === idx ? { ...n, hx: tx, hy: ty } : n));
              onSetVectorEdit({ ...vectorEdit, nodes });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Espelhar
          </button>
          <button
            type="button"
            title="Desfazer último nó"
            onClick={() => {
              if (vectorEdit.nodes.length <= 1) {
                onSetVectorEdit(null);
                return;
              }
              const nodes = vectorEdit.nodes.slice(0, -1);
              onSetVectorEdit({ ...vectorEdit, nodes, activeIdx: nodes.length - 1 });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Desfazer
          </button>
          <button
            type="button"
            title="Inverter direção do caminho"
            onClick={() => {
              const nodes = [...vectorEdit.nodes].reverse().map((n) => ({ ...n, hx: -n.hx, hy: -n.hy }));
              onSetVectorEdit({ ...vectorEdit, nodes });
            }}
            className="h-7 px-2 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
          >
            Inverter
          </button>
          <button
            type="button"
            onClick={() => { setPenCursor(null); onFinishVector(vectorEdit); }}
            className="h-7 px-3 rounded-md text-white text-[11px] font-semibold ml-1"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Concluir
          </button>
        </div>
      )}

      {/* Marquee Selection Box */}
      {marquee && (
        <div
          className="fixed pointer-events-none z-50"
          style={{
            left: `${marquee.x}px`,
            top: `${marquee.y}px`,
            width: `${marquee.w}px`,
            height: `${marquee.h}px`,
            border: '1px solid var(--accent)',
            backgroundColor: 'rgba(13,153,255,0.14)',
          }}
        />
      )}

      {/* Brush Tool Floating Quick-Bar */}
      {activeTool === 'brush' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          role="toolbar"
          aria-label="Configurações do pincel"
          className="ui3-dock canvas-top-hud absolute top-[66px] left-1/2 -translate-x-1/2 px-3 py-1.5 flex items-center gap-2.5 z-50 whitespace-nowrap"
        >
          <span className="text-[10.5px] font-semibold text-[var(--text-sec)]">Pincel</span>
          <input
            type="color"
            aria-label="Cor do pincel"
            value={brushColor}
            onChange={(e) => setBrushColor(e.target.value)}
            className="w-6 h-6 rounded cursor-pointer bg-transparent border border-[var(--border)] p-0.5"
          />
          {['#FACC15', '#38BDF8', '#F43F5E', '#34D399', '#A855F7'].map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Cor ${c}`}
              onClick={() => setBrushColor(c)}
              className="w-4 h-4 rounded-full border border-white/40"
              style={{ backgroundColor: c }}
            />
          ))}
          <div className="w-px h-4 bg-[var(--border)]" />
          <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
            <span>Espess.</span>
            <input
              type="range"
              aria-label="Espessura do pincel"
              min={2}
              max={48}
              value={brushSize}
              onChange={(e) => setBrushSize(Number(e.target.value))}
              className="w-20 h-1.5 accent-[var(--accent)] cursor-pointer"
            />
            <span className="font-mono-num text-[var(--text-sec)] w-7">{brushSize}px</span>
          </label>
          <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
            <span>Opac.</span>
            <input
              type="range"
              aria-label="Opacidade do pincel"
              min={15}
              max={100}
              value={brushOpacity}
              onChange={(e) => setBrushOpacity(Number(e.target.value))}
              className="w-16 h-1.5 accent-[var(--accent)] cursor-pointer"
            />
            <span className="font-mono-num text-[var(--text-sec)] w-7">{brushOpacity}%</span>
          </label>
        </div>
      )}

      {/* Measure Tool Hint & Clear Bar */}
      {activeTool === 'measure' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          role="toolbar"
          aria-label="Controles da régua"
          className="ui3-dock canvas-top-hud absolute top-[66px] left-1/2 -translate-x-1/2 px-3 py-1.5 flex items-center gap-2 z-50 whitespace-nowrap"
        >
          <span className="text-[11px] font-medium text-[var(--text-sec)]">
            {measureLine
              ? `Distância: ${computeMeasureMetrics(measureLine.a, measureLine.b).dist} px · Shift trava em 45°`
              : 'Arraste entre dois pontos para medir distância e ângulo'}
          </span>
          {measureLine && (
            <button
              type="button"
              onClick={() => setMeasureLine(null)}
              className="px-2 py-0.5 rounded-full bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] font-medium"
            >
              Limpar
            </button>
          )}
        </div>
      )}

      {/* Format Painter Armed Hint */}
      {formatPainterArmed && (
        <div
          className="canvas-top-hud absolute top-[66px] left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-amber-500 text-neutral-950 text-[11px] font-semibold shadow-lg pointer-events-none z-50 whitespace-nowrap"
        >
          Pincel de estilo ativo — clique em uma camada para aplicar (Esc cancela)
        </div>
      )}


      {/* Alt Distance Tooltip */}
      {distanceTip && (
        <div
          className="fixed pointer-events-none z-[100] px-2 py-0.5 rounded text-[11px] font-mono-num text-white shadow"
          style={{ left: `${distanceTip.x}px`, top: `${distanceTip.y}px`, backgroundColor: 'var(--guide)' }}
        >
          {distanceTip.text}
        </div>
      )}
    </div>
  );
};
