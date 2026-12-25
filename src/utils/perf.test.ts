import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWorldViewport,
  getObjectAABB,
  getRenderQualityTier,
  hasExpensiveEffects,
  isObjectInViewport,
  rectsIntersect,
} from './perf';

test('computeWorldViewport converts screen coords with pan, zoom and margin', () => {
  const vp = computeWorldViewport(1000, 600, 200, 100, 2, 100);
  // inner left = -200/2 = -100, minus 100/2 = -150
  assert.equal(vp.left, -150);
  assert.equal(vp.top, -100);
  assert.equal(vp.right, 450);
  assert.equal(vp.bottom, 300);
});

test('computeWorldViewport guards against zero/tiny zoom', () => {
  const vp = computeWorldViewport(800, 600, 0, 0, 0, 0);
  assert.equal(vp.right, 800 / 0.05);
  assert.equal(vp.bottom, 600 / 0.05);
});

test('getObjectAABB expands properly for rotation and drop shadow bleed', () => {
  const flat = getObjectAABB({ x: 100, y: 100, w: 200, h: 100, rotation: 0, effects: [] });
  assert.equal(flat.left, 100);
  assert.equal(flat.right, 300);
  assert.equal(flat.top, 100);
  assert.equal(flat.bottom, 200);

  const rot90 = getObjectAABB({ x: 100, y: 100, w: 200, h: 100, rotation: 90, effects: [] });
  assert.equal(Math.round(rot90.left), 150);
  assert.equal(Math.round(rot90.right), 250);
  assert.equal(Math.round(rot90.top), 50);
  assert.equal(Math.round(rot90.bottom), 250);

  const shadowed = getObjectAABB({
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    rotation: 0,
    effects: [{ id: '1', type: 'drop-shadow', enabled: true, x: 0, y: 10, blur: 20, spread: 5 }],
  });
  assert.equal(shadowed.left, -35);
  assert.equal(shadowed.right, 135);
});

test('rectsIntersect and isObjectInViewport detect overlap cleanly', () => {
  const vp = { left: 0, top: 0, right: 500, bottom: 500 };
  assert.equal(rectsIntersect(vp, { left: 499, top: 10, right: 600, bottom: 50 }), true);
  assert.equal(rectsIntersect(vp, { left: 500, top: 10, right: 600, bottom: 50 }), false);
  assert.equal(isObjectInViewport({ x: 600, y: 600, w: 50, h: 50, rotation: 0, effects: [] }, vp), false);
  assert.equal(isObjectInViewport({ x: -20, y: 100, w: 40, h: 40, rotation: 0, effects: [] }, vp), true);
});

test('getRenderQualityTier drops held object to proxy in ultra-fast mode and restores full when resting', () => {
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: true,
      inOuterViewport: true,
      isHeld: true,
      isPanning: false,
      isSelected: true,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'proxy'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: true,
      inOuterViewport: true,
      isHeld: true,
      isPanning: false,
      isSelected: true,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'balanced',
    }),
    'reduced'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: true,
      inOuterViewport: true,
      isHeld: true,
      isPanning: false,
      isSelected: true,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'full',
    }),
    'full'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: true,
      inOuterViewport: true,
      isHeld: false,
      isPanning: false,
      isSelected: false,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'full'
  );
});

test('getRenderQualityTier culls far off-screen unselected objects and downgrades margin objects', () => {
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: false,
      inOuterViewport: false,
      isHeld: false,
      isPanning: false,
      isSelected: false,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'culled'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: false,
      inOuterViewport: true,
      isHeld: false,
      isPanning: false,
      isSelected: false,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'reduced'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: false,
      inOuterViewport: false,
      isHeld: false,
      isPanning: false,
      isSelected: true,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'full'
  );
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: true,
      inOuterViewport: true,
      isHeld: false,
      isPanning: true,
      isSelected: false,
      zoom: 1,
      viewportCulling: true,
      dragQuality: 'ultra-fast',
    }),
    'reduced'
  );
});

test('getRenderQualityTier respects disabled viewportCulling', () => {
  assert.equal(
    getRenderQualityTier({
      inInnerViewport: false,
      inOuterViewport: false,
      isHeld: false,
      isPanning: false,
      isSelected: false,
      zoom: 1,
      viewportCulling: false,
      dragQuality: 'ultra-fast',
    }),
    'full'
  );
});

test('hasExpensiveEffects identifies glass, blur, noise, shader accurately', () => {
  assert.equal(hasExpensiveEffects({ effects: [] }), false);
  assert.equal(
    hasExpensiveEffects({ effects: [{ id: '1', type: 'drop-shadow', enabled: true }] }),
    false
  );
  assert.equal(
    hasExpensiveEffects({ effects: [{ id: '1', type: 'glass', enabled: false }] }),
    false
  );
  assert.equal(
    hasExpensiveEffects({ effects: [{ id: '1', type: 'glass', enabled: true }] }),
    true
  );
  assert.equal(
    hasExpensiveEffects({ effects: [{ id: '1', type: 'noise', enabled: true }] }),
    true
  );
});
