import JSZip from 'jszip';
import type { CanvasObject, ExportSetting, PlatformPrefs, ProjectItem, WorkspaceState } from '../types/editor';
import { buildFillBackground, buildLongShadowCSS, getBounds, hexToRgba, shapeToSvgPathD } from './geometry';

import { getBundledSourceCount, getBundledSourceFiles } from './sourceBundle';

export { getBundledSourceCount, getBundledSourceFiles };

export function generateObjectCSS(obj: CanvasObject): string {
  const lines = [
    `/* ${obj.name} */`,
    `position: absolute;`,
    `width: ${Math.round(obj.w)}px;`,
    `height: ${Math.round(obj.h)}px;`,
    `opacity: ${Number(((obj.opacity ?? 100) / 100).toFixed(2))};`,
  ];

  if (obj.rotation) lines.push(`transform: rotate(${Math.round(obj.rotation)}deg);`);
  if (obj.blendMode && obj.blendMode !== 'normal') lines.push(`mix-blend-mode: ${obj.blendMode};`);

  if (obj.type === 'text') {
    const t = obj.ts || {};
    lines.push(`color: ${hexToRgba(obj.fill?.color || '#FFFFFF', (obj.fill?.opacity ?? 100) / 100)};`);
    lines.push(`font-family: ${t.font || 'Plus Jakarta Sans, sans-serif'};`);
    lines.push(`font-size: ${t.size || obj.fontSize || 16}px;`);
    lines.push(`font-weight: ${t.weight || obj.fontWeight || 400};`);
    lines.push(`line-height: ${(t.lh || 135) / 100};`);
    if (t.ls) lines.push(`letter-spacing: ${t.ls}px;`);
    if (t.align) lines.push(`text-align: ${t.align};`);
    if (t.deco && t.deco !== 'none') lines.push(`text-decoration: ${t.deco};`);
    if (t.tc && t.tc !== 'none') lines.push(`text-transform: ${t.tc};`);
    if (t.italic) lines.push(`font-style: italic;`);
    if (t.strokeWidth) lines.push(`-webkit-text-stroke: ${t.strokeWidth}px ${t.strokeColor || '#000000'};`);
    return lines.join('\n');
  }

  const radius = obj.corners
    ? obj.corners.map((c) => `${c}px`).join(' ')
    : obj.type === 'ellipse'
      ? '9999px'
      : `${obj.radius || 0}px`;
  lines.push(`border-radius: ${radius};`);

  if (obj.fill?.enabled) {
    lines.push(`background: ${buildFillBackground(obj.fill)};`);
  }
  if (obj.stroke?.enabled && obj.stroke.width > 0) {
    lines.push(`border: ${obj.stroke.width}px ${obj.stroke.style} ${obj.stroke.color};`);
  }

  const shadows: string[] = [];
  const filters: string[] = [];
  const backdrops: string[] = [];
  for (const fx of obj.effects || []) {
    if (!fx.enabled) continue;
    if (fx.type === 'drop-shadow') {
      shadows.push(`${fx.x ?? 0}px ${fx.y ?? 12}px ${fx.blur ?? 28}px ${fx.spread ?? 0}px ${hexToRgba(fx.color || '#000000', (fx.opacity ?? 40) / 100)}`);
    } else if (fx.type === 'inner-shadow') {
      shadows.push(`inset ${fx.x ?? 0}px ${fx.y ?? 2}px ${fx.blur ?? 8}px ${fx.spread ?? 0}px ${hexToRgba(fx.color || '#FFFFFF', (fx.opacity ?? 25) / 100)}`);
    } else if (fx.type === 'glow') {
      const col = hexToRgba(fx.color || '#0D99FF', (fx.opacity ?? 80) / 100);
      shadows.push(`0 0 ${fx.blur ?? 28}px ${fx.spread ?? 6}px ${col}`);
    } else if (fx.type === 'long-shadow') {
      shadows.push(buildLongShadowCSS(fx.angle ?? 135, fx.length ?? 18, fx.color || '#000000', fx.opacity ?? 32));
    } else if (fx.type === 'glitch') {
      const ox = fx.offsetX ?? 5;
      const oy = fx.offsetY ?? 1;
      shadows.push(`${-ox}px ${-oy}px 0 rgba(0,255,255,0.8)`, `${ox}px ${oy}px 0 rgba(255,0,85,0.8)`);
    } else if (fx.type === 'bevel') {
      const d = fx.depth ?? 6;
      shadows.push(`inset ${d}px ${d}px ${d * 2}px rgba(255,255,255,0.45)`, `inset ${-d}px ${-d}px ${d * 2}px rgba(0,0,0,0.4)`);
    } else if (fx.type === 'layer-blur') {
      filters.push(`blur(${fx.amount ?? 8}px)`);
    } else if (fx.type === 'background-blur' || fx.type === 'progressive-blur') {
      backdrops.push(`blur(${fx.amount ?? 14}px)`);
    } else if (fx.type === 'glass') {
      backdrops.push(`blur(${((fx.frost ?? 6) * 2 + 4).toFixed(0)}px) saturate(${fx.sat ?? 145}%) brightness(${fx.bright ?? 110}%)`);
    }
  }
  if (shadows.length) lines.push(`box-shadow: ${shadows.join(', ')};`);
  if (backdrops.length) lines.push(`backdrop-filter: ${backdrops.join(' ')};`);
  if (filters.length) lines.push(`filter: ${filters.join(' ')};`);

  if (obj.autoLayout?.enabled) {
    lines.push(`display: flex;`);
    lines.push(`flex-direction: ${obj.autoLayout.direction};`);
    lines.push(`gap: ${obj.autoLayout.gap}px;`);
    lines.push(`padding: ${obj.autoLayout.paddingY}px ${obj.autoLayout.paddingX}px;`);
  }

  return lines.join('\n');
}

export function generateObjectTailwind(obj: CanvasObject): string {
  const classes: string[] = [];
  classes.push(`w-[${Math.round(obj.w)}px]`, `h-[${Math.round(obj.h)}px]`);
  if (obj.type === 'ellipse') classes.push('rounded-full');
  else if (obj.radius) classes.push(`rounded-[${Math.round(obj.radius)}px]`);
  if ((obj.opacity ?? 100) < 100) classes.push(`opacity-[${Number(((obj.opacity ?? 100) / 100).toFixed(2))}]`);
  if (obj.type === 'text') {
    const t = obj.ts || {};
    classes.push(`text-[${t.size || obj.fontSize || 16}px]`);
    classes.push(`font-[${t.weight || obj.fontWeight || 400}]`);
    if (t.align) classes.push(`text-${t.align}`);
    if (t.italic) classes.push('italic');
    if (t.deco === 'underline') classes.push('underline');
    if (t.deco === 'line-through') classes.push('line-through');
    if (t.tc === 'uppercase') classes.push('uppercase');
    if (t.tc === 'lowercase') classes.push('lowercase');
    if (t.tc === 'capitalize') classes.push('capitalize');
    classes.push(`text-[${obj.fill?.color || '#FFFFFF'}]`);
  } else {
    if (obj.fill?.enabled && obj.fill.type === 'solid') {
      classes.push(`bg-[${obj.fill.color}]`);
    }
    if (obj.stroke?.enabled && obj.stroke.width > 0) {
      classes.push(`border-[${obj.stroke.width}px]`, `border-[${obj.stroke.color}]`);
    }
    if (obj.effects?.some((fx) => fx.enabled && fx.type === 'glass')) {
      classes.push('backdrop-blur-xl', 'border', 'border-white/20');
    }
  }
  return classes.join(' ');
}

export function generateObjectJSX(obj: CanvasObject): string {
  const tw = generateObjectTailwind(obj);
  if (obj.type === 'text') {
    return `<p className="${tw}">\n  ${obj.text || ''}\n</p>`;
  }
  return `<div className="${tw}" aria-label="${obj.name}" />`;
}

export function escapeXml(text: string): string {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportObjectsToSVG(objects: CanvasObject[], fileName: string): void {
  const visible = objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice');
  if (!visible.length) return;
  const b = getBounds(visible);
  const pad = 16;
  const width = Math.max(1, Math.round(b.w + pad * 2));
  const height = Math.max(1, Math.round(b.h + pad * 2));

  const body = visible
    .map((o) => {
      const x = o.x - b.x + pad;
      const y = o.y - b.y + pad;
      const cx = x + o.w / 2;
      const cy = y + o.h / 2;
      const rot = o.rotation ? ` transform="rotate(${o.rotation} ${cx.toFixed(1)} ${cy.toFixed(1)})"` : '';
      const op = (o.opacity ?? 100) / 100;
      const fillColor = o.fill?.enabled ? o.fill.color || '#0D99FF' : 'none';
      const fillOp = o.fill?.enabled ? (o.fill.opacity ?? 100) / 100 : 0;
      const strokeAttrs =
        o.stroke?.enabled && o.stroke.width > 0
          ? ` stroke="${o.stroke.color}" stroke-width="${o.stroke.width}"`
          : '';

      if (o.type === 'text') {
        const fs = o.ts?.size || o.fontSize || 16;
        const fw = o.ts?.weight || o.fontWeight || 400;
        const ff = escapeXml(o.ts?.font || 'Plus Jakarta Sans, sans-serif');
        const lines = (o.text || '').split('\n');
        const tspans = lines
          .map((line, i) => `<tspan x="${x.toFixed(1)}" dy="${i === 0 ? fs : fs * 1.3}">${escapeXml(line)}</tspan>`)
          .join('');
        return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}" font-family="${ff}" font-size="${fs}" font-weight="${fw}"${rot}>${tspans}</text>`;
      }
      if (o.type === 'line' || o.type === 'arrow') {
        return `<line x1="${x}" y1="${y + o.h}" x2="${x + o.w}" y2="${y}" stroke="${o.stroke?.color || '#FFF'}" stroke-width="${o.stroke?.width || 2}" stroke-linecap="round"${rot}/>`;
      }
      if (o.src) {
        return `<image href="${o.src}" x="${x}" y="${y}" width="${o.w}" height="${o.h}" opacity="${op}" preserveAspectRatio="xMidYMid ${o.fit === 'contain' ? 'meet' : 'slice'}"${rot}/>`;
      }
      return `<path d="${shapeToSvgPathD(o, x, y)}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}"${strokeAttrs}${rot}/>`;
    })
    .join('\n  ');

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">\n  ${body}\n</svg>`;
  downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `${slugify(fileName)}.svg`);
}

export async function exportObjectsToPNG(
  objects: CanvasObject[],
  fileName: string,
  scale = 2,
  bgColor = 'transparent'
): Promise<boolean> {
  const visible = objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice');
  if (!visible.length) return false;
  const b = getBounds(visible);
  const pad = 16;
  const w = Math.max(1, Math.round(b.w + pad * 2));
  const h = Math.max(1, Math.round(b.h + pad * 2));

  const svgItems = visible
    .map((o) => {
      const x = o.x - b.x + pad;
      const y = o.y - b.y + pad;
      const fillColor = o.fill?.enabled ? o.fill.color || '#0D99FF' : 'none';
      const fillOp = o.fill?.enabled ? (o.fill.opacity ?? 100) / 100 : 0;
      const op = (o.opacity ?? 100) / 100;
      const rot = o.rotation ? ` transform="rotate(${o.rotation} ${x + o.w / 2} ${y + o.h / 2})"` : '';
      const stroke =
        o.stroke?.enabled && o.stroke.width > 0
          ? ` stroke="${o.stroke.color}" stroke-width="${o.stroke.width}"`
          : '';
      if (o.type === 'text') {
        const fs = o.ts?.size || o.fontSize || 16;
        const fw = o.ts?.weight || o.fontWeight || 400;
        const lines = (o.text || '').split('\n');
        return `<text x="${x}" y="${y}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}" font-family="sans-serif" font-size="${fs}" font-weight="${fw}"${rot}>${lines
          .map((l, i) => `<tspan x="${x}" dy="${i === 0 ? fs : fs * 1.3}">${escapeXml(l)}</tspan>`)
          .join('')}</text>`;
      }
      if (o.src) {
        return `<image href="${o.src}" x="${x}" y="${y}" width="${o.w}" height="${o.h}" opacity="${op}"${rot}/>`;
      }
      return `<path d="${shapeToSvgPathD(o, x, y)}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}"${stroke}${rot}/>`;
    })
    .join('');

  const bgRect = bgColor !== 'transparent' ? `<rect width="100%" height="100%" fill="${bgColor}"/>` : '';
  const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bgRect}${svgItems}</svg>`;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(false);
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) return resolve(false);
        downloadBlob(blob, `${slugify(fileName)}@${scale}x.png`);
        resolve(true);
      }, 'image/png');
    };
    img.onerror = () => resolve(false);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
  });
}

export function buildObjectsSVGString(
  objects: CanvasObject[],
  clipRect?: { x: number; y: number; w: number; h: number } | null,
  bgColor = 'transparent'
): { svg: string; w: number; h: number } {
  const visible = objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice');
  const b = clipRect
    ? { x: clipRect.x, y: clipRect.y, w: Math.max(1, clipRect.w), h: Math.max(1, clipRect.h) }
    : visible.length
      ? getBounds(visible)
      : { x: 0, y: 0, w: 120, h: 120 };
  const pad = clipRect ? 0 : 12;
  const w = Math.max(1, Math.round(b.w + pad * 2));
  const h = Math.max(1, Math.round(b.h + pad * 2));

  const svgItems = visible
    .map((o) => {
      const x = o.x - b.x + pad;
      const y = o.y - b.y + pad;
      const fillColor = o.fill?.enabled ? o.fill.color || '#0D99FF' : 'none';
      const fillOp = o.fill?.enabled ? (o.fill.opacity ?? 100) / 100 : 0;
      const op = (o.opacity ?? 100) / 100;
      const rot = o.rotation ? ` transform="rotate(${o.rotation} ${x + o.w / 2} ${y + o.h / 2})"` : '';
      const stroke =
        o.stroke?.enabled && o.stroke.width > 0
          ? ` stroke="${o.stroke.color}" stroke-width="${o.stroke.width}" stroke-linecap="${o.stroke.cap || 'round'}" stroke-linejoin="${o.stroke.join || 'round'}"`
          : '';
      if (o.type === 'text') {
        const fs = o.ts?.size || o.fontSize || 16;
        const fw = o.ts?.weight || o.fontWeight || 400;
        const ff = (o.ts?.font || 'Plus Jakarta Sans, sans-serif').replace(/"/g, "'");
        const lines = (o.text || '').split('\n');
        return `<text x="${x}" y="${y}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}" font-family="${ff}" font-size="${fs}" font-weight="${fw}"${rot}>${lines
          .map((l, i) => `<tspan x="${x}" dy="${i === 0 ? fs : fs * 1.28}">${escapeXml(l)}</tspan>`)
          .join('')}</text>`;
      }
      if (o.type === 'line' || o.type === 'arrow') {
        return `<line x1="${x}" y1="${y + o.h}" x2="${x + o.w}" y2="${y}" stroke="${o.stroke?.color || '#FFF'}" stroke-width="${o.stroke?.width || 2}" stroke-linecap="round"${rot}/>`;
      }
      if (o.src) {
        return `<image href="${o.src}" x="${x}" y="${y}" width="${o.w}" height="${o.h}" opacity="${op}" preserveAspectRatio="xMidYMid ${o.fit === 'contain' ? 'meet' : 'slice'}"${rot}/>`;
      }
      return `<path d="${shapeToSvgPathD(o, x, y)}" fill="${fillColor}" fill-opacity="${fillOp}" opacity="${op}"${stroke}${rot}/>`;
    })
    .join('\n  ');

  const bgRect = bgColor !== 'transparent' ? `<rect width="100%" height="100%" fill="${bgColor}"/>` : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n  ${bgRect}\n  ${svgItems}\n</svg>`;
  return { svg, w, h };
}

function buildMinimalPdfFromJpeg(jpegBytes: Uint8Array, widthPt: number, heightPt: number): Blob {
  const w = Math.max(1, Math.round(widthPt));
  const h = Math.max(1, Math.round(heightPt));
  const enc = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const offsets: number[] = [0];
  const push = (data: Uint8Array | string) => {
    const arr = typeof data === 'string' ? enc.encode(data) : data;
    chunks.push(arr);
    offset += arr.byteLength;
  };
  const markObj = () => offsets.push(offset);

  push('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');
  markObj(); push('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n');
  markObj(); push('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n');
  markObj(); push(`3 0 obj << /Type /Page /Parent 2 0 R /Resources << /XObject << /Im0 4 0 R >> >> /MediaBox [0 0 ${w} ${h}] /Contents 5 0 R >> endobj\n`);
  markObj(); push(`4 0 obj << /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.byteLength} >>\nstream\n`);
  push(jpegBytes);
  push('\nendstream endobj\n');
  const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q\n`;
  markObj(); push(`5 0 obj << /Length ${content.length} >>\nstream\n${content}endstream endobj\n`);

  const xrefPos = offset;
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < offsets.length; i++) {
    push(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
  }
  push(`trailer << /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

export function resolveExportTargets(target: CanvasObject, allObjects: CanvasObject[]): {
  objects: CanvasObject[];
  clipRect: { x: number; y: number; w: number; h: number } | null;
} {
  if (target.type === 'slice') {
    const inside = allObjects.filter(
      (o) =>
        o.id !== target.id &&
        o.type !== 'slice' &&
        o.visible &&
        o.x < target.x + target.w &&
        o.x + o.w > target.x &&
        o.y < target.y + target.h &&
        o.y + o.h > target.y
    );
    return {
      objects: inside,
      clipRect: { x: target.x, y: target.y, w: target.w, h: target.h },
    };
  }
  return { objects: [target], clipRect: null };
}

export async function renderSvgToBlob(
  svg: string,
  w: number,
  h: number,
  scale: number,
  format: 'png' | 'jpg' | 'webp' | 'pdf',
  transparent = true
): Promise<Blob | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(null);
      if (format === 'jpg' || format === 'pdf' || !transparent) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      if (format === 'pdf') {
        canvas.toBlob(async (jpegBlob) => {
          if (!jpegBlob) return resolve(null);
          const bytes = new Uint8Array(await jpegBlob.arrayBuffer());
          resolve(buildMinimalPdfFromJpeg(bytes, canvas.width, canvas.height));
        }, 'image/jpeg', 0.94);
        return;
      }
      const mime = format === 'jpg' ? 'image/jpeg' : format === 'webp' ? 'image/webp' : 'image/png';
      canvas.toBlob((blob) => resolve(blob), mime, 0.94);
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

export async function exportObjectSettingToBlob(
  target: CanvasObject,
  allObjects: CanvasObject[],
  setting: ExportSetting
): Promise<{ filename: string; blob: Blob } | null> {
  const { objects, clipRect } = resolveExportTargets(target, allObjects);
  const bg = setting.format === 'jpg' || setting.format === 'pdf' || setting.transparent === false ? '#FFFFFF' : 'transparent';
  const suffix = setting.suffix || (setting.scale !== 1 ? `@${setting.scale}x` : '');
  const baseName = `${slugify(target.name)}${suffix}.${setting.format}`;

  if (setting.format === 'css') {
    const css = objects.map((o) => generateObjectCSS(o)).join('\n\n');
    return { filename: baseName, blob: new Blob([css], { type: 'text/css' }) };
  }
  const { svg, w, h } = buildObjectsSVGString(objects, clipRect, bg);
  if (setting.format === 'svg') {
    return { filename: baseName, blob: new Blob([svg], { type: 'image/svg+xml' }) };
  }
  const blob = await renderSvgToBlob(svg, w, h, Math.max(0.25, setting.scale || 1), setting.format, setting.transparent !== false);
  if (!blob) return null;
  return { filename: baseName, blob };
}

export async function exportTargetWithSettings(
  target: CanvasObject,
  allObjects: CanvasObject[],
  settings: ExportSetting[]
): Promise<number> {
  const list = settings.length
    ? settings
    : [{ id: 'default', scale: 2, suffix: '@2x', format: 'png' as const, transparent: true }];
  if (list.length === 1) {
    const res = await exportObjectSettingToBlob(target, allObjects, list[0]);
    if (!res) return 0;
    downloadBlob(res.blob, res.filename);
    return 1;
  }
  const zip = new JSZip();
  let count = 0;
  for (const setting of list) {
    const res = await exportObjectSettingToBlob(target, allObjects, setting);
    if (res) {
      zip.file(res.filename, res.blob);
      count += 1;
    }
  }
  if (!count) return 0;
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  downloadBlob(blob, `${slugify(target.name)}-exports.zip`);
  return count;
}

export async function exportAllSlicesZip(
  allObjects: CanvasObject[],
  projectName: string
): Promise<number> {
  const slices = allObjects.filter((o) => o.type === 'slice');
  if (!slices.length) return 0;
  const zip = new JSZip();
  let count = 0;
  for (const slice of slices) {
    const rows: ExportSetting[] =
      slice.exports && slice.exports.length
        ? slice.exports
        : [{ id: 'def', scale: 2, suffix: '@2x', format: 'png', transparent: true }];
    for (const row of rows) {
      const res = await exportObjectSettingToBlob(slice, allObjects, row);
      if (res) {
        zip.file(res.filename, res.blob);
        count += 1;
      }
    }
  }
  if (!count) return 0;
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  downloadBlob(blob, `${slugify(projectName)}-slices.zip`);
  return count;
}

export function exportProjectJSON(project: ProjectItem): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${slugify(project.name)}.json`);
}

export function exportWorkspaceBackup(workspace: WorkspaceState, prefs?: PlatformPrefs): void {
  const payload = prefs
    ? { version: 2, app: 'Forma Studio', exportedAt: new Date().toISOString(), workspace, prefs }
    : workspace;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `forma-studio-backup-${new Date().toISOString().slice(0, 10)}.json`);
}

export async function downloadFullSourceZip(
  workspace: WorkspaceState,
  prefs: PlatformPrefs
): Promise<{ fileCount: number }> {
  const zip = new JSZip();
  const files = getBundledSourceFiles();
  let count = 0;

  for (const [rawPath, content] of Object.entries(files)) {
    const cleanPath = rawPath.replace(/^\//, '');
    if (typeof content === 'string') {
      zip.file(cleanPath, content);
      count += 1;
    }
  }

  // Embed full user workspace, components & platform preferences
  const fullData = {
    version: 2,
    app: 'Forma Studio',
    exportedAt: new Date().toISOString(),
    workspace,
    prefs,
  };
  zip.file('dados/workspace-e-preferencias.json', JSON.stringify(fullData, null, 2));
  count += 1;

  // Embed standalone offline HTML copy with user projects pre-loaded
  const embeddedWorkspace = JSON.stringify(workspace).replace(/</g, '\\u003c');
  const embeddedPrefs = JSON.stringify(prefs).replace(/</g, '\\u003c');
  zip.file('dados/forma-studio-local.html', buildStandaloneHtml(embeddedWorkspace, embeddedPrefs));
  count += 1;

  // Clear Portuguese README explaining how to run locally
  const readme = `# Forma Studio — Projeto Completo + Dados

Este pacote contém **todos os códigos-fonte** da plataforma Forma Studio e **todos os seus projetos e preferências**.

## Como executar localmente (Node.js)
1. Instale as dependências:
   \`\`\`bash
   npm install
   \`\`\`
2. Inicie em modo desenvolvimento:
   \`\`\`bash
   npm run dev
   \`\`\`
3. Para gerar a versão final otimizada:
   \`\`\`bash
   npm run build
   \`\`\`

## Arquivos de dados incluídos
- \`dados/workspace-e-preferencias.json\` — Todos os seus projetos, páginas, camadas, componentes salvos e preferências (tema, grade, atalhos). Você pode restaurar este arquivo dentro de **Configurações → Restaurar backup**.
- \`dados/forma-studio-local.html\` — Cópia offline independente que abre direto no navegador sem servidor.
`;
  zip.file('README.md', readme);
  count += 1;

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  downloadBlob(blob, `forma-studio-completo-${new Date().toISOString().slice(0, 10)}.zip`);
  return { fileCount: count };
}

export function downloadOfflineApp(workspace: WorkspaceState, prefs: PlatformPrefs): void {
  const embeddedWorkspace = JSON.stringify(workspace).replace(/</g, '\\u003c');
  const embeddedPrefs = JSON.stringify(prefs).replace(/</g, '\\u003c');
  const html = buildStandaloneHtml(embeddedWorkspace, embeddedPrefs);
  downloadBlob(new Blob([html], { type: 'text/html;charset=utf-8' }), 'forma-studio-local.html');
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function slugify(input: string): string {
  return (input || 'design')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'design';
}

function buildStandaloneHtml(embeddedWorkspace: string, embeddedPrefs: string): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Forma Studio (Cópia Offline Local)</title>
<style>
  :root{--bg:#1e1e1e;--panel:#2c2c2c;--input:#383838;--border:#3e3e3e;--text:#f5f5f5;--muted:#a1a1aa;--accent:#0d99ff}
  *{box-sizing:border-box}html,body{margin:0;height:100%;font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);font-size:12px;overflow:hidden}
  button,input,select,textarea{font:inherit;color:inherit}
  .app{display:flex;flex-direction:column;height:100vh}
  header{height:44px;background:var(--panel);border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;padding:0 12px}
  main{flex:1;display:flex;min-height:0}
  aside{width:248px;background:var(--panel);border-right:1px solid var(--border);display:flex;flex-direction:column;overflow:auto;padding:10px;gap:8px}
  aside.right{border-right:none;border-left:1px solid var(--border);width:264px}
  .stage{flex:1;position:relative;overflow:hidden;background:#1a1a1a;background-image:radial-gradient(rgba(255,255,255,.09) 1px,transparent 1px);background-size:24px 24px}
  .dock{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);background:#2c2c2ce6;border:1px solid #444;border-radius:12px;padding:6px;display:flex;gap:4px;z-index:20}
  button{background:var(--input);border:1px solid transparent;border-radius:6px;padding:5px 10px;cursor:pointer}
  button:hover{border-color:#555}button.active,button.primary{background:var(--accent);color:#fff}
  input,select,textarea{background:var(--input);border:1px solid var(--border);border-radius:6px;padding:5px 8px;width:100%}
  .grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
  .layer{padding:6px 8px;border-radius:6px;cursor:pointer;display:flex;justify-content:space-between}
  .layer.sel{background:#0d99ff33;color:#fff}
  .obj{position:absolute;cursor:move;user-select:none}
  .obj.sel{outline:1.5px solid var(--accent)}
  .home{position:fixed;inset:0;background:var(--bg);z-index:50;padding:32px;overflow:auto}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px;margin-top:20px}
  .card{background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:14px;cursor:pointer}
  .card:hover{border-color:var(--accent)}
</style>
</head>
<body>
<div id="home" class="home">
  <div style="display:flex;justify-content:space-between;align-items:center;max-width:1100px;margin:0 auto">
    <div><h1 style="margin:0;font-size:22px">Forma Studio — Offline Local</h1><p style="color:var(--muted);margin:4px 0 0">Cópia local independente com todos os seus projetos embarcados.</p></div>
    <div style="display:flex;gap:8px">
      <button class="primary" onclick="newProj()">+ Novo projeto</button>
      <button onclick="downloadBackup()">Baixar backup JSON</button>
      <button onclick="enterEditor()">Abrir editor</button>
    </div>
  </div>
  <div id="cards" class="cards" style="max-width:1100px;margin:20px auto 0"></div>
</div>
<div class="app">
  <header>
    <div style="display:flex;gap:8px;align-items:center"><button onclick="showHome()">← Início</button><strong id="projTitle">Projeto</strong></div>
    <div style="display:flex;gap:6px"><button onclick="exportSvg()">Exportar SVG</button><button onclick="downloadBackup()">Salvar JSON</button></div>
  </header>
  <main>
    <aside><strong style="font-size:11px;color:var(--muted)">CAMADAS</strong><div id="layers"></div></aside>
    <div id="stage" class="stage">
      <div id="world" style="position:absolute;inset:0;transform-origin:0 0"></div>
      <div class="dock">
        <button data-t="select" class="active">Mover (V)</button>
        <button data-t="rect">Retângulo (R)</button>
        <button data-t="ellipse">Elipse (O)</button>
        <button data-t="text">Texto (T)</button>
        <button data-t="frame">Frame (F)</button>
      </div>
    </div>
    <aside class="right"><strong style="font-size:11px;color:var(--muted)">PROPRIEDADES</strong><div id="props"></div></aside>
  </main>
</div>
<script>
const WS_KEY='forma_studio_workspace_v1';
const SEED_WS=${embeddedWorkspace};
const SEED_PREFS=${embeddedPrefs};
let ws; try{ws=JSON.parse(localStorage.getItem(WS_KEY))||SEED_WS;}catch{ws=SEED_WS;}
if(SEED_PREFS.theme==='light'){document.documentElement.style.setProperty('--bg','#f3f4f6');document.documentElement.style.setProperty('--panel','#fff');document.documentElement.style.setProperty('--input','#eef0f4');document.documentElement.style.setProperty('--border','#dfe2e8');document.documentElement.style.setProperty('--text','#111827');}
let tool='select', selId=null, editing=null;
const save=()=>{try{localStorage.setItem(WS_KEY,JSON.stringify(ws));}catch{}};
const proj=()=>ws.projects.find(p=>p.id===ws.activeProjectId)||ws.projects[0];
const page=()=>proj().pages.find(pg=>pg.id===proj().activePageId)||proj().pages[0];
const objs=()=>page().objects;
const sel=()=>objs().find(o=>o.id===selId);
function showHome(){document.getElementById('home').style.display='block';const c=document.getElementById('cards');c.innerHTML='';ws.projects.filter(p=>!p.trashed).forEach(p=>{const d=document.createElement('div');d.className='card';d.innerHTML='<strong>'+p.name+'</strong><div style="color:var(--muted);margin-top:6px">'+p.pages[0].objects.length+' camadas</div>';d.onclick=()=>{ws.activeProjectId=p.id;selId=null;save();enterEditor();};c.appendChild(d);});}
function enterEditor(){document.getElementById('home').style.display='none';render();}
function newProj(){const id='p_'+Date.now(),pg='pg_'+Date.now();ws.projects.unshift({id,name:'Novo Projeto Local',kind:'design',favorite:false,trashed:false,updatedAt:Date.now(),activePageId:pg,pages:[{id:pg,name:'Página 1',objects:[]}]});ws.activeProjectId=id;save();enterEditor();}
function downloadBackup(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(ws,null,2)],{type:'application/json'}));a.download='forma-studio-backup.json';a.click();}
function exportSvg(){const list=objs().filter(o=>o.visible!==false);const items=list.map(o=>o.type==='text'?'<text x="'+o.x+'" y="'+(o.y+(o.fontSize||16))+'" fill="'+(o.fill?.color||'#fff')+'" font-size="'+(o.fontSize||16)+'">'+(o.text||'').replace(/</g,'&lt;')+'</text>':o.type==='ellipse'?'<ellipse cx="'+(o.x+o.w/2)+'" cy="'+(o.y+o.h/2)+'" rx="'+(o.w/2)+'" ry="'+(o.h/2)+'" fill="'+(o.fill?.color||'#0d99ff')+'"/>':'<rect x="'+o.x+'" y="'+o.y+'" width="'+o.w+'" height="'+o.h+'" rx="'+(o.radius||0)+'" fill="'+(o.fill?.color||'#0d99ff')+'"/>').join('');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800">'+items+'</svg>'],{type:'image/svg+xml'}));a.download='export.svg';a.click();}
function render(){
  document.getElementById('projTitle').textContent=proj().name;
  const world=document.getElementById('world');world.innerHTML='';
  objs().forEach(o=>{if(o.visible===false)return;const d=document.createElement('div');d.className='obj'+(o.id===selId?' sel':'');d.style.left=o.x+'px';d.style.top=o.y+'px';d.style.width=o.w+'px';d.style.height=o.h+'px';d.style.opacity=(o.opacity??100)/100;d.style.transform='rotate('+(o.rotation||0)+'deg)';
    if(o.type==='text'){d.style.color=o.fill?.color||'#fff';d.style.fontSize=(o.ts?.size||o.fontSize||16)+'px';d.style.fontWeight=o.ts?.weight||o.fontWeight||400;d.style.whiteSpace='pre-wrap';d.contentEditable=(editing===o.id);d.textContent=o.text||'Texto';d.oninput=()=>{o.text=d.innerText;save();};d.onblur=()=>{editing=null;render();};}
    else{d.style.background=o.fill?.enabled!==false?(o.fill?.color||'#0d99ff'):'transparent';d.style.borderRadius=o.type==='ellipse'?'9999px':(o.radius||0)+'px';if(o.stroke?.enabled&&o.stroke.width)d.style.border=o.stroke.width+'px solid '+o.stroke.color;}
    d.ondblclick=e=>{if(o.type==='text'){e.stopPropagation();editing=o.id;render();setTimeout(()=>{world.querySelector('.sel')?.focus();},10);}};
    d.onpointerdown=e=>{if(editing===o.id||tool!=='select')return;e.stopPropagation();selId=o.id;const sx=e.clientX,sy=e.clientY,ox=o.x,oy=o.y;const mv=ev=>{o.x=Math.round(ox+ev.clientX-sx);o.y=Math.round(oy+ev.clientY-sy);d.style.left=o.x+'px';d.style.top=o.y+'px';};const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);save();render();};addEventListener('pointermove',mv);addEventListener('pointerup',up);renderProps();};
    world.appendChild(d);});
  const ly=document.getElementById('layers');ly.innerHTML='';[...objs()].reverse().forEach(o=>{const row=document.createElement('div');row.className='layer'+(o.id===selId?' sel':'');row.textContent=o.name;row.onclick=()=>{selId=o.id;render();};ly.appendChild(row);});
  renderProps();
}
function renderProps(){const p=document.getElementById('props'),o=sel();if(!o){p.innerHTML='<p style="color:var(--muted)">Selecione um elemento</p>';return;}p.innerHTML='<div style="display:grid;gap:8px"><label>Nome<input id="pn" value="'+o.name+'"></label><div class="grid2"><label>X<input id="px" type="number" value="'+o.x+'"></label><label>Y<input id="py" type="number" value="'+o.y+'"></label><label>W<input id="pw" type="number" value="'+o.w+'"></label><label>H<input id="ph" type="number" value="'+o.h+'"></label></div><label>Cor<input id="pc" type="color" value="'+(o.fill?.color||'#0d99ff')+'"></label><label>Raio<input id="pr" type="number" value="'+(o.radius||0)+'"></label>'+(o.type==='text'?'<label>Texto<textarea id="pt">'+(o.text||'')+'</textarea></label><label>Tamanho<input id="pf" type="number" value="'+(o.ts?.size||o.fontSize||16)+'"></label>':'')+'<button onclick="delSel()" style="color:#f87171">Excluir</button></div>';
  const bind=(id,fn)=>{const el=document.getElementById(id);if(el)el.oninput=()=>{fn(el.value);save();render();};};
  bind('pn',v=>o.name=v);bind('px',v=>o.x=+v);bind('py',v=>o.y=+v);bind('pw',v=>o.w=Math.max(8,+v));bind('ph',v=>o.h=Math.max(8,+v));bind('pc',v=>{o.fill=o.fill||{enabled:true,opacity:100};o.fill.color=v;});bind('pr',v=>o.radius=+v);bind('pt',v=>o.text=v);bind('pf',v=>{o.fontSize=+v;o.ts={...(o.ts||{}),size:+v};});
}
function delSel(){page().objects=objs().filter(o=>o.id!==selId);selId=null;save();render();}
document.querySelectorAll('.dock button').forEach(b=>b.onclick=()=>{tool=b.dataset.t;document.querySelectorAll('.dock button').forEach(x=>x.classList.toggle('active',x===b));});
document.getElementById('stage').onpointerdown=e=>{if(tool==='select'){if(e.target.id==='stage'||e.target.id==='world'){selId=null;render();}return;}const r=e.currentTarget.getBoundingClientRect(),x=Math.round(e.clientX-r.left),y=Math.round(e.clientY-r.top),o={id:'o_'+Date.now(),type:tool,name:tool.toUpperCase(),x,y,w:tool==='text'?180:140,h:tool==='text'?36:100,radius:tool==='ellipse'?999:8,opacity:100,fill:{enabled:true,color:tool==='frame'?'#2c2c2c':tool==='text'?'#ffffff':'#0d99ff',opacity:100},text:tool==='text'?'Novo texto':'',fontSize:18,visible:true};objs().push(o);selId=o.id;if(tool==='text')editing=o.id;tool='select';document.querySelectorAll('.dock button').forEach(b=>b.classList.toggle('active',b.dataset.t==='select'));save();render();};
addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(e.target.tagName)||e.target.isContentEditable)return;const m={v:'select',r:'rect',o:'ellipse',t:'text',f:'frame'};if(m[e.key.toLowerCase()]){tool=m[e.key.toLowerCase()];document.querySelectorAll('.dock button').forEach(b=>b.classList.toggle('active',b.dataset.t===tool));}});
showHome();
</script>
</body>
</html>`;
}
