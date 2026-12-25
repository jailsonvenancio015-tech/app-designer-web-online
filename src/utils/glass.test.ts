import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGlassWarpMapUrl,
  computeGlassVisuals,
  GLASS_WARP_LABELS,
  randomizeGlassEffect,
} from './glass';
import type { EffectItem, GlassWarpMode } from '../types/editor';

const BASE_GLASS: EffectItem = {
  id: 'fx-test',
  type: 'glass',
  enabled: true,
  glassOpacity: 100,
  refraction: 85,
  lens: 65,
  frost: 8,
  depth: 24,
  dispersion: 60,
  dispersionAngle: 18,
  distortion: 25,
  wave: 32,
  sat: 155,
  bright: 112,
  contrast: 108,
  hue: 10,
  gloss: 88,
  specular: 88,
  rim: 2,
  iridescence: 45,
  caustics: 40,
  innerGlare: 35,
  glassGrain: 25,
  tint: '#38BDF8',
  tintAmount: 20,
  thickness: 8,
  warpMode: 'liquid',
};

test('glassOpacity 0% preserves ALL optical effects (refraction, blur, dispersion, specular, rim, iridescence, caustics, grain, tint)', () => {
  const transparent = computeGlassVisuals(
    { id: 'c1', type: 'rect', w: 400, h: 240, radius: 24 },
    { ...BASE_GLASS, glassOpacity: 0 }
  );
  const opaque = computeGlassVisuals(
    { id: 'c1', type: 'rect', w: 400, h: 240, radius: 24 },
    { ...BASE_GLASS, glassOpacity: 100 }
  );

  // Optical SVG filter & backdrop filter remain IDENTICAL at 0% and 100% glassOpacity!
  assert.ok(transparent.svgFilter, 'SVG refraction filter must exist at 0% glassOpacity');
  assert.equal(transparent.svgFilter, opaque.svgFilter);
  assert.equal(transparent.backdropFilter, opaque.backdropFilter);

  // Shadows, rim glow, border, iridescence, caustics, specular, glare, grain, tint ALL remain active!
  assert.deepEqual(transparent.shadows, opaque.shadows);
  assert.equal(transparent.borderOverride, opaque.borderOverride);

  const tClasses = transparent.overlays.map((o) => o.className);
  const oClasses = opaque.overlays.map((o) => o.className);
  assert.ok(!tClasses.includes('glass-body-veil'), '0% glassOpacity has no body veil');
  assert.ok(oClasses.includes('glass-body-veil'), '100% glassOpacity adds body veil');
  for (const required of ['glass-specular', 'glass-glare', 'glass-iridescence', 'glass-caustics', 'glass-grain', 'glass-rim', 'glass-tint']) {
    assert.ok(tClasses.includes(required), `Missing ${required} at 0% opacity`);
    assert.ok(oClasses.includes(required), `Missing ${required} at 100% opacity`);
  }
});

test('all 8 GlassWarpMode deformation maps generate valid encoded SVG data URLs', () => {
  const modes = Object.keys(GLASS_WARP_LABELS) as GlassWarpMode[];
  assert.equal(modes.length, 8);
  for (const mode of modes) {
    const url = buildGlassWarpMapUrl(mode, 320, 180, 24, 28);
    assert.ok(url.startsWith('data:image/svg+xml,'), `${mode} should return SVG data URL`);
    assert.ok(url.includes('%3Csvg'), `${mode} should contain encoded <svg`);
  }
});

test('computeGlassVisuals drops SVG filter when dragging without highQualityDrag', () => {
  const drag = computeGlassVisuals(
    { id: 'c2', type: 'rect', w: 300, h: 160, radius: 16 },
    BASE_GLASS,
    { isDragging: true, highQualityDrag: false }
  );
  assert.equal(drag.svgFilter, null);
  assert.ok(drag.backdropFilter?.includes('blur('));
});

test('randomizeGlassEffect produces bounded optical values', () => {
  const r = randomizeGlassEffect(42);
  assert.ok(r.warpMode && r.warpMode in GLASS_WARP_LABELS);
  assert.ok((r.lens ?? 0) >= 35 && (r.lens ?? 0) <= 120);
  assert.ok((r.dispersion ?? 0) >= 25 && (r.dispersion ?? 0) <= 100);
});
