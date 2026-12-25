import test from 'node:test';
import assert from 'node:assert/strict';
import type { CanvasObject } from '../types/editor';
import {
  childrenOf,
  findDropTargetFrame,
  frameLocalInsetClip,
  frameOf,
  getClippingAncestors,
  getFrameCornerRadii,
  needsFrameClipWrapper,
  paintOrder,
  wouldCreateCycle,
} from './frames';

const baseObj = (overrides: Partial<CanvasObject>): CanvasObject => ({
  id: 'o',
  type: 'rect',
  name: 'Obj',
  x: 0,
  y: 0,
  w: 100,
  h: 100,
  visible: true,
  locked: false,
  opacity: 100,
  rotation: 0,
  radius: 0,
  blendMode: 'normal',
  fill: { enabled: true, color: '#fff', opacity: 100, type: 'solid' },
  stroke: { enabled: false, color: '#000', width: 0, style: 'solid' },
  effects: [],
  ...overrides,
});

test('frameOf uses implicit center-in-frame for legacy objects and explicit parentId when set', () => {
  const frame = baseObj({ id: 'f1', type: 'frame', x: 100, y: 100, w: 300, h: 300, clipContent: true });
  const inside = baseObj({ id: 'c1', x: 120, y: 120, w: 80, h: 80 });
  const outside = baseObj({ id: 'c2', x: 420, y: 120, w: 80, h: 80 });
  const forcedOut = baseObj({ id: 'c3', x: 120, y: 120, w: 80, h: 80, parentId: null });
  const bigInside = baseObj({ id: 'c4', x: 0, y: 0, w: 600, h: 600, parentId: 'f1' });

  const all = [frame, inside, outside, forcedOut, bigInside];
  assert.equal(frameOf(inside, all)?.id, 'f1');
  assert.equal(frameOf(outside, all), undefined);
  assert.equal(frameOf(forcedOut, all), undefined);
  assert.equal(frameOf(bigInside, all)?.id, 'f1');
  assert.deepEqual(
    childrenOf(frame, all).map((o) => o.id),
    ['c1', 'c4']
  );
});

test('wouldCreateCycle prevents frame becoming its own ancestor', () => {
  const a = baseObj({ id: 'a', type: 'frame', x: 0, y: 0, w: 500, h: 500 });
  const b = baseObj({ id: 'b', type: 'frame', x: 20, y: 20, w: 300, h: 300, parentId: 'a' });
  const all = [a, b];
  assert.equal(wouldCreateCycle('a', 'b', all), true);
  assert.equal(wouldCreateCycle('a', 'a', all), true);
  assert.equal(wouldCreateCycle('b', 'a', all), false);
});

test('findDropTargetFrame selects topmost visible frame excluding dragged ids', () => {
  const outer = baseObj({ id: 'outer', type: 'frame', x: 0, y: 0, w: 500, h: 500 });
  const inner = baseObj({ id: 'inner', type: 'frame', x: 50, y: 50, w: 200, h: 200 });
  const hidden = baseObj({ id: 'hidden', type: 'frame', x: 50, y: 50, w: 200, h: 200, visible: false });
  const all = [outer, inner, hidden];

  assert.equal(findDropTargetFrame(100, 100, all, new Set())?.id, 'inner');
  assert.equal(findDropTargetFrame(100, 100, all, new Set(['inner']))?.id, 'outer');
  assert.equal(findDropTargetFrame(600, 600, all, new Set()), undefined);
});

test('getFrameCornerRadii clamps oversized radii to frame bounds', () => {
  const pill = baseObj({ id: 'p', type: 'frame', w: 200, h: 100, radius: 999 });
  assert.deepEqual(getFrameCornerRadii(pill), [50, 50, 50, 50]);
  const asym = baseObj({ id: 'a', type: 'frame', w: 100, h: 100, corners: [80, 80, 20, 20] });
  assert.deepEqual(getFrameCornerRadii(asym), [50, 50, 12.5, 12.5]);
});

test('frameLocalInsetClip clips overflowing AND corner-flush children with rounded corners', () => {
  const frame = baseObj({ id: 'f', type: 'frame', x: 100, y: 100, w: 400, h: 300, radius: 24, clipContent: true });
  const overflowLeft = baseObj({ id: 'c1', x: 60, y: 110, w: 100, h: 100, parentId: 'f' });
  const cornerFlush = baseObj({ id: 'c2', x: 100, y: 100, w: 80, h: 80, parentId: 'f' });
  const safelyInside = baseObj({ id: 'c3', x: 160, y: 160, w: 80, h: 80, parentId: 'f' });
  const unclippedFrame = baseObj({ id: 'fu', type: 'frame', x: 100, y: 100, w: 400, h: 300, radius: 24, clipContent: false });
  const inUnclipped = baseObj({ id: 'c4', x: 60, y: 110, w: 100, h: 100, parentId: 'fu' });

  const all = [frame, overflowLeft, cornerFlush, safelyInside];
  const clipLeft = frameLocalInsetClip(overflowLeft, all);
  assert.ok(clipLeft?.includes('40.0px'), `expected left inset 40.0px, got ${clipLeft}`);
  const clipCorner = frameLocalInsetClip(cornerFlush, all);
  assert.ok(clipCorner?.includes('round 24px 0px 0px 0px'), `expected rounded top-left corner clip, got ${clipCorner}`);
  assert.equal(frameLocalInsetClip(safelyInside, all), undefined);
  assert.equal(frameLocalInsetClip(inUnclipped, [unclippedFrame, inUnclipped]), undefined);
});

test('needsFrameClipWrapper keeps unrotated glass cards unwrapped while wrapping shapes/rotated/non-glass', () => {
  const frame = baseObj({ id: 'f', type: 'frame', x: 0, y: 0, w: 400, h: 300, radius: 20, clipContent: true });
  const glassCard = baseObj({
    id: 'g',
    x: 40,
    y: 40,
    w: 200,
    h: 120,
    parentId: 'f',
    effects: [{ id: 'fx', type: 'glass', enabled: true }],
  });
  const normalRect = baseObj({ id: 'r', x: 40, y: 40, w: 200, h: 120, parentId: 'f' });
  const rotatedGlass = baseObj({
    id: 'rg',
    x: 40,
    y: 40,
    w: 200,
    h: 120,
    rotation: 15,
    parentId: 'f',
    effects: [{ id: 'fx2', type: 'glass', enabled: true }],
  });

  const all = [frame, glassCard, normalRect, rotatedGlass];
  assert.equal(needsFrameClipWrapper(glassCard, all, false), false);
  assert.equal(needsFrameClipWrapper(normalRect, all, false), true);
  assert.equal(needsFrameClipWrapper(normalRect, all, true), true);
  assert.equal(needsFrameClipWrapper(rotatedGlass, all, false), true);
});

test('paintOrder and getClippingAncestors respect nested frames and clipContent flags', () => {
  const outer = baseObj({ id: 'outer', type: 'frame', x: 0, y: 0, w: 800, h: 600, clipContent: true });
  const inner = baseObj({ id: 'inner', type: 'frame', x: 50, y: 50, w: 400, h: 300, parentId: 'outer', clipContent: false });
  const leaf = baseObj({ id: 'leaf', x: 80, y: 80, w: 120, h: 120, parentId: 'inner' });
  const outside = baseObj({ id: 'out', x: 900, y: 0, w: 50, h: 50 });

  const ordered = paintOrder([leaf, outside, outer, inner]);
  assert.deepEqual(
    ordered.map((o) => o.id),
    ['out', 'outer', 'inner', 'leaf']
  );
  assert.deepEqual(
    getClippingAncestors(leaf, [outer, inner, leaf]).map((f) => f.id),
    ['outer']
  );
});
