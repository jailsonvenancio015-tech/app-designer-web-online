import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  Frame,
  Image as ImageIcon,
  Layers,
  Lock,
  Minus,
  PenTool,
  Plus,
  Search,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Unlock,
} from 'lucide-react';
import type { CanvasObject, EditorPage, EffectItem, LeftTab, SavedComponent } from '../types/editor';
import {
  BUILTIN_ASSETS,
  COLOR_PALETTES,
  FRAME_PRESETS,
  GRADIENT_PRESETS,
  STYLE_PRESETS,
} from '../utils/store';
import { IconPickerPanel, type InsertIconPayload } from './IconPickerPanel';

interface LeftPanelProps {
  pages: EditorPage[];
  activePageId: string;
  objects: CanvasObject[];
  selectedIds: string[];
  savedComponents: SavedComponent[];
  onSelectPage: (pageId: string) => void;
  onAddPage: () => void;
  onRenamePage: (pageId: string, name: string) => void;
  onSelectObjects: (ids: string[]) => void;
  onToggleVisible: (id: string) => void;
  onToggleLocked: (id: string) => void;
  onDeleteObject: (id: string) => void;
  onRenameObject: (id: string, name: string) => void;
  onLayerMove: (dir: 'up' | 'down') => void;
  onReorderLayer: (dragId: string, targetId: string) => void;
  onInsertAsset: (assetId: string) => void;
  onInsertSavedComponent: (comp: SavedComponent) => void;
  onDeleteSavedComponent: (compId: string) => void;
  onSaveSelectionAsComponent: () => void;
  onApplyColorSwatch: (hex: string) => void;
  onApplyGradientPreset: (c1: string, c2: string, angle: number) => void;
  onApplyStylePreset: (effects: EffectItem[]) => void;
  onInsertFramePreset: (preset: { label: string; w: number; h: number }) => void;
  activeTab?: LeftTab;
  onChangeTab?: (tab: LeftTab) => void;
  onInsertIcon?: (payload: InsertIconPayload) => void;
  defaultAccent?: string;
  tools?: React.ReactNode;
  headerSlot?: React.ReactNode;
  projectTitle?: string;
  onRenameProject?: (name: string) => void;
}

function LayerIcon({ obj }: { obj: CanvasObject }) {
  const cls = 'w-3.5 h-3.5 shrink-0 opacity-75';
  if (obj.src) return <ImageIcon className={cls} />;
  if (obj.type === 'frame' || obj.type === 'section') return <Frame className={cls} />;
  if (obj.type === 'text') return <Type className={cls} />;
  if (obj.type === 'ellipse') return <Circle className={cls} />;
  if (obj.type === 'polygon') return <Triangle className={cls} />;
  if (obj.type === 'star') return <Star className={cls} />;
  if (obj.type === 'line' || obj.type === 'arrow') return <Minus className={cls} />;
  if (obj.type === 'path' || obj.type === 'vector') return <PenTool className={cls} />;
  return <Square className={cls} />;
}

export const LeftPanel: React.FC<LeftPanelProps> = ({
  pages,
  activePageId,
  objects,
  selectedIds,
  savedComponents,
  onSelectPage,
  onAddPage,
  onRenamePage,
  onSelectObjects,
  onToggleVisible,
  onToggleLocked,
  onDeleteObject,
  onRenameObject,
  onLayerMove,
  onReorderLayer,
  onInsertAsset,
  onInsertSavedComponent,
  onDeleteSavedComponent,
  onSaveSelectionAsComponent,
  onApplyColorSwatch,
  onApplyGradientPreset,
  onApplyStylePreset,
  onInsertFramePreset,
  activeTab,
  onChangeTab,
  onInsertIcon,
  defaultAccent,
  tools,
  headerSlot,
  projectTitle,
  onRenameProject,
}) => {
  const [internalTab, setInternalTab] = useState<LeftTab>('file');
  const tab = activeTab ?? internalTab;
  const setTab = (next: LeftTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const [query, setQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [renamingPageId, setRenamingPageId] = useState<string | null>(null);
  const [renamePageValue, setRenamePageValue] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);

  const parentMap = useMemo(() => {
    const map = new Map<string, string | undefined>();
    objects.forEach((o, i) => {
      const cx = o.x + o.w / 2;
      const cy = o.y + o.h / 2;
      const parent = objects
        .slice(0, i)
        .reverse()
        .find(
          (f) =>
            (f.type === 'frame' || f.type === 'section') &&
            cx >= f.x &&
            cx <= f.x + f.w &&
            cy >= f.y &&
            cy <= f.y + f.h
        );
      map.set(o.id, parent?.id);
    });
    return map;
  }, [objects]);

  const toggleCollapse = (id: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderTree = (parentId: string | undefined, depth: number): React.ReactNode => {
    const items = [...objects].reverse().filter((o) => parentMap.get(o.id) === parentId);
    const seenGroups = new Set<string>();

    return items.map((o) => {
      if (o.groupId && !parentId) {
        if (seenGroups.has(o.groupId)) return null;
        seenGroups.add(o.groupId);
        const members = items.filter((m) => m.groupId === o.groupId);
        if (members.length > 1) {
          const gKey = `grp:${o.groupId}`;
          const collapsed = collapsedGroups.has(gKey);
          const allSelected = members.every((m) => selectedIds.includes(m.id));
          return (
            <div key={gKey}>
              <div
                onClick={(e) => {
                  const ids = members.map((m) => m.id);
                  onSelectObjects(e.shiftKey ? Array.from(new Set([...selectedIds, ...ids])) : ids);
                }}
                style={{ paddingLeft: `${8 + depth * 12}px` }}
                className={`flex items-center gap-1.5 pr-2 py-1.5 rounded-md cursor-pointer text-[11px] ${
                  allSelected
                    ? 'bg-[var(--accent-soft)] text-[var(--text)] font-medium'
                    : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)]'
                }`}
              >
                <button
                  type="button"
                  aria-label="Alternar grupo"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleCollapse(gKey);
                  }}
                  className="w-4 h-4 flex items-center justify-center"
                >
                  {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                <Layers className="w-3.5 h-3.5 opacity-75" />
                <span className="truncate flex-1">Grupo ({members.length})</span>
              </div>
              {!collapsed &&
                members.map((m) => renderLayerRow(m, depth + 1, false))}
            </div>
          );
        }
      }

      const hasChildren = objects.some((child) => parentMap.get(child.id) === o.id);
      const collapsed = collapsedGroups.has(o.id);
      return (
        <div key={o.id}>
          {renderLayerRow(o, depth, hasChildren, collapsed)}
          {hasChildren && !collapsed && renderTree(o.id, depth + 1)}
        </div>
      );
    });
  };

  const renderLayerRow = (
    o: CanvasObject,
    depth: number,
    hasChildren: boolean,
    collapsed = false
  ) => {
    const selected = selectedIds.includes(o.id);
    return (
      <div
        key={o.id}
        draggable
        onDragStart={() => setDragId(o.id)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (dragId && dragId !== o.id) onReorderLayer(dragId, o.id);
          setDragId(null);
        }}
        onClick={(e) => {
          if (e.shiftKey || e.ctrlKey || e.metaKey) {
            onSelectObjects(selected ? selectedIds.filter((id) => id !== o.id) : [...selectedIds, o.id]);
          } else {
            onSelectObjects([o.id]);
          }
        }}
        onDoubleClick={() => {
          setRenamingId(o.id);
          setRenameValue(o.name);
        }}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
        className={`group flex items-center gap-1.5 pr-1.5 py-1.5 rounded-md cursor-pointer text-[11px] transition-colors ${
          selected
            ? 'bg-[var(--accent-soft)] text-[var(--text)] font-medium'
            : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]'
        } ${!o.visible ? 'opacity-45' : ''}`}
      >
        <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
          {hasChildren ? (
            <button
              type="button"
              aria-label="Expandir frame"
              onClick={(e) => {
                e.stopPropagation();
                toggleCollapse(o.id);
              }}
            >
              {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          ) : null}
        </span>

        <LayerIcon obj={o} />

        {renamingId === o.id ? (
          <input
            autoFocus
            value={renameValue}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={() => {
              if (renameValue.trim()) onRenameObject(o.id, renameValue.trim());
              setRenamingId(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (renameValue.trim()) onRenameObject(o.id, renameValue.trim());
                setRenamingId(null);
              }
              if (e.key === 'Escape') setRenamingId(null);
            }}
            className="studio-input h-5 px-1 text-[11px] flex-1"
          />
        ) : (
          <span className="truncate flex-1">
            {o.isMask ? '◐ ' : ''}
            {o.name}
          </span>
        )}

        <div
          className={`items-center gap-0.5 shrink-0 ${
            o.locked || !o.visible ? 'flex' : 'hidden group-hover:flex group-focus-within:flex'
          }`}
        >
          <button
            type="button"
            aria-label={o.locked ? `Desbloquear ${o.name}` : `Bloquear ${o.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleLocked(o.id);
            }}
            className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--bg-hover)]"
          >
            {o.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3 opacity-70" />}
          </button>
          <button
            type="button"
            aria-label={o.visible ? `Ocultar ${o.name}` : `Mostrar ${o.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleVisible(o.id);
            }}
            className="w-5 h-5 rounded flex items-center justify-center hover:bg-[var(--bg-hover)]"
          >
            {o.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
          </button>
          <button
            type="button"
            aria-label={`Excluir ${o.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onDeleteObject(o.id);
            }}
            className="w-5 h-5 rounded flex items-center justify-center hover:bg-red-500/20 hover:text-red-400"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  };

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return [...objects].reverse().filter((o) => o.name.toLowerCase().includes(q) || (o.text || '').toLowerCase().includes(q));
  }, [objects, query]);

  return (
    <aside className="flex-1 min-h-0 bg-transparent flex flex-col no-select">
      {/* Real Figma UI3 Left Panel Header: Menu / Home + Project Name */}
      {(headerSlot || projectTitle !== undefined) && (
        <div className="px-2.5 pt-2 pb-2 border-b border-[var(--border-subtle)] shrink-0 space-y-1">
          {headerSlot && (
            <div className="h-6 pr-7 flex items-center gap-1">
              {headerSlot}
            </div>
          )}
          {projectTitle !== undefined && (
            <div className="px-1">
              <input
                type="text"
                aria-label="Nome do projeto"
                value={projectTitle}
                onChange={(e) => onRenameProject?.(e.target.value)}
                className="w-full bg-transparent text-[12.5px] font-semibold text-[var(--text)] outline-none rounded px-1 -mx-1 py-0.5 hover:bg-[var(--bg-input)] focus:bg-[var(--bg-input)] focus:ring-1 focus:ring-[var(--accent)] truncate"
              />
              <div className="text-[10.5px] text-[var(--text-muted)] leading-none mt-0.5">
                Rascunhos
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div role="tablist" className="h-9 px-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-0.5 shrink-0 overflow-x-auto no-scrollbar">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'file'}
          onClick={() => setTab('file')}
          className={`h-7 px-2 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
            tab === 'file' ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Arquivo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'assets'}
          onClick={() => setTab('assets')}
          className={`h-7 px-2 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
            tab === 'assets' ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Ativos
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'icons'}
          onClick={() => setTab('icons')}
          className={`h-7 px-1.5 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
            tab === 'icons' ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Ícones
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'palettes'}
          onClick={() => setTab('palettes')}
          className={`h-7 px-1.5 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
            tab === 'palettes' ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }`}
        >
          Estilos
        </button>
        {tools && (
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tools'}
            onClick={() => setTab('tools')}
            className={`h-7 px-1.5 rounded-[6px] text-[10.5px] font-medium transition-colors whitespace-nowrap ${
              tab === 'tools' ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            Mais
          </button>
        )}
      </div>

      {tab === 'file' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Pages */}
          <div className="p-2.5 border-b border-[var(--border-subtle)] shrink-0">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">Páginas</span>
              <button
                type="button"
                aria-label="Adicionar página"
                onClick={onAddPage}
                className="w-5 h-5 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-sec)] hover:text-[var(--text)]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-0.5 max-h-28 overflow-y-auto">
              {pages.map((pg) =>
                renamingPageId === pg.id ? (
                  <input
                    key={pg.id}
                    autoFocus
                    aria-label="Renomear página"
                    value={renamePageValue}
                    onChange={(e) => setRenamePageValue(e.target.value)}
                    onBlur={() => {
                      if (renamePageValue.trim()) onRenamePage(pg.id, renamePageValue.trim());
                      setRenamingPageId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (renamePageValue.trim()) onRenamePage(pg.id, renamePageValue.trim());
                        setRenamingPageId(null);
                      }
                      if (e.key === 'Escape') setRenamingPageId(null);
                    }}
                    className="studio-input h-6 px-2 text-[11px] w-full"
                  />
                ) : (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => onSelectPage(pg.id)}
                    onDoubleClick={() => {
                      setRenamingPageId(pg.id);
                      setRenamePageValue(pg.name);
                    }}
                    title="Clique duplo para renomear"
                    className={`w-full px-2 py-1 rounded-md text-left text-[11px] truncate transition-colors ${
                      pg.id === activePageId
                        ? 'bg-[var(--bg-hover)] text-[var(--text)] font-medium'
                        : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)]'
                    }`}
                  >
                    {pg.name}
                  </button>
                )
              )}
            </div>
          </div>

          {/* Layers Header + Search */}
          <div className="px-2.5 pt-2.5 pb-1.5 space-y-2 shrink-0">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">Camadas</span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Trazer para frente"
                  title="Trazer para frente (Ctrl+])"
                  onClick={() => onLayerMove('up')}
                  className="w-5 h-5 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-sec)]"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  aria-label="Enviar para trás"
                  title="Enviar para trás (Ctrl+[)"
                  onClick={() => onLayerMove('down')}
                  className="w-5 h-5 rounded hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-sec)]"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </div>
            </div>

            <label className="relative block">
              <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Buscar camadas"
                placeholder="Buscar camadas..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="studio-input pl-7 h-7"
              />
            </label>
          </div>

          {/* Layers Tree */}
          <div className="flex-1 overflow-y-auto px-1.5 pb-2 space-y-0.5">
            {objects.length === 0 ? (
              <div className="py-10 px-4 text-center text-[11px] text-[var(--text-muted)]">
                Nenhuma camada nesta página. Use a barra inferior para desenhar.
              </div>
            ) : query.trim() ? (
              filteredList.length ? (
                filteredList.map((o) => renderLayerRow(o, 0, false))
              ) : (
                <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">
                  Nada encontrado.
                </div>
              )
            ) : (
              renderTree(undefined, 0)
            )}
          </div>
        </div>
      ) : tab === 'assets' ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-muted)]">Componentes salvos</span>
              <button
                type="button"
                onClick={onSaveSelectionAsComponent}
                className="text-[11px] font-medium hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                + Salvar seleção
              </button>
            </div>
            {savedComponents.length === 0 ? (
              <p className="text-[11px] text-[var(--text-muted)]">
                Selecione uma camada e clique em &ldquo;Salvar seleção&rdquo; para reutilizá-la.
              </p>
            ) : (
              <div className="space-y-1.5">
                {savedComponents.map((c) => (
                  <div
                    key={c.id}
                    className="p-2 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onInsertSavedComponent(c)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-[11px] font-semibold truncate">{c.name}</div>
                      <div className="text-[10px] text-[var(--text-muted)] truncate">{c.description}</div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Excluir componente ${c.name}`}
                      onClick={() => onDeleteSavedComponent(c.id)}
                      className="w-6 h-6 rounded hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Biblioteca UI3</span>
            <div className="space-y-1.5">
              {BUILTIN_ASSETS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onInsertAsset(a.id)}
                  className="w-full p-2.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-left transition-colors"
                >
                  <div className="text-[11px] font-semibold text-[var(--text)]">{a.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{a.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'icons' ? (
        <IconPickerPanel
          defaultColor={defaultAccent || '#0D99FF'}
          onInsertIcon={(payload) => onInsertIcon?.(payload)}
        />
      ) : tab === 'tools' && tools ? (
        <>{tools}</>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* Style Presets */}
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Estilos rápidos (1 clique)</span>
            <div className="grid grid-cols-2 gap-1.5">
              {STYLE_PRESETS.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onApplyStylePreset(sp.effects())}
                  className="p-2 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-left transition-colors space-y-1.5"
                >
                  <div
                    className="h-6 w-full rounded-md border border-white/15"
                    style={{ background: sp.preview }}
                  />
                  <div className="text-[10px] font-medium truncate">{sp.name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Harmonic Color Palettes */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Paletas harmônicas</span>
            <div className="space-y-2">
              {COLOR_PALETTES.map((pal) => (
                <div key={pal.name} className="space-y-1">
                  <div className="text-[10px] text-[var(--text-sec)]">{pal.name}</div>
                  <div className="grid grid-cols-5 gap-1">
                    {pal.colors.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        title={`Aplicar ${hex}`}
                        aria-label={`Aplicar cor ${hex}`}
                        onClick={() => onApplyColorSwatch(hex)}
                        className="h-6 rounded-md border border-black/15 hover:scale-105 transition-transform"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Gradient Presets */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Gradientes prontos</span>
            <div className="grid grid-cols-2 gap-1.5">
              {GRADIENT_PRESETS.map((gp) => (
                <button
                  key={gp.name}
                  type="button"
                  onClick={() => onApplyGradientPreset(gp.c1, gp.c2, gp.angle)}
                  className="p-1.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-left space-y-1"
                >
                  <div
                    className="h-5 w-full rounded"
                    style={{ background: `linear-gradient(${gp.angle}deg, ${gp.c1}, ${gp.c2})` }}
                  />
                  <div className="text-[10px] truncate">{gp.name}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Frame / Artboard Presets */}
          <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="text-[11px] font-semibold text-[var(--text-muted)] block">Pranchetas / Artboards</span>
            <div className="space-y-1">
              {FRAME_PRESETS.map((fp) => (
                <button
                  key={fp.label}
                  type="button"
                  onClick={() => onInsertFramePreset(fp)}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] flex items-center justify-between text-left"
                >
                  <span className="text-[11px] truncate">{fp.label}</span>
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)] shrink-0">
                    {fp.w}×{fp.h}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="px-3 py-1.5 border-t border-[var(--border)] text-[10px] text-[var(--text-muted)] flex justify-between shrink-0">
        <span className="font-mono-num">{objects.length} camada(s)</span>
        <span>Shift+Clique: multi</span>
      </div>
    </aside>
  );
};
