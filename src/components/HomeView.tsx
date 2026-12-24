import React, { useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  FilePlus2,
  FolderKanban,
  FileText,
  LayoutTemplate,
  RotateCcw,
  Search,
  Settings,
  Star,
  Trash2,
  Upload,
  ArrowRight,
} from 'lucide-react';
import type { HomeFilter, ProjectItem } from '../types/editor';
import { buildFillBackground, getBounds } from '../utils/geometry';
import { DESIGN_TEMPLATES } from '../utils/store';

interface HomeViewProps {
  projects: ProjectItem[];
  activeProjectId: string | null;
  onOpenProject: (id: string) => void;
  onNewDesign: (templateId?: string) => void;
  onNewFigJam: () => void;
  onImport: () => void;
  onToggleFavorite: (id: string) => void;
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

function ProjectPreview({ project }: { project: ProjectItem }) {
  const objects = project.pages[0]?.objects || [];
  const visible = objects.filter((o) => o.visible && !o.isMask && o.type !== 'slice');

  if (!visible.length) {
    return (
      <div className="h-full w-full flex items-center justify-center text-[11px] text-[var(--text-muted)]">
        Canvas vazio
      </div>
    );
  }

  const b = getBounds(visible);
  const pad = 28;
  const vbW = Math.max(200, b.w + pad * 2);
  const vbH = Math.max(120, b.h + pad * 2);
  const ox = b.x - pad;
  const oy = b.y - pad;

  return (
    <div className="h-full w-full relative overflow-hidden flex items-center justify-center p-2">
      <div
        className="w-full h-full relative"
        style={{
          background:
            project.kind === 'figjam'
              ? 'linear-gradient(135deg, #2b2440 0%, #1b1929 100%)'
              : 'linear-gradient(135deg, #161822 0%, #1f2233 100%)',
          borderRadius: '8px',
        }}
      >
        <svg viewBox={`${ox} ${oy} ${vbW} ${vbH}`} className="w-full h-full">
          {visible.slice(0, 28).map((o) => {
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
                fillOpacity={o.effects?.some((f) => f.type === 'glass' && f.enabled) ? 0.2 : fillOp}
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
  onOpenProject,
  onNewDesign,
  onNewFigJam,
  onImport,
  onToggleFavorite,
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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects
      .filter((p) => {
        if (filter === 'trash') return p.trashed;
        if (p.trashed) return false;
        if (filter === 'favorites' && !p.favorite) return false;
        if (filter === 'drafts' && p.kind !== 'design') return false;
        if (q && !p.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [projects, filter, query]);

  const titleMap: Record<HomeFilter, string> = {
    recent: 'Arquivos recentes',
    drafts: 'Rascunhos',
    projects: 'Projetos',
    favorites: 'Favoritos',
    templates: 'Modelos prontos',
    trash: 'Lixeira',
  };

  const commitRename = () => {
    if (renamingId && renameText.trim()) {
      onRename(renamingId, renameText.trim());
    }
    setRenamingId(null);
  };

  const activeCount = projects.filter((p) => !p.trashed).length;
  const trashCount = projects.filter((p) => p.trashed).length;

  return (
    <div className="h-screen w-screen flex bg-[var(--bg-app)] text-[var(--text)] overflow-hidden">
      {/* Sidebar */}
      <aside className="w-60 bg-[var(--bg-panel)] border-r border-[var(--border)] flex flex-col shrink-0">
        <div className="p-4 border-b border-[var(--border-subtle)] flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-white text-xs shrink-0"
            style={{ background: buildFillBackground({ enabled: true, color: '#0D99FF', color2: '#7C3AED', opacity: 100, type: 'linear', angle: 135 }) }}
          >
            FS
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-[13px] truncate">Forma Studio</div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {activeCount === 1 ? '1 arquivo local' : `${activeCount} arquivos locais`}
            </div>
          </div>
        </div>

        <div className="p-3">
          <label className="relative block">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Buscar arquivos"
              placeholder="Buscar arquivos..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="studio-input pl-8 h-8"
            />
          </label>
        </div>

        <nav className="flex-1 px-2.5 space-y-0.5 overflow-y-auto" aria-label="Navegação principal">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = filter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[12px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-hover)] text-[var(--text)] font-semibold'
                    : 'text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </span>
                {id === 'trash' && trashCount > 0 && (
                  <span className="text-[11px] font-mono-num text-[var(--text-muted)]">{trashCount}</span>
                )}
              </button>
            );
          })}

          <div className="my-3 border-t border-[var(--border-subtle)]" />

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[12px] text-[var(--text-sec)] hover:bg-[var(--bg-input)] hover:text-[var(--text)] transition-colors whitespace-nowrap"
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>Configurações</span>
          </button>
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
          {activeProjectId && (
            <button
              type="button"
              onClick={onBackToEditor}
              className="w-full h-9 rounded-lg bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Voltar ao editor</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-[var(--bg-app)]">
        <div className="max-w-6xl mx-auto px-8 py-8 space-y-8">
          {/* Header Row */}
          <header className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-6">
            <div className="min-w-0">
              <h1 className="text-[22px] font-semibold tracking-tight truncate">{titleMap[filter]}</h1>
              <p className="text-[12px] text-[var(--text-muted)] mt-1">
                Salvos no navegador · Baixe uma cópia offline em Configurações
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onImport}
                className="h-9 px-3.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar</span>
              </button>
              <button
                type="button"
                onClick={onNewFigJam}
                className="h-9 px-3.5 rounded-lg bg-[var(--bg-panel)] border border-[var(--border)] hover:bg-[var(--bg-hover)] text-[var(--text)] text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Novo quadro</span>
              </button>
              <button
                type="button"
                onClick={() => onNewDesign()}
                className="h-9 px-4 rounded-lg text-white text-[12px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Novo design</span>
              </button>
            </div>
          </header>

          {/* Templates Strip (shown on Recent & Templates) */}
          {(filter === 'recent' || filter === 'templates') && (
            <section className="space-y-3" aria-label="Modelos para começar rápido">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[var(--text-sec)]">Começar de um modelo</h2>
                {filter === 'recent' && (
                  <button
                    type="button"
                    onClick={() => setFilter('templates')}
                    className="text-[12px] hover:underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    Ver todos
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {DESIGN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => onNewDesign(tpl.id)}
                    className="group text-left bg-[var(--bg-panel)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl p-4 transition-colors flex flex-col gap-2"
                  >
                    <div className="text-[11px] text-[var(--text-muted)]">{tpl.category}</div>
                    <div className="font-semibold text-[13px] text-[var(--text)]">{tpl.name}</div>
                    <div className="text-[11px] text-[var(--text-sec)] leading-relaxed">{tpl.description}</div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Projects Grid */}
          {filter !== 'templates' && (
            <section className="space-y-3" aria-label="Lista de projetos">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[var(--text-sec)]">
                  {filter === 'trash' ? 'Arquivos excluídos' : 'Seus arquivos'}
                </h2>
                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                  {filtered.length} {filtered.length === 1 ? 'item' : 'itens'}
                </span>
              </div>

              {filtered.length === 0 ? (
                <div className="py-16 px-6 text-center bg-[var(--bg-panel)] border border-[var(--border)] rounded-xl space-y-3">
                  <p className="text-[14px] font-medium text-[var(--text)]">
                    {filter === 'trash'
                      ? 'A lixeira está vazia'
                      : query
                        ? `Nenhum arquivo corresponde a "${query}"`
                        : 'Nenhum arquivo nesta seção ainda'}
                  </p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    Crie um novo arquivo de design ou importe um projeto em JSON ou SVG.
                  </p>
                  {filter !== 'trash' && (
                    <button
                      type="button"
                      onClick={() => onNewDesign()}
                      className="mt-2 h-9 px-4 rounded-lg text-white text-[12px] font-semibold"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      Criar primeiro design
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filtered.map((p) => {
                    const updated = new Date(p.updatedAt).toLocaleString('pt-BR', {
                      day: '2-digit',
                      month: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const layersCount = p.pages.reduce((acc, pg) => acc + pg.objects.length, 0);
                    return (
                      <article
                        key={p.id}
                        className="group bg-[var(--bg-panel)] border border-[var(--border)] hover:border-[var(--accent)] rounded-xl overflow-hidden transition-colors flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                          aria-label={`Abrir ${p.name}`}
                          className="h-44 w-full bg-[var(--bg-panel-alt)] border-b border-[var(--border-subtle)] text-left block"
                        >
                          <ProjectPreview project={p} />
                        </button>

                        <div className="p-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              {renamingId === p.id ? (
                                <input
                                  autoFocus
                                  value={renameText}
                                  onChange={(e) => setRenameText(e.target.value)}
                                  onBlur={commitRename}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitRename();
                                    if (e.key === 'Escape') setRenamingId(null);
                                  }}
                                  className="studio-input h-7 text-[12px]"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => (p.trashed ? onRestore(p.id) : onOpenProject(p.id))}
                                  onDoubleClick={() => {
                                    setRenamingId(p.id);
                                    setRenameText(p.name);
                                  }}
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
                                    aria-label={p.favorite ? `Remover ${p.name} dos favoritos` : `Favoritar ${p.name}`}
                                    onClick={() => onToggleFavorite(p.id)}
                                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                      p.favorite
                                        ? 'text-amber-400 bg-[var(--bg-input)]'
                                        : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]'
                                    }`}
                                  >
                                    <Star className={`w-3.5 h-3.5 ${p.favorite ? 'fill-amber-400' : ''}`} />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Duplicar ${p.name}`}
                                    onClick={() => onDuplicate(p.id)}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-input)] transition-colors"
                                  >
                                    <Copy className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Mover ${p.name} para a lixeira`}
                                    onClick={() => onTrash(p.id)}
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-muted)] hover:text-red-400 hover:bg-[var(--bg-input)] transition-colors"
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
                                    className="w-7 h-7 rounded-md flex items-center justify-center text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-input)]"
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

                          <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                            <span>{p.kind === 'figjam' ? 'Quadro' : 'Design'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {layersCount} {layersCount === 1 ? 'camada' : 'camadas'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num truncate">{updated}</span>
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
