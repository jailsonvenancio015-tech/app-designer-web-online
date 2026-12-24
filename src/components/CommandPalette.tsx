import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

export interface CommandItem {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  commands: CommandItem[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, commands, onClose }) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q) || (c.shortcut || '').toLowerCase().includes(q)
    );
  }, [commands, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1050] bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Ações rápidas"
    >
      <div
        className="studio-popover w-full max-w-lg overflow-hidden flex flex-col max-h-[68vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center gap-2.5">
          <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Buscar ferramenta, comando ou atalho..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && filtered[0]) {
                filtered[0].run();
                setQuery('');
                onClose();
              }
            }}
            className="bg-transparent border-none outline-none flex-1 text-[13px] text-[var(--text)] placeholder:text-[var(--text-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar ações rápidas"
            className="w-6 h-6 rounded flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-input)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-y-auto p-1.5 space-y-0.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-[12px] text-[var(--text-muted)]">
              Nenhum comando encontrado.
            </div>
          ) : (
            filtered.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                onClick={() => {
                  cmd.run();
                  setQuery('');
                  onClose();
                }}
                className="w-full px-3 py-2 rounded-lg hover:bg-[var(--accent)] hover:text-white text-left flex items-center justify-between gap-3 transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-medium truncate">{cmd.label}</div>
                  <div className="text-[10px] text-[var(--text-muted)] group-hover:text-white/80">
                    {cmd.category}
                  </div>
                </div>
                {cmd.shortcut && (
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)] group-hover:text-white/90 shrink-0">
                    {cmd.shortcut}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
