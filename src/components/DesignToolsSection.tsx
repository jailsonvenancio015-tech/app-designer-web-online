import React, { useMemo, useState } from 'react';
import {
  Brush,
  Circle,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Frame,
  Grid3x3,
  Highlighter,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Palette,
  PenTool,
  Pipette,
  RotateCcw,
  RotateCw,
  Ruler,
  Scissors,
  Sparkles,
  Square,
  Star,
  Type,
  Wand2,
} from 'lucide-react';
import type { CanvasObject, ToolType } from '../types/editor';
import {
  clamp,
  generateColorHarmony,
  type ColorHarmonyMode,
} from '../utils/geometry';
import { recolorSvgDataUrl, TOTAL_ICONS_COUNT } from '../utils/iconCatalog';
import { createDefaultEffect, GLASS_PRESETS } from '../utils/store';
import type { GeneratorTab } from './DesignGeneratorsModal';

interface DesignToolsSectionProps {
  obj: CanvasObject | null;
  selectedCount: number;
  activeTool?: ToolType;
  onSelectTool?: (tool: ToolType) => void;
  onOpenIconsTab?: () => void;
  onOpenGenerators?: (tab?: GeneratorTab) => void;
  onUpdateObjects: (ids: string[], updater: (o: CanvasObject) => void, commitHistory?: boolean) => void;
  selIds: string[];
  onCenterInCanvas?: () => void;
  onFitToFrame?: () => void;
  onSwapColors?: () => void;
  onDuplicateGrid?: () => void;
  onDuplicateRadial?: () => void;
  onInsertGlassShape?: (kind: 'card' | 'lens' | 'pill' | 'prism') => void;
  onCopyFeedback: (msg: string) => void;
}

const HARMONY_MODES: Array<{ id: ColorHarmonyMode; label: string }> = [
  { id: 'complementary', label: 'Complementar' },
  { id: 'analogous', label: 'Análoga' },
  { id: 'triadic', label: 'Triádica' },
  { id: 'split', label: 'Dividida' },
  { id: 'monochrome', label: 'Monocromática' },
];

const CURSOR_OPTIONS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Padrão' },
  { value: 'pointer', label: 'Mão (pointer)' },
  { value: 'grab', label: 'Agarrar (grab)' },
  { value: 'text', label: 'Texto (I-beam)' },
  { value: 'crosshair', label: 'Mira (crosshair)' },
  { value: 'zoom-in', label: 'Zoom +' },
  { value: 'move', label: 'Mover (move)' },
  { value: 'not-allowed', label: 'Bloqueado' },
];

export const DesignToolsSection: React.FC<DesignToolsSectionProps> = ({
  obj,
  selectedCount,
  activeTool,
  onSelectTool,
  onOpenIconsTab,
  onOpenGenerators,
  onUpdateObjects,
  selIds,
  onCenterInCanvas,
  onFitToFrame,
  onSwapColors,
  onDuplicateGrid,
  onDuplicateRadial,
  onInsertGlassShape,
  onCopyFeedback,
}) => {
  const [harmonyMode, setHarmonyMode] = useState<ColorHarmonyMode>('complementary');
  const [baseHex, setBaseHex] = useState('#0D99FF');

  const activeBase = obj?.fill?.color || baseHex;
  const palette = useMemo(
    () => generateColorHarmony(activeBase, harmonyMode),
    [activeBase, harmonyMode]
  );

  const isSvgIcon = Boolean(obj?.src?.startsWith('data:image/svg+xml'));

  const updateOne = (fn: (o: CanvasObject) => void, commit = true) => {
    if (!selIds.length) return;
    onUpdateObjects(selIds, fn, commit);
  };

  const applyIconStyle = (nextColor: string, nextStroke: number, nextFilled: boolean) => {
    updateOne((o) => {
      if (!o.src?.startsWith('data:image/svg+xml')) return;
      o.src = recolorSvgDataUrl(o.src, nextColor, nextStroke, nextFilled);
      o.iconColor = nextColor;
      o.iconStrokeWidth = nextStroke;
      o.iconFilled = nextFilled;
    }, false);
  };

  const toolButtons: Array<{ id: ToolType; label: string; icon: React.ReactNode }> = [
    { id: 'pen', label: 'Caneta (P)', icon: <PenTool className="w-3.5 h-3.5" /> },
    { id: 'pencil', label: 'Lápis (Shift+P)', icon: <Highlighter className="w-3.5 h-3.5" /> },
    { id: 'brush', label: 'Pincel (B)', icon: <Brush className="w-3.5 h-3.5" /> },
    { id: 'eraser', label: 'Borracha (E)', icon: <Eraser className="w-3.5 h-3.5" /> },
    { id: 'text', label: 'Texto (T)', icon: <Type className="w-3.5 h-3.5" /> },
    { id: 'measure', label: 'Régua (M)', icon: <Ruler className="w-3.5 h-3.5" /> },
    { id: 'eyedropper', label: 'Conta-gotas (I)', icon: <Pipette className="w-3.5 h-3.5" /> },
    { id: 'slice', label: 'Slice (Shift+S)', icon: <Scissors className="w-3.5 h-3.5" /> },
    { id: 'frame', label: 'Frame (F)', icon: <Frame className="w-3.5 h-3.5" /> },
    { id: 'rect', label: 'Retângulo (R)', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'ellipse', label: 'Elipse (O)', icon: <Circle className="w-3.5 h-3.5" /> },
    { id: 'star', label: 'Estrela', icon: <Star className="w-3.5 h-3.5" /> },
  ];

  return (
    <>
      {/* 1. Ferramentas do Designer (compact minimalist grid) */}
      <section className="px-2.5 py-2 space-y-1.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-[10.5px] font-semibold text-[var(--text)]">Ferramentas</h3>
          <span className="text-[9.5px] text-[var(--text-muted)]">12 atalhos</span>
        </div>

        <div className="grid grid-cols-6 gap-1">
          {toolButtons.map((tb) => {
            const active = activeTool === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                title={tb.label}
                aria-label={`Ativar ferramenta ${tb.label}`}
                onClick={() => {
                  onSelectTool?.(tb.id);
                  onCopyFeedback(tb.label);
                }}
                className={`h-7 rounded-lg flex items-center justify-center transition-all active:scale-95 ${
                  active
                    ? 'bg-[var(--accent)] text-white shadow-sm'
                    : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
                }`}
              >
                {tb.icon}
              </button>
            );
          })}
        </div>

        {(onOpenIconsTab || onOpenGenerators) && (
          <div className="grid grid-cols-2 gap-1 pt-0.5">
            {onOpenIconsTab && (
              <button
                type="button"
                title={`Abrir ${TOTAL_ICONS_COUNT.toLocaleString('pt-BR')} Ícones Vetoriais`}
                onClick={onOpenIconsTab}
                className="h-7 px-2 rounded-lg bg-[var(--accent-soft)] hover:brightness-110 text-[var(--text)] text-[10.5px] font-semibold flex items-center justify-center gap-1 border border-[var(--accent)]/35 transition-all whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{TOTAL_ICONS_COUNT.toLocaleString('pt-BR')} Ícones</span>
              </button>
            )}
            {onOpenGenerators && (
              <button
                type="button"
                title="Abrir Geradores SVG e WCAG"
                onClick={() => onOpenGenerators('wave')}
                className="h-7 px-2 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[10.5px] font-medium flex items-center justify-center gap-1 border border-[var(--border-subtle)] transition-colors whitespace-nowrap"
              >
                <Wand2 className="w-3 h-3 shrink-0 opacity-80" />
                <span>Geradores</span>
              </button>
            )}
          </div>
        )}

        {onOpenGenerators && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {([
              ['wave', 'Ondas'],
              ['blob', 'Bolhas'],
              ['pattern', 'Padrões'],
              ['contrast', 'WCAG'],
              ['barcode', 'Código'],
              ['badge', 'Selo'],
              ['mockup', 'Mockup'],
              ['table', 'Tabela'],
              ['burst', 'Raios'],
              ['shades', 'Cores'],
              ['type', 'Tipo'],
            ] as Array<[GeneratorTab, string]>).map(([gt, label]) => (
              <button
                key={gt}
                type="button"
                onClick={() => onOpenGenerators(gt)}
                className="h-5 px-1.5 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px] font-medium text-[var(--text-sec)] hover:text-[var(--text)] transition-colors"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* 1b. Vidro Líquido Rápido (1-click apply or insert) */}
      <section className="px-2.5 py-2 space-y-1.5 border-t border-[var(--border-subtle)]">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-[10.5px] font-semibold text-[var(--text)]">Vidro Rápido</h3>
          <span className="text-[9.5px] text-[var(--text-muted)]">{obj ? 'Aplicar' : 'Inserir'}</span>
        </div>

        {obj ? (
          <div className="grid grid-cols-3 gap-1">
            {GLASS_PRESETS.filter((p) =>
              ['liquid', 'crystal', 'water', 'prism', 'magnifier', 'holo-slab'].includes(p.id)
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  updateOne((o) => {
                    const existing = (o.effects || []).find((fx) => fx.type === 'glass');
                    if (existing) {
                      o.effects = o.effects.map((fx) =>
                        fx.id === existing.id ? { ...fx, ...preset.values, enabled: true } : fx
                      );
                    } else {
                      const created = { ...createDefaultEffect('glass'), ...preset.values };
                      o.effects = [created, ...(o.effects || [])];
                    }
                    if (o.fill?.enabled && (o.fill.opacity ?? 100) > 25) {
                      o.fill = { ...o.fill, opacity: 10 };
                    }
                  });
                  onCopyFeedback(`Vidro ${preset.label} aplicado`);
                }}
                className="h-6 px-1.5 rounded-md bg-[var(--bg-input)] hover:bg-[var(--accent-soft)] text-[9.5px] font-medium text-[var(--text)] truncate transition-colors"
                title={`Aplicar efeito de vidro ${preset.label}`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        ) : onInsertGlassShape ? (
          <div className="grid grid-cols-4 gap-1">
            {([
              ['card', 'Card'],
              ['lens', 'Lupa'],
              ['pill', 'Pílula'],
              ['prism', 'Prisma'],
            ] as const).map(([kind, label]) => (
              <button
                key={kind}
                type="button"
                onClick={() => onInsertGlassShape(kind)}
                className="h-6 px-1 rounded-md bg-[var(--bg-input)] hover:bg-[var(--accent-soft)] text-[9.5px] font-medium text-[var(--text)] transition-colors"
                title={`Inserir ${label} em vidro líquido`}
              >
                + {label}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {/* 2. Quick Actions (when selection exists) */}
      {obj && (
        <section className="px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-[var(--text)]">Ações Rápidas</h3>
            {selectedCount > 1 && (
              <span className="text-[10px] text-[var(--text-muted)]">{selectedCount} camadas</span>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              title="Girar −90°"
              onClick={() => updateOne((o) => { o.rotation = ((o.rotation || 0) - 90) % 360; })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <RotateCcw className="w-3 h-3" />90°
            </button>
            <button
              type="button"
              title="Girar +90°"
              onClick={() => updateOne((o) => { o.rotation = ((o.rotation || 0) + 90) % 360; })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <RotateCw className="w-3 h-3" />90°
            </button>
            <button
              type="button"
              title="Espelhar horizontal"
              onClick={() => updateOne((o) => { o.flipX = !o.flipX; })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <FlipHorizontal2 className="w-3 h-3" />H
            </button>
            <button
              type="button"
              title="Espelhar vertical"
              onClick={() => updateOne((o) => { o.flipY = !o.flipY; })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <FlipVertical2 className="w-3 h-3" />V
            </button>
            <button
              type="button"
              title="Arredondar em pílula/círculo"
              onClick={() => updateOne((o) => { o.corners = undefined; o.radius = Math.round(Math.min(o.w, o.h) / 2); })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <Circle className="w-3 h-3" />Pílula
            </button>
            <button
              type="button"
              title="Remover cantos arredondados"
              onClick={() => updateOne((o) => { o.corners = undefined; o.radius = 0; })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
            >
              <Square className="w-3 h-3" />Reto
            </button>
            {onCenterInCanvas && (
              <button
                type="button"
                title="Centralizar no canvas"
                onClick={onCenterInCanvas}
                className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
              >
                <Minimize2 className="w-3 h-3" />Centro
              </button>
            )}
            {onFitToFrame && (
              <button
                type="button"
                title="Ajustar ao frame pai"
                onClick={onFitToFrame}
                className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-0.5"
              >
                <Maximize2 className="w-3 h-3" />Frame
              </button>
            )}
            {onSwapColors && (
              <button
                type="button"
                title="Inverter preenchimento e traço"
                onClick={onSwapColors}
                className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] col-span-2"
              >
                Trocar cores
              </button>
            )}
            {onDuplicateGrid && (
              <button
                type="button"
                title="Duplicar em grade 3×3"
                onClick={onDuplicateGrid}
                className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] flex items-center justify-center gap-1"
              >
                <Grid3x3 className="w-3 h-3" />3×3
              </button>
            )}
            {onDuplicateRadial && (
              <button
                type="button"
                title="Duplicar radial 6×"
                onClick={onDuplicateRadial}
                className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
              >
                Radial 6×
              </button>
            )}
            <button
              type="button"
              title="Reduzir escala em 10%"
              onClick={() => updateOne((o) => {
                o.w = Math.max(8, Math.round(o.w * 0.9));
                o.h = Math.max(8, Math.round(o.h * 0.9));
              })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
            >
              −10%
            </button>
            <button
              type="button"
              title="Aumentar escala em 10%"
              onClick={() => updateOne((o) => {
                o.w = Math.round(o.w * 1.1);
                o.h = Math.round(o.h * 1.1);
              })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
            >
              +10%
            </button>
            <button
              type="button"
              title="Aplicar canto contínuo iOS (Squircle)"
              onClick={() => updateOne((o) => {
                o.corners = undefined;
                o.radius = Math.max(16, Math.round(Math.min(o.w, o.h) * 0.22));
                o.cornerSmoothing = 60;
              })}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
            >
              Squircle
            </button>
            <button
              type="button"
              title="Adicionar brilho neon rápido"
              onClick={() => {
                updateOne((o) => {
                  const g = createDefaultEffect('glow');
                  g.color = o.fill?.color && o.fill.color !== '#FFFFFF' ? o.fill.color : '#0D99FF';
                  o.effects = [...(o.effects || []), g];
                });
                onCopyFeedback('Glow adicionado');
              }}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
            >
              + Glow
            </button>
            <button
              type="button"
              title="Adicionar sombra suave rápida"
              onClick={() => {
                updateOne((o) => {
                  o.effects = [...(o.effects || []), createDefaultEffect('drop-shadow')];
                });
                onCopyFeedback('Sombra adicionada');
              }}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px]"
            >
              + Sombra
            </button>
            <button
              type="button"
              title="Resetar rotação, inclinação e 3D"
              onClick={() => {
                updateOne((o) => {
                  o.rotation = 0;
                  o.skewX = 0;
                  o.skewY = 0;
                  o.flipX = false;
                  o.flipY = false;
                  o.rotateX = 0;
                  o.rotateY = 0;
                  o.perspective = 0;
                });
                onCopyFeedback('Transformações resetadas');
              }}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[10px] col-span-2"
            >
              Resetar transf.
            </button>
            <button
              type="button"
              title="Limpar todos os efeitos"
              onClick={() => {
                updateOne((o) => {
                  o.effects = [];
                  o.outline = undefined;
                  o.rotateX = 0;
                  o.rotateY = 0;
                  o.perspective = 0;
                  if (o.ts) o.ts = { ...o.ts, textShadow: undefined };
                });
                onCopyFeedback('Efeitos limpos');
              }}
              className="h-7 rounded bg-[var(--bg-input)] hover:bg-red-500/20 hover:text-red-300 text-[10px]"
            >
              Limpar FX
            </button>
          </div>
        </section>
      )}

      {/* 3. Recolorir Ícone Vetorial (SVG) */}
      {obj && isSvgIcon && (
        <section className="px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-[var(--text)]">Recolorir Ícone</h3>
            <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
              {obj.iconName || 'SVG'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Cor do ícone selecionado"
              value={obj.iconColor || '#0D99FF'}
              onChange={(e) =>
                applyIconStyle(e.target.value, obj.iconStrokeWidth ?? 2, !!obj.iconFilled)
              }
              className="w-7 h-7 rounded border border-[var(--border)] bg-transparent cursor-pointer shrink-0"
            />
            <div className="flex-1 space-y-0.5">
              <div className="flex justify-between text-[10px] text-[var(--text-sec)]">
                <span>Traço</span>
                <span className="font-mono-num">{(obj.iconStrokeWidth ?? 2).toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={4}
                step={0.25}
                value={obj.iconStrokeWidth ?? 2}
                onChange={(e) =>
                  applyIconStyle(obj.iconColor || '#0D99FF', parseFloat(e.target.value), !!obj.iconFilled)
                }
                className="w-full accent-[var(--accent)]"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                applyIconStyle(obj.iconColor || '#0D99FF', obj.iconStrokeWidth ?? 2, !obj.iconFilled)
              }
              className={`h-7 px-2 rounded text-[10px] font-medium shrink-0 ${
                obj.iconFilled
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {obj.iconFilled ? 'Cheio' : 'Linha'}
            </button>
          </div>
        </section>
      )}

      {/* 4. Sombra de Texto (text layers only) */}
      {obj && obj.type === 'text' && (
        <section className="px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-[var(--text)]">Sombra de Texto</h3>
            <div className="flex gap-1">
              {[
                { label: 'Suave', v: { x: 0, y: 3, blur: 10, color: '#000000', opacity: 45 } },
                { label: 'Neon', v: { x: 0, y: 0, blur: 18, color: '#0D99FF', opacity: 90 } },
                { label: 'Forte', v: { x: 2, y: 4, blur: 0, color: '#000000', opacity: 75 } },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => updateOne((o) => { o.ts = { ...(o.ts || {}), textShadow: p.v }; })}
                  className="px-1.5 h-5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px]"
                >
                  {p.label}
                </button>
              ))}
              {obj.ts?.textShadow && (
                <button
                  type="button"
                  onClick={() => updateOne((o) => { if (o.ts) o.ts = { ...o.ts, textShadow: undefined }; })}
                  className="px-1.5 h-5 rounded bg-[var(--bg-input)] hover:bg-red-500/20 hover:text-red-300 text-[9.5px]"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-5 gap-1 items-center">
            {([
              ['X', 'x', -40, 40],
              ['Y', 'y', -40, 40],
              ['B', 'blur', 0, 80],
              ['%', 'opacity', 0, 100],
            ] as const).map(([lbl, key, min, max]) => (
              <label key={key} className="effect-pill px-1 gap-0.5">
                <span className="text-[9.5px] text-[var(--text-muted)]">{lbl}</span>
                <input
                  type="number"
                  value={obj.ts?.textShadow?.[key] ?? (key === 'opacity' ? 50 : key === 'blur' ? 8 : 0)}
                  onChange={(e) => {
                    const val = clamp(parseFloat(e.target.value) || 0, min, max);
                    updateOne((o) => {
                      const prev = o.ts?.textShadow || { x: 0, y: 2, blur: 8, color: '#000000', opacity: 50 };
                      o.ts = { ...(o.ts || {}), textShadow: { ...prev, [key]: val } };
                    }, false);
                  }}
                  className="effect-pill-input text-[10px]"
                />
              </label>
            ))}
            <input
              type="color"
              aria-label="Cor da sombra de texto"
              value={obj.ts?.textShadow?.color || '#000000'}
              onChange={(e) =>
                updateOne((o) => {
                  const prev = o.ts?.textShadow || { x: 0, y: 2, blur: 8, color: '#000000', opacity: 50 };
                  o.ts = { ...(o.ts || {}), textShadow: { ...prev, color: e.target.value } };
                }, false)
              }
              className="w-full h-6 rounded border border-[var(--border)] bg-transparent cursor-pointer"
            />
          </div>
        </section>
      )}

      {/* 5. Contorno Externo (CSS Outline) */}
      {obj && (
        <section className="px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-[var(--text)]">Contorno Externo</h3>
            <button
              type="button"
              onClick={() =>
                updateOne((o) => {
                  o.outline = o.outline?.enabled
                    ? { ...o.outline, enabled: false }
                    : {
                        enabled: true,
                        width: o.outline?.width ?? 2,
                        offset: o.outline?.offset ?? 4,
                        color: o.outline?.color || '#0D99FF',
                        style: o.outline?.style || 'solid',
                      };
                })
              }
              className={`px-2 h-5 rounded text-[10px] font-medium ${
                obj.outline?.enabled
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              {obj.outline?.enabled ? 'Ativo' : 'Ativar'}
            </button>
          </div>
          {obj.outline?.enabled && (
            <div className="grid grid-cols-4 gap-1 items-center">
              <label className="effect-pill px-1 gap-0.5">
                <span className="text-[9.5px] text-[var(--text-muted)]">Esp</span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={obj.outline.width}
                  onChange={(e) =>
                    updateOne((o) => {
                      if (o.outline) o.outline = { ...o.outline, width: clamp(parseFloat(e.target.value) || 1, 1, 24) };
                    }, false)
                  }
                  className="effect-pill-input text-[10px]"
                />
              </label>
              <label className="effect-pill px-1 gap-0.5">
                <span className="text-[9.5px] text-[var(--text-muted)]">Dist</span>
                <input
                  type="number"
                  min={-12}
                  max={40}
                  value={obj.outline.offset}
                  onChange={(e) =>
                    updateOne((o) => {
                      if (o.outline) o.outline = { ...o.outline, offset: clamp(parseFloat(e.target.value) || 0, -12, 40) };
                    }, false)
                  }
                  className="effect-pill-input text-[10px]"
                />
              </label>
              <select
                aria-label="Estilo do contorno externo"
                value={obj.outline.style}
                onChange={(e) =>
                  updateOne((o) => {
                    if (o.outline) o.outline = { ...o.outline, style: e.target.value as 'solid' | 'dashed' | 'dotted' };
                  })
                }
                className="studio-input h-6 text-[10px] px-1"
              >
                <option value="solid">Sólido</option>
                <option value="dashed">Tracej.</option>
                <option value="dotted">Pontil.</option>
              </select>
              <input
                type="color"
                aria-label="Cor do contorno externo"
                value={obj.outline.color}
                onChange={(e) =>
                  updateOne((o) => {
                    if (o.outline) o.outline = { ...o.outline, color: e.target.value };
                  }, false)
                }
                className="w-full h-6 rounded border border-[var(--border)] bg-transparent cursor-pointer"
              />
            </div>
          )}
        </section>
      )}

      {/* 6. Transformação 3D */}
      {obj && (
        <section className="px-3 py-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-semibold text-[var(--text)]">Transformação 3D</h3>
            <div className="flex gap-1">
              {[
                { label: 'Flat', p: 0, rx: 0, ry: 0 },
                { label: 'Card 3D', p: 900, rx: 10, ry: -18 },
                { label: 'Isométrico', p: 1100, rx: 32, ry: -26 },
              ].map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() =>
                    updateOne((o) => {
                      o.perspective = pr.p;
                      o.rotateX = pr.rx;
                      o.rotateY = pr.ry;
                    })
                  }
                  className="px-1.5 h-5 rounded bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[9.5px]"
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <label className="effect-pill px-1.5 gap-1">
              <span className="text-[9.5px] text-[var(--text-muted)]">Persp</span>
              <input
                type="number"
                min={0}
                max={3000}
                step={50}
                value={obj.perspective ?? 0}
                onChange={(e) =>
                  updateOne((o) => { o.perspective = clamp(parseFloat(e.target.value) || 0, 0, 3000); }, false)
                }
                className="effect-pill-input text-[10px]"
              />
            </label>
            <label className="effect-pill px-1.5 gap-1">
              <span className="text-[9.5px] text-[var(--text-muted)]">Rot X</span>
              <input
                type="number"
                min={-75}
                max={75}
                value={obj.rotateX ?? 0}
                onChange={(e) =>
                  updateOne((o) => { o.rotateX = clamp(parseFloat(e.target.value) || 0, -75, 75); }, false)
                }
                className="effect-pill-input text-[10px]"
              />
            </label>
            <label className="effect-pill px-1.5 gap-1">
              <span className="text-[9.5px] text-[var(--text-muted)]">Rot Y</span>
              <input
                type="number"
                min={-75}
                max={75}
                value={obj.rotateY ?? 0}
                onChange={(e) =>
                  updateOne((o) => { o.rotateY = clamp(parseFloat(e.target.value) || 0, -75, 75); }, false)
                }
                className="effect-pill-input text-[10px]"
              />
            </label>
          </div>
        </section>
      )}

      {/* 7. Cursor CSS Interativo */}
      {obj && (
        <section className="px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)] shrink-0">
            <MousePointerClick className="w-3.5 h-3.5 opacity-75" />
            <span>Cursor CSS</span>
          </div>
          <select
            aria-label="Cursor interativo CSS"
            value={obj.cssCursor || ''}
            onChange={(e) => updateOne((o) => { o.cssCursor = e.target.value || undefined; })}
            className="studio-input h-6 w-36 text-[10px]"
          >
            {CURSOR_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </section>
      )}

      {/* 8. Gerador de Paleta Harmônica (always available) */}
      <section className="px-3 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)] shrink-0">
            <Palette className="w-3.5 h-3.5 opacity-75" />
            <span>Paleta Harmônica</span>
          </div>
          <select
            aria-label="Modo de harmonia cromática"
            value={harmonyMode}
            onChange={(e) => setHarmonyMode(e.target.value as ColorHarmonyMode)}
            className="studio-input h-6 w-28 text-[10px]"
          >
            {HARMONY_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          {!obj && (
            <input
              type="color"
              aria-label="Cor base da paleta harmônica"
              value={baseHex}
              onChange={(e) => setBaseHex(e.target.value)}
              className="w-6 h-6 rounded border border-[var(--border)] bg-transparent cursor-pointer shrink-0"
            />
          )}
          <div className="grid grid-cols-5 gap-1 flex-1">
            {palette.map((hex, i) => (
              <button
                key={`${hex}-${i}`}
                type="button"
                title={obj ? `Aplicar ${hex}` : `Copiar ${hex}`}
                aria-label={`Cor harmônica ${hex}`}
                onClick={() => {
                  if (obj) {
                    updateOne((o) => {
                      o.fill = { ...o.fill, enabled: true, color: hex };
                      if (o.src?.startsWith('data:image/svg+xml')) {
                        o.src = recolorSvgDataUrl(o.src, hex, o.iconStrokeWidth ?? 2, !!o.iconFilled);
                        o.iconColor = hex;
                      }
                    });
                    onCopyFeedback(`Cor ${hex} aplicada`);
                  } else {
                    setBaseHex(hex);
                    navigator.clipboard?.writeText(hex).catch(() => {});
                    onCopyFeedback(`${hex} copiado`);
                  }
                }}
                className="h-6 rounded border border-black/20 hover:scale-105 transition-transform"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
      </section>
    </>
  );
};
