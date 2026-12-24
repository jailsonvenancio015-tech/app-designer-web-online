import type { HomeFilter, ProjectItem } from '../types/editor';

export const MAX_PINNED_PROJECTS = 6;

export type HomeSortBy = 'updated' | 'name' | 'layers';

export function getProjectLayersCount(project: ProjectItem): number {
  return project.pages.reduce((acc, pg) => acc + pg.objects.length, 0);
}

export function getPinnedProjects(projects: ProjectItem[]): ProjectItem[] {
  return projects
    .filter((p) => !p.trashed && p.pinned)
    .sort((a, b) => (a.pinnedAt ?? 0) - (b.pinnedAt ?? 0))
    .slice(0, MAX_PINNED_PROJECTS);
}

export function togglePinProject(
  projects: ProjectItem[],
  id: string
): { projects: ProjectItem[]; status: 'pinned' | 'unpinned' | 'limit' | 'missing' } {
  const target = projects.find((p) => p.id === id);
  if (!target || target.trashed) {
    return { projects, status: 'missing' };
  }
  if (target.pinned) {
    return {
      status: 'unpinned',
      projects: projects.map((p) =>
        p.id === id ? { ...p, pinned: false, pinnedAt: undefined } : p
      ),
    };
  }
  const currentPinnedCount = projects.filter((p) => !p.trashed && p.pinned).length;
  if (currentPinnedCount >= MAX_PINNED_PROJECTS) {
    return { projects, status: 'limit' };
  }
  return {
    status: 'pinned',
    projects: projects.map((p) =>
      p.id === id ? { ...p, pinned: true, pinnedAt: Date.now() } : p
    ),
  };
}

export function filterAndSortProjects(
  projects: ProjectItem[],
  filter: HomeFilter,
  query: string,
  sortBy: HomeSortBy = 'updated'
): ProjectItem[] {
  const q = query.trim().toLowerCase();
  const list = projects.filter((p) => {
    if (filter === 'trash') return p.trashed;
    if (p.trashed) return false;
    if (filter === 'favorites' && !p.favorite) return false;
    if (filter === 'drafts' && p.kind !== 'design') return false;
    if (q && !p.name.toLowerCase().includes(q)) return false;
    return true;
  });

  return [...list].sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name, 'pt-BR');
    }
    if (sortBy === 'layers') {
      return getProjectLayersCount(b) - getProjectLayersCount(a) || b.updatedAt - a.updatedAt;
    }
    return b.updatedAt - a.updatedAt;
  });
}
