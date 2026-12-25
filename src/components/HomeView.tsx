import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Copy,
  FilePlus2,
  FileText,
  FolderKanban,
  LayoutGrid,
  LayoutTemplate,
  List,
  Menu,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { HomeFilter, ProjectItem } from '../types/editor';
import { buildFillBackground, getBounds } from '../utils/geometry';
import {
  filterAndSortProjects,
  getPinnedProjects,
  getProjectLayersCount,
  MAX_PINNED_PROJECTS,
  type HomeSortBy,
} from '../utils/home';
import { DESIGN_TEMPLATES } from '../utils/store';

interface HomeViewProps {
  projects: ProjectItem[];
  activeProjectId: string | null;
  displayName: string;
  viewMode: 'grid' | 'list';
  sortBy: HomeSortBy;
  showTemplates: boolean;
  onChangeDisplayName: (name: string) => void;
  onChangeViewMode: (mode: 'grid' | 'list') => void;
  onChangeSortBy: (sort: HomeSortBy) => void;
  onChangeShowTemplates: (show: boolean) => void;
  onOpenProject: (id: string) => void;
  onNewDesign: (templateId?: string) => void;
  onNewFigJam: () => void;
  onImport: () => void;
  onToggleFavorite: (id: string) => void;
  onTogglePin: (id: string) => void;
  onDuplicate: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onOpenSettings: () => void;
  onBackToEditor: () => void;
}

const NAV_ITEMS: Array<{ id: HomeFilter; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'recent', label: 'Recentes', icon: Clock },
  { id: 'drafts', label: 'Rascunhos', icon: FileText },
  { id: 'projects', label: 'Projetos', icon: FolderKanban },
  { id: 'favorites', label: 'Favoritos', icon: Star },
  { id: 'templates', label: 'Modelos', icon: LayoutTemplate },
  { id: 'trash', label: 'Lixeira', icon: Trash2 },
];

function ProjectPreview({ project, compact = false }: { project: ProjectItem; compact?: boolean }) {
  const objects = project.pages[0]?.objects || [];
  const visible = objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice');

  if (!visible.length) {
    return (
      <div className="h-full w-full flex items-center justify-center text-[10px] text-[var(--text-muted)]">
        Vazio
      </div>
    );
  }

  const b = getBounds(visible);
  const pad = compact ? 18 : 28;
  const vbW = Math.max(180, b.w + pad * 2);
  const vbH = Math.max(110, b.h + pad * 2);
  const ox = b.x - pad;
  const oy = b.y - pad;

  return (
    <div className={`h-full w-full relative overflow-hidden flex items-center justify-center ${compact ? 'p-1.5' : 'p-2.5'}`}>
      <div
        className="w-full h-full relative rounded-lg"
        style={{
          background:
            project.kind === 'figjam'
              ? 'linear-gradient(135deg, #27213b 0%, #171625 100%)'
              : 'linear-gradient(135deg, #141720 0%, #1c2030 100%)',
        }}
      >
        <svg viewBox={`${ox} ${oy} ${vbW} ${vbH}`} className="w-full h-full">
          {visible.slice(0, 26).map((o) => {
            const fillColor = o.fill?.enabled ? o.fill.color || '#0D99FF' : 'none';
            const fillOp = o.fill?.enabled ? (o.fill.opacity ?? 100) / 100 : 0;
            const stroke = o.stroke?.enabled && o.stroke.width ? o.stroke.color : 'none';
            if (o.type === 'ellipse') {
              return (
                <ellipse
                  key={o.id}
                  cx={o.x + o.w / 2}
                  cy={o.y + o.h / 2}
                  rx={o.w / 2}
                  ry={o.h / 2}
                  fill={fillColor}
                  fillOpacity={fillOp}
                  stroke={stroke}
                  strokeWidth={o.stroke?.width || 1}
                />
              );
            }
            if (o.type === 'text') {
              return (
                <rect
                  key={o.id}
                  x={o.x}
                  y={o.y + o.h * 0.25}
                  width={Math.max(24, o.w * 0.72)}
                  height={Math.max(6, Math.min(18, o.h * 0.48))}
                  rx={3}
                  fill={fillColor}
                  fillOpacity={0.85}
                />
              );
            }
            if (o.type === 'star' || o.type === 'polygon') {
              return (
                <polygon
                  key={o.id}
                  points={`${o.x + o.w / 2},${o.y} ${o.x + o.w},${o.y + o.h} ${o.x},${o.y + o.h}`}
                  fill={fillColor}
                  fillOpacity={fillOp}
                />
              );
            }
            return (
              <rect
                key={o.id}
                x={o.x}
                y={o.y}
                width={o.w}
                height={o.h}
                rx={o.radius || 0}
                fill={fillColor}
                fillOpacity={o.effects?.some((f) => f.type === 'glass' && f.enabled) ? 0.22 : fillOp}
                stroke={o.effects?.some((f) => f.type === 'glass' && f.enabled) ? 'rgba(255,255,255,0.45)' : stroke}
                strokeWidth={o.stroke?.width || 1}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  activeProjectId,
  displayName,
  viewMode,
  sortBy,
  showTemplates,
  onChangeDisplayName,
  onChangeViewMode,
  onChangeSortBy,
  onChangeShowTemplates,
  onOpenProject,
  onNewDesign,
  onNewFigJam,
  onImport,
  onToggleFavorite,
  onTogglePin,
  onDuplicate,
  onTrash,
  onRestore,
  onDeleteForever,
  onRename,
  onOpenSettings,
  onBackToEditor,
}) => {
  const [filter, setFilter] = useState<HomeFilter>('recent');
  const [query, setQuery] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [editingBrand, setEditingBrand] = useState(false);
  const [brandDraft, setBrandDraft] = useState(displayName);
  const [configOpen, setConfigOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const configWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!configOpen) return;
    const onDown = (e: PointerEvent) => {
      if (configWrapRef.current && !configWrapRef.current.contains(e.target as Node)) {
        setConfigOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfigOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [configOpen]);

  const pinnedProjects = useMemo(() => getPinnedProjects(projects), [projects]);
  const filtered = useMemo(
    () => filterAndSortProjects(projects, filter, query, sortBy),
    [projects, filter, query, sortBy]
  );

  const titleMap: Record<HomeFilter, string> = {
    recent: 'Recentes',
    drafts: 'Rascunhos',
    projects: 'Projetos',
    favorites: 'Favoritos',
    templates: 'Modelos',
    trash: 'Lixeira',
  };

  const startRename = (p: ProjectItem) => {
    setRenamingId(p.id);
    setRenameText(p.name);
  };

  const commitRename = () => {
    if (renamingId && renameText.trim()) {
      onRename(renamingId, renameText.trim());
    }
    setRenamingId(null);
  };

  const commitBrand = () => {
    const clean = brandDraft.trim();
    if (clean) onChangeDisplayName(clean);
    else setBrandDraft(displayName);
    setEditingBrand(false);
  };

  const formatDate = (ts: number) =>
    new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

  const activeCount = projects.filter((p) => !p.trashed).length;
  const trashCount = projects.filter((p) => p.trashed).length;
  const initials = (displayName || 'FS')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'FS';

  const showPinnedSection =
    filter !== 'trash' && filter !== 'templates' && !query.trim() && pinnedProjects.length > 0;

  return (
    <div data-ui-shell="1" className="h-[100dvh] w-screen flex bg-[var(--bg-app)] text-[var(--text)] overflow-hidden relative">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Minimal Floating Sidebar (drawer on mobile) */}
      <aside
        className={`fixed inset-y-3 left-3 z-40 w-[236px] rounded-[18px] border border-[var(--border)] flex flex-col shrink-0 transition-transform duration-200 ease-out md:static md:inset-auto md:m-3 md:mr-0 md:w-56 md:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-[calc(100%+24px)]'
        }`}
        style={{ background: 'var(--float)', boxShadow: 'var(--sh-panel)', backdropFilter: 'blur(20px)' }}
      >
        <div className="px-4 py-4 flex items-center gap-2.5 group">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-[11px] shrink-0"
            style={{
              background: buildFillBackground({
                enabled: true,
                color: '#0D99FF',
                color2: '#7C3AED',
                opacity: 100,
                type: 'linear',
                angle: 135,
              }),
            }}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            {editingBrand ? (
              <input
                autoFocus
                aria-label="Nome do espaço"
                value={brandDraft}
                onChange={(e) => setBrandDraft(e.target.value)}
                onBlur={commitBrand}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitBrand();
                  if (e.key === 'Escape') {
                    setBrandDraft(displayName);
                    setEditingBrand(false);
                  }
                }}
                className="studio-input h-6 text-[12px] font-semibold px-1.5 w-full"
              />
            ) : (
              <button
                type="button"
                title="Renomear espaço de trabalho"
                onClick={() => {
                  setBrandDraft(displayName);
                  setEditingBrand(true);
                }}
                className="flex items-center gap-1 max-w-full text-left group/name"
              >
                <span className="font-semibold text-[13px] truncate">{displayName}</span>
                <Pencil className="w-2.5 h-2.5 text-[var(--text-muted)] opacity-0 group-hover/name:opacity-100 shrink-0 transition-opacity" />
              </button>
            )}
            <div className="text-[10.5px] text-[var(--text-muted)] truncate">
              {activeCount} {activeCount === 1 ? 'arquivo' : 'arquivos'} · {pinnedProjects.length}/{MAX_PINNED_PROJECTS} fixados
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setMobileNavOpen(false)}
            className="md:hidden w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-sec)] hover:bg-[var(--bg-hover)] shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="px-3 pb-2">
          <label className="relative block">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Buscar arquivos"
              placeholder="Buscar..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="studio-input pl-8 h-8 text-[12px]"
            />
          </label>
        </div>

        <nav className="flex-1 px-2.5 py-1 space-y-0.5 overflow-y-auto" aria-label="Navegação principal">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = filter === id;
            const count =
              id === 'trash' ? trashCount : id === 'favorites' ? projects.filter((p) => !p.trashed && p.favorite).length : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setFilter(id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold'
                    : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                  <span>{label}</span>
                </span>
                {count > 0 && (
                  <span className="text-[10.5px] font-mono-num text-[var(--text-muted)]">{count}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] space-y-1.5">
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full h-8 px-2.5 rounded-lg text-[12px] text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)] flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 shrink-0" />
            <span>Configurações</span>
          </button>
          {activeProjectId && (
            <button
              type="button"
              onClick={onBackToEditor}
              className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-between transition-colors whitespace-nowrap"
            >
              <span>Voltar ao editor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-[var(--bg-app)] min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-7 space-y-6 sm:space-y-7">
          {/* Minimal Floating Header */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                aria-label="Abrir menu"
                onClick={() => setMobileNavOpen(true)}
                className="md:hidden w-9 h-9 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--text)] shrink-0"
                style={{ background: 'var(--float)', boxShadow: 'var(--sh)' }}
              >
                <Menu className="w-4 h-4" />
              </button>
              <h1 className="text-[19px] sm:text-[21px] font-semibold tracking-tight truncate">{titleMap[filter]}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onImport}
                className="h-8 px-3 rounded-[var(--ui-radius-pill)] border border-[var(--border)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                style={{ background: 'var(--float)', boxShadow: 'var(--sh)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Importar</span>
              </button>
              <button
                type="button"
                onClick={onNewFigJam}
                className="h-8 px-3 rounded-[var(--ui-radius-pill)] border border-[var(--border)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                style={{ background: 'var(--float)', boxShadow: 'var(--sh)' }}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Novo quadro</span>
              </button>
              <button
                type="button"
                onClick={() => onNewDesign()}
                className="h-8 px-3.5 rounded-[var(--ui-radius-pill)] text-white text-[12px] font-semibold flex items-center gap-1.5 transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)', boxShadow: '0 4px 14px rgba(13,153,255,0.28)' }}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Novo design</span>
              </button>
            </div>
          </header>

          {/* Pinned Quick-Access Strip (up to 6 projects) */}
          {showPinnedSection && (
            <section className="space-y-2.5" aria-label="Projetos fixados">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <Pin className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <h2 className="text-[12px] font-semibold text-[var(--text)]">Acesso rápido</h2>
                </div>
                <span className="text-[10.5px] font-mono-num text-[var(--text-muted)]">
                  {pinnedProjects.length}/{MAX_PINNED_PROJECTS} fixados
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {pinnedProjects.map((p) => (
                  <div
                    key={p.id}
                    className="group bg-[var(--bg-panel)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl overflow-hidden transition-colors flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenProject(p.id)}
                      aria-label={`Abrir fixado ${p.name}`}
                      className="h-20 w-full bg-[var(--bg-panel-alt)] border-b border-[var(--border-subtle)] block"
                    >
                      <ProjectPreview project={p} compact />
                    </button>
                    <div className="px-2 py-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenProject(p.id)}
                        onDoubleClick={() => startRename(p)}
                        className="text-[11px] font-medium truncate text-left flex-1 hover:underline"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        aria-label={`Desafixar ${p.name}`}
                        title="Desafixar"
                        onClick={() => onTogglePin(p.id)}
                        className="w-5 h-5 rounded flex items-center justify-center text-[var(--accent)] hover:bg-[var(--bg-input)] shrink-0"
                      >
                        <PinOff className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Templates Strip (minimal & toggleable) */}
          {(filter === 'templates' || (filter === 'recent' && showTemplates)) && (
            <section className="space-y-2.5" aria-label="Modelos rápidos">
              <div className="flex items-center justify-between">
                <h2 className="text-[12px] font-semibold text-[var(--text-sec)]">Começar de um modelo</h2>
                {filter === 'recent' && (
                  <button
                    type="button"
                    onClick={() => setFilter('templates')}
                    className="text-[11px] hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Ver todos
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {DESIGN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onNewDesign(tpl.id)}
                    className="text-left bg-[var(--bg-panel)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl px-3.5 py-3 transition-colors space-y-1"
                  >
                    <div className="text-[10px] text-[var(--text-muted)]">{tpl.category}</div>
                    <div className="font-semibold text-[12.5px] text-[var(--text)] truncate">{tpl.name}</div>
                    <div className="text-[11px] text-[var(--text-sec)] line-clamp-2 leading-snug">{tpl.description}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Projects Section */}
          {filter !== 'templates' && (
            <section className="space-y-3" aria-label="Lista de projetos">
              {/* Minimal Organize Toolbar */}
              <div ref={configWrapRef} className="flex items-center justify-between gap-3 relative">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-[12px] font-semibold text-[var(--text-sec)]">
                    {filter === 'trash' ? 'Excluídos' : 'Seus arquivos'}
                  </h2>
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                    {filtered.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    aria-label="Ordenar projetos"
                    value={sortBy}
                    onChange={(e) => onChangeSortBy(e.target.value as HomeSortBy)}
                    className="studio-input h-7 text-[11px] px-2 w-28"
                  >
                    <option value="updated">Recentes</option>
                    <option value="name">Nome (A–Z)</option>
                    <option value="layers">Camadas</option>
                  </select>

                  <div className="flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-panel)] p-0.5">
                    <button
                      type="button"
                      aria-label="Visualização em grade"
                      onClick={() => onChangeViewMode('grid')}
                      className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                        viewMode === 'grid' ? 'bg-[var(--bg-hover)] text-[var(--text)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Visualização em lista"
                      onClick={() => onChangeViewMode('list')}
                      className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                        viewMode === 'list' ? 'bg-[var(--bg-hover)] text-[var(--text)]' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label="Configurar tela inicial"
                    onClick={() => setConfigOpen((v) => !v)}
                    className={`h-7 px-2 rounded-md border text-[11px] font-medium flex items-center gap-1 transition-colors ${
                      configOpen
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text)]'
                        : 'border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-sec)] hover:text-[var(--text)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                    <span className="hidden sm:inline">Organizar</span>
                  </button>
                </div>

                {configOpen && (
                  <div className="studio-popover absolute right-0 top-9 w-64 p-3 z-40 space-y-2.5">
                    <div className="text-[11px] font-semibold text-[var(--text)]">Personalizar tela inicial</div>
                    <label className="flex items-center justify-between text-[11px] text-[var(--text-sec)] cursor-pointer">
                      <span>Mostrar modelos em Recentes</span>
                      <input
                        type="checkbox"
                        checked={showTemplates}
                        onChange={(e) => onChangeShowTemplates(e.target.checked)}
                        className="accent-[var(--accent)] w-3.5 h-3.5"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-[10.5px] text-[var(--text-muted)]">Nome do espaço</span>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => onChangeDisplayName(e.target.value)}
                        className="studio-input h-7 text-[11px]"
                      />
                    </label>
                    <div className="pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
                      <span>Fixados: {pinnedProjects.length}/{MAX_PINNED_PROJECTS}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfigOpen(false);
                          onOpenSettings();
                        }}
                        className="font-medium hover:underline"
                        style={{ color: 'var(--accent)' }}
                      >
                        Mais opções
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {filtered.length === 0 ? (
                <div className="py-14 px-6 text-center bg-[var(--bg-panel)] border border-[var(--border)] rounded-xl space-y-2.5">
                  <p className="text-[13px] font-medium text-[var(--text)]">
                    {filter === 'trash'
                      ? 'Lixeira vazia'
                      : query
                        ? `Nenhum resultado para "${query}"`
                        : 'Nenhum arquivo nesta seção'}
                  </p>
                  {filter !== 'trash' && (
                    <button
                      type="button"
                      onClick={() => onNewDesign()}
                      className="h-8 px-4 rounded-lg text-white text-[12px] font-semibold"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Criar design
                    </button>
                  )}
                </div>
              ) : viewMode === 'list' ? (
                <div className="bg-[var(--bg-panel)] border border-[var(--border)] rounded-xl divide-y divide-[var(--border-subtle)] overflow-hidden">
                  {filtered.map((p) => {
                    const layersCount = getProjectLayersCount(p);
                    return (
                      <div
                        key={p.id}
                        className="group px-3 py-2 flex items-center gap-3 hover:bg-[var(--bg-input)]/60 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                          aria-label={`Abrir ${p.name}`}
                          className="w-14 h-9 rounded-md overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] shrink-0"
                        >
                          <ProjectPreview project={p} compact />
                        </button>

                        <div className="min-w-0 flex-1">
                          {renamingId === p.id ? (
                            <input
                              autoFocus
                              aria-label="Novo nome do projeto"
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              onBlur={commitRename}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitRename();
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              className="studio-input h-6 text-[12px] max-w-xs"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                              onDoubleClick={() => startRename(p)}
                              className="font-medium text-[12.5px] text-[var(--text)] truncate block max-w-full text-left hover:underline"
                            >
                              {p.name}
                            </button>
                          )}
                        </div>

                        <span className="hidden md:inline text-[11px] text-[var(--text-muted)] w-16 shrink-0">
                          {p.kind === 'figjam' ? 'Quadro' : 'Design'}
                        </span>
                        <span className="hidden sm:inline text-[11px] font-mono-num text-[var(--text-muted)] w-20 shrink-0 text-right">
                          {layersCount} cam.
                        </span>
                        <span className="hidden lg:inline text-[11px] font-mono-num text-[var(--text-muted)] w-16 shrink-0 text-right">
                          {formatDate(p.updatedAt)}
                        </span>

                        <div className="flex items-center gap-0.5 shrink-0">
                          {!p.trashed ? (
                            <>
                              <button
                                type="button"
                                aria-label={p.pinned ? `Desafixar ${p.name}` : `Fixar ${p.name}`}
                                title={p.pinned ? 'Desafixar' : `Fixar no acesso rápido (máx. ${MAX_PINNED_PROJECTS})`}
                                onClick={() => onTogglePin(p.id)}
                                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                  p.pinned ? 'text-[var(--accent)] bg-[var(--accent-soft)]' : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Renomear ${p.name}`}
                                title="Renomear"
                                onClick={() => startRename(p)}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={p.favorite ? `Remover ${p.name} dos favoritos` : `Favoritar ${p.name}`}
                                onClick={() => onToggleFavorite(p.id)}
                                className={`w-7 h-7 rounded-md flex items-center justify-center ${
                                  p.favorite ? 'text-amber-400' : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]'
                                }`}
                              >
                                <Star className={`w-3.5 h-3.5 ${p.favorite ? 'fill-amber-400' : ''}`} />
                              </button>
                              <button
                                type="button"
                                aria-label={`Duplicar ${p.name}`}
                                onClick={() => onDuplicate(p.id)}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Mover ${p.name} para a lixeira`}
                                onClick={() => onTrash(p.id)}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-hover)]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                aria-label={`Restaurar ${p.name}`}
                                onClick={() => onRestore(p.id)}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)]"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Excluir ${p.name} permanentemente`}
                                onClick={() => onDeleteForever(p.id)}
                                className="w-7 h-7 rounded-md flex items-center justify-center text-red-400 hover:bg-red-500/15"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filtered.map((p) => {
                    const layersCount = getProjectLayersCount(p);
                    return (
                      <article
                        key={p.id}
                        className="group bg-[var(--bg-panel)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl overflow-hidden transition-colors flex flex-col"
                      >
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                            aria-label={`Abrir ${p.name}`}
                            className="h-40 w-full bg-[var(--bg-panel-alt)] border-b border-[var(--border-subtle)] text-left block"
                          >
                            <ProjectPreview project={p} />
                          </button>

                          {!p.trashed && (
                            <button
                              type="button"
                              aria-label={p.pinned ? `Desafixar ${p.name}` : `Fixar ${p.name}`}
                              title={p.pinned ? 'Desafixar' : `Fixar (máx. ${MAX_PINNED_PROJECTS})`}
                              onClick={() => onTogglePin(p.id)}
                              className={`absolute top-2.5 right-2.5 w-7 h-7 rounded-lg backdrop-blur-md flex items-center justify-center border transition-all ${
                                p.pinned
                                  ? 'bg-[var(--accent)] text-white border-transparent opacity-100'
                                  : 'bg-black/45 text-white/85 border-white/15 opacity-0 group-hover:opacity-100 hover:bg-black/65'
                              }`}
                            >
                              <Pin className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="px-3.5 py-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {renamingId === p.id ? (
                                <input
                                  autoFocus
                                  aria-label="Novo nome do projeto"
                                  value={renameText}
                                  onChange={(e) => setRenameText(e.target.value)}
                                  onBlur={commitRename}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitRename();
                                    if (e.key === 'Escape') setRenamingId(null);
                                  }}
                                  className="studio-input h-6 text-[12px]"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                                  onDoubleClick={() => startRename(p)}
                                  className="font-semibold text-[13px] text-[var(--text)] truncate block max-w-full text-left hover:underline"
                                >
                                  {p.name}
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {!p.trashed ? (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`Renomear ${p.name}`}
                                    title="Renomear"
                                    onClick={() => startRename(p)}
                                    className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={p.favorite ? `Remover ${p.name} dos favoritos` : `Favoritar ${p.name}`}
                                    onClick={() => onToggleFavorite(p.id)}
                                    className={`w-6 h-6 rounded flex items-center justify-center transition-colors ${
                                      p.favorite
                                        ? 'text-amber-400'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]'
                                    }`}
                                  >
                                    <Star className={`w-3 h-3 ${p.favorite ? 'fill-amber-400' : ''}`} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Duplicar ${p.name}`}
                                    onClick={() => onDuplicate(p.id)}
                                    className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Mover ${p.name} para a lixeira`}
                                    onClick={() => onTrash(p.id)}
                                    className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-input)] transition-colors"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    aria-label={`Restaurar ${p.name}`}
                                    onClick={() => onRestore(p.id)}
                                    className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Excluir ${p.name} permanentemente`}
                                    onClick={() => onDeleteForever(p.id)}
                                    className="w-6 h-6 rounded flex items-center justify-center text-red-400 hover:bg-red-500/15"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
                            <span>{p.kind === 'figjam' ? 'Quadro' : 'Design'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{layersCount} cam.</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num truncate">{formatDate(p.updatedAt)}</span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
};
