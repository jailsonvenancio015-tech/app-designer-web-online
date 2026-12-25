import React, { useMemo, useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalDistributeCenter,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpToLine,
  Bold,
  Check,
  ClipboardPaste,
  Copy,
  Crop,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Italic,
  Layers,
  Link2,
  List,
  ListOrdered,
  Minus,
  Plus,
  Strikethrough,
  Sun,
  Underline,
  Unlink2,
} from 'lucide-react';
import type {
  BlendMode,
  CanvasObject,
  EditorPage,
  EffectItem,
  EffectType,
  ExportFormat,
  ExportSetting,
  FillStyle,
  GlassWarpMode,
  RightTab,
  ShaderPalette,
  TexturePattern,
  ToolType,
} from '../types/editor';
import { GLASS_WARP_LABELS, randomizeGlassEffect } from '../utils/glass';
import {
  buildFillBackground,
  buildPolygonClip,
  clamp,
  SHAPE_PRESETS,
  uid,
} from '../utils/geometry';
import {
  buildObjectsSVGString,
  exportTargetWithSettings,
  generateObjectCSS,
  generateObjectJSX,
  generateObjectTailwind,
  resolveExportTargets,
} from '../utils/export';
import { findFontMeta, FONT_WEIGHT_LABELS } from '../utils/fonts';
import {
  createDefaultEffect,
  EFFECT_LABELS,
  FRAME_PRESETS,
  GLASS_PRESETS,
  PHOTO_FILTER_PRESETS,
  STYLE_PRESETS,
} from '../utils/store';
import { ColorPickerPopover } from './ColorPickerPopover';
import { FontPickerPopover } from './FontPickerPopover';
import { DesignToolsSection } from './DesignToolsSection';
import type { GeneratorTab } from './DesignGeneratorsModal';

interface RightInspectorProps {
  tab: RightTab;
  onChangeTab: (t: RightTab) => void;
  zoom: number;
  onZoomAction: (action: 'in' | 'out' | 'fit' | '1') => void;
  pages: EditorPage[];
  selectedObjects: CanvasObject[];
  allObjects: CanvasObject[];
  onUpdateObjects: (ids: string[], updater: (o: CanvasObject) => void, commitHistory?: boolean) => void;
  onAlign: (axis: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => void;
  onDistribute: (axis: 'x' | 'y') => void;
  onBooleanOp: (op: 'union' | 'subtract' | 'intersect' | 'exclude' | 'flatten' | 'release') => void;
  onToggleMask: () => void;
  onGroupToggle: () => void;
  onEditVector: () => void;
  onCropImage: () => void;
  onDuplicateGrid: () => void;
  onMatchSize: () => void;
  onSwapColors: () => void;
  onExportSVG: () => void;
  onExportPNG: () => void;
  onExportAllSlices?: () => void;
  sliceCount?: number;
  onCopyStyle?: () => void;
  onPasteStyle?: () => void;
  hasCopiedStyle?: boolean;
  onPickImageForFill: () => void;
  onCopyFeedback: (msg: string) => void;
  activeTool?: ToolType;
  onSelectTool?: (tool: ToolType) => void;
  onOpenIconsTab?: () => void;
  onOpenGenerators?: (tab?: GeneratorTab) => void;
  onCenterInCanvas?: () => void;
  onFitToFrame?: () => void;
  onDuplicateRadial?: () => void;
  onInsertGlassShape?: (kind: 'card' | 'lens' | 'pill' | 'prism') => void;
  headerSlot?: React.ReactNode;
  pageBg?: string;
  onChangePageBg?: (hex: string) => void;
}

const BLEND_MODES: BlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
];

interface ScrubPillProps {
  label: string;
  value: number;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (val: number) => void;
}

const ScrubPill: React.FC<ScrubPillProps> = ({
  label,
  value,
  suffix = '',
  min = -999,
  max = 999,
  step = 1,
  onChange,
}) => {
  const onLabelDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startVal = value;
    const mv = (ev: PointerEvent) => {
      const next = clamp(startVal + Math.round((ev.clientX - startX) * 0.5) * step, min, max);
      onChange(next);
    };
    const up = () => {
      window.removeEventListener('pointermove', mv);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', mv);
    window.addEventListener('pointerup', up);
  };

  return (
    <div className="effect-pill">
      {label && (
        <span
          onPointerDown={onLabelDown}
          className="text-[11px] text-[var(--text-sec)] truncate cursor-ew-resize no-select"
        >
          {label}
        </span>
      )}
      <div className={`flex items-center gap-0.5 shrink-0 ${label ? '' : 'w-full justify-end'}`}>
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (!Number.isNaN(v)) onChange(clamp(v, min, max));
          }}
          className="effect-pill-input"
        />
        {suffix && <span className="text-[10px] text-[var(--text-muted)] shrink-0">{suffix}</span>}
      </div>
    </div>
  );
};

export const RightInspector: React.FC<RightInspectorProps> = ({
  tab,
  onChangeTab,
  zoom,
  onZoomAction,
  pages,
  selectedObjects,
  allObjects,
  onUpdateObjects,
  onAlign,
  onDistribute,
  onBooleanOp,
  onToggleMask,
  onGroupToggle,
  onEditVector,
  onCropImage,
  onDuplicateGrid,
  onMatchSize,
  onSwapColors,
  onExportSVG,
  onExportPNG,
  onExportAllSlices,
  sliceCount = 0,
  onCopyStyle,
  onPasteStyle,
  hasCopiedStyle = false,
  onPickImageForFill,
  onCopyFeedback,
  activeTool,
  onSelectTool,
  onOpenIconsTab,
  onOpenGenerators,
  onCenterInCanvas,
  onFitToFrame,
  onDuplicateRadial,
  onInsertGlassShape,
  headerSlot,
  pageBg,
  onChangePageBg,
}) => {
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const [boolMenuOpen, setBoolMenuOpen] = useState(false);
  const [effectMenuOpen, setEffectMenuOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'fill' | 'stroke' | null>(null);
  const [individualCorners, setIndividualCorners] = useState(false);
  const [showExportPreview, setShowExportPreview] = useState(false);
  const [codeFormat, setCodeFormat] = useState<'css' | 'tailwind' | 'jsx'>('css');
  const [copiedCode, setCopiedCode] = useState(false);
  const [glassSubTab, setGlassSubTab] = useState<'warp' | 'optics' | 'light' | 'extras'>('warp');
  const [glassSeed, setGlassSeed] = useState(1);
  const asideRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if (!zoomMenuOpen && !boolMenuOpen && !effectMenuOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomMenuOpen(false);
        setBoolMenuOpen(false);
        setEffectMenuOpen(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (!target.closest('[data-inspector-popover]')) {
        setZoomMenuOpen(false);
        setBoolMenuOpen(false);
        setEffectMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onEsc);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [zoomMenuOpen, boolMenuOpen, effectMenuOpen]);

  const obj = selectedObjects[0] || null;
  const selIds = selectedObjects.map((o) => o.id);
  const exportPreviewUrl = useMemo(() => {
    if (!showExportPreview || !obj) return null;
    const { objects, clipRect } = resolveExportTargets(obj, allObjects);
    const { svg } = buildObjectsSVGString(objects, clipRect, 'transparent');
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }, [showExportPreview, obj, allObjects]);

  const pageColors = useMemo(() => {
    const set = new Set<string>();
    allObjects.forEach((o) => {
      if (o.fill?.color) set.add(o.fill.color.toUpperCase());
      if (o.stroke?.color) set.add(o.stroke.color.toUpperCase());
    });
    return Array.from(set).slice(0, 12);
  }, [allObjects]);

  const generatedCode = useMemo(() => {
    if (!obj) return '/* Selecione uma camada para inspecionar o código */';
    if (codeFormat === 'tailwind') return generateObjectTailwind(obj);
    if (codeFormat === 'jsx') return generateObjectJSX(obj);
    return generateObjectCSS(obj);
  }, [obj, codeFormat]);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = generatedCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedCode(true);
    onCopyFeedback(`${codeFormat.toUpperCase()} copiado`);
    setTimeout(() => setCopiedCode(false), 1500);
  };

  const updateOne = (fn: (o: CanvasObject) => void, commit = true) => {
    if (!selIds.length) return;
    onUpdateObjects(selIds, fn, commit);
  };

  return (
    <aside ref={asideRef} className="flex-1 min-h-0 bg-transparent flex flex-col relative">
      {/* Real Figma UI3 Top Action Row inside Right Panel */}
      {headerSlot && (
        <div className="h-10 pl-11 pr-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-1 shrink-0 no-select">
          {headerSlot}
        </div>
      )}

      {/* Header Tabs + Zoom */}
      <div className="h-9 px-2.5 border-b border-[var(--border-subtle)] flex items-center justify-between shrink-0 no-select">
        <div role="tablist" className="flex items-center gap-0.5 h-full">
          {(['design', 'prototype', 'inspect'] as RightTab[]).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => onChangeTab(t)}
              className={`h-7 px-2 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                tab === t
                  ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {t === 'design' ? 'Design' : t === 'prototype' ? 'Protótipo' : 'Dev'}
            </button>
          ))}
        </div>

        <div className="relative" data-inspector-popover="zoom">
          <button
            type="button"
            aria-label="Opções de zoom"
            aria-expanded={zoomMenuOpen}
            onClick={() => setZoomMenuOpen((v) => !v)}
            className="text-[11px] font-mono-num text-[var(--text-sec)] hover:text-[var(--text)] px-1.5 py-0.5 rounded-[5px] hover:bg-[var(--bg-hover)]"
          >
            {Math.round(zoom * 100)}%
          </button>
          {zoomMenuOpen && (
            <div className="studio-popover absolute right-0 top-7 w-44 py-1 z-50">
              {[
                ['in', 'Aumentar zoom (Ctrl++)'],
                ['out', 'Diminuir zoom (Ctrl+-)'],
                ['fit', 'Ajustar à tela (⇧1)'],
                ['1', 'Zoom 100% (⇧0)'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onZoomAction(id as 'in' | 'out' | 'fit' | '1');
                    setZoomMenuOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-[var(--accent)] hover:text-white"
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Color Picker Popover */}
      {pickerTarget && obj && (
        <ColorPickerPopover
          title={pickerTarget === 'fill' ? 'Preenchimento' : 'Traço'}
          fill={pickerTarget === 'fill' ? obj.fill : undefined}
          solidColor={pickerTarget === 'stroke' ? obj.stroke.color : undefined}
          allowGradient={pickerTarget === 'fill'}
          pageColors={pageColors}
          onChangeFill={(next: FillStyle) => updateOne((o) => { o.fill = next; }, false)}
          onChangeSolid={(hex) => updateOne((o) => { o.stroke.enabled = true; o.stroke.color = hex; }, false)}
          onPickImage={pickerTarget === 'fill' ? onPickImageForFill : undefined}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {/* Design Tab */}
      {tab === 'design' && (
        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-subtle)]">
          {!obj ? (
            <>
              {/* Real Figma Page Background Section */}
              <section className="px-3 py-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold text-[var(--text)]">Página</h3>
                  <span className="text-[10px] text-[var(--text-muted)]">{allObjects.length} camadas</span>
                </div>
                {onChangePageBg && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      aria-label="Cor de fundo do canvas"
                      value={pageBg || '#141414'}
                      onChange={(e) => onChangePageBg(e.target.value)}
                      className="w-6 h-6 rounded-[5px] border border-[var(--border)] bg-transparent p-0.5 cursor-pointer shrink-0"
                    />
                    <input
                      type="text"
                      aria-label="Hex da cor de fundo"
                      value={(pageBg || '#141414').toUpperCase()}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (/^#[0-9a-fA-F]{6}$/.test(val)) onChangePageBg(val);
                      }}
                      className="studio-input h-6 text-[10.5px] font-mono-num flex-1"
                    />
                    {pageBg && (
                      <button
                        type="button"
                        onClick={() => onChangePageBg('')}
                        title="Restaurar fundo do tema"
                        className="h-6 px-2 rounded-[5px] bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] text-[var(--text-sec)]"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}
              </section>
              <DesignToolsSection
                obj={null}
                selectedCount={0}
                activeTool={activeTool}
                onSelectTool={onSelectTool}
                onOpenIconsTab={onOpenIconsTab}
                onOpenGenerators={onOpenGenerators}
                onUpdateObjects={onUpdateObjects}
                selIds={selIds}
                onInsertGlassShape={onInsertGlassShape}
                onCopyFeedback={onCopyFeedback}
              />
            </>
          ) : (
            <>
              {/* Group / Mask / Booleans */}
              <section className="px-3 py-2.5 flex items-center justify-between gap-2 relative">
                <div className="text-[12px] font-semibold truncate">
                  {selectedObjects.length > 1 ? `${selectedObjects.length} selecionados` : obj.name}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {onCopyStyle && (
                    <button
                      type="button"
                      aria-label="Copiar estilo"
                      title="Copiar estilo (Ctrl+Alt+C)"
                      onClick={onCopyStyle}
                      className="w-6 h-6 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-center"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  )}
                  {onPasteStyle && hasCopiedStyle && (
                    <button
                      type="button"
                      aria-label="Colar estilo"
                      title="Colar estilo (Ctrl+Alt+V)"
                      onClick={onPasteStyle}
                      className="w-6 h-6 rounded text-white flex items-center justify-center"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <ClipboardPaste className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Agrupar ou desagrupar"
                    title="Agrupar / Desagrupar (Ctrl+G)"
                    onClick={onGroupToggle}
                    className="w-6 h-6 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-center"
                  >
                    <Layers className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Usar como máscara"
                    title="Usar como máscara (Ctrl+Alt+M)"
                    onClick={onToggleMask}
                    className={`w-7 h-6 rounded flex items-center justify-center ${
                      obj.isMask ? 'text-white' : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]'
                    }`}
                    style={obj.isMask ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    <span className="text-[12px] leading-none">◐</span>
                  </button>
                  <div className="relative" data-inspector-popover="bool">
                    <button
                      type="button"
                      aria-label="Operações booleanas"
                      title="Operações booleanas"
                      onClick={() => setBoolMenuOpen((v) => !v)}
                      className="w-7 h-6 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[11px] font-bold"
                    >
                      ⊞
                    </button>
                    {boolMenuOpen && (
                      <div className="studio-popover absolute right-0 top-8 w-52 py-1 z-50">
                        {[
                          ['union', 'União', 'Alt+Shift+U'],
                          ['subtract', 'Subtrair', 'Alt+Shift+S'],
                          ['intersect', 'Interseção', 'Alt+Shift+I'],
                          ['exclude', 'Excluir sobreposição', 'Alt+Shift+E'],
                          ['flatten', 'Nivelar', 'Alt+Shift+F'],
                          ['release', 'Separar booleana', ''],
                        ].map(([op, label, key]) => (
                          <button
                            key={op}
                            type="button"
                            onClick={() => {
                              onBooleanOp(op as 'union' | 'subtract' | 'intersect' | 'exclude' | 'flatten' | 'release');
                              setBoolMenuOpen(false);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-[var(--accent)] hover:text-white flex items-center justify-between"
                          >
                            <span>{label}</span>
                            {key && <span className="text-[10px] opacity-60 font-mono-num">{key}</span>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Align & Distribute */}
              <section className="px-3 py-2 flex items-center justify-between">
                {[
                  { id: 'left', icon: AlignLeft, label: 'Alinhar à esquerda' },
                  { id: 'centerH', icon: AlignHorizontalDistributeCenter, label: 'Centralizar horizontalmente' },
                  { id: 'right', icon: AlignRight, label: 'Alinhar à direita' },
                  { id: 'top', icon: AlignVerticalDistributeCenter, label: 'Alinhar ao topo' },
                  { id: 'centerV', icon: ArrowUpToLine, label: 'Centralizar verticalmente' },
                  { id: 'bottom', icon: ArrowDownToLine, label: 'Alinhar à base' },
                ].map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => onAlign(id as 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom')}
                    className="w-7 h-6 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)] hover:text-[var(--text)]"
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                ))}
                {selectedObjects.length >= 3 && (
                  <>
                    <div className="w-px h-4 bg-[var(--border)]" />
                    <button
                      type="button"
                      title="Distribuir horizontalmente"
                      onClick={() => onDistribute('x')}
                      className="w-6 h-6 rounded hover:bg-[var(--bg-input)] text-[10px]"
                    >
                      H
                    </button>
                    <button
                      type="button"
                      title="Distribuir verticalmente"
                      onClick={() => onDistribute('y')}
                      className="w-6 h-6 rounded hover:bg-[var(--bg-input)] text-[10px]"
                    >
                      V
                    </button>
                  </>
                )}
              </section>

              {/* Layout & Dimensions */}
              <section className="p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">Layout</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Inverter horizontalmente"
                      title="Inverter horizontalmente (Shift+H)"
                      onClick={() => updateOne((o) => { o.flipX = !o.flipX; })}
                      className="w-6 h-5 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                    >
                      <FlipHorizontal2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Inverter verticalmente"
                      title="Inverter verticalmente (Shift+V)"
                      onClick={() => updateOne((o) => { o.flipY = !o.flipY; })}
                      className="w-6 h-5 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                    >
                      <FlipVertical2 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={obj.lockRatio ? 'Destravar proporção' : 'Travar proporção'}
                      title="Travar proporção"
                      onClick={() => updateOne((o) => { o.lockRatio = !o.lockRatio; })}
                      className={`w-6 h-5 rounded flex items-center justify-center ${
                        obj.lockRatio ? 'text-white' : 'hover:bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.lockRatio ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      {obj.lockRatio ? <Link2 className="w-3 h-3" /> : <Unlink2 className="w-3 h-3" />}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubPill label="X" value={Math.round(obj.x)} min={-9999} max={9999} onChange={(v) => updateOne((o) => { o.x = v; }, false)} />
                  <ScrubPill label="Y" value={Math.round(obj.y)} min={-9999} max={9999} onChange={(v) => updateOne((o) => { o.y = v; }, false)} />
                  <ScrubPill
                    label="W"
                    value={Math.round(obj.w)}
                    min={4}
                    max={8000}
                    onChange={(v) => updateOne((o) => {
                      if (o.lockRatio && o.w > 0) o.h = Math.max(4, Math.round((o.h * v) / o.w));
                      o.w = v;
                    }, false)}
                  />
                  <ScrubPill
                    label="H"
                    value={Math.round(obj.h)}
                    min={4}
                    max={8000}
                    onChange={(v) => updateOne((o) => {
                      if (o.lockRatio && o.h > 0) o.w = Math.max(4, Math.round((o.w * v) / o.h));
                      o.h = v;
                    }, false)}
                  />
                  <ScrubPill label="∠" value={Math.round(obj.rotation || 0)} suffix="°" min={-360} max={360} onChange={(v) => updateOne((o) => { o.rotation = v; }, false)} />
                  <div className="flex items-center gap-1">
                    <div className="flex-1">
                      <ScrubPill
                        label="╭"
                        value={Math.round(obj.radius || 0)}
                        min={0}
                        max={400}
                        onChange={(v) => updateOne((o) => { o.radius = v; delete o.corners; }, false)}
                      />
                    </div>
                    {['rect', 'frame'].includes(obj.type) && (
                      <button
                        type="button"
                        aria-label="Cantos individuais"
                        title="Raio independente por canto"
                        onClick={() => setIndividualCorners((v) => !v)}
                        className={`w-6 h-[30px] rounded-md text-[10px] ${
                          individualCorners ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                        }`}
                        style={individualCorners ? { backgroundColor: 'var(--accent)' } : undefined}
                      >
                        ⌞⌝
                      </button>
                    )}
                  </div>
                </div>

                {individualCorners && ['rect', 'frame'].includes(obj.type) && (
                  <div className="grid grid-cols-4 gap-1">
                    {['↖', '↗', '↘', '↙'].map((lbl, idx) => (
                      <ScrubPill
                        key={idx}
                        label={lbl}
                        value={obj.corners?.[idx] ?? obj.radius ?? 0}
                        min={0}
                        max={400}
                        onChange={(v) =>
                          updateOne((o) => {
                            const next: [number, number, number, number] = o.corners
                              ? [...o.corners]
                              : [o.radius || 0, o.radius || 0, o.radius || 0, o.radius || 0];
                            next[idx] = v;
                            o.corners = next;
                          }, false)
                        }
                      />
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubPill label="Skew X" value={Math.round(obj.skewX || 0)} suffix="°" min={-60} max={60} onChange={(v) => updateOne((o) => { o.skewX = v; }, false)} />
                  <ScrubPill label="Skew Y" value={Math.round(obj.skewY || 0)} suffix="°" min={-60} max={60} onChange={(v) => updateOne((o) => { o.skewY = v; }, false)} />
                </div>
                <ScrubPill label="Suavização" value={Math.round(obj.cornerSmoothing || 0)} suffix="%" min={0} max={100} onChange={(v) => updateOne((o) => { o.cornerSmoothing = v; }, false)} />

                {selectedObjects.length >= 2 && (
                  <button
                    type="button"
                    onClick={onMatchSize}
                    className="w-full h-7 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px]"
                  >
                    Igualar tamanhos ao primeiro
                  </button>
                )}
              </section>

              {/* Auto Layout & Frame Presets */}
              {obj.type === 'frame' && (
                <section className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold">Auto Layout</h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateOne((o) => {
                          if (o.autoLayout?.enabled) o.autoLayout = { ...o.autoLayout, enabled: false };
                          else
                            o.autoLayout = {
                              enabled: true,
                              direction: 'row',
                              gap: 12,
                              paddingX: 20,
                              paddingY: 20,
                              align: 'center',
                              justify: 'start',
                            };
                        })
                      }
                      className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]"
                    >
                      {obj.autoLayout?.enabled ? 'Desativar' : 'Ativar'}
                    </button>
                  </div>
                  {obj.autoLayout?.enabled && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          aria-label="Direção do Auto Layout"
                          value={obj.autoLayout.direction}
                          onChange={(e) =>
                            updateOne((o) => {
                              if (o.autoLayout) o.autoLayout.direction = e.target.value as 'row' | 'column';
                            })
                          }
                          className="studio-input"
                        >
                          <option value="row">Horizontal</option>
                          <option value="column">Vertical</option>
                        </select>
                        <select
                          aria-label="Alinhamento do Auto Layout"
                          value={obj.autoLayout.align}
                          onChange={(e) =>
                            updateOne((o) => {
                              if (o.autoLayout) o.autoLayout.align = e.target.value as 'start' | 'center' | 'end';
                            })
                          }
                          className="studio-input"
                        >
                          <option value="start">Início</option>
                          <option value="center">Centro</option>
                          <option value="end">Fim</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <ScrubPill
                          label="Gap"
                          value={obj.autoLayout.gap}
                          min={0}
                          max={200}
                          onChange={(v) =>
                            updateOne((o) => { if (o.autoLayout) o.autoLayout.gap = v; }, false)
                          }
                        />
                        <ScrubPill
                          label="PX"
                          value={obj.autoLayout.paddingX}
                          min={0}
                          max={200}
                          onChange={(v) =>
                            updateOne((o) => { if (o.autoLayout) o.autoLayout.paddingX = v; }, false)
                          }
                        />
                        <ScrubPill
                          label="PY"
                          value={obj.autoLayout.paddingY}
                          min={0}
                          max={200}
                          onChange={(v) =>
                            updateOne((o) => { if (o.autoLayout) o.autoLayout.paddingY = v; }, false)
                          }
                        />
                      </div>
                    </div>
                  )}
                  <select
                    aria-label="Tamanho de prancheta"
                    value=""
                    onChange={(e) => {
                      const fp = FRAME_PRESETS.find((p) => p.label === e.target.value);
                      if (!fp) return;
                      updateOne((o) => {
                        o.w = fp.w;
                        o.h = fp.h;
                        o.name = fp.label;
                      });
                    }}
                    className="studio-input"
                  >
                    <option value="">Redimensionar prancheta...</option>
                    {FRAME_PRESETS.map((fp) => (
                      <option key={fp.label} value={fp.label}>
                        {fp.label} ({fp.w}×{fp.h})
                      </option>
                    ))}
                  </select>
                </section>
              )}

              {/* Appearance */}
              <section className="p-3 space-y-2">
                <h3 className="text-[11px] font-semibold">Aparência</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubPill
                    label="Opac."
                    value={Math.round(obj.opacity ?? 100)}
                    suffix="%"
                    min={0}
                    max={100}
                    onChange={(v) => updateOne((o) => { o.opacity = v; }, false)}
                  />
                  <select
                    aria-label="Modo de mesclagem"
                    value={obj.blendMode || 'normal'}
                    onChange={(e) => updateOne((o) => { o.blendMode = e.target.value as BlendMode; })}
                    className="studio-input h-[30px]"
                  >
                    {BLEND_MODES.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                {obj.type === 'frame' && (
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-sec)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={obj.clipContent !== false}
                      onChange={(e) => updateOne((o) => { o.clipContent = e.target.checked; })}
                      className="accent-[var(--accent)]"
                    />
                    <span>Recortar conteúdo (Clip content)</span>
                  </label>
                )}
              </section>

              {/* COMPLETE FIGMA TYPOGRAPHY SECTION */}
              {obj.type === 'text' && (
                <section className="p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold">Tipografia</h3>
                    <span className="text-[10px] text-[var(--text-muted)]">Duplo clique edita</span>
                  </div>

                  <FontPickerPopover
                    value={obj.ts?.font || 'Plus Jakarta Sans, sans-serif'}
                    onChange={(fontVal) => {
                      const meta = findFontMeta(fontVal);
                      updateOne((o) => {
                        const currW = Number(o.ts?.weight || o.fontWeight || 400);
                        const nextW = meta.weights.includes(currW) ? currW : (meta.weights[0] || 400);
                        o.fontWeight = String(nextW);
                        o.ts = { ...(o.ts || {}), font: fontVal, weight: String(nextW) };
                      });
                    }}
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label="Peso da fonte"
                      value={String(obj.ts?.weight || obj.fontWeight || 400)}
                      onChange={(e) =>
                        updateOne((o) => {
                          o.fontWeight = e.target.value;
                          o.ts = { ...(o.ts || {}), weight: e.target.value };
                        })
                      }
                      className="studio-input h-[30px]"
                    >
                      {findFontMeta(obj.ts?.font).weights.map((w) => (
                        <option key={w} value={String(w)}>
                          {FONT_WEIGHT_LABELS[w] || w} ({w})
                        </option>
                      ))}
                    </select>
                    <ScrubPill
                      label="Tam"
                      value={Math.round(obj.ts?.size || obj.fontSize || 16)}
                      min={6}
                      max={240}
                      onChange={(v) =>
                        updateOne((o) => {
                          o.fontSize = v;
                          o.ts = { ...(o.ts || {}), size: v };
                        }, false)
                      }
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <ScrubPill
                      label="Linha"
                      value={Math.round(obj.ts?.lh ?? 135)}
                      suffix="%"
                      min={70}
                      max={300}
                      onChange={(v) => updateOne((o) => { o.ts = { ...(o.ts || {}), lh: v }; }, false)}
                    />
                    <ScrubPill
                      label="Espaç."
                      value={Number((obj.ts?.ls ?? 0).toFixed(1))}
                      suffix="px"
                      min={-10}
                      max={40}
                      step={0.5}
                      onChange={(v) => updateOne((o) => { o.ts = { ...(o.ts || {}), ls: v }; }, false)}
                    />
                  </div>

                  {/* Resizing modes */}
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      ['w', 'Auto L'],
                      ['h', 'Auto A'],
                      ['fixed', 'Fixo'],
                    ].map(([id, label]) => {
                      const active = (obj.ts?.auto || 'h') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => updateOne((o) => { o.ts = { ...(o.ts || {}), auto: id as 'w' | 'h' | 'fixed' }; })}
                          className={`h-7 rounded text-[11px] font-medium ${
                            active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                          }`}
                          style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Alignment Row */}
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      ['left', AlignLeft, 'Alinhar à esquerda'],
                      ['center', AlignCenter, 'Centralizar'],
                      ['right', AlignRight, 'Alinhar à direita'],
                      ['justify', AlignJustify, 'Justificar'],
                    ].map(([id, IconComp, label]) => {
                      const Icon = IconComp as React.ComponentType<{ className?: string }>;
                      const active = (obj.ts?.align || 'left') === id;
                      return (
                        <button
                          key={String(id)}
                          type="button"
                          aria-label={String(label)}
                          onClick={() =>
                            updateOne((o) => {
                              o.ts = { ...(o.ts || {}), align: id as 'left' | 'center' | 'right' | 'justify' };
                            })
                          }
                          className={`h-7 rounded flex items-center justify-center ${
                            active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                          }`}
                          style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>

                  {/* Vertical align + Style toggles */}
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      ['flex-start', 'Topo'],
                      ['center', 'Meio'],
                      ['flex-end', 'Base'],
                    ].map(([id, label]) => {
                      const active = (obj.ts?.va || 'flex-start') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            updateOne((o) => {
                              o.ts = { ...(o.ts || {}), va: id as 'flex-start' | 'center' | 'flex-end' };
                            })
                          }
                          className={`h-6 rounded text-[10px] ${
                            active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                          }`}
                          style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-6 gap-1">
                    <button
                      type="button"
                      aria-label="Negrito"
                      onClick={() =>
                        updateOne((o) => {
                          const isBold = Number(o.ts?.weight || o.fontWeight || 400) >= 600;
                          const nextW = isBold ? '400' : '700';
                          o.fontWeight = nextW;
                          o.ts = { ...(o.ts || {}), weight: nextW };
                        })
                      }
                      className={`h-7 rounded flex items-center justify-center ${
                        Number(obj.ts?.weight || obj.fontWeight || 400) >= 600
                          ? 'text-white'
                          : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={
                        Number(obj.ts?.weight || obj.fontWeight || 400) >= 600
                          ? { backgroundColor: 'var(--accent)' }
                          : undefined
                      }
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Itálico"
                      onClick={() => updateOne((o) => { o.ts = { ...(o.ts || {}), italic: !o.ts?.italic }; })}
                      className={`h-7 rounded flex items-center justify-center ${
                        obj.ts?.italic ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.ts?.italic ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Sublinhado"
                      onClick={() =>
                        updateOne((o) => {
                          const next = o.ts?.deco === 'underline' ? 'none' : 'underline';
                          o.ts = { ...(o.ts || {}), deco: next };
                        })
                      }
                      className={`h-7 rounded flex items-center justify-center ${
                        obj.ts?.deco === 'underline' ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.ts?.deco === 'underline' ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Tachado"
                      onClick={() =>
                        updateOne((o) => {
                          const next = o.ts?.deco === 'line-through' ? 'none' : 'line-through';
                          o.ts = { ...(o.ts || {}), deco: next };
                        })
                      }
                      className={`h-7 rounded flex items-center justify-center ${
                        obj.ts?.deco === 'line-through' ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.ts?.deco === 'line-through' ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Lista com marcadores"
                      onClick={() =>
                        updateOne((o) => {
                          const next = o.ts?.list === 'disc' ? 'none' : 'disc';
                          o.ts = { ...(o.ts || {}), list: next };
                        })
                      }
                      className={`h-7 rounded flex items-center justify-center ${
                        obj.ts?.list === 'disc' ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.ts?.list === 'disc' ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Lista numerada"
                      onClick={() =>
                        updateOne((o) => {
                          const next = o.ts?.list === 'decimal' ? 'none' : 'decimal';
                          o.ts = { ...(o.ts || {}), list: next };
                        })
                      }
                      className={`h-7 rounded flex items-center justify-center ${
                        obj.ts?.list === 'decimal' ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                      }`}
                      style={obj.ts?.list === 'decimal' ? { backgroundColor: 'var(--accent)' } : undefined}
                    >
                      <ListOrdered className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Case selector */}
                  <div className="grid grid-cols-4 gap-1">
                    {[
                      ['none', 'Aa'],
                      ['uppercase', 'AA'],
                      ['lowercase', 'aa'],
                      ['capitalize', 'Ab'],
                    ].map(([id, label]) => {
                      const active = (obj.ts?.tc || 'none') === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            updateOne((o) => {
                              o.ts = { ...(o.ts || {}), tc: id as 'none' | 'uppercase' | 'lowercase' | 'capitalize' };
                            })
                          }
                          className={`h-6 rounded text-[11px] font-medium ${
                            active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                          }`}
                          style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1.5 pt-1">
                    <div className="flex-1">
                      <ScrubPill
                        label="Contorno"
                        value={obj.ts?.strokeWidth ?? 0}
                        suffix="px"
                        min={0}
                        max={20}
                        step={0.5}
                        onChange={(v) => updateOne((o) => { o.ts = { ...(o.ts || {}), strokeWidth: v }; }, false)}
                      />
                    </div>
                    <input
                      type="color"
                      aria-label="Cor do contorno do texto"
                      value={obj.ts?.strokeColor || '#000000'}
                      onChange={(e) => updateOne((o) => { o.ts = { ...(o.ts || {}), strokeColor: e.target.value }; }, false)}
                      className="w-7 h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5 shrink-0"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      ['tabularNums', 'Tabular'],
                      ['smallCaps', 'Versal.'],
                      ['ligatures', 'Ligad.'],
                    ].map(([k, lbl]) => {
                      const active = !!obj.ts?.[k as 'tabularNums' | 'smallCaps' | 'ligatures'];
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() =>
                            updateOne((o) => {
                              o.ts = {
                                ...(o.ts || {}),
                                [k]: !o.ts?.[k as 'tabularNums' | 'smallCaps' | 'ligatures'],
                              };
                            })
                          }
                          className={`h-6 rounded text-[10px] font-medium ${
                            active ? 'text-white' : 'bg-[var(--bg-input)] text-[var(--text-sec)]'
                          }`}
                          style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <ScrubPill label="Parág." value={Math.round(obj.ts?.paragraphSpacing ?? 0)} suffix="px" min={0} max={80} onChange={(v) => updateOne((o) => { o.ts = { ...(o.ts || {}), paragraphSpacing: v }; }, false)} />
                    <ScrubPill label="Recuo" value={Math.round(obj.ts?.paragraphIndent ?? 0)} suffix="px" min={0} max={80} onChange={(v) => updateOne((o) => { o.ts = { ...(o.ts || {}), paragraphIndent: v }; }, false)} />
                  </div>
                </section>
              )}

              {/* SHAPE & VECTOR EDITING CONTROLS */}
              {['rect', 'ellipse', 'polygon', 'star', 'vector'].includes(obj.type) && (
                <section className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold">Forma e vetor</h3>
                    <button
                      type="button"
                      onClick={onEditVector}
                      className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]"
                    >
                      Editar pontos
                    </button>
                  </div>

                  <select
                    aria-label="Converter forma"
                    value=""
                    onChange={(e) => {
                      const key = e.target.value;
                      if (!key) return;
                      const preset = SHAPE_PRESETS[key];
                      if (!preset) return;
                      updateOne((o) => {
                        o.type = preset.innerRatio ? 'star' : 'polygon';
                        o.clip = preset.clip;
                        o.shapePreset = key;
                        o.sides = preset.sides;
                        o.innerRatio = preset.innerRatio;
                        o.name = preset.label;
                      });
                    }}
                    className="studio-input"
                  >
                    <option value="">Converter forma em...</option>
                    {Object.entries(SHAPE_PRESETS).map(([k, p]) => (
                      <option key={k} value={k}>
                        {p.label}
                      </option>
                    ))}
                  </select>

                  {obj.type === 'polygon' && (
                    <ScrubPill
                      label="Lados"
                      value={obj.sides ?? 3}
                      min={3}
                      max={60}
                      onChange={(v) =>
                        updateOne((o) => {
                          o.sides = v;
                          o.clip = buildPolygonClip(v);
                        }, false)
                      }
                    />
                  )}

                  {obj.type === 'star' && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <ScrubPill
                        label="Pontas"
                        value={obj.sides ?? 5}
                        min={3}
                        max={60}
                        onChange={(v) =>
                          updateOne((o) => {
                            o.sides = v;
                            o.clip = buildPolygonClip(v, o.innerRatio ?? 38);
                          }, false)
                        }
                      />
                      <ScrubPill
                        label="Raio int."
                        value={obj.innerRatio ?? 38}
                        suffix="%"
                        min={5}
                        max={95}
                        onChange={(v) =>
                          updateOne((o) => {
                            o.innerRatio = v;
                            o.clip = buildPolygonClip(o.sides ?? 5, v);
                          }, false)
                        }
                      />
                    </div>
                  )}

                  {obj.type === 'ellipse' && (
                    <div className="grid grid-cols-3 gap-1">
                      <ScrubPill
                        label="Início"
                        value={obj.arcStart ?? 0}
                        suffix="°"
                        min={-360}
                        max={360}
                        onChange={(v) => updateOne((o) => { o.arcStart = v; }, false)}
                      />
                      <ScrubPill
                        label="Arco"
                        value={obj.arcSweep ?? 100}
                        suffix="%"
                        min={1}
                        max={100}
                        onChange={(v) => updateOne((o) => { o.arcSweep = v; }, false)}
                      />
                      <ScrubPill
                        label="Furo"
                        value={obj.arcRatio ?? 0}
                        suffix="%"
                        min={0}
                        max={95}
                        onChange={(v) => updateOne((o) => { o.arcRatio = v; }, false)}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onDuplicateGrid}
                    className="w-full h-7 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <Grid3x3 className="w-3 h-3" />
                    <span>Repetir em grade 3×3</span>
                  </button>
                </section>
              )}

              {/* Color & Filter Adjustments (available on all layers + crop for images) */}
              <section className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">{obj.src ? 'Imagem e filtros' : 'Ajustes de cor'}</h3>
                  <button
                    type="button"
                    onClick={() => updateOne((o) => { delete o.adj; })}
                    className="text-[10px] text-[var(--text-muted)] hover:text-[var(--text)]"
                  >
                    Zerar
                  </button>
                </div>
                {obj.src && (
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={onCropImage}
                      className="h-7 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px] flex items-center justify-center gap-1.5"
                    >
                      <Crop className="w-3 h-3" />
                      <span>Cortar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateOne((o) => { o.fit = o.fit === 'contain' ? 'cover' : 'contain'; })}
                      className="h-7 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px]"
                    >
                      {obj.fit === 'contain' ? 'Ajustar (Contain)' : 'Preencher (Cover)'}
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-1">
                  {PHOTO_FILTER_PRESETS.map((pf) => (
                    <button
                      key={pf.name}
                      type="button"
                      onClick={() => updateOne((o) => { o.adj = { ...pf.adj }; })}
                      className="px-2 py-0.5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
                    >
                      {pf.name}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <ScrubPill label="Brilho" value={obj.adj?.brightness ?? 100} suffix="%" min={0} max={200} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), brightness: v }; }, false)} />
                  <ScrubPill label="Contraste" value={obj.adj?.contrast ?? 100} suffix="%" min={0} max={200} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), contrast: v }; }, false)} />
                  <ScrubPill label="Satur." value={obj.adj?.saturate ?? 100} suffix="%" min={0} max={250} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), saturate: v }; }, false)} />
                  <ScrubPill label="Matiz" value={obj.adj?.hueRotate ?? 0} suffix="°" min={-180} max={180} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), hueRotate: v }; }, false)} />
                  <ScrubPill label="P&B" value={obj.adj?.grayscale ?? 0} suffix="%" min={0} max={100} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), grayscale: v }; }, false)} />
                  <ScrubPill label="Sépia" value={obj.adj?.sepia ?? 0} suffix="%" min={0} max={100} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), sepia: v }; }, false)} />
                  <ScrubPill label="Inverter" value={obj.adj?.invert ?? 0} suffix="%" min={0} max={100} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), invert: v }; }, false)} />
                  <ScrubPill label="Vinheta" value={obj.adj?.vignette ?? 0} min={0} max={60} onChange={(v) => updateOne((o) => { o.adj = { ...(o.adj || {}), vignette: v }; }, false)} />
                </div>
              </section>

              {/* Fill */}
              <section className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">Preenchimento</h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Trocar cor com traço (Shift+X)"
                      aria-label="Trocar cor com traço"
                      onClick={onSwapColors}
                      className="w-5 h-5 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label="Alternar preenchimento"
                      onClick={() => updateOne((o) => { o.fill.enabled = !o.fill.enabled; })}
                      className="w-5 h-5 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                    >
                      {obj.fill?.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Abrir seletor de cor de preenchimento"
                    onClick={() => setPickerTarget((p) => (p === 'fill' ? null : 'fill'))}
                    className="w-7 h-7 rounded-md border border-[var(--border)] shrink-0"
                    style={{ background: buildFillBackground(obj.fill) }}
                  />
                  <input
                    type="text"
                    value={(obj.fill?.color || '#FFFFFF').toUpperCase()}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) updateOne((o) => { o.fill.color = v; }, false);
                    }}
                    className="studio-input h-7 font-mono-num uppercase flex-1 min-w-0"
                  />
                  <div className="w-[74px] shrink-0">
                    <ScrubPill
                      label=""
                      value={Math.round(obj.fill?.opacity ?? 100)}
                      suffix="%"
                      min={0}
                      max={100}
                      onChange={(v) => updateOne((o) => { o.fill.opacity = v; }, false)}
                    />
                  </div>
                </div>
              </section>

              {/* Stroke */}
              <section className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">Traço</h3>
                  <button
                    type="button"
                    aria-label="Alternar traço"
                    onClick={() => updateOne((o) => { o.stroke.enabled = !o.stroke.enabled; })}
                    className="w-5 h-5 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                  >
                    {obj.stroke?.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Abrir seletor de cor do traço"
                    onClick={() => setPickerTarget((p) => (p === 'stroke' ? null : 'stroke'))}
                    className="w-7 h-7 rounded-md border border-[var(--border)] shrink-0"
                    style={{ backgroundColor: obj.stroke?.color || '#FFFFFF' }}
                  />
                  <input
                    type="text"
                    value={(obj.stroke?.color || '#FFFFFF').toUpperCase()}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (/^#[0-9a-fA-F]{6}$/.test(v)) updateOne((o) => { o.stroke.color = v; }, false);
                    }}
                    className="studio-input h-7 font-mono-num uppercase flex-1 min-w-0"
                  />
                  <div className="w-[74px] shrink-0">
                    <ScrubPill
                      label=""
                      value={Math.round(obj.stroke?.width ?? 1)}
                      suffix="px"
                      min={0}
                      max={60}
                      onChange={(v) => updateOne((o) => { o.stroke.width = v; o.stroke.enabled = v > 0; }, false)}
                    />
                  </div>
                </div>
                <select
                  aria-label="Estilo do traço"
                  value={obj.stroke?.style || 'solid'}
                  onChange={(e) => updateOne((o) => { o.stroke.style = e.target.value as 'solid' | 'dashed' | 'dotted'; })}
                  className="studio-input"
                >
                  <option value="solid">Sólido</option>
                  <option value="dashed">Tracejado</option>
                  <option value="dotted">Pontilhado</option>
                </select>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--text-muted)]">Ponta</span>
                    <select
                      aria-label="Ponta do traço"
                      value={obj.stroke?.cap || 'round'}
                      onChange={(e) => updateOne((o) => { o.stroke.cap = e.target.value as 'butt' | 'round' | 'square'; })}
                      className="studio-input"
                    >
                      <option value="round">Arredondada</option>
                      <option value="square">Quadrada</option>
                      <option value="butt">Plana</option>
                    </select>
                  </label>
                  <label className="space-y-0.5">
                    <span className="text-[10px] text-[var(--text-muted)]">Junção</span>
                    <select
                      aria-label="Junção do traço"
                      value={obj.stroke?.join || 'round'}
                      onChange={(e) => updateOne((o) => { o.stroke.join = e.target.value as 'miter' | 'round' | 'bevel'; })}
                      className="studio-input"
                    >
                      <option value="round">Suave</option>
                      <option value="bevel">Chanfrada</option>
                      <option value="miter">Reta</option>
                    </select>
                  </label>
                </div>
              </section>

              {/* Effects (including Liquid Glass!) */}
              <section className="p-3 space-y-2.5 relative">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">Efeitos</h3>
                  <div className="relative" data-inspector-popover="effects">
                    <button
                      type="button"
                      aria-label="Adicionar efeito"
                      onClick={() => setEffectMenuOpen((v) => !v)}
                      className="w-6 h-6 rounded hover:bg-[var(--bg-input)] flex items-center justify-center"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    {effectMenuOpen && (
                      <div className="studio-popover absolute right-0 top-7 w-56 max-h-72 overflow-y-auto py-1 z-50">
                        {(Object.keys(EFFECT_LABELS) as EffectType[]).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => {
                              updateOne((o) => {
                                o.effects = [...(o.effects || []), createDefaultEffect(type)];
                              });
                              setEffectMenuOpen(false);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[11px] hover:bg-[var(--accent)] hover:text-white"
                          >
                            {EFFECT_LABELS[type]}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 1-click quick style presets */}
                <div className="flex flex-wrap gap-1">
                  {STYLE_PRESETS.slice(0, 6).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => updateOne((o) => { o.effects = sp.effects(); })}
                      className="px-2 py-0.5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
                    >
                      {sp.name}
                    </button>
                  ))}
                  {(obj.effects || []).length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateOne((o) => { o.effects = []; })}
                      className="px-2 py-0.5 rounded text-red-400 hover:bg-red-500/15 text-[10px]"
                    >
                      Limpar
                    </button>
                  )}
                </div>

                {(obj.effects || []).length === 0 ? (
                  <p className="text-[11px] text-[var(--text-muted)]">Nenhum efeito aplicado.</p>
                ) : (
                  <div className="space-y-3">
                    {obj.effects.map((fx) => {
                      const isGlass = fx.type === 'glass';
                      const updFx = (patch: Partial<EffectItem>) =>
                        updateOne((o) => {
                          o.effects = o.effects.map((item) => (item.id === fx.id ? { ...item, ...patch } : item));
                        }, false);

                      return (
                        <div key={fx.id} className="space-y-2 pb-2.5 border-b border-[var(--border-subtle)] last:border-b-0 last:pb-0">
                          <div className="flex items-center gap-1.5">
                            <div
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                background: isGlass ? 'var(--glass-bg)' : 'var(--bg-input)',
                                color: isGlass ? 'var(--glass-fg)' : 'var(--text-sec)',
                              }}
                            >
                              <Sun className="w-3.5 h-3.5" />
                            </div>
                            <select
                              aria-label="Tipo de efeito"
                              value={fx.type}
                              onChange={(e) => {
                                const next = createDefaultEffect(e.target.value as EffectType);
                                next.id = fx.id;
                                updateOne((o) => {
                                  o.effects = o.effects.map((item) => (item.id === fx.id ? next : item));
                                });
                              }}
                              className="studio-input flex-1"
                            >
                              {(Object.entries(EFFECT_LABELS) as Array<[EffectType, string]>).map(([k, v]) => (
                                <option key={k} value={k}>
                                  {v}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              aria-label="Alternar efeito"
                              onClick={() => updFx({ enabled: !fx.enabled })}
                              className="w-6 h-6 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                            >
                              {fx.enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            </button>
                            <button
                              type="button"
                              aria-label="Remover efeito"
                              onClick={() =>
                                updateOne((o) => {
                                  o.effects = o.effects.filter((item) => item.id !== fx.id);
                                })
                              }
                              className="w-6 h-6 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                          </div>

                          {isGlass && (
                            <div className="space-y-2">
                              {/* 12 Presets grid */}
                              <div className="grid grid-cols-4 gap-1">
                                {GLASS_PRESETS.map((preset) => (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => updFx(preset.values)}
                                    className="px-1 py-1 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px] font-medium truncate transition-colors"
                                    title={`Aplicar preset ${preset.label}`}
                                  >
                                    {preset.label}
                                  </button>
                                ))}
                              </div>

                              {/* Quick glass actions */}
                              <div className="grid grid-cols-4 gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const nextSeed = glassSeed + 1;
                                    setGlassSeed(nextSeed);
                                    updFx(randomizeGlassEffect(nextSeed));
                                    onCopyFeedback('Variação de vidro gerada');
                                  }}
                                  className="h-6 rounded-md bg-[var(--accent-soft)] hover:brightness-110 text-[9.5px] font-semibold text-[var(--text)]"
                                  title="Sortear deformação, luz e efeitos ópticos"
                                >
                                  Aleatório
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updFx({ glassOpacity: 0 })}
                                  className="h-6 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px] font-medium"
                                  title="Cristal puro (0% corpo, efeitos 100% ativos)"
                                >
                                  Cristal 0%
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updFx({ glassOpacity: 100 })}
                                  className="h-6 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px] font-medium"
                                  title="Placa densa (100% corpo, efeitos 100% ativos)"
                                >
                                  Denso 100%
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const fresh = createDefaultEffect('glass');
                                    fresh.id = fx.id;
                                    updFx(fresh);
                                    onCopyFeedback('Vidro resetado');
                                  }}
                                  className="h-6 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px] font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
                                  title="Restaurar valores padrão do vidro"
                                >
                                  Resetar
                                </button>
                              </div>

                              {/* Independent body opacity veil (NEVER removes other glass effects) */}
                              <div className="rounded-lg bg-[var(--bg-input)]/60 px-2 py-1.5 space-y-1 border border-[var(--border-subtle)]">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="font-medium text-[var(--text)]">Opacidade do corpo</span>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="color"
                                      aria-label="Cor do corpo do vidro"
                                      value={fx.bodyColor || '#FFFFFF'}
                                      onChange={(e) => updFx({ bodyColor: e.target.value })}
                                      className="w-4 h-4 rounded bg-transparent border border-[var(--border)] cursor-pointer p-0"
                                    />
                                    <span className="font-mono-num text-[var(--text-sec)] w-7 text-right">{fx.glassOpacity ?? 16}%</span>
                                  </div>
                                </div>
                                <input
                                  type="range"
                                  aria-label="Transparência do vidro"
                                  min={0}
                                  max={100}
                                  value={fx.glassOpacity ?? 16}
                                  onChange={(e) => updFx({ glassOpacity: Number(e.target.value) })}
                                  className="w-full h-1.5 accent-[var(--accent)] cursor-pointer"
                                />
                                <p className="text-[9px] text-[var(--text-muted)] leading-tight">
                                  Ajusta só o véu do vidro — refração, deformação, brilho e bordas continuam ativos.
                                </p>
                              </div>

                              {/* 4 compact sub-tabs for organized glass editing */}
                              <div className="grid grid-cols-4 gap-0.5 p-0.5 rounded-lg bg-[var(--bg-input)]" role="tablist" aria-label="Categorias do efeito vidro">
                                {([
                                  ['warp', 'Deformar'],
                                  ['optics', 'Óptica'],
                                  ['light', 'Luz'],
                                  ['extras', 'Extras'],
                                ] as const).map(([id, label]) => (
                                  <button
                                    key={id}
                                    type="button"
                                    role="tab"
                                    aria-selected={glassSubTab === id}
                                    onClick={() => setGlassSubTab(id)}
                                    className={`h-6 rounded-md text-[9.5px] font-medium transition-colors ${
                                      glassSubTab === id
                                        ? 'bg-[var(--bg-panel)] text-[var(--text)] shadow-sm'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                              </div>

                              {glassSubTab === 'warp' && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <label className="col-span-2 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                                    <span className="shrink-0">Lente</span>
                                    <select
                                      aria-label="Modo de deformação do vidro"
                                      value={fx.warpMode || 'bezel'}
                                      onChange={(e) => updFx({ warpMode: e.target.value as GlassWarpMode })}
                                      className="studio-input flex-1 h-7 text-[10.5px]"
                                    >
                                      {(Object.entries(GLASS_WARP_LABELS) as Array<[GlassWarpMode, string]>).map(([k, v]) => (
                                        <option key={k} value={k}>
                                          {v}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <ScrubPill label="Refração" value={fx.lens ?? fx.refraction ?? 55} suffix="%" min={0} max={150} onChange={(v) => updFx({ lens: v, refraction: v })} />
                                  <ScrubPill label="Zona borda" value={fx.edge ?? 28} suffix="px" min={4} max={90} onChange={(v) => updFx({ edge: v })} />
                                  <ScrubPill label="Distorção" value={fx.distortion ?? 8} min={0} max={150} onChange={(v) => updFx({ distortion: v })} />
                                  <ScrubPill label="Onda" value={fx.wave ?? 35} min={4} max={120} onChange={(v) => updFx({ wave: v })} />
                                  <ScrubPill label="Eixo X" value={fx.warpX ?? 100} suffix="%" min={10} max={300} onChange={(v) => updFx({ warpX: v })} />
                                  <ScrubPill label="Eixo Y" value={fx.warpY ?? 100} suffix="%" min={10} max={300} onChange={(v) => updFx({ warpY: v })} />
                                  <ScrubPill label="Semente" value={fx.warpSeed ?? 7} min={1} max={99} onChange={(v) => updFx({ warpSeed: v })} />
                                  <label className="flex items-center justify-center gap-1.5 bg-[var(--bg-input)] rounded-lg text-[10px] cursor-pointer">
                                    <input type="checkbox" checked={!!fx.ribbed} onChange={(e) => updFx({ ribbed: e.target.checked })} className="accent-[var(--accent)]" />
                                    <span>Canelado</span>
                                  </label>
                                </div>
                              )}

                              {glassSubTab === 'optics' && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <ScrubPill label="Fosco" value={fx.frost ?? 6} suffix="px" min={0} max={48} onChange={(v) => updFx({ frost: v })} />
                                  <ScrubPill label="Dispersão" value={fx.dispersion ?? 50} suffix="%" min={0} max={100} onChange={(v) => updFx({ dispersion: v })} />
                                  <ScrubPill label="Âng. disp." value={fx.dispersionAngle ?? 0} suffix="°" min={-180} max={180} onChange={(v) => updFx({ dispersionAngle: v })} />
                                  <ScrubPill label="Saturação" value={fx.sat ?? 145} suffix="%" min={0} max={300} onChange={(v) => updFx({ sat: v })} />
                                  <ScrubPill label="Brilho F." value={fx.bright ?? 110} suffix="%" min={30} max={220} onChange={(v) => updFx({ bright: v })} />
                                  <ScrubPill label="Contraste" value={fx.contrast ?? 100} suffix="%" min={40} max={220} onChange={(v) => updFx({ contrast: v })} />
                                  <div className="col-span-2">
                                    <ScrubPill label="Matiz (Hue)" value={fx.hue ?? 0} suffix="°" min={-180} max={180} onChange={(v) => updFx({ hue: v })} />
                                  </div>
                                </div>
                              )}

                              {glassSubTab === 'light' && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <ScrubPill label="Reflexo" value={fx.specular ?? fx.gloss ?? 82} suffix="%" min={0} max={100} onChange={(v) => updFx({ gloss: v, specular: v })} />
                                  <ScrubPill label="Nitidez" value={fx.specularSharpness ?? 50} suffix="%" min={0} max={100} onChange={(v) => updFx({ specularSharpness: v })} />
                                  <ScrubPill label="Âng. Luz" value={fx.lightAngle ?? -45} suffix="°" min={-180} max={180} onChange={(v) => updFx({ lightAngle: v })} />
                                  <ScrubPill label="Alcance" value={fx.lightDist ?? 70} suffix="%" min={0} max={100} onChange={(v) => updFx({ lightDist: v })} />
                                  <ScrubPill label="Profund." value={fx.depth ?? 22} min={0} max={100} onChange={(v) => updFx({ depth: v })} />
                                  <ScrubPill label="Espess. 3D" value={fx.thickness ?? 0} suffix="px" min={0} max={40} onChange={(v) => updFx({ thickness: v })} />
                                  <div className="flex items-center gap-1 col-span-2">
                                    <input
                                      type="color"
                                      aria-label="Cor da borda de vidro"
                                      value={fx.rimColor || '#FFFFFF'}
                                      onChange={(e) => updFx({ rimColor: e.target.value })}
                                      className="w-7 h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <ScrubPill label="Borda Fresnel" value={fx.rim ?? 2} suffix="px" min={0} max={14} onChange={(v) => updFx({ rim: v })} />
                                    </div>
                                  </div>
                                </div>
                              )}

                              {glassSubTab === 'extras' && (
                                <div className="grid grid-cols-2 gap-1.5">
                                  <ScrubPill label="Iridesc." value={fx.iridescence ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ iridescence: v })} />
                                  <ScrubPill label="Cáustica" value={fx.caustics ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ caustics: v })} />
                                  <ScrubPill label="Brilho int." value={fx.innerGlare ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ innerGlare: v })} />
                                  <ScrubPill label="Micro-grão" value={fx.glassGrain ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ glassGrain: v })} />
                                  <div className="flex items-center gap-1 col-span-2">
                                    <input
                                      type="color"
                                      aria-label="Cor do vidro"
                                      value={fx.tint || '#8B5CF6'}
                                      onChange={(e) => updFx({ tint: e.target.value })}
                                      className="w-7 h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5 shrink-0"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <ScrubPill label="Tingimento" value={fx.tintAmount ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ tintAmount: v })} />
                                    </div>
                                  </div>
                                  <label className="col-span-2 flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]">
                                    <span className="shrink-0">Mescla</span>
                                    <select
                                      aria-label="Modo de mesclagem do tingimento"
                                      value={fx.tintBlend || 'soft-light'}
                                      onChange={(e) => updFx({ tintBlend: e.target.value as BlendMode })}
                                      className="studio-input flex-1 h-7 text-[10.5px]"
                                    >
                                      {BLEND_MODES.map((m) => (
                                        <option key={m} value={m}>
                                          {m}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                </div>
                              )}
                            </div>
                          )}

                          {(fx.type === 'drop-shadow' || fx.type === 'inner-shadow') && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="X" value={fx.x ?? 0} onChange={(v) => updFx({ x: v })} />
                              <ScrubPill label="Y" value={fx.y ?? 12} onChange={(v) => updFx({ y: v })} />
                              <ScrubPill label="Desfoque" value={fx.blur ?? 28} min={0} max={120} onChange={(v) => updFx({ blur: v })} />
                              <ScrubPill label="Expansão" value={fx.spread ?? 0} min={-50} max={50} onChange={(v) => updFx({ spread: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 40} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input
                                type="color"
                                aria-label="Cor da sombra"
                                value={fx.color || '#000000'}
                                onChange={(e) => updFx({ color: e.target.value })}
                                className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5"
                              />
                            </div>
                          )}

                          {fx.type === 'layer-blur' && (
                            <ScrubPill label="Intensidade" value={fx.amount ?? 8} suffix="px" min={0} max={100} onChange={(v) => updFx({ amount: v })} />
                          )}

                          {fx.type === 'background-blur' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Desfoque" value={fx.amount ?? 18} suffix="px" min={0} max={100} onChange={(v) => updFx({ amount: v })} />
                              <ScrubPill label="Saturação" value={fx.sat ?? 130} suffix="%" min={0} max={250} onChange={(v) => updFx({ sat: v })} />
                              <ScrubPill label="Brilho" value={fx.bright ?? 105} suffix="%" min={40} max={180} onChange={(v) => updFx({ bright: v })} />
                              <ScrubPill label="Contraste" value={fx.contrast ?? 100} suffix="%" min={40} max={200} onChange={(v) => updFx({ contrast: v })} />
                              <ScrubPill label="Matiz" value={fx.hue ?? 0} suffix="°" min={-180} max={180} onChange={(v) => updFx({ hue: v })} />
                              <label className="flex items-center justify-center gap-1.5 bg-[var(--bg-input)] rounded-lg text-[10px] cursor-pointer">
                                <input type="checkbox" checked={!!fx.progressive} onChange={(e) => updFx({ progressive: e.target.checked })} className="accent-[var(--accent)]" />
                                <span>Progressivo</span>
                              </label>
                              {fx.progressive && (
                                <div className="col-span-2">
                                  <ScrubPill label="Ângulo" value={fx.angle ?? 180} suffix="°" min={0} max={360} onChange={(v) => updFx({ angle: v })} />
                                </div>
                              )}
                              <div className="flex items-center gap-1 col-span-2">
                                <input
                                  type="color"
                                  aria-label="Tingimento do fundo"
                                  value={fx.tint || '#FFFFFF'}
                                  onChange={(e) => updFx({ tint: e.target.value })}
                                  className="w-7 h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5 shrink-0"
                                />
                                <div className="flex-1 min-w-0">
                                  <ScrubPill label="Película" value={fx.tintAmount ?? 0} suffix="%" min={0} max={100} onChange={(v) => updFx({ tintAmount: v })} />
                                </div>
                              </div>
                            </div>
                          )}

                          {fx.type === 'progressive-blur' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ângulo" value={fx.angle ?? 180} suffix="°" min={0} max={360} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Desfoque" value={fx.amount ?? 18} suffix="px" min={0} max={80} onChange={(v) => updFx({ amount: v })} />
                            </div>
                          )}

                          {fx.type === 'outline-glow' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Espess." value={fx.spread ?? 2} suffix="px" min={1} max={16} onChange={(v) => updFx({ spread: v })} />
                              <ScrubPill label="Halo" value={fx.blur ?? 14} suffix="px" min={0} max={60} onChange={(v) => updFx({ blur: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 90} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor do contorno neon" value={fx.color || '#00F5D4'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'benday' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ponto" value={fx.dotSize ?? 8} suffix="px" min={3} max={28} onChange={(v) => updFx({ dotSize: v })} />
                              <ScrubPill label="Ângulo" value={fx.angle ?? 45} suffix="°" min={0} max={180} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 38} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor Ben-Day" value={fx.color || '#0D99FF'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'rgb-split' && (
                            <div className="grid grid-cols-3 gap-1">
                              <ScrubPill label="X" value={fx.offsetX ?? 4} suffix="px" min={0} max={24} onChange={(v) => updFx({ offsetX: v })} />
                              <ScrubPill label="Y" value={fx.offsetY ?? 0} suffix="px" min={-16} max={16} onChange={(v) => updFx({ offsetY: v })} />
                              <ScrubPill label="Op." value={fx.opacity ?? 75} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                            </div>
                          )}

                          {fx.type === 'vignette' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Intens." value={fx.intensity ?? 48} suffix="%" min={0} max={100} onChange={(v) => updFx({ intensity: v })} />
                              <ScrubPill label="Abertura" value={fx.spread ?? 35} suffix="%" min={0} max={80} onChange={(v) => updFx({ spread: v })} />
                              <input type="color" aria-label="Cor da vinheta" value={fx.color || '#000000'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] col-span-2 rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'glow' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Desfoque" value={fx.blur ?? 28} min={0} max={120} onChange={(v) => updFx({ blur: v })} />
                              <ScrubPill label="Expansão" value={fx.spread ?? 6} min={-20} max={60} onChange={(v) => updFx({ spread: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 80} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor do brilho" value={fx.color || '#0D99FF'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'long-shadow' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ângulo" value={fx.angle ?? 135} suffix="°" min={0} max={360} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Tam." value={fx.length ?? 18} suffix="px" min={1} max={48} onChange={(v) => updFx({ length: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 32} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor da sombra longa" value={fx.color || '#000000'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {(fx.type === 'noise' || fx.type === 'grain') && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Intens." value={fx.intensity ?? 14} suffix="%" min={0} max={100} onChange={(v) => updFx({ intensity: v })} />
                              <ScrubPill label="Escala" value={fx.scale ?? 1} suffix="x" min={0.5} max={4} step={0.2} onChange={(v) => updFx({ scale: v })} />
                            </div>
                          )}

                          {fx.type === 'halftone' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ponto" value={fx.dotSize ?? 10} suffix="px" min={4} max={36} onChange={(v) => updFx({ dotSize: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 40} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor do meio-tom" value={fx.color || '#000000'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] col-span-2 rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'duotone' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <input type="color" aria-label="Cor das sombras" value={fx.color || '#1E1B4B'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                              <input type="color" aria-label="Cor dos realces" value={fx.color2 || '#EC4899'} onChange={(e) => updFx({ color2: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'glitch' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Desloc. X" value={fx.offsetX ?? 5} suffix="px" min={0} max={24} onChange={(v) => updFx({ offsetX: v })} />
                              <ScrubPill label="Desloc. Y" value={fx.offsetY ?? 1} suffix="px" min={-12} max={12} onChange={(v) => updFx({ offsetY: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 80} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <label className="flex items-center justify-center gap-1.5 bg-[var(--bg-input)] rounded-lg text-[10px] cursor-pointer">
                                <input type="checkbox" checked={fx.scanlines !== false} onChange={(e) => updFx({ scanlines: e.target.checked })} className="accent-[var(--accent)]" />
                                <span>Scanlines</span>
                              </label>
                            </div>
                          )}

                          {fx.type === 'color-overlay' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <input type="color" aria-label="Cor de sobreposição" value={fx.color || '#7C3AED'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 35} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <select value={fx.blendMode || 'overlay'} onChange={(e) => updFx({ blendMode: e.target.value as BlendMode })} className="studio-input col-span-2">
                                {BLEND_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                              </select>
                            </div>
                          )}

                          {fx.type === 'bevel' && (
                            <div className="grid grid-cols-3 gap-1">
                              <ScrubPill label="∠" value={fx.angle ?? -45} suffix="°" min={-180} max={180} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Prof." value={fx.depth ?? 6} min={1} max={24} onChange={(v) => updFx({ depth: v })} />
                              <ScrubPill label="Op." value={fx.opacity ?? 55} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                            </div>
                          )}

                          {fx.type === 'reflection' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ângulo" value={fx.angle ?? 135} suffix="°" min={0} max={360} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Brilho" value={fx.opacity ?? 38} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                            </div>
                          )}

                          {fx.type === 'texture' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={fx.pattern || 'dots'}
                                onChange={(e) => updFx({ pattern: e.target.value as TexturePattern })}
                                className="studio-input col-span-2"
                              >
                                <option value="dots">Pontos</option>
                                <option value="lines">Linhas diagonais</option>
                                <option value="grid">Grade</option>
                                <option value="halftone">Meio-tom</option>
                                <option value="cross">Hachura cruzada</option>
                                <option value="waves">Ondas concêntricas</option>
                                <option value="checker">Xadrez</option>
                              </select>
                              <ScrubPill label="Opacid." value={fx.opacity ?? 25} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <ScrubPill label="Escala" value={fx.scale ?? 12} suffix="px" min={4} max={40} onChange={(v) => updFx({ scale: v })} />
                            </div>
                          )}

                          {fx.type === 'shader' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <select
                                value={fx.palette || 'aurora'}
                                onChange={(e) => updFx({ palette: e.target.value as ShaderPalette })}
                                className="studio-input col-span-2"
                              >
                                <option value="aurora">Aurora</option>
                                <option value="sunset">Pôr do sol</option>
                                <option value="cyber">Ciber</option>
                                <option value="ocean">Oceano profundo</option>
                                <option value="neon">Neon elétrico</option>
                                <option value="holo">Holográfico</option>
                              </select>
                              <ScrubPill label="Veloc." value={fx.speed ?? 4} min={1} max={9} onChange={(v) => updFx({ speed: v })} />
                              <ScrubPill label="Intens." value={fx.intensity ?? 65} suffix="%" min={0} max={100} onChange={(v) => updFx({ intensity: v })} />
                            </div>
                          )}

                          {fx.type === 'emboss' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Profund." value={fx.depth ?? 5} min={1} max={24} onChange={(v) => updFx({ depth: v })} />
                              <ScrubPill label="Ângulo" value={fx.angle ?? 135} suffix="°" min={-180} max={180} onChange={(v) => updFx({ angle: v })} />
                              <div className="col-span-2">
                                <ScrubPill label="Opacidade" value={fx.opacity ?? 65} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              </div>
                            </div>
                          )}

                          {fx.type === 'chrome' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Ângulo" value={fx.angle ?? 130} suffix="°" min={0} max={360} onChange={(v) => updFx({ angle: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 70} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                            </div>
                          )}

                          {fx.type === 'prism-border' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Espess." value={fx.spread ?? 3} suffix="px" min={1} max={16} onChange={(v) => updFx({ spread: v })} />
                              <ScrubPill label="Veloc." value={fx.speed ?? 5} min={1} max={9} onChange={(v) => updFx({ speed: v })} />
                              <div className="col-span-2">
                                <ScrubPill label="Opacidade" value={fx.opacity ?? 90} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              </div>
                            </div>
                          )}

                          {fx.type === 'spotlight' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Pos. X" value={fx.x ?? 50} suffix="%" min={0} max={100} onChange={(v) => updFx({ x: v })} />
                              <ScrubPill label="Pos. Y" value={fx.y ?? 25} suffix="%" min={0} max={100} onChange={(v) => updFx({ y: v })} />
                              <ScrubPill label="Abertura" value={fx.spread ?? 60} suffix="%" min={10} max={100} onChange={(v) => updFx({ spread: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 55} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor do holofote" value={fx.color || '#FFFFFF'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] col-span-2 rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'neon-grid' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Célula" value={fx.scale ?? 22} suffix="px" min={6} max={64} onChange={(v) => updFx({ scale: v })} />
                              <ScrubPill label="Opacid." value={fx.opacity ?? 35} suffix="%" min={0} max={100} onChange={(v) => updFx({ opacity: v })} />
                              <input type="color" aria-label="Cor da grade" value={fx.color || '#00F5D4'} onChange={(e) => updFx({ color: e.target.value })} className="w-full h-[30px] col-span-2 rounded-md bg-[var(--bg-input)] border border-[var(--border)] cursor-pointer p-0.5" />
                            </div>
                          )}

                          {fx.type === 'sepia-film' && (
                            <div className="grid grid-cols-2 gap-1.5">
                              <ScrubPill label="Sépia" value={fx.intensity ?? 60} suffix="%" min={0} max={100} onChange={(v) => updFx({ intensity: v })} />
                              <ScrubPill label="Contraste" value={fx.contrast ?? 112} suffix="%" min={50} max={200} onChange={(v) => updFx({ contrast: v })} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Layout Grids for Frames */}
              {obj.type === 'frame' && (
                <section className="p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-[11px] font-semibold">Grade de layout</h3>
                    <button
                      type="button"
                      onClick={() =>
                        updateOne((o) => {
                          o.layoutGrid = o.layoutGrid?.enabled
                            ? { ...o.layoutGrid, enabled: false }
                            : { enabled: true, type: 'columns', count: 12, gap: 16, margin: 24, color: '#FF3B6B', opacity: 14 };
                        })
                      }
                      className="text-[11px] px-2 py-0.5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)]"
                    >
                      {obj.layoutGrid?.enabled ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </div>
                  {obj.layoutGrid?.enabled && (
                    <div className="grid grid-cols-3 gap-1">
                      <ScrubPill label="Col" value={obj.layoutGrid.count} min={1} max={24} onChange={(v) => updateOne((o) => { if (o.layoutGrid) o.layoutGrid.count = v; }, false)} />
                      <ScrubPill label="Gap" value={obj.layoutGrid.gap} min={0} max={80} onChange={(v) => updateOne((o) => { if (o.layoutGrid) o.layoutGrid.gap = v; }, false)} />
                      <ScrubPill label="Mar" value={obj.layoutGrid.margin} min={0} max={200} onChange={(v) => updateOne((o) => { if (o.layoutGrid) o.layoutGrid.margin = v; }, false)} />
                    </div>
                  )}
                </section>
              )}

              {/* Figma-Style Multi-Format Export & Slices */}
              <section className="p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold">
                    {obj.type === 'slice' ? 'Exportar Slice' : 'Exportar'}
                  </h3>
                  <button
                    type="button"
                    aria-label="Adicionar formato de exportação"
                    onClick={() =>
                      updateOne((o) => {
                        const list =
                          o.exports && o.exports.length > 0
                            ? [...o.exports]
                            : [{ id: uid('exp'), scale: 2, suffix: '@2x', format: 'png' as ExportFormat, transparent: true }];
                        const nextScale = list.length === 1 ? 1 : list.length + 1;
                        list.push({
                          id: uid('exp'),
                          scale: nextScale,
                          suffix: nextScale === 1 ? '' : `@${nextScale}x`,
                          format: list.length === 1 ? 'svg' : 'webp',
                          transparent: true,
                        });
                        o.exports = list;
                      })
                    }
                    className="w-6 h-6 rounded hover:bg-[var(--bg-input)] flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {(obj.exports && obj.exports.length > 0 ? obj.exports : [{ id: 'def', scale: 2, suffix: '@2x', format: 'png' as ExportFormat, transparent: true }]).map((row: ExportSetting, idx: number) => {
                  const isFallback = !obj.exports || obj.exports.length === 0;
                  const updRow = (patch: Partial<ExportSetting>) => {
                    updateOne((o) => {
                      const list = o.exports && o.exports.length
                        ? [...o.exports]
                        : [{ id: uid('exp'), scale: 2, suffix: '@2x', format: 'png' as ExportFormat, transparent: true }];
                      list[idx] = { ...list[idx], ...patch };
                      o.exports = list;
                    });
                  };
                  return (
                    <div key={row.id} className="flex items-center gap-1">
                      <select
                        aria-label="Escala de exportação"
                        value={String(row.scale)}
                        onChange={(e) => {
                          const sc = Number(e.target.value);
                          updRow({ scale: sc, suffix: sc === 1 ? '' : `@${sc}x` });
                        }}
                        className="studio-input h-7 w-[58px] px-1 shrink-0 text-[10px]"
                      >
                        {[0.5, 1, 1.5, 2, 3, 4].map((sc) => (
                          <option key={sc} value={sc}>{sc}x</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        aria-label="Sufixo"
                        placeholder="Sufixo"
                        value={row.suffix}
                        onChange={(e) => updRow({ suffix: e.target.value })}
                        className="studio-input h-7 min-w-0 flex-1 text-[10px]"
                      />
                      <select
                        aria-label="Formato de exportação"
                        value={row.format}
                        onChange={(e) => updRow({ format: e.target.value as ExportFormat })}
                        className="studio-input h-7 w-[64px] px-1 shrink-0 text-[10px] uppercase"
                      >
                        <option value="png">PNG</option>
                        <option value="jpg">JPG</option>
                        <option value="webp">WEBP</option>
                        <option value="svg">SVG</option>
                        <option value="pdf">PDF</option>
                        <option value="css">CSS</option>
                      </select>
                      <button
                        type="button"
                        aria-label="Remover formato"
                        onClick={() => {
                          if (isFallback) return;
                          updateOne((o) => {
                            o.exports = (o.exports || []).filter((item) => item.id !== row.id);
                          });
                        }}
                        disabled={isFallback}
                        className="w-6 h-7 rounded hover:bg-[var(--bg-input)] flex items-center justify-center text-[var(--text-sec)] disabled:opacity-30 shrink-0"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}

                <div className="flex items-center justify-between text-[10px] text-[var(--text-sec)]">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(obj.exports?.[0]?.transparent ?? true) !== false}
                      onChange={(e) =>
                        updateOne((o) => {
                          const list = o.exports && o.exports.length
                            ? [...o.exports]
                            : [{ id: uid('exp'), scale: 2, suffix: '@2x', format: 'png' as ExportFormat, transparent: true }];
                          o.exports = list.map((r) => ({ ...r, transparent: e.target.checked }));
                        })
                      }
                      className="accent-[var(--accent)]"
                    />
                    <span>Fundo transparente</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowExportPreview((v) => !v)}
                    className="text-[10px] text-[var(--accent)] hover:underline"
                  >
                    {showExportPreview ? 'Ocultar prévia' : 'Prévia'}
                  </button>
                </div>

                {showExportPreview && exportPreviewUrl && (
                  <div
                    className="rounded-lg border border-[var(--border)] p-2 flex items-center justify-center h-28 overflow-hidden"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, rgba(128,128,128,.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,.16) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,.16) 75%)',
                      backgroundSize: '12px 12px',
                      backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                    }}
                  >
                    <img src={exportPreviewUrl} alt={`Prévia de ${obj.name}`} className="max-w-full max-h-full object-contain" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const list = obj.exports && obj.exports.length
                      ? obj.exports
                      : [{ id: 'def', scale: 2, suffix: '@2x', format: 'png' as ExportFormat, transparent: true }];
                    void exportTargetWithSettings(obj, allObjects, list).then((n) => {
                      onCopyFeedback(n > 1 ? `${n} arquivo(s) exportados em .zip` : n === 1 ? `${obj.name} exportado` : 'Nada para exportar');
                    });
                  }}
                  className="w-full h-8 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="truncate">
                    Exportar {obj.name}
                    {obj.exports && obj.exports.length > 1 ? ` (${obj.exports.length})` : ''}
                  </span>
                </button>

                {sliceCount > 0 && onExportAllSlices && (
                  <button
                    type="button"
                    onClick={onExportAllSlices}
                    className="w-full h-7 rounded-md text-white text-[11px] font-semibold"
                    style={{ backgroundColor: 'var(--accent)' }}
                  >
                    Exportar todos os Slices ({sliceCount})
                  </button>
                )}

                <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={onExportPNG}
                    className="h-6 rounded bg-[var(--bg-panel-alt)] hover:bg-[var(--bg-hover)] text-[10px] text-[var(--text-sec)]"
                  >
                    Página PNG 2x
                  </button>
                  <button
                    type="button"
                    onClick={onExportSVG}
                    className="h-6 rounded bg-[var(--bg-panel-alt)] hover:bg-[var(--bg-hover)] text-[10px] text-[var(--text-sec)]"
                  >
                    Página SVG
                  </button>
                </div>
              </section>

              <DesignToolsSection
                obj={obj}
                selectedCount={selectedObjects.length}
                activeTool={activeTool}
                onSelectTool={onSelectTool}
                onOpenIconsTab={onOpenIconsTab}
                onOpenGenerators={onOpenGenerators}
                onUpdateObjects={onUpdateObjects}
                selIds={selIds}
                onCenterInCanvas={onCenterInCanvas}
                onFitToFrame={onFitToFrame}
                onSwapColors={onSwapColors}
                onDuplicateGrid={onDuplicateGrid}
                onDuplicateRadial={onDuplicateRadial}
                onInsertGlassShape={onInsertGlassShape}
                onCopyFeedback={onCopyFeedback}
              />
            </>
          )}
        </div>
      )}

      {/* Prototype Tab */}
      {tab === 'prototype' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <h3 className="text-[12px] font-semibold">Interação</h3>
          {!obj ? (
            <p className="text-[11px] text-[var(--text-muted)]">
              Selecione um objeto para ligá-lo a outra página no modo apresentação.
            </p>
          ) : (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Gatilho</span>
                <select
                  value={obj.prototype?.trigger || 'click'}
                  onChange={(e) =>
                    updateOne((o) => {
                      o.prototype = {
                        trigger: e.target.value as 'click' | 'hover',
                        targetPageId: o.prototype?.targetPageId || pages[0].id,
                        transition: o.prototype?.transition || 'dissolve',
                      };
                    })
                  }
                  className="studio-input"
                >
                  <option value="click">Ao clicar</option>
                  <option value="hover">Ao passar o mouse</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Navegar para página</span>
                <select
                  value={obj.prototype?.targetPageId || ''}
                  onChange={(e) =>
                    updateOne((o) => {
                      if (!e.target.value) {
                        delete o.prototype;
                      } else {
                        o.prototype = {
                          trigger: o.prototype?.trigger || 'click',
                          targetPageId: e.target.value,
                          transition: o.prototype?.transition || 'dissolve',
                        };
                      }
                    })
                  }
                  className="studio-input"
                >
                  <option value="">Sem interação</option>
                  {pages.map((pg) => (
                    <option key={pg.id} value={pg.id}>
                      {pg.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] text-[var(--text-muted)]">Transição</span>
                <select
                  value={obj.prototype?.transition || 'dissolve'}
                  onChange={(e) =>
                    updateOne((o) => {
                      o.prototype = {
                        trigger: o.prototype?.trigger || 'click',
                        targetPageId: o.prototype?.targetPageId || pages[0].id,
                        transition: e.target.value as 'instant' | 'dissolve' | 'slide',
                      };
                    })
                  }
                  className="studio-input"
                >
                  <option value="instant">Instantânea</option>
                  <option value="dissolve">Dissolver</option>
                  <option value="slide">Deslizar</option>
                </select>
              </label>
            </div>
          )}
        </div>
      )}

      {/* Inspect / Dev Mode Tab */}
      {tab === 'inspect' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 bg-[var(--bg-input)] p-0.5 rounded-md">
              {(['css', 'tailwind', 'jsx'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setCodeFormat(fmt)}
                  className={`px-2 py-1 rounded text-[10px] font-semibold uppercase ${
                    codeFormat === fmt ? 'bg-[var(--bg-panel)] text-[var(--text)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={copyCode}
              className="h-7 px-2.5 rounded-md bg-[var(--bg-input)] hover:bg-[var(--accent)] hover:text-white text-[11px] flex items-center gap-1 transition-colors"
            >
              {copiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>

          <pre className="bg-[var(--bg-app)] border border-[var(--border)] rounded-lg p-3 text-[11px] font-mono-num text-[var(--text)] whitespace-pre-wrap break-all select-text leading-relaxed">
            {generatedCode}
          </pre>

          {obj && (
            <div className="text-[11px] text-[var(--text-muted)] space-y-1 font-mono-num border-t border-[var(--border-subtle)] pt-3">
              <div>Posição: {Math.round(obj.x)}px, {Math.round(obj.y)}px</div>
              <div>Dimensão: {Math.round(obj.w)}px × {Math.round(obj.h)}px</div>
              <div>Tipo: {obj.type}</div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
