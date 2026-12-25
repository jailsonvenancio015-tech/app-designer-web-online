import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Home,
  Keyboard,
  Play,
  Redo2,
  Settings,
  Undo2,
} from 'lucide-react';
import type {
  CanvasObject,
  LeftTab,
  PlatformPrefs,
  ProjectItem,
  RightTab,
  SavedComponent,
  ToolType,
  VectorNode,
  WorkspaceState,
} from './types/editor';
import {
  applyAlignment,
  applyAutoLayoutToChildren,
  applyDistribution,
  buildObjectClip,
  clamp,
  getBounds,
  SHAPE_PRESETS,
  shapeToSvgPathD,
  uid,
} from './utils/geometry';
import { UI_KIT_PRESETS } from './utils/uiKit';
import {
  BUILTIN_ASSETS,
  createDefaultEffect,
  createNewProject,
  loadPrefs,
  loadWorkspace,
  makeBaseObject,
  savePrefs,
  saveWorkspace,
} from './utils/store';
import {
  downloadFullSourceZip,
  downloadOfflineApp,
  exportAllSlicesZip,
  exportObjectsToPNG,
  exportObjectsToSVG,
  exportProjectJSON,
  exportWorkspaceBackup,
  generateObjectCSS,
  getBundledSourceCount,
} from './utils/export';
import { HomeView } from './components/HomeView';
import { SettingsModal } from './components/SettingsModal';
import { ToolbarDock } from './components/ToolbarDock';
import { LeftPanel } from './components/LeftPanel';
import { RightInspector } from './components/RightInspector';
import { CanvasStage, VectorEditState } from './components/CanvasStage';
import { CommandItem, CommandPalette } from './components/CommandPalette';
import { PresentModal } from './components/PresentModal';
import { CropModal } from './components/CropModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { EditorMenuBar, type MenuGroup } from './components/EditorMenuBar';
import { DesignGeneratorsModal, type GeneratorTab } from './components/DesignGeneratorsModal';
import { SidePanel } from './components/SidePanel';
import { SelectionTools } from './components/Tools';
import { MAX_PINNED_PROJECTS, togglePinProject } from './utils/home';
import { matchHex } from './utils/generators';
import { recolorSvgDataUrl } from './utils/iconCatalog';

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspace());
  const [prefs, setPrefs] = useState<PlatformPrefs>(() => loadPrefs());
  const [view, setView] = useState<'home' | 'editor'>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'editor';
    return loadPrefs().startView;
  });

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [presentOpen, setPresentOpen] = useState(false);
  const [cropTargetId, setCropTargetId] = useState<string | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const sourceFileCount = useMemo(() => getBundledSourceCount(), []);
  const [leftTab, setLeftTab] = useState<LeftTab>('file');
  const [rightTab, setRightTab] = useState<RightTab>('design');
  const [generatorsOpen, setGeneratorsOpen] = useState(false);
  const [generatorsTab, setGeneratorsTab] = useState<GeneratorTab>('wave');

  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [vectorEdit, setVectorEdit] = useState<VectorEditState | null>(null);

  const [zoom, setZoom] = useState(() => {
    if (typeof window === 'undefined') return 0.9;
    if (window.innerWidth <= 900) return Math.max(0.36, Math.min(0.85, Number(((window.innerWidth - 32) / 840).toFixed(2))));
    const availW = Math.max(420, window.innerWidth - 576);
    const availH = Math.max(300, window.innerHeight - 140);
    return Math.max(0.55, Math.min(1, Number(Math.min(availW / 860, availH / 530).toFixed(2))));
  });
  const [panX, setPanX] = useState(() => {
    if (typeof window === 'undefined') return 260;
    if (window.innerWidth <= 900) {
      const z = Math.max(0.36, Math.min(0.85, Number(((window.innerWidth - 32) / 840).toFixed(2))));
      return Math.round((window.innerWidth - 840 * z) / 2 - 60 * z);
    }
    const availW = Math.max(420, window.innerWidth - 576);
    const availH = Math.max(300, window.innerHeight - 140);
    const z = Math.max(0.55, Math.min(1, Number(Math.min(availW / 860, availH / 530).toFixed(2))));
    return Math.round(272 + (availW - 840 * z) / 2 - 60 * z);
  });
  const [panY, setPanY] = useState(() => {
    if (typeof window === 'undefined') return 72;
    if (window.innerWidth <= 900) {
      const z = Math.max(0.36, Math.min(0.85, Number(((window.innerWidth - 32) / 840).toFixed(2))));
      return Math.round(Math.max(96, (window.innerHeight - 510 * z) / 2) - 40 * z);
    }
    const availW = Math.max(420, window.innerWidth - 576);
    const availH = Math.max(300, window.innerHeight - 140);
    const z = Math.max(0.55, Math.min(1, Number(Math.min(availW / 860, availH / 530).toFixed(2))));
    return Math.round(48 + Math.max(0, (availH - 510 * z) / 2) - 40 * z);
  });

  const [clipboard, setClipboard] = useState<CanvasObject[] | null>(null);
  const [copiedStyle, setCopiedStyle] = useState<Partial<CanvasObject> | null>(null);
  const [formatPainterArmed, setFormatPainterArmed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);

  const historyRef = useRef<string[]>([]);
  const historyIdxRef = useRef(-1);
  const importInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1900);
  }, []);

  // Apply semantic theme classes & CSS variables cleanly
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove(
      'dark',
      'theme-graphite',
      'theme-oled',
      'theme-midnight',
      'theme-slate',
      'theme-nord',
      'theme-espresso',
      'reduced-motion'
    );
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    if (prefs.theme === 'dark' || (prefs.theme === 'system' && prefersDark)) {
      root.classList.add('dark');
    } else if (
      prefs.theme === 'graphite' ||
      prefs.theme === 'oled' ||
      prefs.theme === 'midnight' ||
      prefs.theme === 'slate' ||
      prefs.theme === 'nord' ||
      prefs.theme === 'espresso'
    ) {
      root.classList.add('dark', `theme-${prefs.theme}`);
    }
    if (prefs.reducedMotion) root.classList.add('reduced-motion');
    root.setAttribute('data-ui-corners', prefs.uiBorderStyle || 'rounded');
    root.setAttribute('data-ui-layout', prefs.uiLayoutStyle || 'floating');
    root.style.setProperty('--accent', prefs.accent || '#0D99FF');
    if (prefs.canvasBg) {
      root.style.setProperty('--canvas-bg', prefs.canvasBg);
    } else {
      root.style.removeProperty('--canvas-bg');
    }
    document.body.style.fontSize = `${Math.round((12 * prefs.uiScale) / 100)}px`;
    savePrefs(prefs);
  }, [prefs]);

  // Persist workspace debounced
  useEffect(() => {
    if (!prefs.autoSave) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveWorkspace(workspace);
    }, 180);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [workspace, prefs.autoSave]);

  const activeProject: ProjectItem | undefined = useMemo(
    () =>
      workspace.projects.find((p) => p.id === workspace.activeProjectId && !p.trashed) ||
      workspace.projects.find((p) => !p.trashed) ||
      workspace.projects[0],
    [workspace]
  );

  const activePage = useMemo(
    () =>
      activeProject?.pages.find((pg) => pg.id === activeProject.activePageId) ||
      activeProject?.pages[0],
    [activeProject]
  );

  const objects = activePage?.objects || [];
  const guides = activePage?.guides || [];
  const selectedObjects = useMemo(
    () => objects.filter((o) => selectedIds.includes(o.id)),
    [objects, selectedIds]
  );

  // Initialize history snapshot when project/page changes
  useEffect(() => {
    const snap = JSON.stringify(objects);
    historyRef.current = [snap];
    historyIdxRef.current = 0;
  }, [activeProject?.id, activePage?.id]);

  const commitHistory = useCallback(() => {
    const snap = JSON.stringify(objects);
    if (historyRef.current[historyIdxRef.current] === snap) return;
    const next = historyRef.current.slice(0, historyIdxRef.current + 1);
    next.push(snap);
    if (next.length > 50) next.shift();
    historyRef.current = next;
    historyIdxRef.current = next.length - 1;
  }, [objects]);

  const setPageObjects = useCallback(
    (updater: (prev: CanvasObject[]) => CanvasObject[], pushHist = true) => {
      if (!activeProject || !activePage) return;
      setWorkspace((ws) => {
        const nextWs = deepClone(ws);
        const proj = nextWs.projects.find((p) => p.id === activeProject.id);
        const pg = proj?.pages.find((p) => p.id === activePage.id);
        if (!proj || !pg) return ws;
        pg.objects = updater(pg.objects);
        proj.updatedAt = Date.now();
        if (pushHist) {
          const snap = JSON.stringify(pg.objects);
          if (historyRef.current[historyIdxRef.current] !== snap) {
            const arr = historyRef.current.slice(0, historyIdxRef.current + 1);
            arr.push(snap);
            if (arr.length > 50) arr.shift();
            historyRef.current = arr;
            historyIdxRef.current = arr.length - 1;
          }
        }
        return nextWs;
      });
    },
    [activeProject, activePage]
  );

  const undo = useCallback(() => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const restored = JSON.parse(historyRef.current[historyIdxRef.current]) as CanvasObject[];
    setPageObjects(() => restored, false);
    showToast('Desfeito');
  }, [setPageObjects, showToast]);

  const redo = useCallback(() => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const restored = JSON.parse(historyRef.current[historyIdxRef.current]) as CanvasObject[];
    setPageObjects(() => restored, false);
    showToast('Refeito');
  }, [setPageObjects, showToast]);

  const updateObjectsByIds = useCallback(
    (ids: string[], updater: (o: CanvasObject) => void, commit = true) => {
      setPageObjects((prev) => {
        const idSet = new Set(ids);
        const next = prev.map((o) => {
          if (!idSet.has(o.id)) return o;
          const copy = deepClone(o);
          updater(copy);
          return copy;
        });
        // Run auto-layout for frames that have it enabled
        next.forEach((o) => {
          if (o.type === 'frame' && o.autoLayout?.enabled) {
            applyAutoLayoutToChildren(o, next);
          }
        });
        return next;
      }, commit);
    },
    [setPageObjects]
  );

  const addObject = useCallback(
    (obj: CanvasObject, startEditing = false) => {
      setPageObjects((prev) => [...prev, obj], true);
      setSelectedIds([obj.id]);
      if (startEditing) {
        setTimeout(() => setEditingTextId(obj.id), 10);
      }
    },
    [setPageObjects]
  );

  const deleteSelected = useCallback(() => {
    if (!selectedIds.length) return;
    setPageObjects((prev) => prev.filter((o) => !selectedIds.includes(o.id) || o.locked), true);
    setSelectedIds([]);
  }, [selectedIds, setPageObjects]);

  const duplicateSelected = useCallback(() => {
    if (!selectedObjects.length) return;
    const clones = selectedObjects.map((o) => ({
      ...deepClone(o),
      id: uid('obj'),
      x: o.x + 24,
      y: o.y + 24,
    }));
    setPageObjects((prev) => [...prev, ...clones], true);
    setSelectedIds(clones.map((c) => c.id));
    showToast('Camada duplicada');
  }, [selectedObjects, setPageObjects, showToast]);

  const copySelected = useCallback(() => {
    if (!selectedObjects.length) return;
    setClipboard(deepClone(selectedObjects));
    showToast('Copiado');
  }, [selectedObjects, showToast]);

  const pasteClipboard = useCallback(() => {
    if (!clipboard?.length) return;
    const clones = clipboard.map((o) => ({
      ...deepClone(o),
      id: uid('obj'),
      x: o.x + 20,
      y: o.y + 20,
    }));
    setPageObjects((prev) => [...prev, ...clones], true);
    setSelectedIds(clones.map((c) => c.id));
    showToast('Colado');
  }, [clipboard, setPageObjects, showToast]);

  const layerOrder = useCallback(
    (mode: 'up' | 'down' | 'front' | 'back') => {
      if (!selectedIds.length) return;
      setPageObjects((prev) => {
        const arr = [...prev];
        const selSet = new Set(selectedIds);
        if (mode === 'front') {
          return arr.filter((o) => !selSet.has(o.id)).concat(arr.filter((o) => selSet.has(o.id)));
        }
        if (mode === 'back') {
          return arr.filter((o) => selSet.has(o.id)).concat(arr.filter((o) => !selSet.has(o.id)));
        }
        const delta = mode === 'up' ? 1 : -1;
        const idx = arr.findIndex((o) => selSet.has(o.id));
        if (idx < 0) return arr;
        const target = idx + delta;
        if (target < 0 || target >= arr.length) return arr;
        [arr[idx], arr[target]] = [arr[target], arr[idx]];
        return arr;
      }, true);
    },
    [selectedIds, setPageObjects]
  );

  const handleGroupToggle = useCallback(() => {
    if (selectedObjects.length < 1) return;
    const allGrouped = selectedObjects.every((o) => o.groupId && o.groupId === selectedObjects[0].groupId);
    if (allGrouped && selectedObjects[0].groupId) {
      updateObjectsByIds(selectedIds, (o) => { delete o.groupId; });
      showToast('Desagrupado');
    } else if (selectedObjects.length >= 2) {
      const gid = uid('grp');
      updateObjectsByIds(selectedIds, (o) => { o.groupId = gid; });
      showToast('Agrupado');
    } else {
      showToast('Selecione 2+ camadas com Shift');
    }
  }, [selectedObjects, selectedIds, updateObjectsByIds, showToast]);

  const handleToggleMask = useCallback(() => {
    if (!selectedObjects.length) return;
    if (selectedObjects.some((o) => o.isMask || o.maskId)) {
      setPageObjects((prev) =>
        prev.map((o) => {
          if (selectedIds.includes(o.id) || selectedIds.includes(o.maskId || '')) {
            const c = deepClone(o);
            delete c.isMask;
            delete c.maskId;
            return c;
          }
          return o;
        })
      );
      showToast('Máscara liberada');
      return;
    }
    if (selectedObjects.length === 1) {
      updateObjectsByIds([selectedObjects[0].id], (o) => { o.isMask = true; });
      showToast('Camada marcada como máscara');
      return;
    }
    const gid = uid('msk');
    const maskId = selectedObjects[0].id;
    updateObjectsByIds(selectedIds, (o) => {
      o.groupId = gid;
      if (o.id === maskId) o.isMask = true;
      else o.maskId = maskId;
    });
    showToast('Máscara aplicada');
  }, [selectedObjects, selectedIds, setPageObjects, updateObjectsByIds, showToast]);

  const handleBooleanOp = useCallback(
    (op: 'union' | 'subtract' | 'intersect' | 'exclude' | 'flatten' | 'release') => {
      if (op === 'release') {
        const first = selectedObjects[0];
        if (!first?.parts?.length) return showToast('Selecione uma booleana');
        const restored = first.parts.map((p) => ({
          ...deepClone(p),
          x: p.x + first.x,
          y: p.y + first.y,
        }));
        setPageObjects((prev) => {
          const i = prev.findIndex((o) => o.id === first.id);
          if (i < 0) return prev;
          const next = [...prev];
          next.splice(i, 1, ...restored);
          return next;
        });
        setSelectedIds(restored.map((r) => r.id));
        showToast('Booleana separada');
        return;
      }

      if (op === 'flatten') {
        const first = selectedObjects[0];
        if (!first?.shape) return showToast('Selecione um resultado booleano');
        updateObjectsByIds([first.id], (o) => {
          delete o.parts;
          o.name = 'Vetor nivelado';
        });
        showToast('Forma nivelada');
        return;
      }

      const shapes = selectedObjects.filter((o) => !['text', 'line', 'arrow', 'path', 'slice'].includes(o.type));
      if (shapes.length < 2) return showToast('Selecione 2 ou mais formas');
      const b = getBounds(shapes);
      const paths = shapes.map((s) => shapeToSvgPathD(s, s.x - b.x, s.y - b.y));
      const P = (d: string, fill = '#000') => `<path d="${d}" fill="${fill}"/>`;
      let body = paths.map((d) => P(d)).join('');
      if (op === 'subtract') {
        body = `<mask id="m">${P(paths[0], '#fff')}${paths.slice(1).map((d) => P(d)).join('')}</mask><rect width="100%" height="100%" mask="url(#m)"/>`;
      } else if (op === 'exclude') {
        body = `<path fill-rule="evenodd" d="${paths.join('')}"/>`;
      } else if (op === 'intersect') {
        body =
          paths.slice(1).map((d, i) => `<clipPath id="c${i}"><path d="${d}"/></clipPath>`).join('') +
          paths.slice(1).reduce((inner, _, i) => `<g clip-path="url(#c${i})">${inner}</g>`, P(paths[0]));
      }
      const url = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" preserveAspectRatio="none">${body}</svg>`)}")`;
      const labels: Record<string, string> = {
        union: 'União',
        subtract: 'Subtrair',
        intersect: 'Interseção',
        exclude: 'Excluir sobreposição',
      };
      const merged: CanvasObject = {
        ...deepClone(shapes[0]),
        id: uid('bool'),
        type: 'rect',
        name: labels[op] || 'Booleana',
        x: b.x,
        y: b.y,
        w: b.w,
        h: b.h,
        radius: 0,
        rotation: 0,
        clip: null,
        shape: url,
        parts: shapes.map((s) => ({ ...deepClone(s), x: s.x - b.x, y: s.y - b.y })),
      };
      setPageObjects((prev) => {
        const firstIdx = prev.findIndex((o) => o.id === shapes[0].id);
        const removeSet = new Set(shapes.map((s) => s.id));
        const next: CanvasObject[] = [];
        prev.forEach((o, i) => {
          if (i === firstIdx) next.push(merged);
          else if (!removeSet.has(o.id)) next.push(o);
        });
        return next;
      });
      setSelectedIds([merged.id]);
      showToast(`Booleana aplicada: ${labels[op]}`);
    },
    [selectedObjects, setPageObjects, updateObjectsByIds, showToast]
  );

  const handleAlign = useCallback(
    (axis: 'left' | 'centerH' | 'right' | 'top' | 'centerV' | 'bottom') => {
      if (!selectedObjects.length) return;
      const ref =
        selectedObjects.length >= 2
          ? getBounds(selectedObjects)
          : objects.find((o) => o.type === 'frame') || { x: 0, y: 0, w: 960, h: 580 };
      setPageObjects((prev) => {
        const copy = deepClone(prev);
        const targets = copy.filter((o) => selectedIds.includes(o.id));
        applyAlignment(targets, axis, ref);
        return copy;
      });
    },
    [selectedObjects, selectedIds, objects, setPageObjects]
  );

  const handleDistribute = useCallback(
    (axis: 'x' | 'y') => {
      if (selectedObjects.length < 3) return showToast('Selecione 3 ou mais camadas');
      setPageObjects((prev) => {
        const copy = deepClone(prev);
        applyDistribution(
          copy.filter((o) => selectedIds.includes(o.id)),
          axis
        );
        return copy;
      });
    },
    [selectedObjects, selectedIds, setPageObjects, showToast]
  );

  const startEditVector = useCallback(() => {
    const o = selectedObjects[0];
    if (!o || ['text', 'slice', 'frame', 'section', 'line', 'arrow', 'path'].includes(o.type)) {
      showToast('Selecione uma forma ou vetor');
      return;
    }
    let nodes: VectorNode[];
    if (o.type === 'vector' && o.nodes?.length) {
      nodes = o.nodes.map((n) => ({
        x: o.x + n.x * o.w,
        y: o.y + n.y * o.h,
        hx: n.hx * o.w,
        hy: n.hy * o.h,
      }));
    } else if (o.type === 'ellipse') {
      const k = 0.5523;
      const rx = o.w / 2;
      const ry = o.h / 2;
      nodes = [
        [0, -1, 1, 0],
        [1, 0, 0, 1],
        [0, 1, -1, 0],
        [-1, 0, 0, -1],
      ].map(([a, b, c, d]) => ({
        x: o.x + rx + a * rx,
        y: o.y + ry + b * ry,
        hx: c * rx * k,
        hy: d * ry * k,
      }));
    } else {
      const clip = buildObjectClip(o);
      const pts = clip
        ? clip.split(',').map((pair) => pair.trim().split(/\s+/).map((v) => parseFloat(v)))
        : [
            [0, 0],
            [100, 0],
            [100, 100],
            [0, 100],
          ];
      nodes = pts.map(([px, py]) => ({
        x: o.x + (px / 100) * o.w,
        y: o.y + (py / 100) * o.h,
        hx: 0,
        hy: 0,
      }));
    }
    setActiveTool('select');
    setVectorEdit({ nodes, closed: o.type !== 'vector' || !!o.closed, targetId: o.id, activeIdx: -1 });
  }, [selectedObjects, showToast]);

  const finishVector = useCallback(
    (state: VectorEditState) => {
      setVectorEdit(null);
      setActiveTool('select');
      if (state.nodes.length < 2) return;
      const allPts = state.nodes.flatMap((n) => [
        [n.x, n.y],
        [n.x + n.hx, n.y + n.hy],
        [n.x - n.hx, n.y - n.hy],
      ]);
      const x = Math.min(...allPts.map((p) => p[0]));
      const y = Math.min(...allPts.map((p) => p[1]));
      const w = Math.max(8, Math.max(...allPts.map((p) => p[0])) - x);
      const h = Math.max(8, Math.max(...allPts.map((p) => p[1])) - y);
      const normNodes = state.nodes.map((n) => ({
        x: (n.x - x) / w,
        y: (n.y - y) / h,
        hx: n.hx / w,
        hy: n.hy / h,
      }));

      if (state.targetId) {
        updateObjectsByIds([state.targetId], (o) => {
          o.type = 'vector';
          o.x = Math.round(x);
          o.y = Math.round(y);
          o.w = Math.round(w);
          o.h = Math.round(h);
          o.nodes = normNodes;
          o.closed = state.closed;
          o.clip = null;
          o.shape = null;
        });
      } else {
        addObject(
          makeBaseObject({
            type: 'vector',
            name: 'Vetor',
            x: Math.round(x),
            y: Math.round(y),
            w: Math.round(w),
            h: Math.round(h),
            nodes: normNodes,
            closed: state.closed,
            fill: { enabled: state.closed, color: '#0D99FF', opacity: state.closed ? 100 : 0, type: 'solid' },
            stroke: { enabled: true, color: '#FFFFFF', width: 2, style: 'solid' },
          })
        );
      }
      showToast('Vetor salvo');
    },
    [addObject, updateObjectsByIds, showToast]
  );

  const loadImageFile = useCallback(
    (file: File, wx = 320, wy = 220) => {
      if (!file.type.startsWith('image/')) return;
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 1400 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * k);
        canvas.height = Math.round(img.height * k);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const scale = Math.min(1, 460 / Math.max(1, canvas.width));
        const w = Math.max(40, Math.round(canvas.width * scale));
        const h = Math.max(40, Math.round(canvas.height * scale));
        URL.revokeObjectURL(url);
        addObject(
          makeBaseObject({
            type: 'rect',
            name: file.name.replace(/\.[^.]+$/, '') || 'Imagem',
            x: Math.round(wx - w / 2),
            y: Math.round(wy - h / 2),
            w,
            h,
            src: canvas.toDataURL('image/webp', 0.86),
            fill: { enabled: false, color: '#000000', opacity: 0, type: 'solid' },
          })
        );
        showToast('Imagem adicionada');
      };
      img.src = url;
    },
    [addObject, showToast]
  );

  const zoomToFit = useCallback(() => {
    const visible = objects.filter((o) => o.visible);
    const wide = typeof window !== 'undefined' && window.innerWidth > 900;
    const padLeft = wide && !uiHidden ? 268 : 16;
    const padRight = wide && !uiHidden ? 300 : 16;
    const padTop = wide ? 44 : 72;
    const padBottom = 80;
    if (!visible.length) {
      setZoom(1);
      setPanX(padLeft + 24);
      setPanY(padTop + 12);
      return;
    }
    const b = getBounds(visible);
    const vw = Math.max(240, window.innerWidth - padLeft - padRight);
    const vh = Math.max(240, window.innerHeight - padTop - padBottom);
    const nextZ = clamp(Math.min((vw - 48) / Math.max(1, b.w), (vh - 48) / Math.max(1, b.h)), 0.15, 2.5);
    setZoom(nextZ);
    setPanX(Math.round(padLeft + vw / 2 - (b.x + b.w / 2) * nextZ));
    setPanY(Math.round(padTop + vh / 2 - (b.y + b.h / 2) * nextZ));
  }, [objects, uiHidden]);

  const wasWideRef = useRef<boolean>(typeof window !== 'undefined' ? window.innerWidth > 900 : true);
  useEffect(() => {
    const onResize = () => {
      const wide = window.innerWidth > 900;
      if (wide !== wasWideRef.current) {
        wasWideRef.current = wide;
        zoomToFit();
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [zoomToFit]);

  const handleZoomAction = useCallback(
    (action: 'in' | 'out' | 'fit' | '1') => {
      if (action === 'in') setZoom((z) => clamp(z * 1.18, 0.1, 8));
      else if (action === 'out') setZoom((z) => clamp(z / 1.18, 0.1, 8));
      else if (action === 'fit') zoomToFit();
      else {
        const wide = typeof window !== 'undefined' && window.innerWidth > 900;
        setZoom(1);
        setPanX(wide ? 290 : 28);
        setPanY(96);
      }
    },
    [zoomToFit]
  );

  const handleSaveAsComponent = useCallback(() => {
    if (!selectedObjects.length) return showToast('Selecione uma camada primeiro');
    const obj = deepClone(selectedObjects[0]);
    const comp: SavedComponent = {
      id: uid('cmp'),
      name: obj.name,
      category: 'Salvo',
      description: `${Math.round(obj.w)} × ${Math.round(obj.h)}`,
      object: obj,
    };
    setWorkspace((ws) => ({
      ...ws,
      savedComponents: [comp, ...(ws.savedComponents || [])],
    }));
    showToast('Salvo nos Ativos');
  }, [selectedObjects, showToast]);

  const handleWrapSelection = useCallback(
    (type: 'frame' | 'section') => {
      if (!selectedObjects.length) return;
      const b = getBounds(selectedObjects);
      const pad = 24;
      const wrapper = makeBaseObject({
        type,
        name: type === 'frame' ? 'Frame' : 'Seção',
        x: b.x - pad,
        y: b.y - pad,
        w: b.w + pad * 2,
        h: b.h + pad * 2,
        radius: type === 'frame' ? 16 : 12,
        fill: { enabled: true, color: type === 'frame' ? '#23232A' : '#27272A', opacity: 100, type: 'solid' },
        stroke: { enabled: true, color: '#3F3F46', width: 1, style: 'solid' },
      });
      setPageObjects((prev) => {
        const minIdx = Math.min(...selectedObjects.map((o) => prev.findIndex((p) => p.id === o.id)));
        const next = [...prev];
        next.splice(Math.max(0, minIdx), 0, wrapper);
        return next;
      });
      setSelectedIds([wrapper.id]);
      showToast(type === 'frame' ? 'Envolvido em Frame' : 'Envolvido em Seção');
    },
    [selectedObjects, setPageObjects, showToast]
  );

  const handleAutoLayoutToggle = useCallback(() => {
    const first = selectedObjects[0];
    if (first?.type === 'frame') {
      updateObjectsByIds([first.id], (o) => {
        if (o.autoLayout?.enabled) {
          o.autoLayout = { ...o.autoLayout, enabled: false };
        } else {
          o.autoLayout = {
            enabled: true,
            direction: 'row',
            gap: 12,
            paddingX: 20,
            paddingY: 20,
            align: 'center',
            justify: 'start',
          };
        }
      });
      showToast(first.autoLayout?.enabled ? 'Auto Layout desativado' : 'Auto Layout ativado');
    } else if (selectedObjects.length >= 2) {
      handleWrapSelection('frame');
    } else {
      showToast('Selecione um frame ou 2+ camadas');
    }
  }, [selectedObjects, updateObjectsByIds, handleWrapSelection, showToast]);

  // Global mouse side buttons (3 = Back, 4 = Forward) & middle-button autoscroll prevention
  useEffect(() => {
    const mode = prefs.mouseSideButtons || 'undo-redo';
    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 1) {
        const target = e.target as HTMLElement | null;
        if (!target?.closest('a, input, textarea')) {
          e.preventDefault();
        }
      }
      if (e.button !== 3 && e.button !== 4) return;
      e.preventDefault();
      if (mode === 'off') return;
      if (mode === 'undo-redo') {
        if (view === 'editor') {
          if (e.button === 3) undo();
          else redo();
        }
      } else if (mode === 'home-editor') {
        setView(e.button === 3 ? 'home' : 'editor');
        showToast(e.button === 3 ? 'Tela inicial' : 'Editor');
      } else if (mode === 'pages' && activeProject && view === 'editor') {
        const pages = activeProject.pages;
        const idx = pages.findIndex((p) => p.id === activePage?.id);
        if (idx >= 0 && pages.length > 1) {
          const nextIdx = (idx + (e.button === 3 ? -1 : 1) + pages.length) % pages.length;
          setWorkspace((ws) => ({
            ...ws,
            projects: ws.projects.map((p) =>
              p.id === activeProject.id ? { ...p, activePageId: pages[nextIdx].id } : p
            ),
          }));
          setSelectedIds([]);
          showToast(pages[nextIdx].name);
        }
      }
    };
    const onAuxClick = (e: MouseEvent) => {
      if (e.button === 3 || e.button === 4) e.preventDefault();
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('auxclick', onAuxClick);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('auxclick', onAuxClick);
    };
  }, [prefs.mouseSideButtons, view, undo, redo, activeProject, activePage, showToast]);

  // Global keyboard shortcuts active everywhere (HomeView & Editor)
  useEffect(() => {
    if (prefs.keyboardGlobalShortcuts === false) return;
    const onGlobalKey = (e: KeyboardEvent) => {
      const target = e.target;
      const typing =
        target instanceof Element &&
        !!target.closest('input, textarea, select, [contenteditable="true"]');
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key === ',') {
        e.preventDefault();
        setSettingsOpen((v) => !v);
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setView((v) => (v === 'home' ? 'editor' : 'home'));
        return;
      }
      if (e.key === 'Escape' && settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
        return;
      }
      if (typing) return;

      if (view === 'home') {
        if (e.key === '/') {
          e.preventDefault();
          const search = document.querySelector<HTMLInputElement>('input[type="search"]');
          search?.focus();
        } else if (e.key.toLowerCase() === 'n' && !mod && !e.altKey) {
          e.preventDefault();
          const np = createNewProject('Novo Design', 'design', 'liquid-glass');
          setWorkspace((ws) => ({ ...ws, activeProjectId: np.id, projects: [np, ...ws.projects] }));
          setSelectedIds([]);
          setView('editor');
        } else if (e.key === '?' && !mod) {
          e.preventDefault();
          setShortcutsOpen((v) => !v);
        }
        return;
      }

      if (e.altKey && !mod && !e.shiftKey) {
        const tabMap: Record<string, LeftTab> = {
          Digit1: 'file',
          Digit2: 'assets',
          Digit3: 'icons',
          Digit4: 'palettes',
          Digit5: 'tools',
        };
        if (tabMap[e.code]) {
          e.preventDefault();
          setLeftTab(tabMap[e.code]);
          return;
        }
      }

      if (mod && !e.shiftKey && !e.altKey && /^Digit[1-9]$/.test(e.code) && activeProject) {
        const pgIdx = Number(e.code.replace('Digit', '')) - 1;
        const targetPg = activeProject.pages[pgIdx];
        if (targetPg) {
          e.preventDefault();
          setWorkspace((ws) => ({
            ...ws,
            projects: ws.projects.map((p) =>
              p.id === activeProject.id ? { ...p, activePageId: targetPg.id } : p
            ),
          }));
          setSelectedIds([]);
          showToast(targetPg.name);
        }
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [prefs.keyboardGlobalShortcuts, view, settingsOpen, activeProject, showToast]);

  // Editor keyboard shortcuts
  useEffect(() => {
    if (view !== 'editor') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const typing =
        target instanceof Element &&
        !!target.closest('input, textarea, select, [contenteditable="true"]');
      const mod = e.ctrlKey || e.metaKey;

      if (mod && (e.key === '/' || e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((mod || e.shiftKey) && e.key === '\\') {
        e.preventDefault();
        setUiHidden((v) => !v);
        return;
      }
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveWorkspace(workspace);
        showToast('Salvo localmente');
        return;
      }

      if (typing) return;

      if (e.key === '?' && !mod) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }

      if (vectorEdit && (e.key === 'Enter' || e.key === 'Escape')) {
        e.preventDefault();
        finishVector(vectorEdit);
        return;
      }
      if (e.key === 'Enter' && selectedObjects.length === 1 && !editingTextId) {
        if (selectedObjects[0].type === 'text' && !selectedObjects[0].locked) {
          e.preventDefault();
          setEditingTextId(selectedObjects[0].id);
        } else {
          e.preventDefault();
          startEditVector();
        }
        return;
      }
      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        setContextMenu(null);
        setFileMenuOpen(false);
        setFormatPainterArmed(false);
        setSelectedIds([]);
        setActiveTool('select');
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
      if (mod && e.altKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const src = selectedObjects[0];
        if (src) {
          setCopiedStyle(deepClone({
            fill: src.fill,
            stroke: src.stroke,
            effects: src.effects,
            opacity: src.opacity,
            blendMode: src.blendMode,
            radius: src.radius,
            corners: src.corners,
            cornerSmoothing: src.cornerSmoothing,
            ts: src.ts,
          }));
          showToast('Estilo copiado');
        }
        return;
      }
      if (mod && e.altKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        if (copiedStyle && selectedIds.length) {
          updateObjectsByIds(selectedIds, (o) => {
            if (copiedStyle.fill) o.fill = deepClone(copiedStyle.fill);
            if (copiedStyle.stroke) o.stroke = deepClone(copiedStyle.stroke);
            if (copiedStyle.effects) o.effects = deepClone(copiedStyle.effects);
            if (copiedStyle.opacity != null) o.opacity = copiedStyle.opacity;
            if (copiedStyle.blendMode) o.blendMode = copiedStyle.blendMode;
            if (copiedStyle.radius != null && o.type !== 'text') o.radius = copiedStyle.radius;
            if (copiedStyle.corners && o.type !== 'text') o.corners = [...copiedStyle.corners];
            if (copiedStyle.cornerSmoothing != null) o.cornerSmoothing = copiedStyle.cornerSmoothing;
            if (copiedStyle.ts && o.type === 'text') o.ts = { ...(o.ts || {}), ...deepClone(copiedStyle.ts) };
          });
          showToast('Estilo colado');
        }
        return;
      }
      if (mod && e.key.toLowerCase() === 'c') { e.preventDefault(); copySelected(); return; }
      if (mod && e.key.toLowerCase() === 'x') { e.preventDefault(); copySelected(); deleteSelected(); return; }
      if (mod && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteClipboard(); return; }
      if (mod && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(objects.filter((o) => !o.locked).map((o) => o.id));
        return;
      }
      if (mod && e.key.toLowerCase() === 'g') { e.preventDefault(); handleGroupToggle(); return; }
      if (mod && e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); handleToggleMask(); return; }
      if (mod && e.key === ']') { e.preventDefault(); layerOrder(e.shiftKey ? 'front' : 'up'); return; }
      if (mod && e.key === '[') { e.preventDefault(); layerOrder(e.shiftKey ? 'back' : 'down'); return; }
      if (mod && e.key === '=') { e.preventDefault(); handleZoomAction('in'); return; }
      if (mod && e.key === '-') { e.preventDefault(); handleZoomAction('out'); return; }

      if (e.altKey && e.shiftKey) {
        const bMap: Record<string, 'union' | 'subtract' | 'intersect' | 'exclude' | 'flatten'> = {
          KeyU: 'union',
          KeyS: 'subtract',
          KeyI: 'intersect',
          KeyE: 'exclude',
          KeyF: 'flatten',
        };
        if (bMap[e.code]) {
          e.preventDefault();
          handleBooleanOp(bMap[e.code]);
          return;
        }
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (vectorEdit) return;
        deleteSelected();
        return;
      }

      if (e.key.startsWith('Arrow') && selectedIds.length) {
        if (vectorEdit) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        updateObjectsByIds(selectedIds, (o) => {
          if (o.locked) return;
          if (e.key === 'ArrowLeft') o.x -= step;
          if (e.key === 'ArrowRight') o.x += step;
          if (e.key === 'ArrowUp') o.y -= step;
          if (e.key === 'ArrowDown') o.y += step;
        });
        return;
      }

      if (e.shiftKey && !mod) {
        if (e.code === 'KeyL') { setActiveTool('arrow'); return; }
        if (e.code === 'KeyP') { setActiveTool('pencil'); return; }
        if (e.code === 'KeyA') { handleAutoLayoutToggle(); return; }
        if (e.code === 'KeyR') { setPrefs((p) => ({ ...p, showRulers: !p.showRulers })); return; }
        if (e.code === 'KeyD') { setRightTab((t) => (t === 'inspect' ? 'design' : 'inspect')); return; }
        if (e.code === 'KeyH') { updateObjectsByIds(selectedIds, (o) => { o.flipX = !o.flipX; }); return; }
        if (e.code === 'KeyV') { updateObjectsByIds(selectedIds, (o) => { o.flipY = !o.flipY; }); return; }
        if (e.code === 'Digit1') { zoomToFit(); return; }
        if (e.code === 'Digit0') { handleZoomAction('1'); return; }
        if (e.code === 'KeyG' && selectedObjects[0]?.type === 'frame') {
          updateObjectsByIds([selectedObjects[0].id], (o) => {
            o.layoutGrid = o.layoutGrid?.enabled
              ? { ...o.layoutGrid, enabled: false }
              : { enabled: true, type: 'columns', count: 12, gap: 16, margin: 24, color: '#FF3B6B', opacity: 14 };
          });
          return;
        }
        return;
      }

      if (!mod && !e.altKey) {
        const toolMap: Record<string, ToolType> = {
          v: 'select',
          k: 'scale',
          f: 'frame',
          s: 'section',
          r: 'rect',
          o: 'ellipse',
          l: 'line',
          p: 'pen',
          t: 'text',
          c: 'comment',
          b: 'brush',
          m: 'measure',
          e: 'eraser',
          i: 'eyedropper',
          z: 'zoom',
          h: 'hand',
        };
        const mapped = toolMap[e.key.toLowerCase()];
        if (mapped) setActiveTool(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    view,
    workspace,
    objects,
    selectedIds,
    selectedObjects,
    editingTextId,
    vectorEdit,
    undo,
    redo,
    duplicateSelected,
    copySelected,
    deleteSelected,
    pasteClipboard,
    handleGroupToggle,
    handleToggleMask,
    handleBooleanOp,
    layerOrder,
    handleZoomAction,
    handleAutoLayoutToggle,
    startEditVector,
    finishVector,
    updateObjectsByIds,
    zoomToFit,
    showToast,
  ]);

  // Global paste image listener
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (view !== 'editor') return;
      const files = e.clipboardData?.files;
      if (files?.length) {
        Array.from(files).forEach((f) => loadImageFile(f));
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [view, loadImageFile]);

  const handleImportProjectFile = async (file: File) => {
    const text = await file.text();
    if (file.name.toLowerCase().endsWith('.json')) {
      try {
        const parsed = JSON.parse(text) as
          | { version?: number; workspace?: WorkspaceState; prefs?: Partial<PlatformPrefs> }
          | WorkspaceState
          | ProjectItem;
        if (
          'workspace' in parsed &&
          parsed.workspace &&
          Array.isArray(parsed.workspace.projects)
        ) {
          setWorkspace(parsed.workspace);
          saveWorkspace(parsed.workspace);
          if (parsed.prefs && typeof parsed.prefs === 'object') {
            setPrefs((prev) => {
              const merged = { ...prev, ...parsed.prefs };
              savePrefs(merged);
              return merged;
            });
          }
          showToast('Backup completo restaurado (projetos e preferências)');
        } else if ('projects' in parsed && Array.isArray(parsed.projects)) {
          setWorkspace(parsed);
          saveWorkspace(parsed);
          showToast('Backup restaurado');
        } else if ('pages' in parsed && Array.isArray(parsed.pages)) {
          const imported: ProjectItem = {
            ...parsed,
            id: uid('proj'),
            updatedAt: Date.now(),
            trashed: false,
          };
          setWorkspace((ws) => ({
            ...ws,
            activeProjectId: imported.id,
            projects: [imported, ...ws.projects],
          }));
          setView('editor');
          showToast('Projeto importado');
        }
      } catch {
        showToast('Arquivo JSON inválido');
      }
    } else if (file.name.toLowerCase().endsWith('.svg')) {
      const encoded = `data:image/svg+xml,${encodeURIComponent(text)}`;
      addObject(
        makeBaseObject({
          type: 'rect',
          name: file.name.replace(/\.svg$/i, ''),
          x: 240,
          y: 160,
          w: 240,
          h: 180,
          src: encoded,
          fill: { enabled: false, color: '#000', opacity: 0, type: 'solid' },
        })
      );
      setView('editor');
      showToast('SVG importado');
    }
  };

  const commands: CommandItem[] = useMemo(
    () => [
      { id: 'home', label: 'Ir para Tela de Início', category: 'Navegação', run: () => setView('home') },
      { id: 'settings', label: 'Abrir Configurações', category: 'Plataforma', run: () => setSettingsOpen(true) },
      { id: 'shortcuts', label: 'Atalhos de teclado', category: 'Ajuda', shortcut: '?', run: () => setShortcutsOpen(true) },
      {
        id: 'download-full-zip',
        label: 'Baixar código + dados completos (.zip)',
        category: 'Plataforma',
        run: () => {
          void downloadFullSourceZip(workspace, prefs).then(({ fileCount }) => {
            showToast(`Pacote completo baixado (${fileCount} arquivos)`);
          });
        },
      },
      { id: 'download-offline', label: 'Baixar cópia local offline (.html)', category: 'Plataforma', run: () => { downloadOfflineApp(workspace, prefs); showToast('Cópia offline baixada'); } },
      { id: 'tool-select', label: 'Ferramenta Mover', category: 'Ferramentas', shortcut: 'V', run: () => setActiveTool('select') },
      { id: 'tool-frame', label: 'Ferramenta Frame', category: 'Ferramentas', shortcut: 'F', run: () => setActiveTool('frame') },
      { id: 'tool-rect', label: 'Ferramenta Retângulo', category: 'Ferramentas', shortcut: 'R', run: () => setActiveTool('rect') },
      { id: 'tool-ellipse', label: 'Ferramenta Elipse', category: 'Ferramentas', shortcut: 'O', run: () => setActiveTool('ellipse') },
      { id: 'tool-star', label: 'Ferramenta Estrela', category: 'Ferramentas', run: () => setActiveTool('star') },
      { id: 'tool-pen', label: 'Ferramenta Caneta vetorial', category: 'Ferramentas', shortcut: 'P', run: () => setActiveTool('pen') },
      { id: 'tool-pencil', label: 'Ferramenta Lápis mão livre', category: 'Ferramentas', shortcut: 'Shift+P', run: () => setActiveTool('pencil') },
      { id: 'tool-brush', label: 'Ferramenta Pincel / Marca-texto', category: 'Ferramentas', shortcut: 'B', run: () => setActiveTool('brush') },
      { id: 'tool-eraser', label: 'Ferramenta Borracha', category: 'Ferramentas', shortcut: 'E', run: () => setActiveTool('eraser') },
      { id: 'tool-measure', label: 'Ferramenta Régua medidora', category: 'Ferramentas', shortcut: 'M', run: () => setActiveTool('measure') },
      { id: 'tool-eyedropper', label: 'Conta-gotas', category: 'Ferramentas', shortcut: 'I', run: () => setActiveTool('eyedropper') },
      { id: 'tool-zoom', label: 'Ferramenta Lupa / Zoom', category: 'Ferramentas', shortcut: 'Z', run: () => setActiveTool('zoom') },
      { id: 'tool-hand', label: 'Ferramenta Mão / Pan', category: 'Ferramentas', shortcut: 'H', run: () => setActiveTool('hand') },
      { id: 'tool-text', label: 'Ferramenta Texto', category: 'Ferramentas', shortcut: 'T', run: () => setActiveTool('text') },
      { id: 'open-icons', label: 'Abrir Biblioteca de 1.638 Ícones Vetoriais', category: 'Ativos', run: () => { setUiHidden(false); setLeftTab('icons'); } },
      { id: 'gen-wave', label: 'Gerador de Ondas SVG', category: 'Geradores', run: () => { setGeneratorsTab('wave'); setGeneratorsOpen(true); } },
      { id: 'gen-blob', label: 'Gerador de Bolhas Orgânicas SVG', category: 'Geradores', run: () => { setGeneratorsTab('blob'); setGeneratorsOpen(true); } },
      { id: 'gen-pattern', label: 'Gerador de Padrões SVG', category: 'Geradores', run: () => { setGeneratorsTab('pattern'); setGeneratorsOpen(true); } },
      { id: 'gen-burst', label: 'Gerador de Raios / Radar / Selo', category: 'Geradores', run: () => { setGeneratorsTab('burst'); setGeneratorsOpen(true); } },
      { id: 'gen-barcode', label: 'Gerador de Código de Barras (Code 39)', category: 'Geradores', run: () => { setGeneratorsTab('barcode'); setGeneratorsOpen(true); } },
      { id: 'gen-badge', label: 'Criar Selo / Badge Editável', category: 'Geradores', run: () => { setGeneratorsTab('badge'); setGeneratorsOpen(true); } },
      { id: 'gen-mockup', label: 'Inserir Mockup (Navegador, macOS, Mobile)', category: 'Geradores', run: () => { setGeneratorsTab('mockup'); setGeneratorsOpen(true); } },
      { id: 'gen-table', label: 'Inserir Tabela Editável', category: 'Geradores', run: () => { setGeneratorsTab('table'); setGeneratorsOpen(true); } },
      { id: 'gen-shades', label: 'Escala de Cor 50–900 e Substituir Cor', category: 'Cores', run: () => { setGeneratorsTab('shades'); setGeneratorsOpen(true); } },
      { id: 'gen-type', label: 'Gerador de Escala Tipográfica', category: 'Texto', run: () => { setGeneratorsTab('type'); setGeneratorsOpen(true); } },
      { id: 'gen-contrast', label: 'Verificador de Contraste WCAG AA/AAA', category: 'Acessibilidade', run: () => { setGeneratorsTab('contrast'); setGeneratorsOpen(true); } },
      { id: 'toggle-rulers', label: 'Mostrar/ocultar réguas', category: 'Visualizar', shortcut: 'Shift+R', run: () => setPrefs((p) => ({ ...p, showRulers: !p.showRulers })) },
      { id: 'toggle-ui', label: 'Mostrar/ocultar painéis', category: 'Visualizar', shortcut: 'Ctrl+\\', run: () => setUiHidden((v) => !v) },
      { id: 'zoom-fit', label: 'Ajustar à tela', category: 'Visualizar', shortcut: 'Shift+1', run: zoomToFit },
      { id: 'glass', label: 'Adicionar efeito Vidro Líquido', category: 'Efeitos', run: () => updateObjectsByIds(selectedIds, (o) => { o.effects = [...o.effects, createDefaultEffect('glass')]; }) },
      { id: 'auto-layout', label: 'Alternar Auto Layout', category: 'Layout', shortcut: 'Shift+A', run: handleAutoLayoutToggle },
      { id: 'group', label: 'Agrupar / Desagrupar', category: 'Camadas', shortcut: 'Ctrl+G', run: handleGroupToggle },
      { id: 'bool-union', label: 'Booleana: União', category: 'Formas', shortcut: 'Alt+Shift+U', run: () => handleBooleanOp('union') },
      { id: 'bool-sub', label: 'Booleana: Subtrair', category: 'Formas', shortcut: 'Alt+Shift+S', run: () => handleBooleanOp('subtract') },
      { id: 'export-svg', label: 'Exportar seleção em SVG', category: 'Exportar', run: () => exportObjectsToSVG(selectedObjects.length ? selectedObjects : objects, activeProject?.name || 'design') },
      { id: 'export-png', label: 'Exportar seleção em PNG 2x', category: 'Exportar', run: () => { void exportObjectsToPNG(selectedObjects.length ? selectedObjects : objects, activeProject?.name || 'design', 2); } },
      { id: 'present', label: 'Iniciar Apresentação / Protótipo', category: 'Protótipo', run: () => setPresentOpen(true) },
    ],
    [workspace, prefs, zoomToFit, updateObjectsByIds, selectedIds, handleAutoLayoutToggle, handleGroupToggle, handleBooleanOp, selectedObjects, objects, activeProject, showToast]
  );

  const cropTarget = useMemo(
    () => objects.find((o) => o.id === cropTargetId) || null,
    [objects, cropTargetId]
  );

  return (
    <div
      className="h-screen w-screen overflow-hidden flex flex-col bg-[var(--bg-app)] text-[var(--text)]"
      onClick={() => {
        if (fileMenuOpen) setFileMenuOpen(false);
        if (contextMenu) setContextMenu(null);
      }}
    >
      {/* Hidden File Inputs */}
      <input
        ref={importInputRef}
        type="file"
        accept=".json,.svg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProjectFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={backupInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportProjectFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            Array.from(e.target.files).forEach((f) => loadImageFile(f));
          }
          e.target.value = '';
        }}
      />

      {view === 'home' ? (
        <HomeView
          projects={workspace.projects}
          activeProjectId={activeProject?.id || null}
          displayName={prefs.homeDisplayName || 'Forma Studio'}
          viewMode={prefs.homeViewMode || 'grid'}
          sortBy={prefs.homeSortBy || 'updated'}
          showTemplates={prefs.homeShowTemplates !== false}
          onChangeDisplayName={(name) => setPrefs((p) => ({ ...p, homeDisplayName: name }))}
          onChangeViewMode={(mode) => setPrefs((p) => ({ ...p, homeViewMode: mode }))}
          onChangeSortBy={(sort) => setPrefs((p) => ({ ...p, homeSortBy: sort }))}
          onChangeShowTemplates={(show) => setPrefs((p) => ({ ...p, homeShowTemplates: show }))}
          onOpenProject={(id) => {
            setWorkspace((ws) => ({ ...ws, activeProjectId: id }));
            setSelectedIds([]);
            setView('editor');
          }}
          onNewDesign={(templateId) => {
            const np = createNewProject(
              templateId ? `Novo ${templateId.replace(/-/g, ' ')}` : 'Novo Design',
              'design',
              templateId
            );
            setWorkspace((ws) => ({
              ...ws,
              activeProjectId: np.id,
              projects: [np, ...ws.projects],
            }));
            setSelectedIds([]);
            setView('editor');
          }}
          onNewFigJam={() => {
            const np = createNewProject('Novo Quadro', 'figjam', 'sticky-board');
            setWorkspace((ws) => ({
              ...ws,
              activeProjectId: np.id,
              projects: [np, ...ws.projects],
            }));
            setSelectedIds([]);
            setView('editor');
          }}
          onImport={() => importInputRef.current?.click()}
          onToggleFavorite={(id) =>
            setWorkspace((ws) => ({
              ...ws,
              projects: ws.projects.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p)),
            }))
          }
          onTogglePin={(id) => {
            setWorkspace((ws) => {
              const res = togglePinProject(ws.projects, id);
              if (res.status === 'limit') {
                showToast(`Limite de ${MAX_PINNED_PROJECTS} projetos fixados atingido`);
                return ws;
              }
              if (res.status === 'pinned') showToast('Projeto fixado no acesso rápido');
              if (res.status === 'unpinned') showToast('Projeto desafixado');
              return { ...ws, projects: res.projects };
            });
          }}
          onDuplicate={(id) => {
            const src = workspace.projects.find((p) => p.id === id);
            if (!src) return;
            const copy: ProjectItem = {
              ...deepClone(src),
              id: uid('proj'),
              name: `${src.name} (Cópia)`,
              pinned: false,
              pinnedAt: undefined,
              updatedAt: Date.now(),
            };
            setWorkspace((ws) => ({ ...ws, projects: [copy, ...ws.projects] }));
            showToast('Projeto duplicado');
          }}
          onTrash={(id) =>
            setWorkspace((ws) => ({
              ...ws,
              projects: ws.projects.map((p) => (p.id === id ? { ...p, trashed: true, pinned: false, pinnedAt: undefined } : p)),
            }))
          }
          onRestore={(id) =>
            setWorkspace((ws) => ({
              ...ws,
              projects: ws.projects.map((p) => (p.id === id ? { ...p, trashed: false } : p)),
            }))
          }
          onDeleteForever={(id) =>
            setWorkspace((ws) => ({
              ...ws,
              projects: ws.projects.filter((p) => p.id !== id),
            }))
          }
          onRename={(id, name) => {
            setWorkspace((ws) => ({
              ...ws,
              projects: ws.projects.map((p) => (p.id === id ? { ...p, name, updatedAt: Date.now() } : p)),
            }));
            showToast('Projeto renomeado');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onBackToEditor={() => setView('editor')}
        />
      ) : (
        <div className="h-[100dvh] w-screen relative overflow-hidden">
          {/* Full-Bleed Infinite Canvas Stage with Authentic Figma UI3 Floating Side Panels */}
          <div className="absolute inset-0 overflow-hidden">
            {!uiHidden && activeProject && activePage && (
              <SidePanel side="left" label="Camadas" defaultWidth={248}>
                <LeftPanel
                  headerSlot={
                    <div className="flex items-center gap-0.5">
                      <EditorMenuBar
                        groups={[
                          {
                            id: 'file',
                            label: 'Arquivo',
                            items: [
                              { label: 'Tela de Início', onSelect: () => setView('home') },
                              {
                                label: 'Novo design',
                                onSelect: () => {
                                  const np = createNewProject('Novo Design', 'design', 'liquid-glass');
                                  setWorkspace((ws) => ({ ...ws, activeProjectId: np.id, projects: [np, ...ws.projects] }));
                                  setSelectedIds([]);
                                },
                              },
                              null,
                              { label: 'Importar (.json / .svg)', onSelect: () => importInputRef.current?.click() },
                              { label: 'Salvar projeto (.json)', onSelect: () => activeProject && exportProjectJSON(activeProject) },
                              { label: 'Configurações da plataforma', onSelect: () => setSettingsOpen(true) },
                            ],
                          },
                          {
                            id: 'edit',
                            label: 'Editar',
                            items: [
                              { label: 'Desfazer', shortcut: 'Ctrl+Z', onSelect: undo },
                              { label: 'Refazer', shortcut: 'Ctrl+Y', onSelect: redo },
                              null,
                              { label: 'Copiar', shortcut: 'Ctrl+C', disabled: !selectedIds.length, onSelect: copySelected },
                              { label: 'Colar', shortcut: 'Ctrl+V', disabled: !clipboard, onSelect: pasteClipboard },
                              { label: 'Duplicar', shortcut: 'Ctrl+D', disabled: !selectedIds.length, onSelect: duplicateSelected },
                              {
                                label: 'Copiar estilo',
                                shortcut: 'Ctrl+Alt+C',
                                disabled: !selectedObjects.length,
                                onSelect: () => {
                                  const src = selectedObjects[0];
                                  if (!src) return;
                                  setCopiedStyle(deepClone({
                                    fill: src.fill,
                                    stroke: src.stroke,
                                    effects: src.effects,
                                    opacity: src.opacity,
                                    blendMode: src.blendMode,
                                    radius: src.radius,
                                    corners: src.corners,
                                    cornerSmoothing: src.cornerSmoothing,
                                    ts: src.ts,
                                  }));
                                  showToast('Estilo copiado');
                                },
                              },
                              {
                                label: 'Colar estilo',
                                shortcut: 'Ctrl+Alt+V',
                                disabled: !copiedStyle || !selectedIds.length,
                                onSelect: () => {
                                  if (!copiedStyle || !selectedIds.length) return;
                                  updateObjectsByIds(selectedIds, (o) => {
                                    if (copiedStyle.fill) o.fill = deepClone(copiedStyle.fill);
                                    if (copiedStyle.stroke) o.stroke = deepClone(copiedStyle.stroke);
                                    if (copiedStyle.effects) o.effects = deepClone(copiedStyle.effects);
                                    if (copiedStyle.opacity != null) o.opacity = copiedStyle.opacity;
                                    if (copiedStyle.blendMode) o.blendMode = copiedStyle.blendMode;
                                    if (copiedStyle.radius != null && o.type !== 'text') o.radius = copiedStyle.radius;
                                    if (copiedStyle.ts && o.type === 'text') o.ts = { ...(o.ts || {}), ...deepClone(copiedStyle.ts) };
                                  });
                                  showToast('Estilo colado');
                                },
                              },
                              null,
                              { label: 'Excluir seleção', shortcut: 'Del', disabled: !selectedIds.length, onSelect: deleteSelected },
                            ],
                          },
                          {
                            id: 'view',
                            label: 'Visualizar',
                            items: [
                              { label: 'Ajustar à tela', shortcut: 'Shift+1', onSelect: zoomToFit },
                              { label: 'Zoom 100%', shortcut: 'Shift+0', onSelect: () => handleZoomAction('1') },
                              { label: 'Aproximar', shortcut: 'Ctrl++', onSelect: () => handleZoomAction('in') },
                              { label: 'Afastar', shortcut: 'Ctrl+-', onSelect: () => handleZoomAction('out') },
                              null,
                              { label: prefs.showRulers ? 'Ocultar réguas' : 'Mostrar réguas', shortcut: 'Shift+R', onSelect: () => setPrefs((p) => ({ ...p, showRulers: !p.showRulers })) },
                              { label: uiHidden ? 'Mostrar interface' : 'Ocultar interface', shortcut: 'Ctrl+\\', onSelect: () => setUiHidden((v) => !v) },
                              { label: rightTab === 'inspect' ? 'Modo Design' : 'Modo Dev / Inspecionar', shortcut: 'Shift+D', onSelect: () => setRightTab((t) => (t === 'inspect' ? 'design' : 'inspect')) },
                            ],
                          },
                          {
                            id: 'object',
                            label: 'Objeto',
                            items: [
                              { label: 'Agrupar / Desagrupar', shortcut: 'Ctrl+G', disabled: !selectedIds.length, onSelect: handleGroupToggle },
                              { label: 'Auto Layout', shortcut: 'Shift+A', disabled: !selectedIds.length, onSelect: handleAutoLayoutToggle },
                              { label: 'Usar / Soltar máscara', shortcut: 'Ctrl+Alt+M', disabled: !selectedIds.length, onSelect: handleToggleMask },
                              null,
                              { label: 'Trazer para frente', shortcut: 'Ctrl+Shift+]', disabled: !selectedIds.length, onSelect: () => layerOrder('front') },
                              { label: 'Enviar para trás', shortcut: 'Ctrl+Shift+[', disabled: !selectedIds.length, onSelect: () => layerOrder('back') },
                              { label: 'Girar 90°', disabled: !selectedIds.length, onSelect: () => updateObjectsByIds(selectedIds, (o) => { o.rotation = ((o.rotation || 0) + 90) % 360; }) },
                              { label: 'Inverter horizontal', shortcut: 'Shift+H', disabled: !selectedIds.length, onSelect: () => updateObjectsByIds(selectedIds, (o) => { o.flipX = !o.flipX; }) },
                              { label: 'Inverter vertical', shortcut: 'Shift+V', disabled: !selectedIds.length, onSelect: () => updateObjectsByIds(selectedIds, (o) => { o.flipY = !o.flipY; }) },
                            ],
                          },
                          {
                            id: 'vector',
                            label: 'Vetor',
                            items: [
                              { label: 'Editar nós e curvas Bézier', shortcut: 'Enter', disabled: selectedIds.length !== 1, onSelect: startEditVector },
                              { label: 'Ferramenta Caneta', shortcut: 'P', onSelect: () => setActiveTool('pen') },
                              { label: 'Ferramenta Lápis', shortcut: 'Shift+P', onSelect: () => setActiveTool('pencil') },
                              null,
                              { label: 'União booleana', shortcut: 'Alt+Shift+U', disabled: selectedIds.length < 2, onSelect: () => handleBooleanOp('union') },
                              { label: 'Subtrair', shortcut: 'Alt+Shift+S', disabled: selectedIds.length < 2, onSelect: () => handleBooleanOp('subtract') },
                              { label: 'Interseção', shortcut: 'Alt+Shift+I', disabled: selectedIds.length < 2, onSelect: () => handleBooleanOp('intersect') },
                              { label: 'Excluir sobreposição', shortcut: 'Alt+Shift+E', disabled: selectedIds.length < 2, onSelect: () => handleBooleanOp('exclude') },
                              { label: 'Nivelar (Flatten)', shortcut: 'Alt+Shift+F', disabled: !selectedIds.length, onSelect: () => handleBooleanOp('flatten') },
                            ],
                          },
                          {
                            id: 'export',
                            label: 'Exportar',
                            items: [
                              { label: 'Exportar SVG', onSelect: () => exportObjectsToSVG(selectedObjects.length ? selectedObjects : objects, activeProject?.name || 'design') },
                              { label: 'Exportar PNG 2x', onSelect: () => { void exportObjectsToPNG(selectedObjects.length ? selectedObjects : objects, activeProject?.name || 'design', 2); } },
                              {
                                label: `Exportar todos os Slices (${objects.filter((o) => o.type === 'slice').length})`,
                                disabled: objects.filter((o) => o.type === 'slice').length === 0,
                                onSelect: () => {
                                  void exportAllSlicesZip(objects, activeProject?.name || 'design').then((n) => {
                                    showToast(n ? `${n} slice(s) exportados em .zip` : 'Nenhum slice encontrado');
                                  });
                                },
                              },
                              null,
                              { label: 'Baixar código + dados (.zip)', onSelect: () => { void downloadFullSourceZip(workspace, prefs).then(({ fileCount }) => showToast(`Pacote completo baixado (${fileCount} arquivos)`)); } },
                            ],
                          },
                          {
                            id: 'help',
                            label: 'Ajuda',
                            items: [
                              { label: 'Ações rápidas', shortcut: 'Ctrl+/', onSelect: () => setPaletteOpen(true) },
                              { label: 'Atalhos de teclado', shortcut: '?', onSelect: () => setShortcutsOpen(true) },
                            ],
                          },
                        ] satisfies MenuGroup[]}
                      />
                      <button
                        type="button"
                        onClick={() => setView('home')}
                        aria-label="Voltar para Tela de Início"
                        title="Tela de Início"
                        className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                      >
                        <Home className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  }
                  projectTitle={activeProject?.name || ''}
                  onRenameProject={(name) => {
                    setWorkspace((ws) => ({
                      ...ws,
                      projects: ws.projects.map((p) =>
                        p.id === activeProject?.id ? { ...p, name, updatedAt: Date.now() } : p
                      ),
                    }));
                  }}
                  pages={activeProject.pages}
                  activePageId={activePage.id}
                  objects={objects}
                  selectedIds={selectedIds}
                  savedComponents={workspace.savedComponents || []}
                  onSelectPage={(pgId) => {
                    setWorkspace((ws) => ({
                      ...ws,
                      projects: ws.projects.map((p) =>
                        p.id === activeProject.id ? { ...p, activePageId: pgId } : p
                      ),
                    }));
                    setSelectedIds([]);
                  }}
                  onAddPage={() => {
                    const newPg = {
                      id: uid('pg'),
                      name: `Página ${activeProject.pages.length + 1}`,
                      objects: [],
                      guides: [],
                    };
                    setWorkspace((ws) => ({
                      ...ws,
                      projects: ws.projects.map((p) =>
                        p.id === activeProject.id
                          ? { ...p, activePageId: newPg.id, pages: [...p.pages, newPg] }
                          : p
                      ),
                    }));
                    setSelectedIds([]);
                  }}
                  onRenamePage={(pgId, name) =>
                    setWorkspace((ws) => ({
                      ...ws,
                      projects: ws.projects.map((p) =>
                        p.id === activeProject.id
                          ? { ...p, pages: p.pages.map((pg) => (pg.id === pgId ? { ...pg, name } : pg)) }
                          : p
                      ),
                    }))
                  }
                  onSelectObjects={setSelectedIds}
                  onToggleVisible={(id) => updateObjectsByIds([id], (o) => { o.visible = !o.visible; })}
                  onToggleLocked={(id) => updateObjectsByIds([id], (o) => { o.locked = !o.locked; })}
                  onDeleteObject={(id) => {
                    setPageObjects((prev) => prev.filter((o) => o.id !== id));
                    setSelectedIds((prev) => prev.filter((sid) => sid !== id));
                  }}
                  onRenameObject={(id, name) => updateObjectsByIds([id], (o) => { o.name = name; })}
                  onLayerMove={(dir) => layerOrder(dir)}
                  onReorderLayer={(dragId, targetId) => {
                    setPageObjects((prev) => {
                      const arr = [...prev];
                      const from = arr.findIndex((o) => o.id === dragId);
                      const to = arr.findIndex((o) => o.id === targetId);
                      if (from < 0 || to < 0) return arr;
                      const [moved] = arr.splice(from, 1);
                      arr.splice(to, 0, moved);
                      return arr;
                    });
                  }}
                  onInsertAsset={(assetId) => {
                    const asset = BUILTIN_ASSETS.find((a) => a.id === assetId);
                    if (!asset) return;
                    addObject(asset.build(Math.round(280 - panX * 0.2), Math.round(180 - panY * 0.2)));
                    showToast(`${asset.name} inserido`);
                  }}
                  onInsertSavedComponent={(comp) => {
                    addObject({ ...deepClone(comp.object), id: uid('obj'), x: 260, y: 180 });
                    showToast(`${comp.name} inserido`);
                  }}
                  onDeleteSavedComponent={(compId) =>
                    setWorkspace((ws) => ({
                      ...ws,
                      savedComponents: (ws.savedComponents || []).filter((c) => c.id !== compId),
                    }))
                  }
                  onSaveSelectionAsComponent={handleSaveAsComponent}
                  onApplyColorSwatch={(hex) => {
                    if (!selectedIds.length) {
                      showToast('Selecione uma camada para aplicar a cor');
                      return;
                    }
                    updateObjectsByIds(selectedIds, (o) => {
                      o.fill = { ...o.fill, enabled: true, type: 'solid', color: hex, opacity: o.fill.opacity || 100 };
                    });
                    showToast(`Cor ${hex} aplicada`);
                  }}
                  onApplyGradientPreset={(c1, c2, angle) => {
                    if (!selectedIds.length) {
                      showToast('Selecione uma camada para aplicar o gradiente');
                      return;
                    }
                    updateObjectsByIds(selectedIds, (o) => {
                      o.fill = { ...o.fill, enabled: true, type: 'linear', color: c1, color2: c2, angle, opacity: 100 };
                    });
                    showToast('Gradiente aplicado');
                  }}
                  onApplyStylePreset={(effects) => {
                    if (!selectedIds.length) {
                      showToast('Selecione uma camada para aplicar o estilo');
                      return;
                    }
                    updateObjectsByIds(selectedIds, (o) => {
                      o.effects = deepClone(effects);
                    });
                    showToast('Estilo aplicado');
                  }}
                  onInsertFramePreset={({ label, w, h }) => {
                    const centerX = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - w / 2);
                    const centerY = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - h / 2);
                    addObject(
                      makeBaseObject({
                        type: 'frame',
                        name: label,
                        x: centerX,
                        y: centerY,
                        w,
                        h,
                        clipContent: true,
                        fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
                      })
                    );
                    showToast(`Prancheta ${label} inserida`);
                  }}
                  activeTab={leftTab}
                  onChangeTab={setLeftTab}
                  defaultAccent={prefs.accent}
                  onInsertIcon={({ name, dataUrl, size, color, strokeWidth, filled }) => {
                    const centerX = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - size / 2);
                    const centerY = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - size / 2);
                    addObject(
                      makeBaseObject({
                        type: 'rect',
                        name: `Ícone ${name}`,
                        x: centerX,
                        y: centerY,
                        w: size,
                        h: size,
                        radius: 0,
                        fill: { enabled: false, color, opacity: 100, type: 'solid' },
                        stroke: { enabled: false, color, width: 1, style: 'solid', align: 'inside' },
                        src: dataUrl,
                        fit: 'contain',
                        iconName: name,
                        iconColor: color,
                        iconStrokeWidth: strokeWidth,
                        iconFilled: filled,
                      })
                    );
                    showToast(`Ícone ${name} inserido`);
                  }}
                  tools={
                    <SelectionTools
                      selected={selectedObjects}
                      objects={objects}
                      onUpdate={updateObjectsByIds}
                      onSetObjects={(fn) => setPageObjects(fn, true)}
                      onSelect={setSelectedIds}
                      onOrder={layerOrder}
                      onWrapFrame={() => handleWrapSelection('frame')}
                      onMatchSize={() => {
                        if (selectedObjects.length < 2) return showToast('Selecione 2+ camadas');
                        const { w, h } = selectedObjects[0];
                        updateObjectsByIds(selectedIds.slice(1), (o) => { o.w = w; o.h = h; });
                      }}
                      onCropImage={() => {
                        if (selectedObjects[0]?.src) setCropTargetId(selectedObjects[0].id);
                        else showToast('Selecione uma imagem');
                      }}
                      onFeedback={showToast}
                    />
                  }
                />
              </SidePanel>
            )}

            {/* Infinite Canvas Stage */}
            <div className="absolute inset-0 flex">
              <CanvasStage
                objects={objects}
                guides={guides}
                selectedIds={selectedIds}
                activeTool={activeTool}
                zoom={zoom}
                panX={panX}
                panY={panY}
                gridStyle={prefs.gridStyle}
                showRulers={prefs.showRulers}
                snapEnabled={prefs.snapEnabled}
                snapThreshold={prefs.snapThreshold}
                showSmartDistances={prefs.showSmartDistances}
                highQualityGlassWhileDragging={prefs.highQualityGlassWhileDragging}
                dragQuality={prefs.dragQuality || (prefs.highQualityGlassWhileDragging ? 'full' : 'ultra-fast')}
                viewportCulling={prefs.viewportCulling !== false}
                defaultFont={prefs.defaultFont}
                vectorEdit={vectorEdit}
                editingTextId={editingTextId}
                onSetEditingTextId={setEditingTextId}
                onSetVectorEdit={setVectorEdit}
                onFinishVector={finishVector}
                onSetView={(z, px, py) => {
                  setZoom(z);
                  setPanX(px);
                  setPanY(py);
                }}
                onSetTool={setActiveTool}
                onSelectObjects={setSelectedIds}
                onAddObject={addObject}
                onUpdateObjects={updateObjectsByIds}
                onCommitHistory={commitHistory}
                onOpenContextMenu={(x, y, targetId) => {
                  if (targetId && !selectedIds.includes(targetId)) {
                    setSelectedIds([targetId]);
                  }
                  setContextMenu({ x, y });
                }}
                onDropImageFiles={(files, wx, wy) => {
                  Array.from(files).forEach((f) => loadImageFile(f, wx, wy));
                }}
                formatPainterArmed={formatPainterArmed}
                onApplyFormatPainter={(targetId) => {
                  if (!copiedStyle) {
                    setFormatPainterArmed(false);
                    return;
                  }
                  updateObjectsByIds([targetId], (o) => {
                    if (o.locked) return;
                    if (copiedStyle.fill) o.fill = deepClone(copiedStyle.fill);
                    if (copiedStyle.stroke) o.stroke = deepClone(copiedStyle.stroke);
                    if (copiedStyle.effects) o.effects = deepClone(copiedStyle.effects);
                    if (copiedStyle.opacity != null) o.opacity = copiedStyle.opacity;
                    if (copiedStyle.blendMode) o.blendMode = copiedStyle.blendMode;
                    if (copiedStyle.radius != null && o.type !== 'text') o.radius = copiedStyle.radius;
                    if (copiedStyle.corners && o.type !== 'text') o.corners = [...copiedStyle.corners];
                    if (copiedStyle.cornerSmoothing != null) o.cornerSmoothing = copiedStyle.cornerSmoothing;
                    if (copiedStyle.ts && o.type === 'text') o.ts = { ...(o.ts || {}), ...deepClone(copiedStyle.ts) };
                  }, true);
                  setSelectedIds([targetId]);
                  setFormatPainterArmed(false);
                  showToast('Estilo aplicado');
                }}
                onDeleteObjectById={(id) => {
                  const target = objects.find((o) => o.id === id);
                  if (!target || target.locked) return;
                  setPageObjects((prev) => prev.filter((o) => o.id !== id), true);
                  setSelectedIds((prev) => prev.filter((x) => x !== id));
                  showToast(`${target.name} excluído`);
                }}
                wheelMode={prefs.wheelMode || 'pan'}
                invertWheel={Boolean(prefs.invertWheel)}
                middleButtonMode={prefs.middleButtonMode || 'pan'}
                doubleClickCanvas={prefs.doubleClickCanvas || 'text'}
                onMiddleDoubleClick={zoomToFit}
                onDoubleClickCanvas={(wx, wy) => {
                  const newTxt = makeBaseObject({
                    type: 'text',
                    name: 'Texto',
                    x: wx,
                    y: wy - 14,
                    w: 180,
                    h: 34,
                    text: 'Digite aqui',
                    fontSize: 20,
                    fill: { enabled: true, color: prefs.theme === 'light' ? '#141322' : '#FFFFFF', opacity: 100, type: 'solid' },
                    ts: { font: prefs.defaultFont, size: 20, weight: 500, lh: 135, auto: 'w' },
                  });
                  addObject(newTxt, true);
                }}
              />

              {/* UI3 Floating Bottom Toolbar Dock — All Tools Inside! */}
              <ToolbarDock
                activeTool={activeTool}
                devMode={rightTab === 'inspect'}
                formatPainterArmed={formatPainterArmed}
                onSelectTool={(tool) => {
                  setFormatPainterArmed(false);
                  setActiveTool(tool);
                }}
                onInsertUiKitItem={(presetId) => {
                  const kit = UI_KIT_PRESETS.find((k) => k.id === presetId);
                  if (!kit) return;
                  const items = kit.build(280, 180, prefs.accent);
                  setPageObjects((prev) => [...prev, ...items], true);
                  setSelectedIds(items.map((it) => it.id));
                  setActiveTool('select');
                  showToast(`${kit.label} adicionado`);
                }}
                onToggleFormatPainter={() => {
                  if (formatPainterArmed) {
                    setFormatPainterArmed(false);
                    return;
                  }
                  const src = selectedObjects[0];
                  if (!src) {
                    showToast('Selecione uma camada para copiar o estilo');
                    return;
                  }
                  setCopiedStyle(deepClone({
                    fill: src.fill,
                    stroke: src.stroke,
                    effects: src.effects,
                    opacity: src.opacity,
                    blendMode: src.blendMode,
                    radius: src.radius,
                    corners: src.corners,
                    cornerSmoothing: src.cornerSmoothing,
                    ts: src.ts,
                  }));
                  setFormatPainterArmed(true);
                  showToast('Clique em outra camada para aplicar o estilo');
                }}
                onInsertShapePreset={(presetKey) => {
                  const preset = SHAPE_PRESETS[presetKey];
                  if (!preset) return;
                  addObject(
                    makeBaseObject({
                      type: preset.innerRatio ? 'star' : 'polygon',
                      name: preset.label,
                      x: 320,
                      y: 200,
                      w: 140,
                      h: 140,
                      sides: preset.sides,
                      innerRatio: preset.innerRatio,
                      clip: preset.clip,
                      shapePreset: presetKey,
                      fill: { enabled: true, color: prefs.accent, opacity: 100, type: 'solid' },
                    })
                  );
                  showToast(`${preset.label} adicionado`);
                }}
                onPickImage={() => imageInputRef.current?.click()}
                onInsertStickyNote={() => {
                  addObject(
                    makeBaseObject({
                      type: 'rect',
                      name: 'Nota adesiva',
                      x: 300,
                      y: 190,
                      w: 180,
                      h: 180,
                      radius: 8,
                      fill: { enabled: true, color: '#FDE047', opacity: 100, type: 'solid' },
                      effects: [createDefaultEffect('drop-shadow')],
                    })
                  );
                  showToast('Nota adesiva adicionada');
                }}
                onOpenCommandPalette={() => setPaletteOpen(true)}
                onToggleDevMode={() => setRightTab((t) => (t === 'inspect' ? 'design' : 'inspect'))}
                onOpenIconsTab={() => {
                  setUiHidden(false);
                  setLeftTab('icons');
                }}
                onOpenGenerators={(tab) => {
                  setGeneratorsTab(tab || 'wave');
                  setGeneratorsOpen(true);
                }}
              />
            </div>

            {!uiHidden && activeProject && (
              <SidePanel side="right" label="Propriedades" defaultWidth={280}>
                <RightInspector
                  headerSlot={
                    <div className="flex items-center justify-between gap-1 w-full">
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          aria-label="Desfazer (Ctrl+Z)"
                          title="Desfazer (Ctrl+Z)"
                          onClick={undo}
                          className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Refazer (Ctrl+Y)"
                          title="Refazer (Ctrl+Y)"
                          onClick={redo}
                          className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                        >
                          <Redo2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Atalhos de teclado"
                          title="Atalhos de teclado (?)"
                          onClick={() => setShortcutsOpen(true)}
                          className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                        >
                          <Keyboard className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Configurações"
                          title="Configurações"
                          onClick={() => setSettingsOpen(true)}
                          className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Apresentar protótipo"
                          title="Apresentar protótipo"
                          onClick={() => setPresentOpen(true)}
                          className="w-6 h-6 rounded-[6px] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text)] transition-colors"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            exportObjectsToSVG(selectedObjects.length ? selectedObjects : objects, activeProject?.name || 'design');
                            showToast('SVG exportado');
                          }}
                          className="h-6 px-2.5 rounded-[6px] text-white text-[10.5px] font-semibold whitespace-nowrap shrink-0 hover:opacity-95 active:scale-95 transition-all"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          Exportar
                        </button>
                      </div>
                    </div>
                  }
                  pageBg={prefs.canvasBg || (prefs.theme === 'light' ? '#E5E5E5' : '#1E1E1E')}
                  onChangePageBg={(hex) => setPrefs((p) => ({ ...p, canvasBg: hex }))}
                  tab={rightTab}
                  onChangeTab={setRightTab}
                  zoom={zoom}
                  onZoomAction={handleZoomAction}
                  pages={activeProject.pages}
                selectedObjects={selectedObjects}
                allObjects={objects}
                onUpdateObjects={updateObjectsByIds}
                onAlign={handleAlign}
                onDistribute={handleDistribute}
                onBooleanOp={handleBooleanOp}
                onToggleMask={handleToggleMask}
                onGroupToggle={handleGroupToggle}
                onEditVector={startEditVector}
                onCropImage={() => {
                  if (selectedObjects[0]?.src) setCropTargetId(selectedObjects[0].id);
                  else showToast('Selecione uma imagem');
                }}
                onDuplicateGrid={() => {
                  if (!selectedObjects.length) return;
                  const b = getBounds(selectedObjects);
                  const extras: CanvasObject[] = [];
                  for (let r = 0; r < 3; r++) {
                    for (let c = 0; c < 3; c++) {
                      if (r === 0 && c === 0) continue;
                      selectedObjects.forEach((o) => {
                        extras.push({
                          ...deepClone(o),
                          id: uid('obj'),
                          groupId: undefined,
                          x: o.x + c * (b.w + 16),
                          y: o.y + r * (b.h + 16),
                        });
                      });
                    }
                  }
                  setPageObjects((prev) => [...prev, ...extras]);
                  showToast('Grade 3×3 criada');
                }}
                onMatchSize={() => {
                  if (selectedObjects.length < 2) return showToast('Selecione 2+ camadas');
                  const { w, h } = selectedObjects[0];
                  updateObjectsByIds(
                    selectedIds.slice(1),
                    (o) => {
                      o.w = w;
                      o.h = h;
                    }
                  );
                }}
                onSwapColors={() =>
                  updateObjectsByIds(selectedIds, (o) => {
                    const tmp = o.fill.color;
                    o.fill.color = o.stroke.color;
                    o.stroke.color = tmp;
                  })
                }
                activeTool={activeTool}
                onSelectTool={(tool) => {
                  setFormatPainterArmed(false);
                  setActiveTool(tool);
                }}
                onOpenIconsTab={() => {
                  setUiHidden(false);
                  setLeftTab('icons');
                }}
                onOpenGenerators={(tab) => {
                  setGeneratorsTab(tab || 'wave');
                  setGeneratorsOpen(true);
                }}
                onCenterInCanvas={() => {
                  if (!selectedObjects.length) return;
                  const b = getBounds(selectedObjects);
                  const cx = (window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom);
                  const cy = (window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom);
                  const dx = Math.round(cx - (b.x + b.w / 2));
                  const dy = Math.round(cy - (b.y + b.h / 2));
                  updateObjectsByIds(selectedIds, (o) => {
                    if (o.locked) return;
                    o.x += dx;
                    o.y += dy;
                  });
                  showToast('Centralizado no canvas');
                }}
                onFitToFrame={() => {
                  const first = selectedObjects[0];
                  if (!first) return;
                  const cx = first.x + first.w / 2;
                  const cy = first.y + first.h / 2;
                  const parent = objects
                    .slice()
                    .reverse()
                    .find(
                      (f) =>
                        f.id !== first.id &&
                        (f.type === 'frame' || f.type === 'section') &&
                        cx >= f.x &&
                        cx <= f.x + f.w &&
                        cy >= f.y &&
                        cy <= f.y + f.h
                    );
                  if (!parent) {
                    showToast('Coloque a camada dentro de um frame');
                    return;
                  }
                  updateObjectsByIds([first.id], (o) => {
                    o.x = parent.x;
                    o.y = parent.y;
                    o.w = parent.w;
                    o.h = parent.h;
                  });
                  showToast(`Ajustado a ${parent.name}`);
                }}
                onDuplicateRadial={() => {
                  if (!selectedObjects.length) return;
                  const b = getBounds(selectedObjects);
                  const radius = Math.max(80, Math.round(Math.max(b.w, b.h) * 1.15));
                  const originX = b.x + b.w / 2;
                  const originY = b.y + b.h / 2;
                  const extras: CanvasObject[] = [];
                  for (let i = 1; i < 6; i++) {
                    const ang = (i * Math.PI * 2) / 6;
                    const ox = Math.cos(ang) * radius;
                    const oy = Math.sin(ang) * radius;
                    selectedObjects.forEach((o) => {
                      extras.push({
                        ...deepClone(o),
                        id: uid('obj'),
                        groupId: undefined,
                        x: Math.round(originX + ox - b.w / 2 + (o.x - b.x)),
                        y: Math.round(originY + oy - b.h / 2 + (o.y - b.y)),
                        rotation: ((o.rotation || 0) + i * 60) % 360,
                      });
                    });
                  }
                  setPageObjects((prev) => [...prev, ...extras], true);
                  showToast('Duplicação radial 6× criada');
                }}
                onInsertGlassShape={(kind) => {
                  const cx = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom));
                  const cy = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom));
                  const cfg: Record<
                    'card' | 'lens' | 'pill' | 'prism',
                    { name: string; type: 'rect' | 'ellipse'; w: number; h: number; r: number; fx: Partial<ReturnType<typeof createDefaultEffect>> }
                  > = {
                    card: {
                      name: 'Card Vidro',
                      type: 'rect',
                      w: 280,
                      h: 170,
                      r: 24,
                      fx: { warpMode: 'bezel', lens: 68, refraction: 85, frost: 6, dispersion: 58, glassOpacity: 12, innerGlare: 22, caustics: 18 },
                    },
                    lens: {
                      name: 'Lupa de Vidro',
                      type: 'ellipse',
                      w: 170,
                      h: 170,
                      r: 999,
                      fx: { warpMode: 'convex', lens: 120, refraction: 100, frost: 0, dispersion: 68, glassOpacity: 2, depth: 32, innerGlare: 48, caustics: 26, thickness: 8 },
                    },
                    pill: {
                      name: 'Pílula Vidro',
                      type: 'rect',
                      w: 210,
                      h: 64,
                      r: 999,
                      fx: { warpMode: 'wave', lens: 78, refraction: 90, frost: 4, dispersion: 52, glassOpacity: 10, distortion: 14, wave: 38, innerGlare: 32 },
                    },
                    prism: {
                      name: 'Prisma Vidro',
                      type: 'rect',
                      w: 220,
                      h: 150,
                      r: 20,
                      fx: { warpMode: 'prism', lens: 92, refraction: 95, frost: 3, dispersion: 100, iridescence: 72, glassOpacity: 10, rim: 3, rimColor: '#67E8F9', thickness: 6 },
                    },
                  };
                  const spec = cfg[kind];
                  const obj = makeBaseObject({
                    type: spec.type,
                    name: spec.name,
                    x: Math.round(cx - spec.w / 2),
                    y: Math.round(cy - spec.h / 2),
                    w: spec.w,
                    h: spec.h,
                    radius: spec.r,
                    fill: { enabled: true, color: '#FFFFFF', opacity: 6, type: 'solid' },
                    stroke: { enabled: true, color: '#FFFFFF', width: 1, style: 'solid' },
                    effects: [{ ...createDefaultEffect('glass'), ...spec.fx }],
                  });
                  addObject(obj, true);
                  showToast(`${spec.name} inserido`);
                }}
                onExportSVG={() => {
                  exportObjectsToSVG(
                    selectedObjects.length ? selectedObjects : objects,
                    activeProject.name
                  );
                  showToast('SVG exportado');
                }}
                onExportPNG={() => {
                  void exportObjectsToPNG(
                    selectedObjects.length ? selectedObjects : objects,
                    activeProject.name,
                    2
                  ).then((ok) => showToast(ok ? 'PNG 2x exportado' : 'Falha ao exportar PNG'));
                }}
                onExportAllSlices={() => {
                  void exportAllSlicesZip(objects, activeProject.name).then((n) => {
                    showToast(n ? `${n} arquivo(s) de slice exportados em .zip` : 'Nenhum slice nesta página');
                  });
                }}
                sliceCount={objects.filter((o) => o.type === 'slice').length}
                hasCopiedStyle={!!copiedStyle}
                onCopyStyle={() => {
                  const src = selectedObjects[0];
                  if (!src) return;
                  setCopiedStyle(deepClone({
                    fill: src.fill,
                    stroke: src.stroke,
                    effects: src.effects,
                    opacity: src.opacity,
                    blendMode: src.blendMode,
                    radius: src.radius,
                    corners: src.corners,
                    cornerSmoothing: src.cornerSmoothing,
                    ts: src.ts,
                  }));
                  showToast('Estilo copiado');
                }}
                onPasteStyle={() => {
                  if (!copiedStyle || !selectedIds.length) return;
                  updateObjectsByIds(selectedIds, (o) => {
                    if (copiedStyle.fill) o.fill = deepClone(copiedStyle.fill);
                    if (copiedStyle.stroke) o.stroke = deepClone(copiedStyle.stroke);
                    if (copiedStyle.effects) o.effects = deepClone(copiedStyle.effects);
                    if (copiedStyle.opacity != null) o.opacity = copiedStyle.opacity;
                    if (copiedStyle.blendMode) o.blendMode = copiedStyle.blendMode;
                    if (copiedStyle.radius != null && o.type !== 'text') o.radius = copiedStyle.radius;
                    if (copiedStyle.corners && o.type !== 'text') o.corners = [...copiedStyle.corners];
                    if (copiedStyle.cornerSmoothing != null) o.cornerSmoothing = copiedStyle.cornerSmoothing;
                    if (copiedStyle.ts && o.type === 'text') o.ts = { ...(o.ts || {}), ...deepClone(copiedStyle.ts) };
                  });
                  showToast('Estilo colado');
                }}
                onPickImageForFill={() => imageInputRef.current?.click()}
                onCopyFeedback={showToast}
                />
              </SidePanel>
            )}
          </div>
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <div
          className="studio-popover fixed w-56 py-1.5 z-[950] text-[11px] max-h-[calc(100dvh-16px)] overflow-auto"
          style={{
            left: `${Math.max(8, Math.min(contextMenu.x, window.innerWidth - 232))}px`,
            top: `${Math.max(8, Math.min(contextMenu.y, window.innerHeight - 360))}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {[
            { label: 'Copiar', key: 'Ctrl+C', act: copySelected, off: !selectedIds.length },
            { label: 'Colar', key: 'Ctrl+V', act: pasteClipboard, off: !clipboard?.length },
            { label: 'Duplicar', key: 'Ctrl+D', act: duplicateSelected, off: !selectedIds.length },
            { label: 'Copiar como CSS', key: '', act: () => {
              if (!selectedObjects[0]) return;
              void navigator.clipboard?.writeText(generateObjectCSS(selectedObjects[0]));
              showToast('CSS copiado');
            }, off: !selectedObjects.length },
            null,
            { label: 'Trazer para frente', key: 'Ctrl+]', act: () => layerOrder('up'), off: !selectedIds.length },
            { label: 'Enviar para trás', key: 'Ctrl+[', act: () => layerOrder('down'), off: !selectedIds.length },
            { label: 'Primeiro plano', key: 'Ctrl+Shift+]', act: () => layerOrder('front'), off: !selectedIds.length },
            { label: 'Plano de fundo', key: 'Ctrl+Shift+[', act: () => layerOrder('back'), off: !selectedIds.length },
            null,
            { label: 'Agrupar / Desagrupar', key: 'Ctrl+G', act: handleGroupToggle, off: !selectedIds.length },
            { label: 'Envolver em Frame', key: '', act: () => handleWrapSelection('frame'), off: !selectedIds.length },
            { label: 'Editar pontos vetoriais', key: 'Enter', act: startEditVector, off: selectedIds.length !== 1 },
            { label: 'Usar / Soltar máscara', key: 'Ctrl+Alt+M', act: handleToggleMask, off: !selectedIds.length },
            null,
            { label: 'Inverter horizontal', key: 'Shift+H', act: () => updateObjectsByIds(selectedIds, (o) => { o.flipX = !o.flipX; }), off: !selectedIds.length },
            { label: 'Inverter vertical', key: 'Shift+V', act: () => updateObjectsByIds(selectedIds, (o) => { o.flipY = !o.flipY; }), off: !selectedIds.length },
            { label: 'Excluir', key: 'Del', act: deleteSelected, off: !selectedIds.length },
          ].map((item, i) =>
            item === null ? (
              <div key={`sep-${i}`} className="my-1 border-t border-[var(--border-subtle)]" />
            ) : (
              <button
                key={item.label}
                type="button"
                disabled={item.off}
                onClick={() => {
                  item.act();
                  setContextMenu(null);
                }}
                className="w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-[var(--accent)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text)]"
              >
                <span>{item.label}</span>
                {item.key && <span className="text-[10px] opacity-60 font-mono-num">{item.key}</span>}
              </button>
            )
          )}
        </div>
      )}

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        prefs={prefs}
        onChange={setPrefs}
        onClose={() => setSettingsOpen(false)}
        onDownloadFullSourceZip={() => {
          void downloadFullSourceZip(workspace, prefs)
            .then(({ fileCount }) => {
              showToast(`Pacote completo baixado (${fileCount} arquivos)`);
            })
            .catch(() => {
              showToast('Erro ao gerar o pacote ZIP');
            });
        }}
        sourceFileCount={sourceFileCount}
        projectCount={workspace.projects.length}
        onDownloadOfflineApp={() => {
          downloadOfflineApp(workspace, prefs);
          showToast('Cópia offline baixada (.html)');
        }}
        onExportBackup={() => {
          exportWorkspaceBackup(workspace, prefs);
          showToast('Backup completo JSON exportado');
        }}
        onImportBackup={() => backupInputRef.current?.click()}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <CommandPalette
        open={paletteOpen}
        commands={commands}
        onClose={() => setPaletteOpen(false)}
      />

      <DesignGeneratorsModal
        open={generatorsOpen}
        initialTab={generatorsTab}
        defaultAccent={prefs.accent}
        selectedColor={selectedObjects[0]?.fill?.color}
        pageColors={Array.from(
          new Set(
            objects
              .flatMap((o) => [o.fill?.color, o.stroke?.color, o.iconColor])
              .filter((c): c is string => Boolean(c))
              .map((c) => c.toUpperCase())
          )
        )}
        hasSelection={selectedObjects.length > 0}
        onClose={() => setGeneratorsOpen(false)}
        onInsertSvgLayer={(name, dataUrl, w, h, color) => {
          const cx = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - w / 2);
          const cy = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - h / 2);
          addObject(
            makeBaseObject({
              type: 'rect',
              name,
              x: cx,
              y: cy,
              w,
              h,
              radius: 0,
              fill: { enabled: false, color, opacity: 100, type: 'solid' },
              stroke: { enabled: false, color, width: 1, style: 'solid', align: 'inside' },
              src: dataUrl,
              fit: 'contain',
            })
          );
          showToast(`${name} inserido`);
        }}
        onInsertShadeScale={(baseHex, shades) => {
          const gid = uid('grp');
          const startX = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - 310);
          const startY = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - 42);
          const items: CanvasObject[] = [];
          shades.forEach((s, i) => {
            items.push(
              makeBaseObject({
                type: 'rect',
                name: `Tom ${s.step} (${s.hex})`,
                groupId: gid,
                x: startX + i * 62,
                y: startY,
                w: 56,
                h: 64,
                radius: 8,
                fill: { enabled: true, color: s.hex, opacity: 100, type: 'solid' },
                stroke: { enabled: false, color: '#000000', width: 1, style: 'solid', align: 'inside' },
              })
            );
            items.push(
              makeBaseObject({
                type: 'text',
                name: `Hex ${s.step}`,
                groupId: gid,
                x: startX + i * 62,
                y: startY + 68,
                w: 56,
                h: 18,
                text: `${s.step}`,
                fontSize: 11,
                fontWeight: '600',
                fill: { enabled: true, color: '#E2E8F0', opacity: 100, type: 'solid' },
                ts: { size: 11, weight: '600', align: 'center', font: prefs.defaultFont },
              })
            );
          });
          setPageObjects((prev) => [...prev, ...items], true);
          setSelectedIds(items.map((o) => o.id));
          showToast(`Escala ${baseHex} inserida`);
        }}
        onInsertTypeScale={(steps) => {
          const gid = uid('grp');
          const startX = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - 220);
          let cursorY = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - 160);
          const items: CanvasObject[] = steps.map((s) => {
            const h = Math.max(22, Math.round(s.size * 1.3));
            const obj = makeBaseObject({
              type: 'text',
              name: `${s.label} (${s.size}px)`,
              groupId: gid,
              x: startX,
              y: cursorY,
              w: 440,
              h,
              text: `${s.label} — ${s.sample}`,
              fontSize: s.size,
              fontWeight: s.weight,
              fill: { enabled: true, color: '#F8FAFC', opacity: 100, type: 'solid' },
              ts: { size: s.size, weight: s.weight, lh: 125, font: prefs.defaultFont },
            });
            cursorY += h + 10;
            return obj;
          });
          setPageObjects((prev) => [...prev, ...items], true);
          setSelectedIds(items.map((o) => o.id));
          showToast('Escala tipográfica inserida');
        }}
        onInsertBadge={({ text, bg, fg, pill, dot }) => {
          const gid = uid('grp');
          const w = Math.max(92, Math.round(text.length * 9 + (dot ? 44 : 30)));
          const h = 34;
          const x = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - w / 2);
          const y = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - h / 2);
          const items: CanvasObject[] = [
            makeBaseObject({
              type: 'rect',
              name: `Selo ${text}`,
              groupId: gid,
              x,
              y,
              w,
              h,
              radius: pill ? 999 : 8,
              fill: { enabled: true, color: bg, opacity: 100, type: 'solid' },
              stroke: { enabled: false, color: fg, width: 1, style: 'solid', align: 'inside' },
            }),
            ...(dot
              ? [
                  makeBaseObject({
                    type: 'ellipse' as const,
                    name: 'Indicador',
                    groupId: gid,
                    x: x + 13,
                    y: y + 13,
                    w: 8,
                    h: 8,
                    radius: 999,
                    fill: { enabled: true, color: fg, opacity: 95, type: 'solid' as const },
                    stroke: { enabled: false, color: fg, width: 1, style: 'solid' as const, align: 'inside' as const },
                  }),
                ]
              : []),
            makeBaseObject({
              type: 'text',
              name: `Texto ${text}`,
              groupId: gid,
              x: x + (dot ? 26 : 12),
              y: y + 8,
              w: w - (dot ? 36 : 24),
              h: 18,
              text,
              fontSize: 12,
              fontWeight: '700',
              fill: { enabled: true, color: fg, opacity: 100, type: 'solid' },
              ts: { size: 12, weight: '700', ls: 0.6, align: 'center', font: prefs.defaultFont },
            }),
          ];
          setPageObjects((prev) => [...prev, ...items], true);
          setSelectedIds(items.map((o) => o.id));
          showToast(`Selo "${text}" inserido`);
        }}
        onInsertMockup={(kind, accent) => {
          const gid = uid('grp');
          const cx = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom));
          const cy = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom));
          const items: CanvasObject[] = [];
          if (kind === 'browser' || kind === 'macos') {
            const w = 640;
            const h = 400;
            const x = cx - w / 2;
            const y = cy - h / 2;
            items.push(
              makeBaseObject({
                type: 'frame',
                name: kind === 'browser' ? 'Mockup Navegador' : 'Mockup macOS',
                groupId: gid,
                x,
                y,
                w,
                h,
                radius: 14,
                clipContent: true,
                fill: { enabled: true, color: '#0F172A', opacity: 100, type: 'solid' },
                stroke: { enabled: true, color: '#334155', width: 1.5, style: 'solid', align: 'inside' },
              }),
              makeBaseObject({
                type: 'rect',
                name: 'Barra Superior',
                groupId: gid,
                x,
                y,
                w,
                h: 38,
                fill: { enabled: true, color: '#1E293B', opacity: 100, type: 'solid' },
              }),
              ...['#EF4444', '#F59E0B', '#10B981'].map((c, i) =>
                makeBaseObject({
                  type: 'ellipse',
                  name: `Botão ${i + 1}`,
                  groupId: gid,
                  x: x + 14 + i * 18,
                  y: y + 13,
                  w: 11,
                  h: 11,
                  radius: 999,
                  fill: { enabled: true, color: c, opacity: 100, type: 'solid' },
                })
              )
            );
            if (kind === 'browser') {
              items.push(
                makeBaseObject({
                  type: 'rect',
                  name: 'Barra URL',
                  groupId: gid,
                  x: x + 110,
                  y: y + 8,
                  w: w - 180,
                  h: 22,
                  radius: 6,
                  fill: { enabled: true, color: '#0F172A', opacity: 100, type: 'solid' },
                }),
                makeBaseObject({
                  type: 'text',
                  name: 'URL',
                  groupId: gid,
                  x: x + 122,
                  y: y + 12,
                  w: 220,
                  h: 14,
                  text: 'https://formastudio.app',
                  fontSize: 10,
                  fill: { enabled: true, color: '#94A3B8', opacity: 100, type: 'solid' },
                  ts: { size: 10, weight: '500', font: prefs.defaultFont },
                })
              );
            }
          } else if (kind === 'phone') {
            const w = 260;
            const h = 520;
            const x = cx - w / 2;
            const y = cy - h / 2;
            items.push(
              makeBaseObject({
                type: 'frame',
                name: 'Mockup Smartphone',
                groupId: gid,
                x,
                y,
                w,
                h,
                radius: 36,
                clipContent: true,
                fill: { enabled: true, color: '#0F172A', opacity: 100, type: 'solid' },
                stroke: { enabled: true, color: '#475569', width: 4, style: 'solid', align: 'inside' },
              }),
              makeBaseObject({
                type: 'rect',
                name: 'Ilha Dinâmica',
                groupId: gid,
                x: x + 85,
                y: y + 12,
                w: 90,
                h: 20,
                radius: 999,
                fill: { enabled: true, color: '#020617', opacity: 100, type: 'solid' },
              }),
              makeBaseObject({
                type: 'rect',
                name: 'Card Hero',
                groupId: gid,
                x: x + 18,
                y: y + 54,
                w: w - 36,
                h: 140,
                radius: 16,
                fill: { enabled: true, color: accent, opacity: 100, type: 'linear', gradient: true, color2: '#7C3AED', angle: 135 },
              }),
              makeBaseObject({
                type: 'rect',
                name: 'Indicador Home',
                groupId: gid,
                x: x + 82,
                y: y + h - 18,
                w: 96,
                h: 4,
                radius: 999,
                fill: { enabled: true, color: '#64748B', opacity: 80, type: 'solid' },
              })
            );
          } else {
            const w = 300;
            const h = 210;
            const x = cx - w / 2;
            const y = cy - h / 2;
            items.push(
              makeBaseObject({
                type: 'rect',
                name: 'Card Perfil',
                groupId: gid,
                x,
                y,
                w,
                h,
                radius: 18,
                fill: { enabled: true, color: '#1E293B', opacity: 100, type: 'solid' },
                stroke: { enabled: true, color: '#334155', width: 1, style: 'solid', align: 'inside' },
              }),
              makeBaseObject({
                type: 'ellipse',
                name: 'Avatar',
                groupId: gid,
                x: x + 22,
                y: y + 22,
                w: 54,
                h: 54,
                radius: 999,
                fill: { enabled: true, color: accent, opacity: 100, type: 'linear', gradient: true, color2: '#EC4899', angle: 135 },
              }),
              makeBaseObject({
                type: 'text',
                name: 'Nome',
                groupId: gid,
                x: x + 90,
                y: y + 28,
                w: 180,
                h: 22,
                text: 'Designer Criativo',
                fontSize: 16,
                fontWeight: '700',
                fill: { enabled: true, color: '#F8FAFC', opacity: 100, type: 'solid' },
                ts: { size: 16, weight: '700', font: prefs.defaultFont },
              }),
              makeBaseObject({
                type: 'text',
                name: 'Bio',
                groupId: gid,
                x: x + 90,
                y: y + 52,
                w: 180,
                h: 18,
                text: 'UI/UX · Design Systems',
                fontSize: 12,
                fill: { enabled: true, color: '#94A3B8', opacity: 100, type: 'solid' },
                ts: { size: 12, weight: '400', font: prefs.defaultFont },
              }),
              makeBaseObject({
                type: 'rect',
                name: 'Botão Seguir',
                groupId: gid,
                x: x + 22,
                y: y + 146,
                w: w - 44,
                h: 38,
                radius: 10,
                fill: { enabled: true, color: accent, opacity: 100, type: 'solid' },
              }),
              makeBaseObject({
                type: 'text',
                name: 'Rótulo Botão',
                groupId: gid,
                x: x + 22,
                y: y + 156,
                w: w - 44,
                h: 18,
                text: 'Seguir perfil',
                fontSize: 13,
                fontWeight: '600',
                fill: { enabled: true, color: '#FFFFFF', opacity: 100, type: 'solid' },
                ts: { size: 13, weight: '600', align: 'center', font: prefs.defaultFont },
              })
            );
          }
          setPageObjects((prev) => [...prev, ...items], true);
          setSelectedIds(items.map((o) => o.id));
          showToast('Mockup inserido');
        }}
        onInsertTable={({ rows, cols, header, accent }) => {
          const gid = uid('grp');
          const cellW = 110;
          const cellH = 38;
          const startX = Math.round((window.innerWidth * 0.5 - panX) / Math.max(0.2, zoom) - (cols * cellW) / 2);
          const startY = Math.round((window.innerHeight * 0.5 - panY) / Math.max(0.2, zoom) - (rows * cellH) / 2);
          const items: CanvasObject[] = [];
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const isHead = header && r === 0;
              items.push(
                makeBaseObject({
                  type: 'rect',
                  name: `Célula ${r + 1},${c + 1}`,
                  groupId: gid,
                  x: startX + c * cellW,
                  y: startY + r * cellH,
                  w: cellW,
                  h: cellH,
                  fill: {
                    enabled: true,
                    color: isHead ? accent : r % 2 === 0 ? '#1E293B' : '#161E2E',
                    opacity: 100,
                    type: 'solid',
                  },
                  stroke: { enabled: true, color: '#334155', width: 1, style: 'solid', align: 'inside' },
                }),
                makeBaseObject({
                  type: 'text',
                  name: `Texto ${r + 1},${c + 1}`,
                  groupId: gid,
                  x: startX + c * cellW + 8,
                  y: startY + r * cellH + 10,
                  w: cellW - 16,
                  h: 18,
                  text: isHead ? `Coluna ${c + 1}` : `Dado ${r}.${c + 1}`,
                  fontSize: 12,
                  fontWeight: isHead ? '600' : '400',
                  fill: { enabled: true, color: isHead ? '#FFFFFF' : '#CBD5E1', opacity: 100, type: 'solid' },
                  ts: { size: 12, weight: isHead ? '600' : '400', align: 'left', font: prefs.defaultFont },
                })
              );
            }
          }
          setPageObjects((prev) => [...prev, ...items], true);
          setSelectedIds(items.map((o) => o.id));
          showToast(`Tabela ${rows}×${cols} inserida`);
        }}
        onReplaceColor={(oldHex, newHex) => {
          let changed = 0;
          setPageObjects(
            (prev) =>
              prev.map((o) => {
                const clone = deepClone(o);
                let hit = false;
                if (matchHex(clone.fill?.color, oldHex)) {
                  clone.fill.color = newHex;
                  hit = true;
                }
                if (matchHex(clone.stroke?.color, oldHex)) {
                  clone.stroke.color = newHex;
                  hit = true;
                }
                if (clone.src?.startsWith('data:image/svg+xml') && matchHex(clone.iconColor, oldHex)) {
                  clone.src = recolorSvgDataUrl(clone.src, newHex, clone.iconStrokeWidth ?? 2, !!clone.iconFilled);
                  clone.iconColor = newHex;
                  hit = true;
                }
                if (hit) changed++;
                return clone;
              }),
            true
          );
          showToast(changed ? `${changed} camada(s) atualizada(s)` : 'Nenhuma camada usava essa cor');
        }}
        onApplyTextColor={(hex) => {
          updateObjectsByIds(selectedIds, (o) => {
            o.fill = { ...o.fill, enabled: true, color: hex };
          });
          showToast(`Cor ${hex} aplicada`);
        }}
      />

      {activeProject && (
        <PresentModal
          open={presentOpen}
          pages={activeProject.pages}
          initialPageId={activePage?.id || activeProject.pages[0].id}
          onClose={() => setPresentOpen(false)}
        />
      )}

      <CropModal
        object={cropTarget}
        onApply={(crop) => {
          if (cropTarget) {
            const old = cropTarget.crop || { x: 0, y: 0, w: 1, h: 1 };
            updateObjectsByIds([cropTarget.id], (o) => {
              o.w = Math.max(16, Math.round((o.w * crop.w) / Math.max(0.05, old.w)));
              o.h = Math.max(16, Math.round((o.h * crop.h) / Math.max(0.05, old.h)));
              o.crop = crop;
            });
            showToast('Imagem cortada');
          }
          setCropTargetId(null);
        }}
        onClose={() => setCropTargetId(null)}
      />

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="studio-popover fixed top-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-full text-[12px] font-medium z-[1200] pointer-events-none"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
