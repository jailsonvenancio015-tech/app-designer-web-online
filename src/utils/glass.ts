import type { CSSProperties } from 'react';
import type { CanvasObject, EffectItem, GlassWarpMode } from '../types/editor';
import { clamp, hexToRgba, lensRefractionMapUrl } from './geometry';

export const GLASS_WARP_LABELS: Record<GlassWarpMode, string> = {
  bezel: 'Borda (Liquid)',
  convex: 'Convexa (Lupa)',
  concave: 'Côncava (Vale)',
  wave: 'Onda fluida',
  ripple: 'Gota (Anéis)',
  prism: 'Prisma facetado',
  cylinder: 'Cilindro (Ripas)',
  liquid: 'Líquido orgânico',
};

export interface GlassVisualResult {
  svgFilter: string | null;
  backdropFilter: string | null;
  shadows: string[];
  borderOverride: string | undefined;
  overlays: Array<{ className?: string; style: CSSProperties }>;
}

/**
 * Generates an SVG displacement map data URL for the requested optical warp mode.
 * Pure string function safe to unit-test in Node.
 */
export function buildGlassWarpMapUrl(
  mode: GlassWarpMode,
  w: number,
  h: number,
  r: number,
  edge: number
): string {
  const safeW = Math.max(20, Math.round(w));
  const safeH = Math.max(20, Math.round(h));
  const safeR = clamp(r, 0, Math.min(safeW, safeH) / 2);
  const safeEdge = clamp(edge, 2, Math.min(safeW, safeH) / 2);

  if (mode === 'bezel') {
    return lensRefractionMapUrl(safeW, safeH, safeR, safeEdge);
  }

  const all = `width="${safeW}" height="${safeH}"`;
  const encode = (inner: string) =>
    'data:image/svg+xml,' +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${all}>${inner}</svg>`);

  if (mode === 'convex' || mode === 'concave') {
    const inv = mode === 'concave';
    const x1 = inv ? '#008080' : '#ff8080';
    const x2 = inv ? '#ff8080' : '#008080';
    const y1 = inv ? '#800080' : '#80ff80';
    const y2 = inv ? '#80ff80' : '#800080';
    return encode(
      `<defs>` +
        `<linearGradient id="cx" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${x1}"/><stop offset="50%" stop-color="#808080"/><stop offset="100%" stop-color="${x2}"/></linearGradient>` +
        `<linearGradient id="cy" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${y1}"/><stop offset="50%" stop-color="#808080"/><stop offset="100%" stop-color="${y2}"/></linearGradient>` +
        `<radialGradient id="mask" cx="50%" cy="50%" r="52%"><stop offset="0%" stop-color="#fff" stop-opacity="1"/><stop offset="85%" stop-color="#fff" stop-opacity="0.7"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></radialGradient>` +
      `</defs>` +
      `<rect ${all} fill="#808080"/>` +
      `<rect ${all} fill="url(#cx)" opacity="0.9"/>` +
      `<rect ${all} fill="url(#cy)" opacity="0.9" style="mix-blend-mode:overlay"/>` +
      `<rect ${all} fill="#808080" opacity="0.25"/>` +
      `<rect ${all} fill="url(#mask)" opacity="0.08"/>`
    );
  }

  if (mode === 'wave') {
    const bands = Math.max(3, Math.round(clamp(safeH / Math.max(18, safeEdge * 1.4), 3, 12)));
    const stops: string[] = [];
    for (let i = 0; i <= bands; i++) {
      const pct = Math.round((i / bands) * 100);
      const col = i % 2 === 0 ? '#f0a080' : '#205080';
      stops.push(`<stop offset="${pct}%" stop-color="${col}"/>`);
    }
    return encode(
      `<defs><linearGradient id="wv" x1="0%" y1="0%" x2="100%" y2="100%">${stops.join('')}</linearGradient></defs>` +
      `<rect ${all} fill="#808080"/>` +
      `<rect ${all} fill="url(#wv)" opacity="0.88" style="filter:blur(${Math.max(2, Math.round(safeEdge * 0.25))}px)"/>`
    );
  }

  if (mode === 'ripple') {
    const rings = Math.max(4, Math.round(clamp(Math.min(safeW, safeH) / Math.max(16, safeEdge * 1.3), 4, 10)));
    const stops: string[] = [];
    for (let i = 0; i <= rings; i++) {
      const pct = Math.round((i / rings) * 100);
      const rCol = i % 2 === 0 ? 235 : 30;
      const gCol = i % 2 === 0 ? 210 : 55;
      stops.push(`<stop offset="${pct}%" stop-color="rgb(${rCol},${gCol},128)"/>`);
    }
    return encode(
      `<defs><radialGradient id="rp" cx="50%" cy="50%" r="60%">${stops.join('')}</radialGradient></defs>` +
      `<rect ${all} fill="#808080"/>` +
      `<rect ${all} fill="url(#rp)" opacity="0.92" style="filter:blur(2px)"/>`
    );
  }

  if (mode === 'prism') {
    const facets = Math.max(5, Math.round(clamp(safeW / Math.max(20, safeEdge * 1.5), 5, 16)));
    const fw = safeW / facets;
    const rects: string[] = [];
    for (let i = 0; i < facets; i++) {
      const red = i % 3 === 0 ? 245 : i % 3 === 1 ? 128 : 25;
      const grn = i % 2 === 0 ? 225 : 40;
      rects.push(
        `<rect x="${(i * fw).toFixed(1)}" y="0" width="${(fw + 0.6).toFixed(1)}" height="${safeH}" fill="rgb(${red},${grn},128)"/>`
      );
    }
    return encode(
      `<rect ${all} fill="#808080"/>` +
      `<g opacity="0.92">${rects.join('')}</g>`
    );
  }

  if (mode === 'cylinder') {
    const ribs = Math.max(6, Math.round(clamp(safeW / Math.max(10, safeEdge * 0.8), 6, 28)));
    const rw = safeW / ribs;
    const grad =
      `<linearGradient id="cyl" x1="0%" y1="0%" x2="100%" y2="0%">` +
      `<stop offset="0%" stop-color="#188080"/><stop offset="28%" stop-color="#608080"/>` +
      `<stop offset="50%" stop-color="#808080"/><stop offset="72%" stop-color="#a88080"/>` +
      `<stop offset="100%" stop-color="#e88080"/></linearGradient>`;
    const bars: string[] = [];
    for (let i = 0; i < ribs; i++) {
      bars.push(`<rect x="${(i * rw).toFixed(1)}" y="0" width="${(rw + 0.4).toFixed(1)}" height="${safeH}" fill="url(#cyl)"/>`);
    }
    return encode(`<defs>${grad}</defs><rect ${all} fill="#808080"/>${bars.join('')}`);
  }

  // liquid: multi-blob organic refractive map
  return encode(
    `<defs>` +
      `<radialGradient id="l1" cx="28%" cy="32%" r="48%"><stop offset="0%" stop-color="#f54080"/><stop offset="100%" stop-color="#808080" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="l2" cx="72%" cy="68%" r="50%"><stop offset="0%" stop-color="#18d880"/><stop offset="100%" stop-color="#808080" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="l3" cx="65%" cy="22%" r="42%"><stop offset="0%" stop-color="#402080"/><stop offset="100%" stop-color="#808080" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="l4" cx="25%" cy="78%" r="44%"><stop offset="0%" stop-color="#e8d080"/><stop offset="100%" stop-color="#808080" stop-opacity="0"/></radialGradient>` +
    `</defs>` +
    `<rect ${all} fill="#808080"/>` +
    `<rect ${all} fill="url(#l1)" style="filter:blur(${Math.max(4, Math.round(safeEdge * 0.4))}px)"/>` +
    `<rect ${all} fill="url(#l2)" style="filter:blur(${Math.max(4, Math.round(safeEdge * 0.4))}px)"/>` +
    `<rect ${all} fill="url(#l3)" style="filter:blur(${Math.max(4, Math.round(safeEdge * 0.35))}px)"/>` +
    `<rect ${all} fill="url(#l4)" style="filter:blur(${Math.max(4, Math.round(safeEdge * 0.35))}px)"/>`
  );
}

/**
 * Pure computation of all Liquid Glass visuals.
 * CRITICAL DESIGN CONTRACT:
 * `glassOpacity` ONLY adjusts the translucent body veil (`bodyVeil`).
 * It NEVER weakens or removes refraction, warp distortion, frost blur, dispersion,
 * specular highlight, rim glow, iridescence, caustics, grain, bevel depth, or color optics.
 */
export function computeGlassVisuals(
  obj: Pick<CanvasObject, 'id' | 'type' | 'w' | 'h' | 'radius'>,
  fx: EffectItem,
  opts: { isDragging?: boolean; highQualityDrag?: boolean } = {}
): GlassVisualResult {
  const isDragging = Boolean(opts.isDragging);
  const highQualityDrag = Boolean(opts.highQualityDrag);

  // Surface veil opacity ONLY — never multiplied into any optical effect!
  const bodyOp = clamp((fx.glassOpacity ?? 35) / 100, 0, 1);
  const bodyColor = fx.bodyColor || '#FFFFFF';

  const ang = fx.lightAngle ?? -45;
  const far = clamp((fx.lightDist ?? 70) / 100, 0, 1);
  const rad = (ang * Math.PI) / 180;

  // All optical parameters act independently of bodyOp!
  const gloss = clamp(((fx.specular ?? fx.gloss) ?? 82) / 100, 0, 1);
  const sharp = clamp((fx.specularSharpness ?? 50) / 100, 0, 1);
  const refr = clamp((fx.refraction ?? fx.lens ?? 80) / 100, 0, 1);
  const depth = clamp(fx.depth ?? 22, 0, 100);
  const thickness = clamp(fx.thickness ?? 0, 0, 40);
  const disp = clamp((fx.dispersion ?? 50) / 100, 0, 1);
  const dispAng = ((fx.dispersionAngle ?? 0) * Math.PI) / 180;
  const frost = Math.max(0, fx.frost ?? 6);
  const sat = clamp(fx.sat ?? 145, 0, 300);
  const bright = clamp(fx.bright ?? 110, 30, 220);
  const contrast = clamp(fx.contrast ?? 100, 40, 220);
  const hue = clamp(fx.hue ?? 0, -180, 180);
  const rimWidth = clamp(fx.rim ?? 2, 0, 14);
  const rimColor = fx.rimColor || '#FFFFFF';
  const iridescence = clamp((fx.iridescence ?? 0) / 100, 0, 1);
  const caustics = clamp((fx.caustics ?? 0) / 100, 0, 1);
  const innerGlare = clamp((fx.innerGlare ?? 0) / 100, 0, 1);
  const grain = clamp((fx.glassGrain ?? 0) / 100, 0, 1);

  const warpMode: GlassWarpMode = fx.warpMode || 'bezel';
  const warpX = clamp(fx.warpX ?? 100, 10, 300) / 100;
  const warpY = clamp(fx.warpY ?? 100, 10, 300) / 100;
  const warpSeed = Math.round(fx.warpSeed ?? 7);
  const distortion = clamp(fx.distortion ?? 0, 0, 150);
  const waveScale = Math.max(1, fx.wave ?? 35);
  const lensStrength = clamp(fx.lens ?? fx.refraction ?? 55, 0, 150);

  const shadows: string[] = [];
  const overlays: Array<{ className?: string; style: CSSProperties }> = [];
  let svgFilter: string | null = null;
  let backdropFilter: string | null = null;

  const opticalTail =
    `saturate(${Math.round(sat)}%) brightness(${Math.round(bright)}%)` +
    (contrast !== 100 ? ` contrast(${Math.round(contrast)}%)` : '') +
    (hue !== 0 ? ` hue-rotate(${Math.round(hue)}deg)` : '');

  // SVG Refraction / Warp / Chromatic Dispersion — ALWAYS active regardless of bodyOp!
  if (!isDragging || highQualityDrag) {
    const fid = `glass-${obj.id}`;
    const str = lensStrength * 2.2;
    const ab = (fx.dispersion ?? 50) * 0.24;
    const hasNoise = distortion > 0 || Boolean(fx.ribbed);
    const baseFreqX = (0.3 / waveScale) * warpX;
    const baseFreqY = (0.3 / waveScale) * (fx.ribbed ? 0.025 : warpY);
    const noiseScale = fx.ribbed && distortion === 0 ? 18 : distortion * 1.45;
    const noiseNode = hasNoise
      ? `<feTurbulence type="fractalNoise" baseFrequency="${baseFreqX.toFixed(3)} ${baseFreqY.toFixed(3)}" numOctaves="2" seed="${warpSeed}" result="n"/>` +
        `<feDisplacementMap in="SourceGraphic" in2="n" scale="${noiseScale.toFixed(1)}" xChannelSelector="R" yChannelSelector="G" result="w"/>`
      : '';

    const ch = (k: number, row: string) =>
      `<feDisplacementMap in="${hasNoise ? 'w' : 'SourceGraphic'}" in2="map" scale="${(str + ab * (2 - k)).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/>` +
      `<feColorMatrix values="${row} 0 0 0 1 0" result="c${k}"/>`;

    const rCorner = Math.min(obj.type === 'ellipse' ? 999 : obj.radius || 0, obj.w / 2, obj.h / 2);
    const mapUrl = buildGlassWarpMapUrl(warpMode, obj.w, obj.h, rCorner, fx.edge ?? 28);

    svgFilter =
      `<filter id="${fid}" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">` +
      noiseNode +
      `<feImage href="${mapUrl}" x="0" y="0" width="${Math.max(1, obj.w)}" height="${Math.max(1, obj.h)}" preserveAspectRatio="none" result="map"/>` +
      ch(0, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0') +
      ch(1, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0') +
      ch(2, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0') +
      `<feBlend in="c0" in2="c1" mode="screen"/><feBlend in2="c2" mode="screen"/>` +
      `</filter>`;

    const halfBlur = Math.max(0, frost * 0.52);
    backdropFilter = `blur(${halfBlur.toFixed(1)}px) url(#${fid}) blur(${halfBlur.toFixed(1)}px) ${opticalTail}`;
  } else {
    backdropFilter = `blur(${frost.toFixed(1)}px) ${opticalTail}`;
  }

  // Shadows & bevel depth — independent of bodyOp
  const lx = Math.cos(rad) * (depth * 0.45);
  const ly = Math.sin(rad) * (depth * 0.45);
  shadows.push(
    `inset ${lx.toFixed(1)}px ${ly.toFixed(1)}px ${(depth * 0.9 + 2).toFixed(1)}px rgba(255,255,255,${(gloss * 0.52).toFixed(2)})`
  );
  shadows.push(
    `inset ${(-lx).toFixed(1)}px ${(-ly).toFixed(1)}px ${(depth * 1.1 + 4).toFixed(1)}px rgba(0,0,0,${(0.16 + depth * 0.0042).toFixed(2)})`
  );

  // Directional chromatic fringe along the dispersion angle
  if (disp > 0.02) {
    const dx = Math.cos(dispAng) * (2 + disp * 2);
    const dy = Math.sin(dispAng) * (2 + disp * 2);
    shadows.push(`inset ${dx.toFixed(1)}px ${dy.toFixed(1)}px ${Math.round(8 + disp * 12)}px rgba(0,229,255,${(disp * 0.34).toFixed(2)})`);
    shadows.push(`inset ${(-dx).toFixed(1)}px ${(-dy).toFixed(1)}px ${Math.round(8 + disp * 12)}px rgba(255,64,129,${(disp * 0.30).toFixed(2)})`);
  }

  // Physical glass slab thickness lip (3D bevel extrusion)
  if (thickness > 0) {
    const steps = Math.min(6, Math.max(2, Math.ceil(thickness / 6)));
    for (let i = 1; i <= steps; i++) {
      const dist = ((thickness / steps) * i).toFixed(1);
      shadows.push(`0 ${dist}px 0 rgba(255,255,255,${(0.08 + gloss * 0.08).toFixed(2)})`);
    }
    shadows.push(`0 ${(thickness + 6).toFixed(0)}px ${(thickness + 26).toFixed(0)}px rgba(0,0,0,0.34)`);
  } else {
    shadows.push(`${Math.round(-Math.sin(rad) * 14)}px ${Math.round(Math.cos(rad) * 14)}px 34px rgba(0,0,0,0.32)`);
  }

  const borderOverride = `1px solid ${hexToRgba(rimColor, clamp(0.18 + gloss * 0.34, 0.12, 0.85))}`;

  // 1. PURE GLASS BODY VEIL — ONLY layer governed by glassOpacity!
  // At 0% = crystal clear invisible glass with ALL optical effects active.
  // At 100% = rich dense frosted/milky glass plate with ALL optical effects active.
  if (bodyOp > 0.005) {
    overlays.push({
      className: 'glass-body-veil',
      style: {
        background: `linear-gradient(${ang + 180}deg, ${hexToRgba(bodyColor, bodyOp * 0.56)} 0%, ${hexToRgba(bodyColor, bodyOp * 0.38)} 50%, ${hexToRgba(bodyColor, bodyOp * 0.5)} 100%)`,
      },
    });
  }

  // 2. Specular highlight & sheen — independent of bodyOp
  const p = 50 + Math.sin(rad) * (20 + far * 30);
  const q = 50 - Math.cos(rad) * (20 + far * 30);
  const stopTight = Math.round(68 - far * 24 - sharp * 24);
  const white = (v: number) => `rgba(255,255,255,${clamp(v * gloss, 0, 1).toFixed(2)})`;
  overlays.push({
    className: 'glass-specular',
    style: {
      background:
        `radial-gradient(ellipse at ${p.toFixed(1)}% ${q.toFixed(1)}%, ${white(0.46 + sharp * 0.2)}, transparent ${Math.max(18, stopTight)}%),` +
        `radial-gradient(ellipse at ${(100 - p).toFixed(1)}% ${(100 - q).toFixed(1)}%, ${white(0.22)}, transparent 40%),` +
        `linear-gradient(${ang + 180}deg, rgba(255,255,255,${(gloss * 0.28).toFixed(2)}) 0%, rgba(255,255,255,${(refr * 0.06).toFixed(2)}) 42%, transparent 72%)`,
      mixBlendMode: 'screen',
    },
  });

  // 3. Inner curved glare band
  if (innerGlare > 0.01) {
    overlays.push({
      className: 'glass-glare',
      style: {
        background: `linear-gradient(${ang + 145}deg, transparent 22%, rgba(255,255,255,${(innerGlare * 0.42).toFixed(2)}) 34%, rgba(255,255,255,${(innerGlare * 0.08).toFixed(2)}) 44%, transparent 56%)`,
        mixBlendMode: 'screen',
      },
    });
  }

  // 4. Iridescence / holographic rainbow sheen
  if (iridescence > 0.01) {
    overlays.push({
      className: 'glass-iridescence',
      style: {
        background: `conic-gradient(from ${ang + 40}deg at ${p.toFixed(0)}% ${q.toFixed(0)}%, rgba(255,0,128,${(iridescence * 0.28).toFixed(2)}), rgba(255,190,11,${(iridescence * 0.22).toFixed(2)}), rgba(0,245,212,${(iridescence * 0.28).toFixed(2)}), rgba(0,187,249,${(iridescence * 0.26).toFixed(2)}), rgba(155,93,229,${(iridescence * 0.28).toFixed(2)}), rgba(255,0,128,${(iridescence * 0.28).toFixed(2)}))`,
        mixBlendMode: 'color-dodge',
        opacity: clamp(0.35 + iridescence * 0.65, 0, 1),
      },
    });
  }

  // 5. Caustics (refracted underwater light pools)
  if (caustics > 0.01) {
    const cx1 = 22 + Math.sin(rad) * 14;
    const cy1 = 76 - Math.cos(rad) * 12;
    const cx2 = 78 - Math.sin(rad) * 12;
    const cy2 = 24 + Math.cos(rad) * 14;
    overlays.push({
      className: 'glass-caustics',
      style: {
        background:
          `radial-gradient(ellipse 46% 24% at ${cx1.toFixed(1)}% ${cy1.toFixed(1)}%, rgba(255,255,255,${(caustics * 0.42).toFixed(2)}), rgba(56,189,248,${(caustics * 0.22).toFixed(2)}) 45%, transparent 75%),` +
          `radial-gradient(ellipse 38% 18% at ${cx2.toFixed(1)}% ${cy2.toFixed(1)}%, rgba(255,255,255,${(caustics * 0.34).toFixed(2)}), rgba(192,132,252,${(caustics * 0.18).toFixed(2)}) 48%, transparent 76%)`,
        mixBlendMode: 'screen',
      },
    });
  }

  // 6. Micro-grain frosted crystal texture
  if (grain > 0.01) {
    overlays.push({
      className: 'glass-grain',
      style: {
        backgroundImage: `radial-gradient(rgba(255,255,255,${(grain * 0.35).toFixed(2)}) 0.65px, transparent 0.7px), radial-gradient(rgba(0,0,0,${(grain * 0.22).toFixed(2)}) 0.55px, transparent 0.65px)`,
        backgroundSize: '3px 3px, 5px 5px',
        backgroundPosition: '0 0, 1.5px 2px',
        mixBlendMode: 'overlay',
      },
    });
  }

  // 7. Fresnel rim edge glow — independent of bodyOp
  if (rimWidth > 0) {
    const rimA = (v: number) => hexToRgba(rimColor, clamp(v * Math.max(0.25, gloss), 0, 1));
    overlays.push({
      className: 'glass-rim',
      style: {
        padding: `${rimWidth}px`,
        background: `conic-gradient(from ${ang}deg, ${rimA(0.95)}, ${rimA(0.08)} 70deg, ${rimA(0.14)} 120deg, ${rimA(0.78)} 180deg, ${rimA(0.1)} 240deg, ${rimA(0.08)} 290deg, ${rimA(0.95)})`,
        WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
        WebkitMaskComposite: 'xor',
        maskComposite: 'exclude',
      },
    });
  }

  // 8. Independent glass color tint & blend mode
  if ((fx.tintAmount ?? 0) > 0) {
    overlays.push({
      className: 'glass-tint',
      style: {
        backgroundColor: hexToRgba(fx.tint || '#8B5CF6', clamp((fx.tintAmount ?? 0) / 100, 0, 1)),
        mixBlendMode: (fx.tintBlend || 'soft-light') as CSSProperties['mixBlendMode'],
      },
    });
  }

  return { svgFilter, backdropFilter, shadows, borderOverride, overlays };
}

/**
 * Generates a fresh creative Liquid Glass variation deterministically from a seed number.
 */
export function randomizeGlassEffect(seedInput: number): Partial<EffectItem> {
  const modes: GlassWarpMode[] = ['bezel', 'convex', 'concave', 'wave', 'ripple', 'prism', 'cylinder', 'liquid'];
  const tints = ['#FFFFFF', '#38BDF8', '#A855F7', '#10B981', '#F43F5E', '#F59E0B', '#06B6D4'];
  const s = Math.abs(Math.sin(seedInput * 12.9898) * 43758.5453);
  const pick = (offset: number) => ((s * (offset + 1) * 1.6180339) % 1);
  return {
    warpMode: modes[Math.floor(pick(1) * modes.length)],
    lens: Math.round(35 + pick(2) * 85),
    refraction: Math.round(45 + pick(3) * 55),
    distortion: Math.round(pick(4) * 75),
    wave: Math.round(14 + pick(5) * 70),
    warpX: Math.round(50 + pick(6) * 180),
    warpY: Math.round(50 + pick(7) * 180),
    warpSeed: Math.round(1 + pick(8) * 90),
    dispersion: Math.round(25 + pick(9) * 75),
    dispersionAngle: Math.round(-180 + pick(10) * 360),
    frost: Math.round(2 + pick(11) * 20),
    sat: Math.round(120 + pick(12) * 110),
    bright: Math.round(98 + pick(13) * 30),
    specular: Math.round(60 + pick(14) * 40),
    gloss: Math.round(60 + pick(14) * 40),
    iridescence: Math.round(pick(15) * 75),
    caustics: Math.round(pick(16) * 70),
    innerGlare: Math.round(pick(17) * 60),
    rim: Math.round(1 + pick(18) * 4),
    tint: tints[Math.floor(pick(19) * tints.length)],
    tintAmount: Math.round(pick(20) * 28),
    thickness: Math.round(pick(21) * 12),
  };
}
