import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import {
  filterFonts,
  findFontMeta,
  FONT_CATEGORY_LABELS,
  loadGoogleFont,
  loadRecentFonts,
  pushRecentFont,
  type FontCategory,
} from '../utils/fonts';
import { useFloating } from '../utils/useFloating';

interface FontPickerPopoverProps {
  value: string;
  onChange: (fontValue: string) => void;
}

const CATEGORIES: FontCategory[] = ['all', 'sans', 'serif', 'display', 'mono', 'handwriting'];

export const FontPickerPopover: React.FC<FontPickerPopoverProps> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FontCategory>('all');
  const [recents, setRecents] = useState<string[]>(() => loadRecentFonts());
  const wrapRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const floatRef = useFloating('font-picker', () => setOpen(false), open);

  const currentMeta = useMemo(() => findFontMeta(value), [value]);
  const filtered = useMemo(() => filterFonts(query, category), [query, category]);

  useEffect(() => {
    loadGoogleFont(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => searchRef.current?.focus());
    // Lazy-load visible font previews when popover opens
    filtered.slice(0, 14).forEach((f) => loadGoogleFont(f.family));
    const onOutside = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, [open, filtered]);

  const pick = (fontVal: string) => {
    loadGoogleFont(fontVal);
    setRecents(pushRecentFont(fontVal));
    onChange(fontVal);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-label="Selecionar fonte"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="studio-input h-8 flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate text-[11px] font-medium" style={{ fontFamily: value }}>
          {currentMeta.label}
        </span>
        <ChevronDown className="w-3.5 h-3.5 opacity-60 shrink-0" />
      </button>

      {open && (
        <div
          ref={floatRef}
          className="studio-popover fixed right-[304px] top-[180px] w-[276px] max-h-[440px] flex flex-col overflow-hidden z-[900]"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div
            data-float-handle
            className="p-2.5 border-b border-[var(--border)] space-y-2 shrink-0 cursor-move select-none"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar fonte..."
                aria-label="Buscar fonte"
                className="studio-input h-7 pl-8 text-[11px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'text-white'
                        : 'bg-[var(--bg-input)] text-[var(--text-sec)] hover:text-[var(--text)]'
                    }`}
                    style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                  >
                    {FONT_CATEGORY_LABELS[cat]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
            {!query && category === 'all' && recents.length > 0 && (
              <div className="pb-1.5 mb-1 border-b border-[var(--border-subtle)]">
                <div className="px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">
                  Recentes
                </div>
                {recents.map((r) => {
                  const meta = findFontMeta(r);
                  const active = meta.family === currentMeta.family;
                  return (
                    <button
                      key={`rec-${r}`}
                      type="button"
                      onMouseEnter={() => loadGoogleFont(meta.family)}
                      onClick={() => pick(meta.value)}
                      className={`w-full px-2 py-1.5 rounded-md flex items-center justify-between text-left text-[12px] ${
                        active ? 'bg-[var(--accent-soft)] text-[var(--text)]' : 'hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <span style={{ fontFamily: meta.value }} className="truncate">
                        {meta.label}
                      </span>
                      {active && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wide">
              {filtered.length} fonte(s)
            </div>
            {filtered.map((f) => {
              const active = f.family === currentMeta.family;
              return (
                <button
                  key={f.family}
                  type="button"
                  onMouseEnter={() => loadGoogleFont(f.family)}
                  onClick={() => pick(f.value)}
                  className={`w-full px-2 py-1.5 rounded-md flex items-center justify-between gap-2 text-left text-[12px] ${
                    active ? 'bg-[var(--accent-soft)] text-[var(--text)]' : 'hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <span style={{ fontFamily: f.value }} className="truncate">
                    {f.label}
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[9px] text-[var(--text-muted)] uppercase">{f.category}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  </span>
                </button>
              );
            })}
            {!filtered.length && (
              <div className="py-6 text-center text-[11px] text-[var(--text-muted)]">
                Nenhuma fonte encontrada
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
