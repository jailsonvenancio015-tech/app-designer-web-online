import type { CanvasObject, DragQualityMode } from '../types/editor';

export interface WorldRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type RenderQualityTier = 'full' | 'reduced' | 'proxy' | 'culled';

/**
 * Converts screen viewport dimensions and camera transform into the visible
 * world-space bounding rectangle, expanded by a screen-space pixel margin
 * (converted back into world coordinates).
 */
export function computeWorldViewport(
  screenWidth: number,
  screenHeight: number,
  panX: number,
  panY: number,
  zoom: number,
  marginPx = 0
): WorldRect {
  const safeZoom = Math.max(0.05, zoom);
  const pad = Math.max(0, marginPx) / safeZoom;
  return {
    left: -panX / safeZoom - pad,
    top: -panY / safeZoom - pad,
    right: (screenWidth - panX) / safeZoom + pad,
    bottom: (screenHeight - panY) / safeZoom + pad,
  };
}

/**
 * Computes an axis-aligned world bounding box for a canvas object,
 * accounting for rotation so rotated layers never get culled prematurely.
 */
export function getObjectAABB(obj: Pick<CanvasObject, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'effects'>): WorldRect {
  const w = Math.max(0, obj.w);
  const h = Math.max(0, obj.h);
  const cx = obj.x + w / 2;
  const cy = obj.y + h / 2;

  const deg = obj.rotation || 0;
  let hw = w / 2;
  let hh = h / 2;
  if (deg !== 0) {
    const rad = (deg * Math.PI) / 180;
    const c = Math.abs(Math.cos(rad));
    const s = Math.abs(Math.sin(rad));
    hw = (w * c + h * s) / 2;
    hh = (w * s + h * c) / 2;
  }

  // Expand slightly for outer drop shadows / glows so they don't clip abruptly at the edge
  let bleed = 0;
  if (obj.effects?.length) {
    for (const fx of obj.effects) {
      if (!fx.enabled) continue;
      if (fx.type === 'drop-shadow' || fx.type === 'glow' || fx.type === 'outline-glow') {
        const b = (fx.blur ?? 20) + (fx.spread ?? 0) + Math.max(Math.abs(fx.x ?? 0), Math.abs(fx.y ?? 0));
        if (b > bleed) bleed = b;
      } else if (fx.type === 'long-shadow') {
        bleed = Math.max(bleed, fx.length ?? 18);
      } else if (fx.type === 'layer-blur') {
        bleed = Math.max(bleed, (fx.amount ?? 8) * 2);
      }
    }
  }
  bleed = Math.min(bleed, 160);

  return {
    left: cx - hw - bleed,
    top: cy - hh - bleed,
    right: cx + hw + bleed,
    bottom: cy + hh + bleed,
  };
}

export function rectsIntersect(a: WorldRect, b: WorldRect): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function isObjectInViewport(
  obj: Pick<CanvasObject, 'x' | 'y' | 'w' | 'h' | 'rotation' | 'effects'>,
  viewport: WorldRect
): boolean {
  return rectsIntersect(getObjectAABB(obj), viewport);
}

/**
 * Determines the rendering quality tier for a canvas object:
 * - 'culled': completely outside the outer viewport margin (hidden, zero SVG/backdrop cost)
 * - 'reduced': in the outer margin ring, zoomed very far out, or panning — drops expensive filters
 * - 'proxy': currently held/dragged/resized in ultra-fast mode — extreme lightweight preview
 * - 'full': resting visible object — full crystal-clear liquid glass, shaders, refraction, shadows
 */
export function getRenderQualityTier(opts: {
  inInnerViewport: boolean;
  inOuterViewport: boolean;
  isHeld: boolean;
  isPanning: boolean;
  isSelected: boolean;
  zoom: number;
  viewportCulling: boolean;
  dragQuality: DragQualityMode;
}): RenderQualityTier {
  const {
    inInnerViewport,
    inOuterViewport,
    isHeld,
    isPanning,
    isSelected,
    zoom,
    viewportCulling,
    dragQuality,
  } = opts;

  // Held / dragged object drops quality dramatically for silky-smooth pointer tracking
  if (isHeld) {
    if (dragQuality === 'ultra-fast') return 'proxy';
    if (dragQuality === 'balanced') return 'reduced';
    return 'full';
  }

  // Far off-screen objects are aggressively culled (unless selected)
  if (viewportCulling && !inOuterViewport && !isSelected) {
    return 'culled';
  }

  // Objects in the outer buffer ring or while panning/zoomed way out use reduced quality
  if (viewportCulling && !inInnerViewport && !isSelected) {
    return 'reduced';
  }
  if (isPanning && dragQuality !== 'full') {
    return 'reduced';
  }
  if (zoom < 0.22 && !isSelected) {
    return 'reduced';
  }

  return 'full';
}

/**
 * Fast shallow check to detect whether an object uses expensive GPU/SVG effects
 * (glass displacement, turbulence noise/grain, backdrop blur, duotone, shaders).
 */
export function hasExpensiveEffects(obj: Pick<CanvasObject, 'effects'>): boolean {
  if (!obj.effects?.length) return false;
  return obj.effects.some(
    (fx) =>
      fx.enabled &&
      (fx.type === 'glass' ||
        fx.type === 'background-blur' ||
        fx.type === 'progressive-blur' ||
        fx.type === 'noise' ||
        fx.type === 'grain' ||
        fx.type === 'duotone' ||
        fx.type === 'shader' ||
        fx.type === 'prism-border')
  );
}
