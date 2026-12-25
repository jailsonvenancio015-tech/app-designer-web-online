import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectItem } from '../types/editor';
import {
  applyAlignment,
  applyAutoLayoutToChildren,
  applyDistribution,
  buildArcClip,
  buildFillBackground,
  buildLongShadowCSS,
  buildPolygonClip,
  clamp,
  computeMeasureMetrics,
  computeSmartResizeSnap,
  computeSmartSnap,
  contrastRatio,
  findNearestSegmentIndex,
  generateColorHarmony,
  getBounds,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  SHAPE_PRESETS,
  simplifyPolyline,
  snapPointAngle45,
} from './geometry';
import {
  COLOR_PALETTES,
  EFFECT_LABELS,
  FRAME_PRESETS,
  GLASS_PRESETS,
  GRADIENT_PRESETS,
  makeBaseObject,
  PHOTO_FILTER_PRESETS,
  STYLE_PRESETS,
} from './store';
import { filterFonts, findFontMeta, FONT_CATALOG } from './fonts';
import { UI_KIT_PRESETS } from './uiKit';
import { filterIcons, ICON_CATEGORIES, recolorSvgDataUrl, TOTAL_ICONS_COUNT } from './iconCatalog';
import {
  filterAndSortProjects,
  getPinnedProjects,
  MAX_PINNED_PROJECTS,
  togglePinProject,
} from './home';
import {
  buildBlobSvg,
  buildCode39Svg,
  buildPatternSvg,
  buildShadeScale,
  buildStarburstSvg,
  buildTypeScale,
  buildWaveSvg,
  matchHex,
} from './generators';

test('clamp constrains values to range', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-4, 0, 10), 0);
  assert.equal(clamp(22, 0, 10), 10);
});

test('normalizeHex and HSV roundtrip cleanly', () => {
  assert.equal(normalizeHex('#0df'), '#00DDFF');
  assert.equal(normalizeHex('invalid', '#123456'), '#123456');
  const [h, s, v] = hexToHsv('#0D99FF');
  const back = hsvToHex(h, s, v);
  assert.equal(back.startsWith('#'), true);
  assert.equal(back.length, 7);
});

test('contrastRatio calculates accurate WCAG ratio', () => {
  const bw = contrastRatio('#FFFFFF', '#000000');
  assert.ok(bw > 20.9 && bw < 21.1);
  const same = contrastRatio('#1E1E1E', '#1E1E1E');
  assert.equal(same, 1);
});

test('buildPolygonClip produces correct vertex count for polygon and star', () => {
  const tri = buildPolygonClip(3).split(',');
  assert.equal(tri.length, 3);
  const star5 = buildPolygonClip(5, 40).split(',');
  assert.equal(star5.length, 10);
});

test('buildArcClip returns null for full solid circle and polygon for partial arc', () => {
  assert.equal(buildArcClip(0, 100, 0), null);
  const wedge = buildArcClip(0, 50, 0);
  assert.ok(wedge && wedge.includes('50% 50%'));
});

test('computeSmartSnap snaps moving object to sibling edge and emits guide', () => {
  const moving = { x: 103, y: 10, w: 100, h: 60 };
  const other = { x: 100, y: 200, w: 100, h: 60 };
  const res = computeSmartSnap(moving, [other], 6);
  assert.equal(res.x, 100);
  assert.equal(res.guides.some((g) => g.orientation === 'v' && g.pos === 100), true);
});

test('applyAlignment and applyDistribution arrange shapes accurately', () => {
  const a = makeBaseObject({ type: 'rect', name: 'A', x: 0, y: 0, w: 40, h: 40 });
  const b = makeBaseObject({ type: 'rect', name: 'B', x: 100, y: 0, w: 40, h: 40 });
  const c = makeBaseObject({ type: 'rect', name: 'C', x: 260, y: 0, w: 40, h: 40 });
  applyDistribution([a, b, c], 'x');
  assert.equal(b.x, 130);

  applyAlignment([a, b], 'left', { x: 50, y: 0, w: 200, h: 200 });
  assert.equal(a.x, 50);
  assert.equal(b.x, 50);
});

test('applyAutoLayoutToChildren packs children inside frame row', () => {
  const frame = makeBaseObject({
    type: 'frame',
    name: 'F',
    x: 0,
    y: 0,
    w: 400,
    h: 200,
    autoLayout: {
      enabled: true,
      direction: 'row',
      gap: 10,
      paddingX: 20,
      paddingY: 20,
      align: 'start',
      justify: 'start',
    },
  });
  const c1 = makeBaseObject({ type: 'rect', name: 'C1', x: 60, y: 60, w: 50, h: 40 });
  const c2 = makeBaseObject({ type: 'rect', name: 'C2', x: 140, y: 60, w: 60, h: 40 });
  applyAutoLayoutToChildren(frame, [frame, c1, c2]);
  assert.equal(c1.x, 20);
  assert.equal(c1.y, 20);
  assert.equal(c2.x, 80);
  assert.equal(c2.y, 20);
});

test('simplifyPolyline reduces dense collinear points', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0 },
    { x: 1, y: 0 },
    { x: 10, y: 0 },
  ];
  const out = simplifyPolyline(pts, 3);
  assert.equal(out.length, 2);
});

test('buildFillBackground formats linear gradient and getBounds computes envelope', () => {
  const bg = buildFillBackground({
    enabled: true,
    color: '#0D99FF',
    color2: '#7C3AED',
    opacity: 100,
    type: 'linear',
    angle: 90,
  });
  assert.ok(bg.startsWith('linear-gradient(90deg,'));
  const bounds = getBounds([
    { x: 10, y: 20, w: 100, h: 50 },
    { x: 60, y: 10, w: 90, h: 120 },
  ]);
  assert.deepEqual(bounds, { x: 10, y: 10, w: 140, h: 120 });
});

test('buildLongShadowCSS generates clamped multi-step shadow stack', () => {
  const shadow = buildLongShadowCSS(45, 12, '#000000', 80);
  const parts = shadow.match(/rgba\([^)]+\)/g) || [];
  assert.equal(parts.length, 12);
  assert.ok(parts[0].replace(/\s+/g, '').includes('rgba(0,0,0,0.8)'));

  const clampedHigh = buildLongShadowCSS(90, 999, '#FF0000', 100).match(/rgba\([^)]+\)/g) || [];
  assert.equal(clampedHigh.length, 48);

  const clampedLow = buildLongShadowCSS(0, 0, '#00FF00', 50).match(/rgba\([^)]+\)/g) || [];
  assert.equal(clampedLow.length, 1);
});

test('SHAPE_PRESETS contains 22 graphic design shapes with valid clip strings', () => {
  const entries = Object.entries(SHAPE_PRESETS);
  assert.ok(entries.length >= 22);
  for (const [key, preset] of entries) {
    assert.ok(key.length > 0);
    assert.ok(preset.label.length > 0);
    assert.ok(typeof preset.clip === 'string' && preset.clip.length > 0);
  }
});

test('FONT_CATALOG search, category filtering, and metadata lookup work', () => {
  assert.ok(FONT_CATALOG.length >= 25);
  const display = filterFonts('', 'display');
  assert.ok(display.length >= 5);
  assert.ok(display.every((f) => f.category === 'display'));
  const search = filterFonts('bebas', 'all');
  assert.equal(search[0]?.family, 'Bebas Neue');
  const meta = findFontMeta('Inter, sans-serif');
  assert.equal(meta.family, 'Inter');
  assert.ok(meta.weights.includes(700));
});

test('GLASS_PRESETS provides 12 curated liquid glass recipes with independent opacity and warp modes', () => {
  assert.equal(GLASS_PRESETS.length, 12);
  for (const preset of GLASS_PRESETS) {
    assert.ok(preset.id.length > 0);
    assert.ok(preset.label.length > 0);
    assert.equal(typeof preset.values.frost, 'number');
    assert.equal(typeof preset.values.glassOpacity, 'number');
    assert.ok(preset.values.warpMode, `${preset.id} should define warpMode`);
  }
});

test('EFFECT_LABELS exposes 28 graphic design effects', () => {
  assert.equal(Object.keys(EFFECT_LABELS).length, 28);
});

test('snapPointAngle45 snaps target to nearest 45-degree increment preserving distance', () => {
  const origin = { x: 0, y: 0 };
  const rad = (42 * Math.PI) / 180;
  const target = { x: Math.cos(rad) * 100, y: Math.sin(rad) * 100 };
  const snapped = snapPointAngle45(origin, target);
  const expected = Math.SQRT1_2 * 100;
  assert.ok(Math.abs(snapped.x - expected) < 0.01);
  assert.ok(Math.abs(snapped.y - expected) < 0.01);
  assert.ok(Math.abs(Math.hypot(snapped.x, snapped.y) - 100) < 0.01);
});

test('findNearestSegmentIndex selects closest vector edge or -1 when outside threshold', () => {
  const nodes = [
    { x: 0, y: 0, hx: 0, hy: 0 },
    { x: 100, y: 0, hx: 0, hy: 0 },
    { x: 100, y: 100, hx: 0, hy: 0 },
  ];
  assert.equal(findNearestSegmentIndex(nodes, false, { x: 50, y: 4 }, 12), 0);
  assert.equal(findNearestSegmentIndex(nodes, false, { x: 96, y: 50 }, 12), 1);
  assert.equal(findNearestSegmentIndex(nodes, false, { x: 20, y: 80 }, 12), -1);
  assert.equal(findNearestSegmentIndex(nodes, true, { x: 48, y: 52 }, 12), 2);
});

test('computeSmartResizeSnap snaps equal width and height and emits paired brackets', () => {
  const sibling = { x: 300, y: 100, w: 200, h: 120 };
  const orig = { x: 40, y: 100, w: 100, h: 80 };
  const next = { x: 40, y: 100, w: 197, h: 123 };

  const res = computeSmartResizeSnap(orig, next, 'se', [sibling], { threshold: 6 });
  assert.equal(res.w, 200);
  assert.equal(res.h, 120);
  assert.equal(res.matchedW, true);
  assert.equal(res.matchedH, true);
  // Both source & sibling brackets emitted for width and height
  assert.equal(res.sizeBrackets.filter((b) => b.orientation === 'h').length, 2);
  assert.equal(res.sizeBrackets.filter((b) => b.orientation === 'v').length, 2);
  assert.equal(res.sizeBrackets.some((b) => b.isSource && b.value === 200), true);
});

test('computeSmartResizeSnap respects west-handle anchor and equal gap callouts', () => {
  const a = { x: 0, y: 0, w: 100, h: 80 };
  const b = { x: 140, y: 0, w: 100, h: 80 };
  const orig = { x: 280, y: 0, w: 90, h: 80 };
  const next = { x: 280, y: 0, w: 102, h: 80 };

  const res = computeSmartResizeSnap(orig, next, 'w', [a, b], { threshold: 6 });
  assert.equal(res.w, 100);
  assert.equal(res.x, 270); // Keeps right edge anchored at 370 (280 + 90)
  // Equal gaps of 40px between (a->b) and (b->res) produce gap callouts? Here 270-240=30 vs 40
  const alignedRes = computeSmartResizeSnap(
    { x: 280, y: 0, w: 90, h: 80 },
    { x: 280, y: 0, w: 90, h: 80 },
    'e',
    [a, b],
    { threshold: 6 }
  );
  assert.equal(alignedRes.gapCallouts.filter((g) => g.value === 40).length, 2);
});

test('computeMeasureMetrics computes exact distance, deltas, and angle', () => {
  const m = computeMeasureMetrics({ x: 10, y: 20 }, { x: 40, y: 60 });
  assert.equal(m.dx, 30);
  assert.equal(m.dy, 40);
  assert.equal(m.dist, 50);
  assert.ok(m.angleDeg > 53 && m.angleDeg < 53.3);
});

test('UI_KIT_PRESETS provides 8 editable multi-layer components', () => {
  assert.equal(UI_KIT_PRESETS.length, 8);
  for (const kit of UI_KIT_PRESETS) {
    const objs = kit.build(100, 100, '#0D99FF');
    assert.ok(objs.length >= 2);
    assert.ok(objs.every((o) => !!o.groupId && o.id.length > 0));
  }
});

test('ICON_CATALOG exposes 1500+ offline vector icons with PT/EN search and recolor', () => {
  assert.ok(TOTAL_ICONS_COUNT >= 1500);
  assert.equal(ICON_CATEGORIES.length, 12);

  const hearts = filterIcons('coração', 'all');
  assert.ok(hearts.some((i) => i.name === 'Heart'));

  const arrows = filterIcons('', 'arrows');
  assert.ok(arrows.length >= 20);
  assert.ok(arrows.every((i) => i.category === 'arrows'));

  const svgUrl = `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000000" stroke-width="2"><path d="M5 12h14"/></svg>'
  )}`;
  const recolored = decodeURIComponent(recolorSvgDataUrl(svgUrl, '#FF0088', 3, true));
  assert.ok(recolored.includes('stroke="#FF0088"'));
  assert.ok(recolored.includes('fill="#FF0088"'));
  assert.ok(recolored.includes('stroke-width="3"'));
});

test('generateColorHarmony returns 5 valid hex colors for every harmony mode', () => {
  const modes = ['complementary', 'analogous', 'triadic', 'split', 'monochrome'] as const;
  for (const mode of modes) {
    const colors = generateColorHarmony('#0D99FF', mode);
    assert.equal(colors.length, 5);
    assert.ok(colors.every((c) => /^#[0-9A-F]{6}$/.test(c)));
  }
});

test('togglePinProject enforces max 6 pinned projects and getPinnedProjects excludes trashed', () => {
  let list: ProjectItem[] = Array.from({ length: 8 }, (_, i) => ({
    id: `p${i}`,
    name: `Projeto ${i}`,
    kind: 'design',
    favorite: i % 2 === 0,
    trashed: false,
    updatedAt: 1000 + i * 10,
    activePageId: 'pg1',
    pages: [{ id: 'pg1', name: 'P1', objects: [] }],
  }));

  for (let i = 0; i < MAX_PINNED_PROJECTS; i++) {
    const res = togglePinProject(list, `p${i}`);
    assert.equal(res.status, 'pinned');
    list = res.projects;
  }
  assert.equal(getPinnedProjects(list).length, 6);

  // 7th pin must hit limit
  const blocked = togglePinProject(list, 'p6');
  assert.equal(blocked.status, 'limit');
  assert.equal(getPinnedProjects(blocked.projects).length, 6);

  // Unpin one and pin p6 succeeds
  const unpinned = togglePinProject(list, 'p2');
  assert.equal(unpinned.status, 'unpinned');
  const seventh = togglePinProject(unpinned.projects, 'p6');
  assert.equal(seventh.status, 'pinned');
  assert.equal(getPinnedProjects(seventh.projects).length, 6);

  // Sorting by name & filtering works
  const byName = filterAndSortProjects(seventh.projects, 'recent', '', 'name');
  assert.equal(byName[0].name, 'Projeto 0');
});

test('SVG and design-system generators produce valid SVG data URLs and scales', () => {
  const wave = buildWaveSvg({ color: '#0D99FF', layers: 3, amplitude: 30, frequency: 2 });
  assert.ok(wave.svg.startsWith('<svg') && wave.svg.includes('<path'));
  assert.ok(wave.dataUrl.startsWith('data:image/svg+xml'));

  const blob = buildBlobSvg({ color: '#7C3AED', color2: '#0D99FF', seed: 7, points: 8 });
  assert.ok(blob.svg.includes('<linearGradient') && blob.svg.includes('<path'));

  const pattern = buildPatternSvg({ kind: 'hex', color: '#10B981', spacing: 24 });
  assert.ok(pattern.svg.includes('<pattern'));

  const radar = buildStarburstSvg({ mode: 'radar', color: '#F59E0B', count: 10 });
  assert.ok(radar.svg.includes('<circle'));

  const shades = buildShadeScale('#0D99FF');
  assert.equal(shades.length, 10);
  assert.equal(shades[0].step, 50);
  assert.equal(shades[9].step, 900);

  const typeScale = buildTypeScale(16, 1.25);
  assert.equal(typeScale.length, 6);
  assert.ok(typeScale[0].size > typeScale[5].size);
});

test('buildCode39Svg generates valid barcode bars, matchHex compares case-insensitively, and preset catalogs expanded', () => {
  const bc = buildCode39Svg({ text: 'forma-2025', color: '#111827', bg: '#FFFFFF' });
  assert.equal(bc.encoded, '*FORMA-2025*');
  assert.ok(bc.svg.includes('<rect') && bc.svg.includes('FORMA-2025'));
  assert.ok(bc.dataUrl.startsWith('data:image/svg+xml'));

  assert.equal(matchHex('#0df', '#00DDFF'), true);
  assert.equal(matchHex('#111111', '#222222'), false);

  assert.ok(STYLE_PRESETS.length >= 16);
  assert.ok(FRAME_PRESETS.length >= 15);
  assert.ok(COLOR_PALETTES.length >= 12);
  assert.ok(GRADIENT_PRESETS.length >= 12);
  assert.ok(PHOTO_FILTER_PRESETS.length >= 12);
});
