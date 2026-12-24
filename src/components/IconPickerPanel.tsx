import React, { useMemo, useState } from 'react';
import { icons, Search, X } from 'lucide-react';
import {
  buildSvgDataUrlFromElement,
  filterIcons,
  ICON_CATEGORIES,
  TOTAL_ICONS_COUNT,
  type IconCategory,
} from '../utils/iconCatalog';

export interface InsertIconPayload {
  name: string;
  dataUrl: string;
  size: number;
  color: string;
  strokeWidth: number;
  filled: boolean;
}

interface IconPickerPanelProps {
  onInsertIcon: (payload: InsertIconPayload) => void;
  defaultColor?: string;
}

const PAGE_SIZE = 120;
const QUICK_COLORS = ['#0D99FF', '#FFFFFF', '#111827', '#8B5CF6', '#EC4899', '#10B981', '#F59E0B', '#EF4444'];
const SIZE_OPTIONS = [32, 48, 64, 96, 128, 192];

export const IconPickerPanel: React.FC<IconPickerPanelProps> = ({
  onInsertIcon,
  defaultColor = '#0D99FF',
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<IconCategory>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [color, setColor] = useState(defaultColor);
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [filled, setFilled] = useState(false);
  const [size, setSize] = useState(64);

  const filtered = useMemo(() => filterIcons(query, category), [query, category]);
  const visible = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const remaining = Math.max(0, filtered.length - visible.length);

  const handleCategory = (cat: IconCategory) => {
    setCategory(cat);
    setVisibleCount(PAGE_SIZE);
  };

  const handleQuery = (val: string) => {
    setQuery(val);
    setVisibleCount(PAGE_SIZE);
  };

  const handlePick = (name: string, btn: HTMLButtonElement) => {
    const svgEl = btn.querySelector('svg');
    if (!svgEl) return;
    const dataUrl = buildSvgDataUrlFromElement(svgEl, color, strokeWidth, filled);
    onInsertIcon({ name, dataUrl, size, color, strokeWidth, filled });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Search + Count */}
      <div className="p-2.5 pb-2 border-b border-[var(--border-subtle)] space-y-2 shrink-0">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-semibold text-[var(--text)]">Ícones vetoriais</span>
          <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
            {filtered.length === TOTAL_ICONS_COUNT
              ? `${TOTAL_ICONS_COUNT.toLocaleString('pt-BR')} ícones`
              : `${filtered.length.toLocaleString('pt-BR')} / ${TOTAL_ICONS_COUNT.toLocaleString('pt-BR')}`}
          </span>
        </div>

        <div className="relative">
          <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Buscar ícones vetoriais"
            placeholder={`Buscar ${TOTAL_ICONS_COUNT.toLocaleString('pt-BR')} ícones (PT/EN)...`}
            value={query}
            onChange={(e) => handleQuery(e.target.value)}
            className="studio-input pl-7 pr-6 h-7"
          />
          {query && (
            <button
              type="button"
              aria-label="Limpar busca de ícones"
              onClick={() => handleQuery('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Category chips */}
        <div className="flex flex-wrap gap-1">
          {ICON_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategory(cat.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Quick customization controls */}
        <div className="pt-1.5 border-t border-[var(--border-subtle)] space-y-1.5">
          <div className="flex items-center gap-1.5">
            <label className="relative w-5 h-5 rounded border border-white/20 shrink-0 cursor-pointer overflow-hidden" style={{ backgroundColor: color }} title="Cor do ícone">
              <input
                type="color"
                aria-label="Cor do ícone"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              />
            </label>
            <div className="flex items-center gap-1 flex-1 min-w-0">
              {QUICK_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Cor rápida ${hex}`}
                  onClick={() => setColor(hex)}
                  className={`w-3.5 h-3.5 rounded-sm border shrink-0 transition-transform hover:scale-110 ${
                    color.toUpperCase() === hex.toUpperCase() ? 'border-[var(--accent)] scale-110' : 'border-black/25'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-[var(--text-sec)]">
            <span className="shrink-0">Traço</span>
            <input
              type="range"
              aria-label="Espessura do traço do ícone"
              min={1}
              max={3.5}
              step={0.25}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(parseFloat(e.target.value))}
              className="flex-1 min-w-0 accent-[var(--accent)]"
            />
            <span className="font-mono-num w-6 text-right shrink-0">{strokeWidth.toFixed(1)}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilled((v) => !v)}
              className={`flex-1 h-6 rounded text-[10px] font-medium border transition-colors ${
                filled
                  ? 'bg-[var(--accent-soft)] text-[var(--text)] border-[var(--accent)]'
                  : 'bg-[var(--bg-input)] text-[var(--text-sec)] border-transparent hover:bg-[var(--bg-hover)]'
              }`}
            >
              {filled ? 'Preenchido' : 'Contorno'}
            </button>
            <select
              aria-label="Tamanho ao inserir ícone"
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              className="studio-input h-6 w-16 text-[10px] font-mono-num px-1"
            >
              {SIZE_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}px
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Paginated Icon Grid */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {visible.length === 0 ? (
          <div className="py-10 px-3 text-center text-[11px] text-[var(--text-muted)]">
            Nenhum ícone encontrado para &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-5 gap-1">
              {visible.map((entry) => {
                const IconComp = icons[entry.name as keyof typeof icons];
                if (!IconComp) return null;
                return (
                  <button
                    key={entry.name}
                    type="button"
                    title={`${entry.name} — clique para inserir`}
                    aria-label={`Inserir ícone ${entry.name}`}
                    onClick={(e) => handlePick(entry.name, e.currentTarget)}
                    className="h-9 rounded-md bg-[var(--bg-input)] hover:bg-[var(--accent-soft)] hover:ring-1 hover:ring-[var(--accent)] flex items-center justify-center transition-colors"
                  >
                    <IconComp
                      size={18}
                      strokeWidth={strokeWidth}
                      color={color}
                      fill={filled ? color : 'none'}
                    />
                  </button>
                );
              })}
            </div>

            {remaining > 0 && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="w-full h-7 rounded-md bg-[var(--bg-input)] hover:bg-[var(--bg-hover)] text-[11px] font-medium text-[var(--text)]"
              >
                Mostrar mais ({remaining.toLocaleString('pt-BR')} restantes)
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
