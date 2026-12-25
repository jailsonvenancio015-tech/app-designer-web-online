import React, { useState } from 'react';
import {
  Code2,
  Component,
  Copy,
  History,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { CanvasObject } from '../types/editor';
import { generateObjectCSS } from '../utils/export';

type LibObj = CanvasObject & { comp?: string; inst?: string; styleId?: string };

interface LibItem<T> {
  id: string;
  name: string;
  data: T;
}

interface LibState {
  comps: LibItem<LibObj[]>[];
  colors: LibItem<{ fill: LibObj['fill']; stroke?: LibObj['stroke'] }>[];
  versions: LibItem<CanvasObject[]>[];
}

interface LibraryProps {
  selected: LibObj[];
  objects: LibObj[];
  onSetObjects: (fn: (prev: CanvasObject[]) => CanvasObject[]) => void;
  onSelect: (ids: string[]) => void;
  onFeedback?: (msg: string) => void;
}

const STORAGE_KEY = 'forma-library';
const genId = () => Math.random().toString(36).slice(2, 10);

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

export const Library: React.FC<LibraryProps> = ({
  selected,
  objects,
  onSetObjects,
  onSelect,
  onFeedback,
}) => {
  const [tab, setTab] = useState<'comps' | 'colors' | 'versions' | 'code'>('comps');
  const [msg, setMsg] = useState('');
  const [lib, setLib] = useState<LibState>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Partial<LibState>;
      return {
        comps: Array.isArray(parsed.comps) ? parsed.comps : [],
        colors: Array.isArray(parsed.colors) ? parsed.colors : [],
        versions: Array.isArray(parsed.versions) ? parsed.versions : [],
      };
    } catch {
      return { comps: [], colors: [], versions: [] };
    }
  });

  const notify = (text: string) => {
    setMsg(text);
    onFeedback?.(text);
  };

  const save = (next: LibState) => {
    setLib(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // storage quota reached
    }
  };

  const createComponent = () => {
    if (!selected.length) return;
    const id = genId();
    const minX = Math.min(...selected.map((o) => o.x));
    const minY = Math.min(...selected.map((o) => o.y));
    const data = selected.map((o) => ({
      ...clone(o),
      x: o.x - minX,
      y: o.y - minY,
      comp: id,
      inst: undefined,
    }));
    const name = selected.length === 1 ? selected[0].name : `Componente ${lib.comps.length + 1}`;
    onSetObjects((prev) =>
      prev.map((o) => (selected.some((s) => s.id === o.id) ? ({ ...o, comp: id } as CanvasObject) : o))
    );
    save({ ...lib, comps: [{ id, name, data }, ...lib.comps] });
    notify(`Componente "${name}" salvo`);
  };

  const insertInstance = (item: LibItem<LibObj[]>) => {
    const instId = genId();
    const offset = 28 + (Math.random() * 24) | 0;
    const copies = item.data.map((o) => ({
      ...clone(o),
      id: `inst-${genId()}`,
      x: o.x + 120 + offset,
      y: o.y + 100 + offset,
      comp: item.id,
      inst: instId,
    })) as CanvasObject[];
    onSetObjects((prev) => [...prev, ...copies]);
    onSelect(copies.map((c) => c.id));
    notify(`Instância de "${item.name}" inserida`);
  };

  const syncInstances = (compId: string) => {
    const master = objects.find((o) => o.comp === compId && !o.inst);
    if (!master) {
      notify('Mestre não encontrado nesta página');
      return;
    }
    let count = 0;
    onSetObjects((prev) =>
      prev.map((o) => {
        const lo = o as LibObj;
        if (lo.comp === compId && lo.inst) {
          count++;
          return {
            ...clone(master),
            id: o.id,
            x: o.x,
            y: o.y,
            comp: compId,
            inst: lo.inst,
          } as CanvasObject;
        }
        return o;
      })
    );
    notify(count ? `${count} instância(s) atualizada(s)` : 'Nenhuma instância encontrada');
  };

  const saveColorStyle = () => {
    const first = selected[0];
    if (!first) return;
    const id = genId();
    const label = first.fill?.color || '#0D99FF';
    save({
      ...lib,
      colors: [{ id, name: `${first.name} (${label})`, data: { fill: clone(first.fill), stroke: clone(first.stroke) } }, ...lib.colors],
    });
    notify('Estilo de cor salvo');
  };

  const applyColorStyle = (item: LibItem<{ fill: LibObj['fill']; stroke?: LibObj['stroke'] }>) => {
    if (!selected.length) return;
    const ids = new Set(selected.map((s) => s.id));
    onSetObjects((prev) =>
      prev.map((o) =>
        ids.has(o.id)
          ? ({ ...o, fill: clone(item.data.fill), styleId: item.id } as CanvasObject)
          : o
      )
    );
    notify(`Cor "${item.name}" aplicada`);
  };

  const redefineColorStyle = (item: LibItem<{ fill: LibObj['fill']; stroke?: LibObj['stroke'] }>) => {
    const first = selected[0];
    if (!first) return;
    const nextFill = clone(first.fill);
    const nextColors = lib.colors.map((c) =>
      c.id === item.id ? { ...c, data: { ...c.data, fill: nextFill } } : c
    );
    save({ ...lib, colors: nextColors });
    onSetObjects((prev) =>
      prev.map((o) => ((o as LibObj).styleId === item.id ? { ...o, fill: clone(nextFill) } : o))
    );
    notify('Estilo redefinido em todas as camadas');
  };

  const saveVersion = () => {
    const stamp = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const item: LibItem<CanvasObject[]> = {
      id: genId(),
      name: `Versão ${stamp}`,
      data: clone(objects),
    };
    save({ ...lib, versions: [item, ...lib.versions].slice(0, 20) });
    notify(`Snapshot salvo (${item.name})`);
  };

  const cssCode = selected[0]
    ? generateObjectCSS(selected[0])
    : '/* Selecione uma camada para visualizar o CSS */';

  const copyCss = async () => {
    try {
      await navigator.clipboard.writeText(cssCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = cssCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    notify('CSS copiado');
  };

  const tabBtn = (id: typeof tab, label: string, Icon: React.ComponentType<{ className?: string }>) => {
    const active = tab === id;
    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={() => setTab(id)}
        className={`flex-1 py-1.5 text-[10.5px] font-medium flex items-center justify-center gap-1 border-b-2 transition-colors whitespace-nowrap ${
          active
            ? 'border-[var(--accent)] text-[var(--text)]'
            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
        }`}
      >
        <Icon className="w-3 h-3" />
        <span>{label}</span>
      </button>
    );
  };

  return (
    <div className="space-y-2.5 pt-2 border-t border-[var(--border-subtle)]">
      <div role="tablist" className="flex items-center border-b border-[var(--border-subtle)]">
        {tabBtn('comps', 'Comp.', Component)}
        {tabBtn('colors', 'Cores', Palette)}
        {tabBtn('versions', 'Hist.', History)}
        {tabBtn('code', 'CSS', Code2)}
      </div>

      {tab === 'comps' && (
        <div className="space-y-2">
          <button
            type="button"
            disabled={!selected.length}
            onClick={createComponent}
            className="w-full h-8 px-3 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 border border-[var(--border)] hover:border-[var(--accent)] disabled:opacity-40 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Criar componente da seleção</span>
          </button>
          {lib.comps.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)] text-center py-2">
              Nenhum componente salvo localmente.
            </p>
          ) : (
            <div className="space-y-1.5">
              {lib.comps.map((c) => (
                <div
                  key={c.id}
                  className="p-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => insertInstance(c)}
                    className="text-left min-w-0 flex-1 text-[11px] font-medium truncate hover:text-[var(--accent)]"
                  >
                    {c.name}
                  </button>
                  <button
                    type="button"
                    title="Sincronizar instâncias com o mestre"
                    aria-label={`Sincronizar ${c.name}`}
                    onClick={() => syncInstances(c.id)}
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] text-[var(--text-sec)]"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    title="Remover componente"
                    aria-label={`Remover ${c.name}`}
                    onClick={() => save({ ...lib, comps: lib.comps.filter((x) => x.id !== c.id) })}
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'colors' && (
        <div className="space-y-2">
          <button
            type="button"
            disabled={!selected.length}
            onClick={saveColorStyle}
            className="w-full h-8 px-3 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 border border-[var(--border)] hover:border-[var(--accent)] disabled:opacity-40 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Salvar cor da seleção</span>
          </button>
          {lib.colors.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)] text-center py-2">
              Nenhum estilo de cor salvo.
            </p>
          ) : (
            <div className="space-y-1.5">
              {lib.colors.map((c) => (
                <div
                  key={c.id}
                  className="p-1.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center gap-2"
                >
                  <button
                    type="button"
                    title="Aplicar cor na seleção"
                    onClick={() => applyColorStyle(c)}
                    className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                    style={{ background: c.data.fill?.color || '#0D99FF' }}
                  />
                  <span className="text-[11px] truncate flex-1">{c.name}</span>
                  <button
                    type="button"
                    title="Atualizar estilo com a seleção atual"
                    disabled={!selected.length}
                    onClick={() => redefineColorStyle(c)}
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] disabled:opacity-40"
                  >
                    <RefreshCw className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remover ${c.name}`}
                    onClick={() => save({ ...lib, colors: lib.colors.filter((x) => x.id !== c.id) })}
                    className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'versions' && (
        <div className="space-y-2">
          <button
            type="button"
            onClick={saveVersion}
            className="w-full h-8 px-3 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 border border-[var(--border)] hover:border-[var(--accent)] transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            <span>Salvar snapshot da página</span>
          </button>
          {lib.versions.length === 0 ? (
            <p className="text-[11px] text-[var(--text-muted)] text-center py-2">
              Nenhuma versão salva ainda.
            </p>
          ) : (
            <div className="space-y-1.5">
              {lib.versions.map((v) => (
                <div
                  key={v.id}
                  className="p-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium truncate">{v.name}</div>
                    <div className="text-[10px] text-[var(--text-muted)] font-mono-num">
                      {v.data.length} camada(s)
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      title="Restaurar esta versão"
                      aria-label={`Restaurar ${v.name}`}
                      onClick={() => {
                        onSetObjects(() => clone(v.data));
                        notify(`${v.name} restaurada`);
                      }}
                      className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] text-[var(--text-sec)]"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover ${v.name}`}
                      onClick={() => save({ ...lib, versions: lib.versions.filter((x) => x.id !== v.id) })}
                      className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500/15 text-[var(--text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'code' && (
        <div className="space-y-2">
          <pre className="p-2.5 rounded-xl bg-[var(--bg-panel-alt)] border border-[var(--border-subtle)] text-[10px] font-mono-num overflow-x-auto max-h-40 whitespace-pre-wrap text-[var(--text-sec)]">
            {cssCode}
          </pre>
          <button
            type="button"
            disabled={!selected.length}
            onClick={() => void copyCss()}
            className="w-full h-8 px-3 rounded-full text-[11px] font-medium flex items-center justify-center gap-1.5 border border-[var(--border)] hover:border-[var(--accent)] disabled:opacity-40 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar CSS</span>
          </button>
        </div>
      )}

      {msg && (
        <div className="text-[10.5px] text-[var(--text-muted)] text-center pt-0.5" role="status">
          {msg}
        </div>
      )}
    </div>
  );
};
