import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronDown,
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
  Shapes,
  Sparkles,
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
import type { GeneratorTab } from './DesignGeneratorsModal';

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
  onOpenIconsTab?: () => void;
  onOpenGenerators?: (tab?: GeneratorTab) => void;
}

type GroupMenu = 'move' | 'frame' | 'shape' | 'pen' | 'actions' | null;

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
  onOpenIconsTab,
  onOpenGenerators,
}) => {
  const [openMenu, setOpenMenu] = useState<GroupMenu>(null);
  const [actionSub, setActionSub] = useState<'main' | 'uikit' | 'shapes'>('main');
  const [lastMoveTool, setLastMoveTool] = useState<'select' | 'scale' | 'hand'>('select');
  const [lastFrameTool, setLastFrameTool] = useState<'frame' | 'section' | 'slice'>('frame');
  const [lastShapeTool, setLastShapeTool] = useState<'rect' | 'line' | 'arrow' | 'ellipse' | 'polygon' | 'star'>('rect');
  const [lastPenTool, setLastPenTool] = useState<'pen' | 'pencil' | 'brush' | 'eraser'>('pen');
  const dockRef = useRef<HTMLDivElement>(null);

  // Sync remembered tool per group whenever activeTool changes via keyboard shortcut
  useEffect(() => {
    if (activeTool === 'select' || activeTool === 'scale' || activeTool === 'hand') {
      setLastMoveTool(activeTool);
    } else if (activeTool === 'frame' || activeTool === 'section' || activeTool === 'slice') {
      setLastFrameTool(activeTool);
    } else if (
      activeTool === 'rect' ||
      activeTool === 'line' ||
      activeTool === 'arrow' ||
      activeTool === 'ellipse' ||
      activeTool === 'polygon' ||
      activeTool === 'star'
    ) {
      setLastShapeTool(activeTool);
    } else if (activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'brush' || activeTool === 'eraser') {
      setLastPenTool(activeTool);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
        setActionSub('main');
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setActionSub('main');
      }
    };
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [openMenu]);

  const toggleMenu = (menu: Exclude<GroupMenu, null>) => {
    setActionSub('main');
    setOpenMenu((cur) => (cur === menu ? null : menu));
  };

  const selectAndClose = (tool: ToolType) => {
    onSelectTool(tool);
    setOpenMenu(null);
    setActionSub('main');
  };

  const isMoveActive = activeTool === 'select' || activeTool === 'scale' || activeTool === 'hand';
  const isFrameActive = activeTool === 'frame' || activeTool === 'section' || activeTool === 'slice';
  const isShapeActive =
    activeTool === 'rect' ||
    activeTool === 'line' ||
    activeTool === 'arrow' ||
    activeTool === 'ellipse' ||
    activeTool === 'polygon' ||
    activeTool === 'star';
  const isPenActive =
    activeTool === 'pen' || activeTool === 'pencil' || activeTool === 'brush' || activeTool === 'eraser';
  const isUtilityActive =
    formatPainterArmed || activeTool === 'measure' || activeTool === 'eyedropper' || activeTool === 'zoom';

  const toolBtnClass = (active: boolean) =>
    `w-8 h-8 rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
      active
        ? 'text-white'
        : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
    }`;

  const chevBtnClass = (open: boolean) =>
    `w-3.5 h-8 rounded-[5px] flex items-center justify-center transition-colors shrink-0 ${
      open
        ? 'bg-[var(--bg-hover)] text-[var(--text)]'
        : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
    }`;

  const activeStyle = (active: boolean) => (active ? { backgroundColor: 'var(--accent)' } : undefined);

  const renderMoveIcon = (t: 'select' | 'scale' | 'hand') => {
    if (t === 'scale') return <MoveDiagonal className="w-[16px] h-[16px]" />;
    if (t === 'hand') return <Hand className="w-[16px] h-[16px]" />;
    return <MousePointer2 className="w-[16px] h-[16px]" />;
  };

  const renderFrameIcon = (t: 'frame' | 'section' | 'slice') => {
    if (t === 'section') return <LayoutGrid className="w-[16px] h-[16px]" />;
    if (t === 'slice') return <Scissors className="w-[15px] h-[15px]" />;
    return <Frame className="w-[16px] h-[16px]" />;
  };

  const renderShapeIcon = (t: 'rect' | 'line' | 'arrow' | 'ellipse' | 'polygon' | 'star') => {
    if (t === 'line') return <Minus className="w-[16px] h-[16px] -rotate-45" />;
    if (t === 'arrow') return <ArrowUpRight className="w-[16px] h-[16px]" />;
    if (t === 'ellipse') return <Circle className="w-[16px] h-[16px]" />;
    if (t === 'polygon') return <Triangle className="w-[16px] h-[16px]" />;
    if (t === 'star') return <Star className="w-[16px] h-[16px]" />;
    return <Square className="w-[16px] h-[16px]" />;
  };

  const renderPenIcon = (t: 'pen' | 'pencil' | 'brush' | 'eraser') => {
    if (t === 'pencil') return <Pencil className="w-[16px] h-[16px]" />;
    if (t === 'brush') return <Paintbrush className="w-[16px] h-[16px]" />;
    if (t === 'eraser') return <Eraser className="w-[16px] h-[16px]" />;
    return <PenTool className="w-[16px] h-[16px]" />;
  };

  const menuItemClass = (active: boolean) =>
    `w-full px-2.5 py-1.5 rounded-[6px] text-[11.5px] flex items-center justify-between gap-4 transition-colors text-left ${
      active
        ? 'text-white font-medium'
        : 'text-[var(--text)] hover:bg-[var(--bg-hover)]'
    }`;

  return (
    <div
      ref={dockRef}
      role="toolbar"
      aria-label="Barra de ferramentas"
      className="figma-ui3-dock bottom-dock absolute bottom-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-0.5 px-1.5 py-1.5"
    >
      {/* 1. Move / Scale / Hand (Exact Figma UI3 Slot 1) */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectAndClose(lastMoveTool)}
          aria-label="Mover (V)"
          title={lastMoveTool === 'scale' ? 'Escala (K)' : lastMoveTool === 'hand' ? 'Mão / Pan (H)' : 'Mover (V)'}
          className={toolBtnClass(isMoveActive)}
          style={activeStyle(isMoveActive)}
        >
          {renderMoveIcon(lastMoveTool)}
        </button>
        <button
          type="button"
          aria-label="Mais ferramentas de seleção"
          aria-expanded={openMenu === 'move'}
          onClick={() => toggleMenu('move')}
          className={chevBtnClass(openMenu === 'move')}
        >
          <ChevronDown className="w-2.5 h-2.5" />
        </button>
        {openMenu === 'move' && (
          <div className="studio-popover absolute bottom-11 left-0 w-48 p-1.5 z-[85] space-y-0.5" role="menu">
            <button type="button" role="menuitem" onClick={() => selectAndClose('select')} className={menuItemClass(activeTool === 'select')} style={activeStyle(activeTool === 'select')}>
              <span className="flex items-center gap-2"><MousePointer2 className="w-3.5 h-3.5" />Mover</span>
              <span className="text-[10px] opacity-65 font-mono-num">V</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('scale')} className={menuItemClass(activeTool === 'scale')} style={activeStyle(activeTool === 'scale')}>
              <span className="flex items-center gap-2"><MoveDiagonal className="w-3.5 h-3.5" />Escala</span>
              <span className="text-[10px] opacity-65 font-mono-num">K</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('hand')} className={menuItemClass(activeTool === 'hand')} style={activeStyle(activeTool === 'hand')}>
              <span className="flex items-center gap-2"><Hand className="w-3.5 h-3.5" />Mão / Pan</span>
              <span className="text-[10px] opacity-65 font-mono-num">H</span>
            </button>
          </div>
        )}
      </div>

      {/* 2. Frame / Section / Slice (Exact Figma UI3 Slot 2) */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectAndClose(lastFrameTool)}
          aria-label="Frame (F)"
          title={lastFrameTool === 'section' ? 'Seção (S)' : lastFrameTool === 'slice' ? 'Slice (Shift+S)' : 'Frame (F)'}
          className={toolBtnClass(isFrameActive)}
          style={activeStyle(isFrameActive)}
        >
          {renderFrameIcon(lastFrameTool)}
        </button>
        <button
          type="button"
          aria-label="Mais ferramentas de região"
          aria-expanded={openMenu === 'frame'}
          onClick={() => toggleMenu('frame')}
          className={chevBtnClass(openMenu === 'frame')}
        >
          <ChevronDown className="w-2.5 h-2.5" />
        </button>
        {openMenu === 'frame' && (
          <div className="studio-popover absolute bottom-11 left-0 w-48 p-1.5 z-[85] space-y-0.5" role="menu">
            <button type="button" role="menuitem" onClick={() => selectAndClose('frame')} className={menuItemClass(activeTool === 'frame')} style={activeStyle(activeTool === 'frame')}>
              <span className="flex items-center gap-2"><Frame className="w-3.5 h-3.5" />Frame</span>
              <span className="text-[10px] opacity-65 font-mono-num">F</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('section')} className={menuItemClass(activeTool === 'section')} style={activeStyle(activeTool === 'section')}>
              <span className="flex items-center gap-2"><LayoutGrid className="w-3.5 h-3.5" />Seção</span>
              <span className="text-[10px] opacity-65 font-mono-num">S</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('slice')} className={menuItemClass(activeTool === 'slice')} style={activeStyle(activeTool === 'slice')}>
              <span className="flex items-center gap-2"><Scissors className="w-3.5 h-3.5" />Slice / Recorte</span>
              <span className="text-[10px] opacity-65 font-mono-num">⇧S</span>
            </button>
          </div>
        )}
      </div>

      {/* 3. Shapes & Image (Exact Figma UI3 Slot 3) */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectAndClose(lastShapeTool)}
          aria-label="Formas (R)"
          title="Formas geométricas (R)"
          className={toolBtnClass(isShapeActive)}
          style={activeStyle(isShapeActive)}
        >
          {renderShapeIcon(lastShapeTool)}
        </button>
        <button
          type="button"
          aria-label="Escolher forma geométrica"
          aria-expanded={openMenu === 'shape'}
          onClick={() => toggleMenu('shape')}
          className={chevBtnClass(openMenu === 'shape')}
        >
          <ChevronDown className="w-2.5 h-2.5" />
        </button>
        {openMenu === 'shape' && (
          <div className="studio-popover absolute bottom-11 left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 w-[232px] p-1.5 z-[85] space-y-0.5" role="menu">
            <button type="button" role="menuitem" onClick={() => selectAndClose('rect')} className={menuItemClass(activeTool === 'rect')} style={activeStyle(activeTool === 'rect')}>
              <span className="flex items-center gap-2"><Square className="w-3.5 h-3.5" />Retângulo</span>
              <span className="text-[10px] opacity-65 font-mono-num">R</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('line')} className={menuItemClass(activeTool === 'line')} style={activeStyle(activeTool === 'line')}>
              <span className="flex items-center gap-2"><Minus className="w-3.5 h-3.5 -rotate-45" />Linha</span>
              <span className="text-[10px] opacity-65 font-mono-num">L</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('arrow')} className={menuItemClass(activeTool === 'arrow')} style={activeStyle(activeTool === 'arrow')}>
              <span className="flex items-center gap-2"><ArrowUpRight className="w-3.5 h-3.5" />Seta</span>
              <span className="text-[10px] opacity-65 font-mono-num">⇧L</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('ellipse')} className={menuItemClass(activeTool === 'ellipse')} style={activeStyle(activeTool === 'ellipse')}>
              <span className="flex items-center gap-2"><Circle className="w-3.5 h-3.5" />Elipse</span>
              <span className="text-[10px] opacity-65 font-mono-num">O</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('polygon')} className={menuItemClass(activeTool === 'polygon')} style={activeStyle(activeTool === 'polygon')}>
              <span className="flex items-center gap-2"><Triangle className="w-3.5 h-3.5" />Polígono</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('star')} className={menuItemClass(activeTool === 'star')} style={activeStyle(activeTool === 'star')}>
              <span className="flex items-center gap-2"><Star className="w-3.5 h-3.5" />Estrela</span>
            </button>
            <div className="my-1 border-t border-[var(--border-subtle)]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onPickImage();
                setOpenMenu(null);
              }}
              className={menuItemClass(false)}
            >
              <span className="flex items-center gap-2"><ImageIcon className="w-3.5 h-3.5" />Inserir imagem</span>
              <span className="text-[10px] opacity-65 font-mono-num">^⇧K</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu('actions');
                setActionSub('shapes');
              }}
              className={menuItemClass(false)}
            >
              <span className="flex items-center gap-2"><Shapes className="w-3.5 h-3.5" />+{Object.keys(SHAPE_PRESETS).length} formas extras…</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. Pen / Pencil / Brush / Eraser (Exact Figma UI3 Slot 4) */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => selectAndClose(lastPenTool)}
          aria-label="Caneta (P)"
          title={
            lastPenTool === 'pencil'
              ? 'Lápis livre (Shift+P)'
              : lastPenTool === 'brush'
                ? 'Pincel (B)'
                : lastPenTool === 'eraser'
                  ? 'Borracha (E)'
                  : 'Caneta vetorial (P)'
          }
          className={toolBtnClass(isPenActive)}
          style={activeStyle(isPenActive)}
        >
          {renderPenIcon(lastPenTool)}
        </button>
        <button
          type="button"
          aria-label="Mais ferramentas vetoriais"
          aria-expanded={openMenu === 'pen'}
          onClick={() => toggleMenu('pen')}
          className={chevBtnClass(openMenu === 'pen')}
        >
          <ChevronDown className="w-2.5 h-2.5" />
        </button>
        {openMenu === 'pen' && (
          <div className="studio-popover absolute bottom-11 left-1/2 -translate-x-1/2 sm:left-0 sm:translate-x-0 w-48 p-1.5 z-[85] space-y-0.5" role="menu">
            <button type="button" role="menuitem" onClick={() => selectAndClose('pen')} className={menuItemClass(activeTool === 'pen')} style={activeStyle(activeTool === 'pen')}>
              <span className="flex items-center gap-2"><PenTool className="w-3.5 h-3.5" />Caneta</span>
              <span className="text-[10px] opacity-65 font-mono-num">P</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('pencil')} className={menuItemClass(activeTool === 'pencil')} style={activeStyle(activeTool === 'pencil')}>
              <span className="flex items-center gap-2"><Pencil className="w-3.5 h-3.5" />Lápis</span>
              <span className="text-[10px] opacity-65 font-mono-num">⇧P</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('brush')} className={menuItemClass(activeTool === 'brush')} style={activeStyle(activeTool === 'brush')}>
              <span className="flex items-center gap-2"><Paintbrush className="w-3.5 h-3.5" />Pincel</span>
              <span className="text-[10px] opacity-65 font-mono-num">B</span>
            </button>
            <button type="button" role="menuitem" onClick={() => selectAndClose('eraser')} className={menuItemClass(activeTool === 'eraser')} style={activeStyle(activeTool === 'eraser')}>
              <span className="flex items-center gap-2"><Eraser className="w-3.5 h-3.5" />Borracha</span>
              <span className="text-[10px] opacity-65 font-mono-num">E</span>
            </button>
          </div>
        )}
      </div>

      {/* 5. Text (Exact Figma UI3 Slot 5) */}
      <button
        type="button"
        onClick={() => selectAndClose('text')}
        aria-label="Texto (T)"
        title="Texto (T)"
        className={toolBtnClass(activeTool === 'text')}
        style={activeStyle(activeTool === 'text')}
      >
        <Type className="w-[16px] h-[16px]" />
      </button>

      {/* 6. Comment (Exact Figma UI3 Slot 6) */}
      <button
        type="button"
        onClick={() => selectAndClose('comment')}
        aria-label="Comentário (C)"
        title="Comentário (C)"
        className={toolBtnClass(activeTool === 'comment')}
        style={activeStyle(activeTool === 'comment')}
      >
        <MessageSquare className="w-[16px] h-[16px]" />
      </button>

      {/* 7. Actions / Plugins / Utilities (Exact Figma UI3 Slot 7) */}
      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => toggleMenu('actions')}
          aria-label="Ações e ferramentas extras"
          title="Ações, UI Kit, Ícones e Utilitários (Ctrl+/)"
          aria-expanded={openMenu === 'actions'}
          className={toolBtnClass(openMenu === 'actions' || isUtilityActive)}
          style={
            formatPainterArmed
              ? { backgroundColor: '#F59E0B', color: '#0A0A0A' }
              : activeStyle(openMenu === 'actions' || isUtilityActive)
          }
        >
          <Sparkles className="w-[15px] h-[15px]" />
        </button>

        {openMenu === 'actions' && (
          <div
            className="studio-popover fixed bottom-[64px] left-1/2 -translate-x-1/2 w-[min(320px,calc(100vw-24px))] p-2 z-[90]"
            role="menu"
          >
            {actionSub === 'main' && (
              <div className="space-y-1">
                <div className="px-1.5 pt-0.5 pb-1 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--text)]">Ações & Utilitários</span>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCommandPalette();
                      setOpenMenu(null);
                    }}
                    className="text-[10.5px] font-medium flex items-center gap-1 hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Search className="w-3 h-3" />
                    Buscar (Ctrl+/)
                  </button>
                </div>

                {/* Quick precision tools grid */}
                <div className="grid grid-cols-4 gap-1 pb-1.5 border-b border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => selectAndClose('measure')}
                    className={`p-2 rounded-[7px] flex flex-col items-center gap-1 text-[10px] transition-colors ${
                      activeTool === 'measure' ? 'text-white' : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-sec)]'
                    }`}
                    style={activeStyle(activeTool === 'measure')}
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Régua</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectAndClose('eyedropper')}
                    className={`p-2 rounded-[7px] flex flex-col items-center gap-1 text-[10px] transition-colors ${
                      activeTool === 'eyedropper' ? 'text-white' : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-sec)]'
                    }`}
                    style={activeStyle(activeTool === 'eyedropper')}
                  >
                    <Pipette className="w-3.5 h-3.5" />
                    <span>Cor (I)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleFormatPainter();
                      setOpenMenu(null);
                    }}
                    className={`p-2 rounded-[7px] flex flex-col items-center gap-1 text-[10px] transition-colors ${
                      formatPainterArmed ? 'bg-amber-500 text-neutral-950' : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-sec)]'
                    }`}
                  >
                    <PaintRoller className="w-3.5 h-3.5" />
                    <span>Estilo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectAndClose('zoom')}
                    className={`p-2 rounded-[7px] flex flex-col items-center gap-1 text-[10px] transition-colors ${
                      activeTool === 'zoom' ? 'text-white' : 'bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text-sec)]'
                    }`}
                    style={activeStyle(activeTool === 'zoom')}
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>Zoom</span>
                  </button>
                </div>

                {/* Insert & Plugins */}
                <div className="space-y-0.5 pt-0.5">
                  <button type="button" onClick={() => setActionSub('shapes')} className={menuItemClass(false)}>
                    <span className="flex items-center gap-2"><Shapes className="w-3.5 h-3.5 opacity-80" />Formas geométricas</span>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono-num">{Object.keys(SHAPE_PRESETS).length}</span>
                  </button>
                  <button type="button" onClick={() => setActionSub('uikit')} className={menuItemClass(false)}>
                    <span className="flex items-center gap-2"><LayoutTemplate className="w-3.5 h-3.5 opacity-80" />Kit UI rápido</span>
                    <span className="text-[10px] text-[var(--text-muted)] font-mono-num">{UI_KIT_PRESETS.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertStickyNote();
                      setOpenMenu(null);
                    }}
                    className={menuItemClass(false)}
                  >
                    <span className="flex items-center gap-2"><StickyNote className="w-3.5 h-3.5 opacity-80" />Nota adesiva</span>
                  </button>
                  {onOpenIconsTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenIconsTab();
                        setOpenMenu(null);
                      }}
                      className={menuItemClass(false)}
                    >
                      <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 opacity-80" />Biblioteca de ícones (1.638)</span>
                    </button>
                  )}
                  {onOpenGenerators && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenGenerators('wave');
                        setOpenMenu(null);
                      }}
                      className={menuItemClass(false)}
                    >
                      <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 opacity-80" />Geradores SVG & Design</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {actionSub === 'uikit' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <button type="button" onClick={() => setActionSub('main')} className="text-[11px] font-medium hover:underline" style={{ color: 'var(--accent)' }}>
                    ← Voltar
                  </button>
                  <span className="text-[11px] font-semibold">Kit UI Rápido</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 max-h-[300px] overflow-y-auto">
                  {UI_KIT_PRESETS.map((kit) => (
                    <button
                      key={kit.id}
                      type="button"
                      onClick={() => {
                        onInsertUiKitItem(kit.id);
                        setOpenMenu(null);
                        setActionSub('main');
                      }}
                      className="p-2 rounded-[7px] bg-[var(--bg-input)] hover:bg-[var(--accent)] hover:text-white text-left transition-colors"
                    >
                      <div className="text-[11px] font-semibold leading-tight">{kit.label}</div>
                      <div className="text-[9.5px] opacity-75 leading-snug mt-0.5">{kit.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {actionSub === 'shapes' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <button type="button" onClick={() => setActionSub('main')} className="text-[11px] font-medium hover:underline" style={{ color: 'var(--accent)' }}>
                    ← Voltar
                  </button>
                  <span className="text-[11px] font-semibold">Formas ({Object.keys(SHAPE_PRESETS).length})</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 max-h-[320px] overflow-y-auto pr-0.5">
                  {Object.entries(SHAPE_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onInsertShapePreset(key);
                        setOpenMenu(null);
                        setActionSub('main');
                      }}
                      className="p-2 rounded-[7px] bg-[var(--bg-input)] hover:bg-[var(--accent)] hover:text-white flex flex-col items-center gap-1.5 transition-colors"
                    >
                      <span
                        className="w-5 h-5 block bg-current"
                        style={{ clipPath: `polygon(${preset.clip})` }}
                        aria-hidden="true"
                      />
                      <span className="text-[9.5px] truncate w-full text-center">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Figma UI3 Hairline Divider + Dev Mode Switch */}
      <div className="w-px h-5 bg-[var(--border)] mx-1 shrink-0" aria-hidden="true" />
      <button
        type="button"
        onClick={onToggleDevMode}
        aria-label="Modo Dev / Inspecionar (Shift+D)"
        title="Modo Dev / Inspecionar (Shift+D)"
        aria-pressed={devMode}
        className={`h-8 px-2 rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
          devMode
            ? 'bg-emerald-600 text-white'
            : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
        }`}
      >
        <Code2 className="w-[15px] h-[15px]" />
      </button>
    </div>
  );
};
