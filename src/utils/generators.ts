import { clamp, hexToHsv, hsvToHex, normalizeHex } from './geometry';

export type PatternKind = 'dots' | 'grid' | 'stripes' | 'waves' | 'hex' | 'checker';

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export function buildWaveSvg(options: {
  color: string;
  layers?: number;
  amplitude?: number;
  frequency?: number;
  flip?: boolean;
  w?: number;
  h?: number;
}): { svg: string; dataUrl: string } {
  const w = Math.max(200, Math.round(options.w ?? 800));
  const h = Math.max(80, Math.round(options.h ?? 220));
  const layers = clamp(Math.round(options.layers ?? 3), 1, 4);
  const amp = clamp(options.amplitude ?? 34, 8, h * 0.42);
  const freq = clamp(options.frequency ?? 2, 1, 6);
  const baseColor = normalizeHex(options.color, '#0D99FF');
  const flip = !!options.flip;

  const paths: string[] = [];
  for (let l = 0; l < layers; l++) {
    const progress = l / Math.max(1, layers);
    const baseY = h * (0.38 + progress * 0.34);
    const layerAmp = amp * (1 - l * 0.16);
    const phase = l * 1.15;
    const opacity = (0.35 + ((l + 1) / layers) * 0.65).toFixed(2);
    const steps = 32;
    let d = `M 0 ${h}`;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = (t * w).toFixed(1);
      const y = (baseY + Math.sin(t * Math.PI * 2 * freq + phase) * layerAmp).toFixed(1);
      d += ` L ${x} ${y}`;
    }
    d += ` L ${w} ${h} Z`;
    paths.push(`<path d="${d}" fill="${baseColor}" fill-opacity="${opacity}"/>`);
  }

  const groupTransform = flip ? ` transform="translate(0 ${h}) scale(1 -1)"` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none"><g${groupTransform}>${paths.join('')}</g></svg>`;
  return { svg, dataUrl: encodeSvg(svg) };
}

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed) || 1) % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildBlobSvg(options: {
  color: string;
  color2?: string;
  seed?: number;
  points?: number;
  organic?: number;
  size?: number;
}): { svg: string; dataUrl: string } {
  const size = Math.max(120, Math.round(options.size ?? 320));
  const cx = size / 2;
  const cy = size / 2;
  const numPts = clamp(Math.round(options.points ?? 7), 4, 14);
  const organic = clamp(options.organic ?? 0.34, 0.05, 0.55);
  const rand = seededRand(options.seed ?? 42);
  const baseR = size * 0.38;
  const c1 = normalizeHex(options.color, '#7C3AED');
  const c2 = options.color2 ? normalizeHex(options.color2, '#0D99FF') : '';

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < numPts; i++) {
    const angle = (i * Math.PI * 2) / numPts;
    const r = baseR * (1 + (rand() * 2 - 1) * organic);
    pts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }

  // Smooth closed quadratic curve through midpoints
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const start = mid(pts[pts.length - 1], pts[0]);
  let d = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)}`;
  for (let i = 0; i < pts.length; i++) {
    const next = pts[(i + 1) % pts.length];
    const m = mid(pts[i], next);
    d += ` Q ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)} ${m.x.toFixed(1)} ${m.y.toFixed(1)}`;
  }
  d += ' Z';

  const defs = c2
    ? `<defs><linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs>`
    : '';
  const fill = c2 ? 'url(#bg)' : c1;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${defs}<path d="${d}" fill="${fill}"/></svg>`;
  return { svg, dataUrl: encodeSvg(svg) };
}

export function buildPatternSvg(options: {
  kind: PatternKind;
  color: string;
  bg?: string;
  spacing?: number;
  strokeWidth?: number;
  opacity?: number;
  w?: number;
  h?: number;
}): { svg: string; dataUrl: string } {
  const w = Math.max(120, Math.round(options.w ?? 360));
  const h = Math.max(120, Math.round(options.h ?? 240));
  const step = clamp(Math.round(options.spacing ?? 28), 10, 80);
  const sw = clamp(options.strokeWidth ?? 1.5, 0.5, 6);
  const op = clamp((options.opacity ?? 75) / 100, 0.1, 1).toFixed(2);
  const col = normalizeHex(options.color, '#0D99FF');
  const bg = options.bg ? normalizeHex(options.bg, '#111827') : '';

  let body = '';
  if (options.kind === 'dots') {
    body = `<circle cx="${step / 2}" cy="${step / 2}" r="${Math.max(1.2, sw * 1.4).toFixed(1)}" fill="${col}" fill-opacity="${op}"/>`;
  } else if (options.kind === 'grid') {
    body = `<path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  } else if (options.kind === 'stripes') {
    body = `<path d="M -${step} ${step} L ${step} -${step} M 0 ${step} L ${step} 0 M 0 ${step * 2} L ${step * 2} 0" stroke="${col}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  } else if (options.kind === 'waves') {
    body = `<path d="M 0 ${step / 2} Q ${step / 4} 0 ${step / 2} ${step / 2} T ${step} ${step / 2}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  } else if (options.kind === 'hex') {
    const hs = step;
    body = `<path d="M ${hs * 0.5} 0 L ${hs} ${hs * 0.25} L ${hs} ${hs * 0.75} L ${hs * 0.5} ${hs} L 0 ${hs * 0.75} L 0 ${hs * 0.25} Z" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  } else {
    body = `<rect width="${step / 2}" height="${step / 2}" fill="${col}" fill-opacity="${op}"/><rect x="${step / 2}" y="${step / 2}" width="${step / 2}" height="${step / 2}" fill="${col}" fill-opacity="${op}"/>`;
  }

  const bgRect = bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs><pattern id="p" width="${step}" height="${step}" patternUnits="userSpaceOnUse">${body}</pattern></defs>${bgRect}<rect width="${w}" height="${h}" fill="url(#p)"/></svg>`;
  return { svg, dataUrl: encodeSvg(svg) };
}

export function buildStarburstSvg(options: {
  mode: 'rays' | 'radar' | 'burst';
  color: string;
  count?: number;
  innerRatio?: number;
  size?: number;
}): { svg: string; dataUrl: string } {
  const size = Math.max(120, Math.round(options.size ?? 280));
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.46;
  const col = normalizeHex(options.color, '#F59E0B');
  const count = clamp(Math.round(options.count ?? 12), 4, 36);
  const inner = clamp(options.innerRatio ?? 0.38, 0.08, 0.85) * maxR;

  let content = '';
  if (options.mode === 'rays') {
    const segs: string[] = [];
    for (let i = 0; i < count; i++) {
      const a1 = (i * Math.PI * 2) / count;
      const a2 = a1 + Math.PI / count;
      const x1 = (cx + Math.cos(a1) * maxR).toFixed(1);
      const y1 = (cy + Math.sin(a1) * maxR).toFixed(1);
      const x2 = (cx + Math.cos(a2) * maxR).toFixed(1);
      const y2 = (cy + Math.sin(a2) * maxR).toFixed(1);
      segs.push(`<path d="M ${cx} ${cy} L ${x1} ${y1} A ${maxR.toFixed(1)} ${maxR.toFixed(1)} 0 0 1 ${x2} ${y2} Z" fill="${col}" fill-opacity="0.88"/>`);
    }
    content = segs.join('');
  } else if (options.mode === 'radar') {
    const rings = Math.max(3, Math.min(8, Math.round(count / 2)));
    const els: string[] = [];
    for (let r = 1; r <= rings; r++) {
      els.push(`<circle cx="${cx}" cy="${cy}" r="${((maxR * r) / rings).toFixed(1)}" fill="none" stroke="${col}" stroke-width="1.5" stroke-opacity="${(0.25 + (r / rings) * 0.65).toFixed(2)}"/>`);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      els.push(`<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(a) * maxR).toFixed(1)}" y2="${(cy + Math.sin(a) * maxR).toFixed(1)}" stroke="${col}" stroke-width="1" stroke-opacity="0.45"/>`);
    }
    content = els.join('');
  } else {
    const pts: string[] = [];
    const total = count * 2;
    for (let i = 0; i < total; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / total;
      const r = i % 2 === 0 ? maxR : inner;
      pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
    }
    content = `<polygon points="${pts.join(' ')}" fill="${col}"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${content}</svg>`;
  return { svg, dataUrl: encodeSvg(svg) };
}

export interface ShadeStep {
  step: number;
  hex: string;
}

export function buildShadeScale(baseHex: string): ShadeStep[] {
  const [h, s] = hexToHsv(normalizeHex(baseHex, '#0D99FF'));
  const sat = Math.max(0.18, s);
  const steps: Array<{ step: number; sMul: number; v: number }> = [
    { step: 50, sMul: 0.16, v: 0.99 },
    { step: 100, sMul: 0.28, v: 0.96 },
    { step: 200, sMul: 0.45, v: 0.92 },
    { step: 300, sMul: 0.65, v: 0.87 },
    { step: 400, sMul: 0.84, v: 0.81 },
    { step: 500, sMul: 1.0, v: 0.74 },
    { step: 600, sMul: 1.05, v: 0.62 },
    { step: 700, sMul: 1.08, v: 0.48 },
    { step: 800, sMul: 1.1, v: 0.34 },
    { step: 900, sMul: 1.12, v: 0.21 },
  ];
  return steps.map(({ step, sMul, v }) => ({
    step,
    hex: hsvToHex(h, clamp(sat * sMul, 0.05, 1), v),
  }));
}

export interface TypeScaleStep {
  label: string;
  size: number;
  weight: string;
  sample: string;
}

export function buildTypeScale(baseSize = 16, ratio = 1.25): TypeScaleStep[] {
  const b = clamp(baseSize, 12, 24);
  const r = clamp(ratio, 1.1, 1.618);
  const round = (n: number) => Math.round(n);
  return [
    { label: 'Display', size: round(b * Math.pow(r, 4)), weight: '700', sample: 'Título Display' },
    { label: 'H1', size: round(b * Math.pow(r, 3)), weight: '700', sample: 'Cabeçalho Principal' },
    { label: 'H2', size: round(b * Math.pow(r, 2)), weight: '600', sample: 'Subtítulo de Seção' },
    { label: 'H3', size: round(b * r), weight: '600', sample: 'Título de Card' },
    { label: 'Body', size: round(b), weight: '400', sample: 'Texto de corpo legível e equilibrado.' },
    { label: 'Caption', size: Math.max(10, round(b / r)), weight: '500', sample: 'LEGENDA OU RÓTULO AUXILIAR' },
  ];
}

// Authentic Code 39 symbology table (9 bars/spaces: n=narrow, w=wide)
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', A: 'wnnnnwnnw', B: 'nnwnnwnnw',
  C: 'wnwnnwnnn', D: 'nnnnwwnnw', E: 'wnnnwwnnn', F: 'nnwnwwnnn',
  G: 'nnnnnwwnw', H: 'wnnnnwwnn', I: 'nnwnnwwnn', J: 'nnnnwwwnn',
  K: 'wnnnnnnww', L: 'nnwnnnnww', M: 'wnwnnnnwn', N: 'nnnnwnnww',
  O: 'wnnnwnnwn', P: 'nnwnwnnwn', Q: 'nnnnnnwww', R: 'wnnnnnwwn',
  S: 'nnwnnnwwn', T: 'nnnnwnwwn', U: 'wwnnnnnnw', V: 'nwwnnnnnw',
  W: 'wwwnnnnnn', X: 'nwnnwnnnw', Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn',
};

export function buildCode39Svg(options: {
  text: string;
  color?: string;
  bg?: string;
  height?: number;
  showLabel?: boolean;
}): { svg: string; dataUrl: string; encoded: string } {
  const clean = (options.text || 'FORMA-2025')
    .toUpperCase()
    .split('')
    .filter((ch) => ch !== '*' && CODE39_MAP[ch])
    .join('')
    .slice(0, 20) || 'FORMA-2025';
  const encoded = `*${clean}*`;
  const narrow = 2;
  const wide = 5;
  const barH = clamp(Math.round(options.height ?? 72), 36, 140);
  const padX = 14;
  const padY = 12;
  const labelH = options.showLabel === false ? 0 : 22;
  const fg = normalizeHex(options.color, '#111827');
  const bg = options.bg ? normalizeHex(options.bg, '#FFFFFF') : '#FFFFFF';

  let cursor = padX;
  const rects: string[] = [];
  for (let c = 0; c < encoded.length; c++) {
    const pattern = CODE39_MAP[encoded[c]];
    for (let i = 0; i < 9; i++) {
      const w = pattern[i] === 'w' ? wide : narrow;
      if (i % 2 === 0) {
        rects.push(`<rect x="${cursor}" y="${padY}" width="${w}" height="${barH}" fill="${fg}"/>`);
      }
      cursor += w;
    }
    cursor += narrow; // inter-character gap
  }

  const totalW = cursor - narrow + padX;
  const totalH = padY + barH + labelH + padY;
  const labelEl =
    options.showLabel === false
      ? ''
      : `<text x="${(totalW / 2).toFixed(1)}" y="${padY + barH + 17}" text-anchor="middle" font-family="monospace" font-size="13" font-weight="600" letter-spacing="2" fill="${fg}">${clean}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}"><rect width="${totalW}" height="${totalH}" rx="8" fill="${bg}"/>${rects.join('')}${labelEl}</svg>`;
  return { svg, dataUrl: encodeSvg(svg), encoded };
}

export function matchHex(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  return normalizeHex(a, '#000000') === normalizeHex(b, '#FFFFFF');
}

