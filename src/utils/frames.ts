import type { CanvasObject } from '../types/editor';

const isPointInside = (frame: CanvasObject, x: number, y: number): boolean =>
  x >= frame.x && x <= frame.x + frame.w && y >= frame.y && y <= frame.y + frame.h;

/**
 * Figma-style implicit parenting: returns the topmost visible larger frame
 * containing the center of the given layer.
 */
export function frameOf(obj: CanvasObject, all: CanvasObject[]): CanvasObject | undefined {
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
      isPointInside(f, cx, cy)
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
 * Returns a local CSS inset(...) clip-path for a child layer ONLY when it
 * actually overflows an unrotated parent frame with clipContent enabled.
 * Applying clip-path directly on the child (instead of a wrapper div) keeps
 * Chromium's backdrop-filter working against sibling orbs/layers behind it!
 */
export function frameLocalInsetClip(obj: CanvasObject, all: CanvasObject[]): string | undefined {
  const f = frameOf(obj, all);
  if (!f || f.clipContent === false || (f.rotation || 0) !== 0 || (obj.rotation || 0) !== 0) {
    return undefined;
  }
  const top = Math.max(0, f.y - obj.y);
  const left = Math.max(0, f.x - obj.x);
  const right = Math.max(0, obj.x + obj.w - (f.x + f.w));
  const bottom = Math.max(0, obj.y + obj.h - (f.y + f.h));
  if (top === 0 && left === 0 && right === 0 && bottom === 0) return undefined;
  return `inset(${top.toFixed(1)}px ${right.toFixed(1)}px ${bottom.toFixed(1)}px ${left.toFixed(1)}px)`;
}

