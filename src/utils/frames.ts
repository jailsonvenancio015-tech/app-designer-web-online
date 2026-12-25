import type { CanvasObject } from '../types/editor';

const isPointInsideFrame = (frame: CanvasObject, x: number, y: number): boolean => {
  const rad = -((frame.rotation || 0) * Math.PI) / 180;
  const cx = frame.x + frame.w / 2;
  const cy = frame.y + frame.h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const lx = rad === 0 ? dx : dx * Math.cos(rad) - dy * Math.sin(rad);
  const ly = rad === 0 ? dy : dx * Math.sin(rad) + dy * Math.cos(rad);
  return lx >= -frame.w / 2 && lx <= frame.w / 2 && ly >= -frame.h / 2 && ly <= frame.h / 2;
};

/**
 * Clamped [tl, tr, br, bl] corner radii matching CSS border-radius rules.
 */
export function getFrameCornerRadii(frame: CanvasObject): [number, number, number, number] {
  const raw: [number, number, number, number] = frame.corners
    ? [frame.corners[0] || 0, frame.corners[1] || 0, frame.corners[2] || 0, frame.corners[3] || 0]
    : [frame.radius || 0, frame.radius || 0, frame.radius || 0, frame.radius || 0];
  const clamped = raw.map((v) => Math.max(0, v)) as [number, number, number, number];
  const maxDim = Math.max(0, Math.min(frame.w, frame.h));
  const scale = Math.min(
    1,
    clamped[0] + clamped[1] > 0 ? frame.w / (clamped[0] + clamped[1]) : 1,
    clamped[2] + clamped[3] > 0 ? frame.w / (clamped[2] + clamped[3]) : 1,
    clamped[0] + clamped[3] > 0 ? frame.h / (clamped[0] + clamped[3]) : 1,
    clamped[1] + clamped[2] > 0 ? frame.h / (clamped[1] + clamped[2]) : 1,
    maxDim / 2 > 0 ? 1 : 0
  );
  return clamped.map((v) => Math.round(v * scale * 10) / 10) as [number, number, number, number];
}

export function getFrameBorderRadiusCSS(frame: CanvasObject): string {
  const [tl, tr, br, bl] = getFrameCornerRadii(frame);
  return `${tl}px ${tr}px ${br}px ${bl}px`;
}

export function hasGlassEffect(obj: CanvasObject): boolean {
  return Boolean(obj.effects?.some((fx) => fx.enabled && fx.type === 'glass'));
}

/**
 * Checks whether setting `candidateParentId` as parent of `objId` would create a cycle.
 */
export function wouldCreateCycle(
  objId: string,
  candidateParentId: string,
  all: CanvasObject[]
): boolean {
  if (objId === candidateParentId) return true;
  const byId = new Map(all.map((o) => [o.id, o]));
  let cur: string | null | undefined = candidateParentId;
  const seen = new Set<string>();
  while (cur) {
    if (cur === objId) return true;
    if (seen.has(cur)) return true;
    seen.add(cur);
    const node = byId.get(cur);
    if (!node) break;
    cur = node.parentId;
  }
  return false;
}

/**
 * Figma-style parenting:
 * 1. Explicit `obj.parentId === null` means the layer is explicitly outside any frame.
 * 2. Explicit `obj.parentId === '<id>'` pins the layer inside that frame (even if larger than the frame!).
 * 3. Legacy `obj.parentId === undefined` uses implicit center-inside-topmost-larger-frame lookup.
 */
export function frameOf(obj: CanvasObject, all: CanvasObject[]): CanvasObject | undefined {
  if (obj.parentId === null) return undefined;
  if (typeof obj.parentId === 'string') {
    const explicit = all.find((f) => f.id === obj.parentId && f.type === 'frame' && f.id !== obj.id);
    if (explicit && !wouldCreateCycle(obj.id, explicit.id, all)) {
      return explicit;
    }
    return undefined;
  }
  const cx = obj.x + obj.w / 2;
  const cy = obj.y + obj.h / 2;
  const area = obj.w * obj.h;
  for (let i = all.length - 1; i >= 0; i--) {
    const f = all[i];
    if (
      f.type === 'frame' &&
      f.id !== obj.id &&
      f.visible &&
      f.w * f.h > area &&
      isPointInsideFrame(f, cx, cy) &&
      !wouldCreateCycle(obj.id, f.id, all)
    ) {
      return f;
    }
  }
  return undefined;
}

/**
 * Returns direct child layers belonging to a given frame.
 */
export function childrenOf(frame: CanvasObject, all: CanvasObject[]): CanvasObject[] {
  return all.filter((o) => frameOf(o, all)?.id === frame.id);
}

/**
 * Returns all ancestor frames ordered from outermost to immediate parent.
 */
export function getFrameAncestors(obj: CanvasObject, all: CanvasObject[]): CanvasObject[] {
  const chain: CanvasObject[] = [];
  const seen = new Set<string>([obj.id]);
  let cur = frameOf(obj, all);
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.push(cur);
    cur = frameOf(cur, all);
  }
  chain.reverse();
  return chain;
}

/**
 * Returns ancestor frames that have clipContent enabled (default true on frames),
 * ordered from outermost to immediate parent.
 */
export function getClippingAncestors(obj: CanvasObject, all: CanvasObject[]): CanvasObject[] {
  return getFrameAncestors(obj, all).filter((f) => f.clipContent !== false);
}

/**
 * Finds the topmost visible frame containing the center of an object being dragged
 * (or dropped), excluding `excludedIds` so frames never drop into themselves or children.
 */
export function findDropTargetFrame(
  centerX: number,
  centerY: number,
  all: CanvasObject[],
  excludedIds: Set<string>
): CanvasObject | undefined {
  for (let i = all.length - 1; i >= 0; i--) {
    const f = all[i];
    if (f.type !== 'frame' || !f.visible || excludedIds.has(f.id)) continue;
    if (isPointInsideFrame(f, centerX, centerY)) {
      return f;
    }
  }
  return undefined;
}

/**
 * Returns objects ordered so each frame is immediately followed by its children,
 * guaranteeing children paint on top of their parent frame.
 */
export function paintOrder(all: CanvasObject[]): CanvasObject[] {
  const kids = new Map<string | undefined, CanvasObject[]>();
  for (const o of all) {
    const parentId = frameOf(o, all)?.id;
    const bucket = kids.get(parentId);
    if (bucket) bucket.push(o);
    else kids.set(parentId, [o]);
  }
  const visited = new Set<string>();
  const walk = (list: CanvasObject[]): CanvasObject[] =>
    list.flatMap((o) => {
      if (visited.has(o.id)) return [];
      visited.add(o.id);
      return [o, ...walk(kids.get(o.id) || [])];
    });
  return walk(kids.get(undefined) || []);
}

/**
 * Computes a world-space CSS polygon clip matching the rotated bounds of a frame
 * when clipContent is enabled.
 */
export function frameClip(obj: CanvasObject, all: CanvasObject[]): string | undefined {
  const f = frameOf(obj, all);
  if (!f || f.clipContent === false) return undefined;
  const rad = ((f.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = f.x + f.w / 2;
  const cy = f.y + f.h / 2;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([ix, iy]) => {
    const x = (ix * f.w) / 2;
    const y = (iy * f.h) / 2;
    return `${(cx + x * cos - y * sin).toFixed(1)}px ${(cy + x * sin + y * cos).toFixed(1)}px`;
  });
  return `polygon(${corners.join(',')})`;
}

/**
 * Checks if a child box touches or crosses any corner curve of a rounded frame.
 */
function touchesRoundedCorner(
  ox: number,
  oy: number,
  ow: number,
  oh: number,
  f: CanvasObject
): boolean {
  const [tl, tr, br, bl] = getFrameCornerRadii(f);
  if (tl > 0 && ox < f.x + tl && oy < f.y + tl) return true;
  if (tr > 0 && ox + ow > f.x + f.w - tr && oy < f.y + tr) return true;
  if (br > 0 && ox + ow > f.x + f.w - br && oy + oh > f.y + f.h - br) return true;
  if (bl > 0 && ox < f.x + bl && oy + oh > f.y + f.h - bl) return true;
  return false;
}

/**
 * Computes a direct CSS `inset(... round ...)` clip-path for an unrotated child inside
 * unrotated clipping ancestor frame(s). Using direct clip-path keeps Chromium's
 * backdrop-filter (Liquid Glass) refracting sibling orbs cleanly!
 */
export function frameLocalInsetClip(
  obj: CanvasObject,
  all: CanvasObject[],
  overrideX?: number,
  overrideY?: number
): string | undefined {
  const ancestors = getClippingAncestors(obj, all);
  if (!ancestors.length) return undefined;
  if ((obj.rotation || 0) !== 0) return undefined;
  if (ancestors.some((a) => (a.rotation || 0) !== 0)) return undefined;

  const ox = overrideX ?? obj.x;
  const oy = overrideY ?? obj.y;

  // Intersect all unrotated clipping ancestor frames
  let minX = -Infinity;
  let minY = -Infinity;
  let maxX = Infinity;
  let maxY = Infinity;
  let rTL = 0;
  let rTR = 0;
  let rBR = 0;
  let rBL = 0;

  for (const f of ancestors) {
    const [tl, tr, br, bl] = getFrameCornerRadii(f);
    if (f.x > minX) {
      minX = f.x;
      rTL = tl;
      rBL = bl;
    } else if (f.x === minX) {
      rTL = Math.max(rTL, tl);
      rBL = Math.max(rBL, bl);
    }
    if (f.y > minY) {
      minY = f.y;
      rTL = Math.max(rTL, tl);
      rTR = Math.max(rTR, tr);
    }
    if (f.x + f.w < maxX) {
      maxX = f.x + f.w;
      rTR = Math.max(rTR, tr);
      rBR = Math.max(rBR, br);
    }
    if (f.y + f.h < maxY) {
      maxY = f.y + f.h;
      rBR = Math.max(rBR, br);
      rBL = Math.max(rBL, bl);
    }
  }

  const top = Math.max(0, minY - oy);
  const left = Math.max(0, minX - ox);
  const right = Math.max(0, ox + obj.w - maxX);
  const bottom = Math.max(0, oy + obj.h - maxY);

  const cornerHit = ancestors.some((f) => touchesRoundedCorner(ox, oy, obj.w, obj.h, f));
  if (top === 0 && left === 0 && right === 0 && bottom === 0 && !cornerHit) {
    return undefined;
  }

  // Only apply frame corner radius on corners that actually coincide with the clipped frame corner
  const clipLeft = ox + left;
  const clipTop = oy + top;
  const clipRight = ox + obj.w - right;
  const clipBottom = oy + obj.h - bottom;

  const eps = 0.5;
  const finalTL = Math.abs(clipLeft - minX) <= eps && Math.abs(clipTop - minY) <= eps ? rTL : 0;
  const finalTR = Math.abs(clipRight - maxX) <= eps && Math.abs(clipTop - minY) <= eps ? rTR : 0;
  const finalBR = Math.abs(clipRight - maxX) <= eps && Math.abs(clipBottom - maxY) <= eps ? rBR : 0;
  const finalBL = Math.abs(clipLeft - minX) <= eps && Math.abs(clipBottom - maxY) <= eps ? rBL : 0;

  const hasRound = finalTL > 0 || finalTR > 0 || finalBR > 0 || finalBL > 0;
  const roundPart = hasRound ? ` round ${finalTL}px ${finalTR}px ${finalBR}px ${finalBL}px` : '';
  return `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px${roundPart})`;
}

/**
 * Decides whether a child inside clipping ancestor frame(s) should use real
 * `overflow: hidden` frame-aligned clip wrapper(s) for 100% geometric accuracy.
 * Keeps unrotated Liquid Glass cards unwrapped so Chromium backdrop-filter stays live!
 */
export function needsFrameClipWrapper(
  obj: CanvasObject,
  all: CanvasObject[],
  hasOwnClipPath = false
): boolean {
  const ancestors = getClippingAncestors(obj, all);
  if (!ancestors.length) return false;

  // Rotated child, rotated frame, or child with its own polygon clipPath always needs wrapper clipping
  if ((obj.rotation || 0) !== 0) return true;
  if (ancestors.some((f) => (f.rotation || 0) !== 0)) return true;
  if (hasOwnClipPath) return true;

  // Keep unrotated Liquid Glass cards on direct CSS inset() clip so backdrop-filter refracts siblings cleanly
  if (hasGlassEffect(obj)) return false;

  // Non-glass elements (images, orbs, rectangles, text, icons) use exact rounded overflow:hidden wrappers
  // so edges AND curved rounded corners clip 100% pixel-accurately like real Figma (including during live drag!)
  return true;
}
