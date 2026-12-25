import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronUp,
  Circle,
  Code2,
  Eraser,
  Frame,
  Hand,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  MessageSquare,
  Minus,
  MousePointer2,
  MoveDiagonal,
  Paintbrush,
  PaintRoller,
  PenTool,
  Pencil,
  Pipette,
  Ruler,
  Scissors,
  Search,
  Square,
  Star,
  StickyNote,
  Triangle,
  Type,
  ZoomIn,
} from 'lucide-react';
import type { ToolType } from '../types/editor';
import { SHAPE_PRESETS } from '../utils/geometry';
import { UI_KIT_PRESETS } from '../utils/uiKit';

interface ToolbarDockProps {
  activeTool: ToolType;
  devMode: boolean;
  formatPainterArmed?: boolean;
  onSelectTool: (tool: ToolType) => void;
  onInsertShapePreset: (presetKey: string) => void;
  onInsertUiKitItem: (presetId: string) => void;
  onToggleFormatPainter: () => void;
  onPickImage: () => void;
  onInsertStickyNote: () => void;
  onOpenCommandPalette: () => void;
  onToggleDevMode: () => void;
}

export const ToolbarDock: React.FC<ToolbarDockProps> = ({
  activeTool,
  devMode,
  formatPainterArmed = false,
  onSelectTool,
  onInsertShapePreset,
  onInsertUiKitItem,
  onToggleFormatPainter,
  onPickImage,
  onInsertStickyNote,
  onOpenCommandPalette,
  onToggleDevMode,
}) => {
  const [openMenu, setOpenMenu] = useState<'shapes' | 'uikit' | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, []);

  const btnClass = (active: boolean) =>
    `w-7 h-7 max-md:w-8 max-md:h-8 rounded-full flex items-center justify-center transition-all shrink-0 active:scale-95 ${
      active
        ? 'text-white shadow-sm'
        : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
    }`;

  const activeStyle = (active: boolean) => (active ? { backgroundColor: 'var(--accent)' } : undefined);

  return (
    <div
      ref={dockRef}
      role="toolbar"
      aria-label="Barra de ferramentas"
      className="ui3-dock bottom-dock no-scrollbar absolute bottom-3 left-1/2 -translate-x-1/2 px-1.5 py-1 flex items-center gap-px z-50"
    >
      {/* Move & Scale */}
      <button
        type="button"
        onClick={() => onSelectTool('select')}
        aria-label="Mover (V)"
        title="Mover (V)"
        className={btnClass(activeTool === 'select')}
        style={activeStyle(activeTool === 'select')}
      >
        <MousePointer2 className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('scale')}
        aria-label="Escala (K)"
        title="Escala (K)"
        className={btnClass(activeTool === 'scale')}
        style={activeStyle(activeTool === 'scale')}
      >
        <MoveDiagonal className="w-4 h-4" />
      </button>

      <div className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />

      {/* Frames / Section / Slice */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => onSelectTool('frame')}
          aria-label="Frame (F)"
          title="Frame (F)"
          className={btnClass(activeTool === 'frame')}
          style={activeStyle(activeTool === 'frame')}
        >
          <Frame className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onSelectTool('section')}
          aria-label="Seção (S)"
          title="Seção (S)"
          className={btnClass(activeTool === 'section')}
          style={activeStyle(activeTool === 'section')}
        >
          <LayoutGrid className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onSelectTool('slice')}
          aria-label="Recorte / Slice (Shift+S)"
          title="Recorte / Slice"
          className={btnClass(activeTool === 'slice')}
          style={activeStyle(activeTool === 'slice')}
        >
          <Scissors className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />

      {/* Shapes directly on dock + More Shapes flyout */}
      <button
        type="button"
        onClick={() => onSelectTool('rect')}
        aria-label="Retângulo (R)"
        title="Retângulo (R)"
        className={btnClass(activeTool === 'rect')}
        style={activeStyle(activeTool === 'rect')}
      >
        <Square className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('ellipse')}
        aria-label="Elipse (O)"
        title="Elipse (O)"
        className={btnClass(activeTool === 'ellipse')}
        style={activeStyle(activeTool === 'ellipse')}
      >
        <Circle className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('polygon')}
        aria-label="Polígono"
        title="Polígono"
        className={btnClass(activeTool === 'polygon')}
        style={activeStyle(activeTool === 'polygon')}
      >
        <Triangle className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('star')}
        aria-label="Estrela"
        title="Estrela"
        className={btnClass(activeTool === 'star')}
        style={activeStyle(activeTool === 'star')}
      >
        <Star className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('line')}
        aria-label="Linha (L)"
        title="Linha (L)"
        className={btnClass(activeTool === 'line')}
        style={activeStyle(activeTool === 'line')}
      >
        <Minus className="w-4 h-4 -rotate-45" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('arrow')}
        aria-label="Seta (Shift+L)"
        title="Seta (Shift+L)"
        className={btnClass(activeTool === 'arrow')}
        style={activeStyle(activeTool === 'arrow')}
      >
        <ArrowUpRight className="w-4 h-4" />
      </button>

      {/* Extra Shapes Flyout */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu((m) => (m === 'shapes' ? null : 'shapes'))}
          aria-label="Mais formas geométricas"
          title="Mais formas geométricas"
          aria-expanded={openMenu === 'shapes'}
          className={`w-5 h-7 max-md:w-6 max-md:h-8 rounded-full flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)] ${
            openMenu === 'shapes' ? 'bg-[var(--bg-hover)] text-[var(--text)]' : ''
          }`}
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>

        {openMenu === 'shapes' && (
          <div className="studio-popover fixed bottom-[76px] left-1/2 -translate-x-1/2 w-[min(460px,calc(100vw-24px))] p-3 z-[80]">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[11px] font-semibold text-[var(--text-sec)]">Formas geométricas</span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono-num">{Object.keys(SHAPE_PRESETS).length} formas</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5 max-h-[420px] overflow-y-auto pr-0.5">
              {Object.entries(SHAPE_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onInsertShapePreset(key);
                    setOpenMenu(null);
                  }}
                  className="p-2 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--accent)] hover:text-white flex flex-col items-center gap-1.5 transition-colors"
                >
                  <span
                    className="w-6 h-6 block bg-current"
                    style={{ clipPath: `polygon(${preset.clip})` }}
                    aria-hidden="true"
                  />
                  <span className="text-[10px] truncate w-full text-center">{preset.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onPickImage}
        aria-label="Inserir imagem (Ctrl+Shift+K)"
        title="Inserir imagem (Ctrl+Shift+K)"
        className={btnClass(false)}
      >
        <ImageIcon className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onInsertStickyNote}
        aria-label="Nota adesiva"
        title="Inserir nota adesiva"
        className={btnClass(false)}
      >
        <StickyNote className="w-4 h-4" />
      </button>

      {/* UI Kit Flyout */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu((m) => (m === 'uikit' ? null : 'uikit'))}
          aria-label="Kit UI rápido"
          title="Kit UI rápido (componentes prontos)"
          aria-expanded={openMenu === 'uikit'}
          className={btnClass(openMenu === 'uikit')}
          style={activeStyle(openMenu === 'uikit')}
        >
          <LayoutTemplate className="w-4 h-4" />
        </button>

        {openMenu === 'uikit' && (
          <div className="studio-popover fixed bottom-[76px] left-1/2 -translate-x-1/2 w-[min(320px,calc(100vw-24px))] p-2.5 z-[80]">
            <div className="flex items-center justify-between px-1 mb-2">
              <span className="text-[11px] font-semibold text-[var(--text-sec)]">Kit UI Rápido</span>
              <span className="text-[10px] text-[var(--text-muted)] font-mono-num">{UI_KIT_PRESETS.length} componentes</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 max-h-[360px] overflow-y-auto">
              {UI_KIT_PRESETS.map((kit) => (
                <button
                  key={kit.id}
                  type="button"
                  onClick={() => {
                    onInsertUiKitItem(kit.id);
                    setOpenMenu(null);
                  }}
                  className="p-2 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--accent)] hover:text-white text-left transition-colors"
                >
                  <div className="text-[11px] font-semibold leading-tight">{kit.label}</div>
                  <div className="text-[9.5px] opacity-75 leading-snug mt-0.5">{kit.description}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />

      {/* Pen, Pencil, Brush & Eraser */}
      <button
        type="button"
        onClick={() => onSelectTool('pen')}
        aria-label="Caneta vetorial (P)"
        title="Caneta vetorial (P)"
        className={btnClass(activeTool === 'pen')}
        style={activeStyle(activeTool === 'pen')}
      >
        <PenTool className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('pencil')}
        aria-label="Lápis mão livre (Shift+P)"
        title="Lápis mão livre (Shift+P)"
        className={btnClass(activeTool === 'pencil')}
        style={activeStyle(activeTool === 'pencil')}
      >
        <Pencil className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('brush')}
        aria-label="Pincel de destaque (B)"
        title="Pincel / Marca-texto (B)"
        className={btnClass(activeTool === 'brush')}
        style={activeStyle(activeTool === 'brush')}
      >
        <Paintbrush className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('eraser')}
        aria-label="Borracha (E)"
        title="Borracha — clique na camada para excluir (E)"
        className={btnClass(activeTool === 'eraser')}
        style={activeStyle(activeTool === 'eraser')}
      >
        <Eraser className="w-4 h-4" />
      </button>

      {/* Text, Comment, Hand */}
      <button
        type="button"
        onClick={() => onSelectTool('text')}
        aria-label="Texto (T)"
        title="Texto (T) — Clique ou arraste"
        className={btnClass(activeTool === 'text')}
        style={activeStyle(activeTool === 'text')}
      >
        <Type className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('comment')}
        aria-label="Comentário (C)"
        title="Comentário (C)"
        className={btnClass(activeTool === 'comment')}
        style={activeStyle(activeTool === 'comment')}
      >
        <MessageSquare className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('measure')}
        aria-label="Régua medidora (M)"
        title="Régua / Medir distância e ângulo (M)"
        className={btnClass(activeTool === 'measure')}
        style={activeStyle(activeTool === 'measure')}
      >
        <Ruler className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onToggleFormatPainter}
        aria-label="Pincel de estilo"
        title={formatPainterArmed ? 'Clique em outra camada para colar o estilo (Esc cancela)' : 'Copiar estilo e aplicar em outra camada'}
        className={`w-7 h-7 max-md:w-8 max-md:h-8 rounded-full flex items-center justify-center transition-all shrink-0 active:scale-95 ${
          formatPainterArmed
            ? 'bg-amber-500 text-neutral-950 shadow-sm'
            : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
        }`}
      >
        <PaintRoller className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('eyedropper')}
        aria-label="Conta-gotas (I)"
        title="Conta-gotas / Capturar cor (I)"
        className={btnClass(activeTool === 'eyedropper')}
        style={activeStyle(activeTool === 'eyedropper')}
      >
        <Pipette className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('zoom')}
        aria-label="Lupa / Zoom (Z)"
        title="Lupa / Zoom (Z · Alt+Clique afasta)"
        className={btnClass(activeTool === 'zoom')}
        style={activeStyle(activeTool === 'zoom')}
      >
        <ZoomIn className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => onSelectTool('hand')}
        aria-label="Mão / Pan (H ou Espaço)"
        title="Mão / Mover canvas (H ou Espaço)"
        className={btnClass(activeTool === 'hand')}
        style={activeStyle(activeTool === 'hand')}
      >
        <Hand className="w-4 h-4" />
      </button>

      <div className="w-px h-4 bg-[var(--border)] mx-0.5" aria-hidden="true" />

      {/* Quick Actions & Dev Mode */}
      <button
        type="button"
        onClick={onOpenCommandPalette}
        aria-label="Ações rápidas (Ctrl+/)"
        title="Ações rápidas (Ctrl+/)"
        className={btnClass(false)}
      >
        <Search className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={onToggleDevMode}
        aria-label="Modo Dev / Inspecionar (Shift+D)"
        title="Modo Dev / Inspecionar (Shift+D)"
        className={`w-7 h-7 max-md:w-8 max-md:h-8 rounded-full flex items-center justify-center transition-all shrink-0 active:scale-95 ${
          devMode ? 'bg-emerald-600 text-white shadow-sm' : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
        }`}
      >
        <Code2 className="w-4 h-4" />
      </button>
    </div>
  );
};
