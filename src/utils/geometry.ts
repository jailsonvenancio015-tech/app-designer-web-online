import type { CanvasObject, FillStyle, StrokeStyle, VectorNode } from '../types/editor';

export function uid(prefix = 'el'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeHex(hex: string | undefined, fallback = '#000000'): string {
  if (!hex) return fallback;
  let clean = hex.trim().replace('#', '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    clean = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return `#${clean.toUpperCase()}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex, '#000000').slice(1);
  const n = parseInt(norm, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToRgba(hex: string, alpha = 1): string {
  const [r, g, b] = hexToRgb(hex);
  const a = clamp(alpha, 0, 1);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export function hsvToHex(h: number, s: number, v: number): string {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 1);
  const vv = clamp(v, 0, 1);
  const toByte = (n: number) => {
    const k = (n + hh / 60) % 6;
    return Math.round(255 * vv * (1 - ss * Math.max(0, Math.min(k, 4 - k, 1))));
  };
  return (
    '#' +
    [toByte(5), toByte(3), toByte(1)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function hexToHsv(hex: string): [number, number, number] {
  const [ri, gi, bi] = hexToRgb(hex);
  const r = ri / 255;
  const g = gi / 255;
  const b = bi / 255;
  const v = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = v - min;
  let h = 0;
  if (d !== 0) {
    if (v === r) h = ((g - b) / d + 6) % 6;
    else if (v === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  return [h * 60, v === 0 ? 0 : d / v, v];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ColorHarmonyMode =
  | 'complementary'
  | 'analogous'
  | 'triadic'
  | 'split'
  | 'monochrome';

export function generateColorHarmony(hex: string, mode: ColorHarmonyMode): string[] {
  const [h, s, v] = hexToHsv(normalizeHex(hex, '#0D99FF'));
  const sat = s < 0.08 ? 0.65 : s;
  const val = v < 0.15 ? 0.85 : v;

  if (mode === 'complementary') {
    return [
      hsvToHex(h, sat, val),
      hsvToHex(h, clamp(sat * 0.55, 0.15, 1), clamp(val * 1.08, 0.25, 1)),
      hsvToHex(h, clamp(sat * 0.95, 0.2, 1), clamp(val * 0.62, 0.2, 1)),
      hsvToHex(h + 180, sat, val),
      hsvToHex(h + 180, clamp(sat * 0.65, 0.15, 1), clamp(val * 0.72, 0.2, 1)),
    ];
  }
  if (mode === 'analogous') {
    return [-40, -20, 0, 20, 40].map((offset) => hsvToHex(h + offset, sat, val));
  }
  if (mode === 'triadic') {
    return [
      hsvToHex(h, sat, val),
      hsvToHex(h, clamp(sat * 0.55, 0.15, 1), clamp(val * 1.05, 0.25, 1)),
      hsvToHex(h + 120, sat, val),
      hsvToHex(h + 240, sat, val),
      hsvToHex(h + 240, clamp(sat * 0.65, 0.15, 1), clamp(val * 0.68, 0.2, 1)),
    ];
  }
  if (mode === 'split') {
    return [
      hsvToHex(h, sat, val),
      hsvToHex(h + 150, sat, val),
      hsvToHex(h + 150, clamp(sat * 0.6, 0.15, 1), clamp(val * 0.75, 0.2, 1)),
      hsvToHex(h + 210, sat, val),
      hsvToHex(h + 210, clamp(sat * 0.6, 0.15, 1), clamp(val * 0.75, 0.2, 1)),
    ];
  }
  // monochrome
  return [
    hsvToHex(h, clamp(sat * 0.28, 0.08, 1), 0.96),
    hsvToHex(h, clamp(sat * 0.55, 0.15, 1), 0.88),
    hsvToHex(h, sat, val),
    hsvToHex(h, clamp(sat * 1.05, 0.2, 1), clamp(val * 0.72, 0.18, 1)),
    hsvToHex(h, clamp(sat * 1.1, 0.2, 1), clamp(val * 0.45, 0.12, 1)),
  ];
}

export function buildFillBackground(fill: FillStyle | undefined): string {
  if (!fill?.enabled) return 'transparent';
  const a = clamp((fill.opacity ?? 100) / 100, 0, 1);
  const type = fill.type ?? (fill.gradient ? 'linear' : 'solid');

  if (type === 'solid') {
    return hexToRgba(fill.color || '#FFFFFF', a);
  }

  const stops =
    fill.stops && fill.stops.length >= 2
      ? [...fill.stops].sort((m, n) => m.p - n.p)
      : [
          { c: fill.color || '#0D99FF', a, p: 0 },
          { c: fill.color2 || '#8B5CF6', a, p: 100 },
        ];
  const stopStr = stops.map((s) => `${hexToRgba(s.c, s.a)} ${s.p}%`).join(', ');
  const angle = fill.angle ?? 135;

  if (type === 'radial') return `radial-gradient(circle, ${stopStr})`;
  if (type === 'angular') return `conic-gradient(from ${angle}deg, ${stopStr})`;
  if (type === 'diamond') {
    const halfStops = stops.map((s) => `${hexToRgba(s.c, s.a)} ${s.p / 2}%`).join(', ');
    return [
      `linear-gradient(to bottom right, ${halfStops}) bottom right / 50.5% 50.5% no-repeat`,
      `linear-gradient(to bottom left, ${halfStops}) bottom left / 50.5% 50.5% no-repeat`,
      `linear-gradient(to top left, ${halfStops}) top left / 50.5% 50.5% no-repeat`,
      `linear-gradient(to top right, ${halfStops}) top right / 50.5% 50.5% no-repeat`,
    ].join(', ');
  }
  return `linear-gradient(${angle}deg, ${stopStr})`;
}

export function buildStrokeDash(stroke: StrokeStyle | undefined): string | undefined {
  if (!stroke?.enabled || !stroke.width) return undefined;
  if (stroke.style === 'dashed') return `${stroke.width * 3} ${stroke.width * 2}`;
  if (stroke.style === 'dotted') return `${stroke.width} ${stroke.width * 2}`;
  return undefined;
}

export interface RectBounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getBounds(items: RectBounds[]): RectBounds {
  if (!items.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x = Math.min(...items.map((o) => o.x));
  const y = Math.min(...items.map((o) => o.y));
  const maxX = Math.max(...items.map((o) => o.x + o.w));
  const maxY = Math.max(...items.map((o) => o.y + o.h));
  return { x, y, w: maxX - x, h: maxY - y };
}

export function buildPolygonClip(sides: number, innerRatioPercent?: number): string {
  const n = Math.max(3, Math.min(60, Math.round(sides)));
  const isStar = typeof innerRatioPercent === 'number';
  const total = isStar ? n * 2 : n;
  const inner = isStar ? clamp(innerRatioPercent / 100, 0.05, 0.98) * 50 : 50;
  return Array.from({ length: total }, (_, i) => {
    const angle = -Math.PI / 2 + (i * 2 * Math.PI) / total;
    const r = isStar && i % 2 === 1 ? inner : 50;
    const px = (50 + r * Math.cos(angle)).toFixed(2);
    const py = (50 + r * Math.sin(angle)).toFixed(2);
    return `${px}% ${py}%`;
  }).join(',');
}

export function buildArcClip(startDeg = 0, sweepPct = 100, innerPct = 0): string | null {
  const sw = clamp(sweepPct, 1, 100);
  const rt = clamp(innerPct, 0, 98) / 100;
  if (sw >= 100 && rt <= 0) return null;
  const a0 = (startDeg * Math.PI) / 180;
  const da = (sw / 100) * 2 * Math.PI;
  const steps = Math.max(24, Math.round((sw / 100) * 72));
  const pt = (a: number, r: number) =>
    `${(50 + 50 * r * Math.cos(a)).toFixed(2)}% ${(50 + 50 * r * Math.sin(a)).toFixed(2)}%`;

  const outer = Array.from({ length: steps + 1 }, (_, i) => pt(a0 + (da * i) / steps, 1));
  if (rt > 0) {
    const inner = Array.from({ length: steps + 1 }, (_, i) => pt(a0 + (da * (steps - i)) / steps, rt));
    return outer.concat(inner).join(',');
  }
  if (sw < 100) {
    outer.push('50% 50%');
  }
  return outer.join(',');
}

export function buildObjectClip(obj: CanvasObject): string | null {
  if (obj.shape || obj.maskId) return null;
  if (obj.type === 'polygon') {
    if (obj.clip) return obj.clip;
    return buildPolygonClip(obj.sides ?? 3);
  }
  if (obj.type === 'star') {
    return buildPolygonClip(obj.sides ?? 5, obj.innerRatio ?? 38);
  }
  if (obj.type === 'ellipse') {
    return buildArcClip(obj.arcStart ?? 0, obj.arcSweep ?? 100, obj.arcRatio ?? 0);
  }
  if (obj.clip) return obj.clip;
  return null;
}

export const SHAPE_PRESETS: Record<string, { label: string; clip: string; sides?: number; innerRatio?: number }> = {
  triangle: { label: 'Triângulo', clip: buildPolygonClip(3), sides: 3 },
  diamond: { label: 'Losango', clip: '50% 0%,100% 50%,50% 100%,0% 50%', sides: 4 },
  pentagon: { label: 'Pentágono', clip: buildPolygonClip(5), sides: 5 },
  hexagon: { label: 'Hexágono', clip: buildPolygonClip(6), sides: 6 },
  octagon: { label: 'Octógono', clip: buildPolygonClip(8), sides: 8 },
  star5: { label: 'Estrela 5', clip: buildPolygonClip(5, 38), sides: 5, innerRatio: 38 },
  star8: { label: 'Explosão', clip: buildPolygonClip(8, 52), sides: 8, innerRatio: 52 },
  arrowRight: {
    label: 'Seta bloco',
    clip: '0% 28%,62% 28%,62% 0%,100% 50%,62% 100%,62% 72%,0% 72%',
  },
  chevron: {
    label: 'Chevron',
    clip: '0% 0%,70% 0%,100% 50%,70% 100%,0% 100%,30% 50%',
  },
  cross: {
    label: 'Cruz',
    clip: '34% 0%,66% 0%,66% 34%,100% 34%,100% 66%,66% 66%,66% 100%,34% 100%,34% 66%,0% 66%,0% 34%,34% 34%',
  },
  bubble: {
    label: 'Balão',
    clip: '0% 0%,100% 0%,100% 74%,44% 74%,20% 100%,24% 74%,0% 74%',
  },
  trapezoid: {
    label: 'Trapézio',
    clip: '18% 0%,82% 0%,100% 100%,0% 100%',
  },
  parallelogram: {
    label: 'Paralelogramo',
    clip: '18% 0%,100% 0%,82% 100%,0% 100%',
  },
  badge: {
    label: 'Escudo',
    clip: '50% 0%,100% 18%,88% 72%,50% 100%,12% 72%,0% 18%',
  },
  bolt: {
    label: 'Raio',
    clip: '58% 0%,16% 54%,46% 54%,34% 100%,84% 42%,52% 42%',
  },
  arrowDouble: {
    label: 'Seta dupla',
    clip: '0% 50%,22% 16%,22% 35%,78% 35%,78% 16%,100% 50%,78% 84%,78% 65%,22% 65%,22% 84%',
  },
  ribbon: {
    label: 'Faixa',
    clip: '0% 12%,100% 12%,88% 50%,100% 88%,0% 88%,12% 50%',
  },
  flag: {
    label: 'Bandeira',
    clip: '0% 0%,100% 0%,82% 50%,100% 100%,0% 100%',
  },
  tag: {
    label: 'Etiqueta',
    clip: '0% 22%,22% 0%,100% 0%,100% 100%,22% 100%,0% 78%',
  },
  heart: {
    label: 'Coração',
    clip: '50% 96%,14% 62%,4% 42%,4% 26%,16% 12%,34% 12%,50% 28%,66% 12%,84% 12%,96% 26%,96% 42%,86% 62%',
  },
  star12: {
    label: 'Selo 12',
    clip: buildPolygonClip(12, 74),
    sides: 12,
    innerRatio: 74,
  },
  burst16: {
    label: 'Sticker 16',
    clip: buildPolygonClip(16, 62),
    sides: 16,
    innerRatio: 62,
  },
};

export function buildLongShadowCSS(
  angleDeg: number,
  length: number,
  colorHex: string,
  opacityPct: number
): string {
  const steps = Math.max(1, Math.min(48, Math.round(length)));
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const rgba = hexToRgba(colorHex || '#000000', clamp(opacityPct / 100, 0, 1));
  const out: string[] = [];
  for (let i = 1; i <= steps; i++) {
    out.push(`${(dx * i).toFixed(1)}px ${(dy * i).toFixed(1)}px 0 ${rgba}`);
  }
  return out.join(', ');
}

export interface GuideLine {
  orientation: 'v' | 'h';
  pos: number;
  start: number;
  end: number;
  distanceLabel?: string;
}

export function computeSmartSnap(
  moving: RectBounds,
  others: RectBounds[],
  threshold = 6,
  extraV: number[] = [],
  extraH: number[] = []
): { x: number; y: number; guides: GuideLine[] } {
  let x = moving.x;
  let y = moving.y;
  const guides: GuideLine[] = [];

  const cx = moving.x + moving.w / 2;
  const cy = moving.y + moving.h / 2;

  let bestX: { diff: number; nx: number; guide: GuideLine } | null = null;
  let bestY: { diff: number; ny: number; guide: GuideLine } | null = null;

  for (const o of others) {
    const ocx = o.x + o.w / 2;
    const ocy = o.y + o.h / 2;
    const top = Math.min(moving.y, o.y) - 16;
    const bot = Math.max(moving.y + moving.h, o.y + o.h) + 16;
    const left = Math.min(moving.x, o.x) - 16;
    const right = Math.max(moving.x + moving.w, o.x + o.w) + 16;

    const xChecks: Array<[number, number, number, number]> = [
      [moving.x, o.x, o.x, o.x],
      [moving.x + moving.w, o.x + o.w, o.x + o.w - moving.w, o.x + o.w],
      [cx, ocx, ocx - moving.w / 2, ocx],
      [moving.x, o.x + o.w, o.x + o.w, o.x + o.w],
      [moving.x + moving.w, o.x, o.x - moving.w, o.x],
    ];
    for (const [a, b, nx, gx] of xChecks) {
      const diff = Math.abs(a - b);
      if (diff <= threshold && (!bestX || diff < bestX.diff)) {
        bestX = { diff, nx: Math.round(nx), guide: { orientation: 'v', pos: gx, start: top, end: bot } };
      }
    }

    const yChecks: Array<[number, number, number, number]> = [
      [moving.y, o.y, o.y, o.y],
      [moving.y + moving.h, o.y + o.h, o.y + o.h - moving.h, o.y + o.h],
      [cy, ocy, ocy - moving.h / 2, ocy],
      [moving.y, o.y + o.h, o.y + o.h, o.y + o.h],
      [moving.y + moving.h, o.y, o.y - moving.h, o.y],
    ];
    for (const [a, b, ny, gy] of yChecks) {
      const diff = Math.abs(a - b);
      if (diff <= threshold && (!bestY || diff < bestY.diff)) {
        bestY = { diff, ny: Math.round(ny), guide: { orientation: 'h', pos: gy, start: left, end: right } };
      }
    }
  }

  for (const gx of extraV) {
    const checks: Array<[number, number]> = [
      [moving.x, gx],
      [moving.x + moving.w, gx - moving.w],
      [cx, gx - moving.w / 2],
    ];
    for (const [edge, nx] of checks) {
      const diff = Math.abs(edge - gx);
      if (diff <= threshold && (!bestX || diff < bestX.diff)) {
        bestX = { diff, nx: Math.round(nx), guide: { orientation: 'v', pos: gx, start: moving.y - 600, end: moving.y + moving.h + 600 } };
      }
    }
  }

  for (const gy of extraH) {
    const checks: Array<[number, number]> = [
      [moving.y, gy],
      [moving.y + moving.h, gy - moving.h],
      [cy, gy - moving.h / 2],
    ];
    for (const [edge, ny] of checks) {
      const diff = Math.abs(edge - gy);
      if (diff <= threshold && (!bestY || diff < bestY.diff)) {
        bestY = { diff, ny: Math.round(ny), guide: { orientation: 'h', pos: gy, start: moving.x - 600, end: moving.x + moving.w + 600 } };
      }
    }
  }

  if (bestX) {
    x = bestX.nx;
    guides.push(bestX.guide);
  }
  if (bestY) {
    y = bestY.ny;
    guides.push(bestY.guide);
  }

  return { x, y, guides };
}

export interface ResizeMatchBracket {
  orientation: 'h' | 'v';
  start: number;
  end: number;
  anchor: number;
  value: number;
  isSource?: boolean;
}

export interface GapCallout {
  orientation: 'h' | 'v';
  x: number;
  y: number;
  w: number;
  h: number;
  value: number;
}

export interface ResizeSnapResult {
  x: number;
  y: number;
  w: number;
  h: number;
  guides: GuideLine[];
  sizeBrackets: ResizeMatchBracket[];
  gapCallouts: GapCallout[];
  matchedW: boolean;
  matchedH: boolean;
}

export function computeSmartResizeSnap(
  orig: RectBounds,
  next: RectBounds,
  handlePos: string,
  others: RectBounds[],
  options: {
    threshold?: number;
    altCenter?: boolean;
    lockRatio?: boolean;
    extraV?: number[];
    extraH?: number[];
    minSize?: number;
  } = {}
): ResizeSnapResult {
  const threshold = options.threshold ?? 6;
  const altCenter = !!options.altCenter;
  const lockRatio = !!options.lockRatio;
  const extraV = options.extraV ?? [];
  const extraH = options.extraH ?? [];
  const minSize = options.minSize ?? 8;

  let x = Math.round(next.x);
  let y = Math.round(next.y);
  let w = Math.max(minSize, Math.round(next.w));
  let h = Math.max(minSize, Math.round(next.h));

  const guides: GuideLine[] = [];
  const sizeBrackets: ResizeMatchBracket[] = [];
  const gapCallouts: GapCallout[] = [];
  let matchedW = false;
  let matchedH = false;

  const affectsX = handlePos.includes('e') || handlePos.includes('w');
  const affectsY = handlePos.includes('s') || handlePos.includes('n');

  const applyWidth = (nw: number) => {
    const cw = Math.max(minSize, Math.round(nw));
    if (altCenter) {
      x = Math.round(orig.x + (orig.w - cw) / 2);
    } else if (handlePos.includes('w')) {
      x = Math.round(orig.x + orig.w - cw);
    } else {
      x = Math.round(orig.x);
    }
    w = cw;
  };

  const applyHeight = (nh: number) => {
    const ch = Math.max(minSize, Math.round(nh));
    if (altCenter) {
      y = Math.round(orig.y + (orig.h - ch) / 2);
    } else if (handlePos.includes('n')) {
      y = Math.round(orig.y + orig.h - ch);
    } else {
      y = Math.round(orig.y);
    }
    h = ch;
  };

  // 1. Edge / Center Snap for moving handle edges
  let bestX: { diff: number; nw: number; guide: GuideLine } | null = null;
  let bestY: { diff: number; nh: number; guide: GuideLine } | null = null;

  const xTargets: Array<{ pos: number; start: number; end: number }> = [];
  const yTargets: Array<{ pos: number; start: number; end: number }> = [];

  for (const o of others) {
    const top = Math.min(y, o.y) - 14;
    const bot = Math.max(y + h, o.y + o.h) + 14;
    const left = Math.min(x, o.x) - 14;
    const right = Math.max(x + w, o.x + o.w) + 14;
    xTargets.push(
      { pos: o.x, start: top, end: bot },
      { pos: o.x + o.w, start: top, end: bot },
      { pos: o.x + o.w / 2, start: top, end: bot }
    );
    yTargets.push(
      { pos: o.y, start: left, end: right },
      { pos: o.y + o.h, start: left, end: right },
      { pos: o.y + o.h / 2, start: left, end: right }
    );
  }
  for (const gx of extraV) xTargets.push({ pos: gx, start: y - 400, end: y + h + 400 });
  for (const gy of extraH) yTargets.push({ pos: gy, start: x - 400, end: x + w + 400 });

  if (affectsX) {
    const edge = handlePos.includes('w') ? x : x + w;
    for (const t of xTargets) {
      const nw = altCenter
        ? Math.abs(t.pos - (orig.x + orig.w / 2)) * 2
        : handlePos.includes('w')
          ? orig.x + orig.w - t.pos
          : t.pos - orig.x;
      if (nw < minSize) continue;
      const diff = Math.abs(edge - t.pos);
      if (diff <= threshold && (!bestX || diff < bestX.diff)) {
        bestX = { diff, nw, guide: { orientation: 'v', pos: t.pos, start: t.start, end: t.end } };
      }
    }
  }

  if (affectsY) {
    const edge = handlePos.includes('n') ? y : y + h;
    for (const t of yTargets) {
      const nh = altCenter
        ? Math.abs(t.pos - (orig.y + orig.h / 2)) * 2
        : handlePos.includes('n')
          ? orig.y + orig.h - t.pos
          : t.pos - orig.y;
      if (nh < minSize) continue;
      const diff = Math.abs(edge - t.pos);
      if (diff <= threshold && (!bestY || diff < bestY.diff)) {
        bestY = { diff, nh, guide: { orientation: 'h', pos: t.pos, start: t.start, end: t.end } };
      }
    }
  }

  // 2. Equal-Width & Equal-Height Matching (Figma-style same-size snap)
  let bestSizeW: { diff: number; targetW: number } | null = null;
  let bestSizeH: { diff: number; targetH: number } | null = null;

  if (affectsX) {
    for (const o of others) {
      const ow = Math.round(o.w);
      if (ow < minSize) continue;
      const diff = Math.abs(w - ow);
      if (diff <= threshold && (!bestSizeW || diff < bestSizeW.diff)) {
        bestSizeW = { diff, targetW: ow };
      }
    }
  }

  if (affectsY) {
    for (const o of others) {
      const oh = Math.round(o.h);
      if (oh < minSize) continue;
      const diff = Math.abs(h - oh);
      if (diff <= threshold && (!bestSizeH || diff < bestSizeH.diff)) {
        bestSizeH = { diff, targetH: oh };
      }
    }
  }

  if (bestSizeW && (!bestX || bestSizeW.diff <= bestX.diff + 1)) {
    applyWidth(bestSizeW.targetW);
    matchedW = true;
    if (lockRatio && orig.w > 0) applyHeight((w * orig.h) / orig.w);
  } else if (bestX) {
    applyWidth(bestX.nw);
    guides.push(bestX.guide);
    if (lockRatio && orig.w > 0) applyHeight((w * orig.h) / orig.w);
  }

  if (bestSizeH && (!bestY || bestSizeH.diff <= bestY.diff + 1) && !lockRatio) {
    applyHeight(bestSizeH.targetH);
    matchedH = true;
  } else if (bestY && (!lockRatio || !affectsX)) {
    applyHeight(bestY.nh);
    guides.push(bestY.guide);
    if (lockRatio && orig.h > 0 && !affectsX) applyWidth((h * orig.w) / orig.h);
  }

  // Emit dimension brackets for source & every sibling matching exact snapped width/height
  if (matchedW) {
    sizeBrackets.push({
      orientation: 'h',
      start: x,
      end: x + w,
      anchor: y + h + 18,
      value: w,
      isSource: true,
    });
    for (const o of others) {
      if (Math.round(o.w) === w) {
        sizeBrackets.push({
          orientation: 'h',
          start: o.x,
          end: o.x + o.w,
          anchor: o.y + o.h + 14,
          value: w,
        });
      }
    }
  }

  if (matchedH) {
    sizeBrackets.push({
      orientation: 'v',
      start: y,
      end: y + h,
      anchor: x + w + 18,
      value: h,
      isSource: true,
    });
    for (const o of others) {
      if (Math.round(o.h) === h) {
        sizeBrackets.push({
          orientation: 'v',
          start: o.y,
          end: o.y + o.h,
          anchor: o.x + o.w + 14,
          value: h,
        });
      }
    }
  }

  // 3. Equal-Spacing Gap Callouts while resizing
  if (others.length >= 2) {
    const allRects = [...others, { x, y, w, h }];
    const hGaps: GapCallout[] = [];
    const sortedX = [...allRects].sort((a, b) => a.x - b.x);
    for (let i = 0; i < sortedX.length - 1; i++) {
      const a = sortedX[i];
      const b = sortedX[i + 1];
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      const gap = Math.round(b.x - (a.x + a.w));
      if (overlapY > 8 && gap > 0 && gap < 600) {
        const midY = Math.round((Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2);
        hGaps.push({ orientation: 'h', x: a.x + a.w, y: midY, w: gap, h: 1, value: gap });
      }
    }
    const hCounts = new Map<number, number>();
    for (const g of hGaps) hCounts.set(g.value, (hCounts.get(g.value) ?? 0) + 1);
    for (const g of hGaps) {
      if ((hCounts.get(g.value) ?? 0) >= 2) gapCallouts.push(g);
    }

    const vGaps: GapCallout[] = [];
    const sortedY = [...allRects].sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedY.length - 1; i++) {
      const a = sortedY[i];
      const b = sortedY[i + 1];
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const gap = Math.round(b.y - (a.y + a.h));
      if (overlapX > 8 && gap > 0 && gap < 600) {
        const midX = Math.round((Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) / 2);
        vGaps.push({ orientation: 'v', x: midX, y: a.y + a.h, w: 1, h: gap, value: gap });
      }
    }
    const vCounts = new Map<number, number>();
    for (const g of vGaps) vCounts.set(g.value, (vCounts.get(g.value) ?? 0) + 1);
    for (const g of vGaps) {
      if ((vCounts.get(g.value) ?? 0) >= 2) gapCallouts.push(g);
    }
  }

  return { x, y, w, h, guides, sizeBrackets, gapCallouts, matchedW, matchedH };
}

export function computeMeasureMetrics(
  a: { x: number; y: number },
  b: { x: number; y: number }
): { dist: number; dx: number; dy: number; angleDeg: number } {
  const dx = Math.round(b.x - a.x);
  const dy = Math.round(b.y - a.y);
  const dist = Math.round(Math.hypot(b.x - a.x, b.y - a.y) * 10) / 10;
  const angleDeg = Math.round(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI) * 10) / 10;
  return { dist, dx, dy, angleDeg };
}

export function buildVectorSvgPath(
  nodes: VectorNode[],
  closed: boolean,
  mapPoint: (p: [number, number]) => [number, number] = (p) => p
): string {
  if (!nodes.length) return '';
  const fmt = (n: VectorNode, sign = 0) => {
    const [mx, my] = mapPoint([n.x + sign * n.hx, n.y + sign * n.hy]);
    return `${mx.toFixed(2)} ${my.toFixed(2)}`;
  };
  const seg = (a: VectorNode, b: VectorNode) => `C${fmt(a, 1)} ${fmt(b, -1)} ${fmt(b, 0)}`;
  let d = `M${fmt(nodes[0], 0)}`;
  for (let i = 1; i < nodes.length; i++) {
    d += seg(nodes[i - 1], nodes[i]);
  }
  if (closed && nodes.length > 1) {
    d += seg(nodes[nodes.length - 1], nodes[0]) + 'Z';
  }
  return d;
}

export function simplifyPolyline(
  points: Array<{ x: number; y: number }>,
  tolerance = 2.5
): Array<{ x: number; y: number }> {
  if (points.length <= 2) return points;
  const result = [points[0]];
  let last = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= tolerance) {
      result.push(p);
      last = p;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

export function snapPointAngle45(
  origin: { x: number; y: number },
  target: { x: number; y: number }
): { x: number; y: number } {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-4) return target;
  const angle = Math.atan2(dy, dx);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  return {
    x: origin.x + Math.cos(snapped) * dist,
    y: origin.y + Math.sin(snapped) * dist,
  };
}

export function findNearestSegmentIndex(
  nodes: VectorNode[],
  closed: boolean,
  point: { x: number; y: number },
  threshold = 12
): number {
  const count = closed ? nodes.length : nodes.length - 1;
  let bestIdx = -1;
  let bestDist = threshold;
  for (let i = 0; i < count; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % nodes.length];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq > 0 ? clamp(((point.x - a.x) * vx + (point.y - a.y) * vy) / lenSq, 0, 1) : 0;
    const px = a.x + t * vx;
    const py = a.y + t * vy;
    const d = Math.hypot(point.x - px, point.y - py);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function shapeToSvgPathD(o: CanvasObject, ox = 0, oy = 0): string {
  const clip = buildObjectClip(o);
  if (clip) {
    const coords = clip.split(',').map((pair) => {
      const [px, py] = pair.trim().split(/\s+/);
      const x = ox + (px.endsWith('%') ? (parseFloat(px) / 100) * o.w : parseFloat(px));
      const y = oy + (py.endsWith('%') ? (parseFloat(py) / 100) * o.h : parseFloat(py));
      return `${x.toFixed(2)} ${y.toFixed(2)}`;
    });
    return `M${coords.join('L')}Z`;
  }
  if (o.type === 'ellipse') {
    const rx = o.w / 2;
    const ry = o.h / 2;
    return `M${ox} ${oy + ry}a${rx} ${ry} 0 1 0 ${o.w} 0a${rx} ${ry} 0 1 0 ${-o.w} 0Z`;
  }
  if (o.type === 'vector' && o.nodes?.length) {
    return buildVectorSvgPath(o.nodes, !!o.closed, ([px, py]) => [ox + px * o.w, oy + py * o.h]);
  }
  const r = Math.min(o.radius || 0, o.w / 2, o.h / 2);
  return `M${ox + r} ${oy}h${o.w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${o.h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - o.w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - o.h}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

export function sanitizeRichTextHtml(html: string): string {
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]*>/g, '');
  }
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const allowedTags = /^(B|I|U|S|STRIKE|SPAN|FONT|BR|DIV|P|STRONG|EM|UL|OL|LI|A)$/;
  const elements = Array.from(doc.body.querySelectorAll('*'));
  for (const el of elements) {
    if (!allowedTags.test(el.tagName)) {
      el.replaceWith(doc.createTextNode(el.textContent || ''));
      continue;
    }
    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const name = attr.name.toLowerCase();
      if (el.tagName === 'A' && name === 'href') {
        if (!/^(https?:|mailto:|#)/i.test(attr.value.trim())) {
          el.removeAttribute(attr.name);
        }
        continue;
      }
      if (!['style', 'color'].includes(name) || /url\s*\(|expression\s*\(|javascript:/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  }
  return doc.body.innerHTML;
}

export function lensRefractionMapUrl(w: number, h: number, r: number, d: number): string {
  const safeW = Math.max(20, Math.round(w));
  const safeH = Math.max(20, Math.round(h));
  const kx = Math.ceil((r / safeW) * 15);
  const ky = Math.ceil((r / safeH) * 15);
  const all = `width="${safeW}" height="${safeH}"`;
  const mix = 'style="mix-blend-mode:screen"';
  return (
    'data:image/svg+xml,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" ${all}>` +
        `<linearGradient id="Y" x1="0" x2="0" y1="${ky}%" y2="${100 - ky}%"><stop stop-color="#0f0"/><stop offset="1" stop-color="#000"/></linearGradient>` +
        `<linearGradient id="X" x1="${kx}%" x2="${100 - kx}%" y1="0" y2="0"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient>` +
        `<rect ${all} fill="#808080"/>` +
        `<g style="filter:blur(2px)">` +
        `<rect ${all} fill="#000080"/>` +
        `<rect ${all} fill="url(#Y)" ${mix}/>` +
        `<rect ${all} fill="url(#X)" ${mix}/>` +
        `<rect x="${d}" y="${d}" width="${Math.max(1, safeW - 2 * d)}" height="${Math.max(1, safeH - 2 * d)}" rx="${r}" fill="#808080" style="filter:blur(${d}px)"/>` +
        `</g></svg>`
    )
  );
}

export function applyAlignment(
  items: CanvasObject[],
  axis: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom',
  referenceBounds: RectBounds
): void {
  for (const o of items) {
    if (o.locked) continue;
    if (axis === 'left') o.x = Math.round(referenceBounds.x);
    else if (axis === 'right') o.x = Math.round(referenceBounds.x + referenceBounds.w - o.w);
    else if (axis === 'centerH') o.x = Math.round(referenceBounds.x + (referenceBounds.w - o.w) / 2);
    else if (axis === 'top') o.y = Math.round(referenceBounds.y);
    else if (axis === 'bottom') o.y = Math.round(referenceBounds.y + referenceBounds.h - o.h);
    else if (axis === 'centerV') o.y = Math.round(referenceBounds.y + (referenceBounds.h - o.h) / 2);
  }
}

export function applyDistribution(items: CanvasObject[], axis: 'x' | 'y'): void {
  if (items.length < 3) return;
  const sizeKey = axis === 'x' ? 'w' : 'h';
  const sorted = [...items].sort((a, b) => a[axis] - b[axis]);
  const b = getBounds(sorted);
  const totalSize = sorted.reduce((acc, o) => acc + o[sizeKey], 0);
  const gap = (b[sizeKey] - totalSize) / (sorted.length - 1);
  let cursor = b[axis];
  for (const o of sorted) {
    if (!o.locked) o[axis] = Math.round(cursor);
    cursor += o[sizeKey] + gap;
  }
}

export function applyAutoLayoutToChildren(
  frame: CanvasObject,
  allObjects: CanvasObject[]
): CanvasObject[] {
  const al = frame.autoLayout;
  if (!al?.enabled) return allObjects;
  const children = allObjects.filter(
    (o) =>
      o.id !== frame.id &&
      o.visible &&
      !o.locked &&
      o.x + o.w / 2 >= frame.x &&
      o.x + o.w / 2 <= frame.x + frame.w &&
      o.y + o.h / 2 >= frame.y &&
      o.y + o.h / 2 <= frame.y + frame.h
  );
  if (!children.length) return allObjects;

  const isRow = al.direction === 'row';
  children.sort((a, b) => (isRow ? a.x - b.x : a.y - b.y));
  const innerW = Math.max(0, frame.w - al.paddingX * 2);
  const innerH = Math.max(0, frame.h - al.paddingY * 2);
  const totalMain = children.reduce((acc, c) => acc + (isRow ? c.w : c.h), 0);
  const totalGaps = Math.max(0, children.length - 1) * al.gap;

  let cursor = (isRow ? frame.x + al.paddingX : frame.y + al.paddingY);
  let stepGap = al.gap;
  if (al.justify === 'center') {
    cursor += Math.max(0, ((isRow ? innerW : innerH) - totalMain - totalGaps) / 2);
  } else if (al.justify === 'end') {
    cursor += Math.max(0, (isRow ? innerW : innerH) - totalMain - totalGaps);
  } else if (al.justify === 'between' && children.length > 1) {
    stepGap = Math.max(0, ((isRow ? innerW : innerH) - totalMain) / (children.length - 1));
  }

  for (const c of children) {
    if (isRow) {
      c.x = Math.round(cursor);
      if (al.align === 'start') c.y = Math.round(frame.y + al.paddingY);
      else if (al.align === 'center') c.y = Math.round(frame.y + (frame.h - c.h) / 2);
      else c.y = Math.round(frame.y + frame.h - al.paddingY - c.h);
      cursor += c.w + stepGap;
    } else {
      c.y = Math.round(cursor);
      if (al.align === 'start') c.x = Math.round(frame.x + al.paddingX);
      else if (al.align === 'center') c.x = Math.round(frame.x + (frame.w - c.w) / 2);
      else c.x = Math.round(frame.x + frame.w - al.paddingX - c.w);
      cursor += c.h + stepGap;
    }
  }
  return allObjects;
}
