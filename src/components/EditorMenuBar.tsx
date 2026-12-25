import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

export interface MenuAction {
  label: string;
  shortcut?: string;
  disabled?: boolean;
  onSelect: () => void;
}

export interface MenuGroup {
  id: string;
  label: string;
  items: Array<MenuAction | null>;
}

interface EditorMenuBarProps {
  groups: MenuGroup[];
}

export const EditorMenuBar: React.FC<EditorMenuBarProps> = ({ groups }) => {
  const [open, setOpen] = useState(false);
  const [activeGroupId, setActiveGroupId] = useState<string>(groups[0]?.id || '');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const activeGroup = groups.find((g) => g.id === activeGroupId) || groups[0];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Menu do editor"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          if (!open && groups[0]) setActiveGroupId(groups[0].id);
        }}
        className="h-8 px-2.5 rounded-full hover:bg-[var(--bg-hover)] flex items-center gap-1 text-[11.5px] font-medium whitespace-nowrap transition-colors"
      >
        <span>Menu</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {open && activeGroup && (
        <div
          className="studio-popover fixed sm:absolute left-2.5 sm:left-0 top-[58px] sm:top-11 flex overflow-hidden z-[900] w-[min(420px,calc(100vw-20px))] max-h-[calc(100dvh-80px)] overflow-y-auto"
          role="menu"
        >
          {/* Left Category Column */}
          <div className="w-[144px] py-1.5 border-r border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] shrink-0">
            {groups.map((g) => {
              const active = g.id === activeGroup.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onMouseEnter={() => setActiveGroupId(g.id)}
                  onClick={() => setActiveGroupId(g.id)}
                  className={`w-full px-3 py-1.5 text-left text-[11px] flex items-center justify-between transition-colors ${
                    active
                      ? 'text-white font-medium'
                      : 'text-[var(--text-sec)] hover:bg-[var(--bg-hover)] hover:text-[var(--text)]'
                  }`}
                  style={active ? { backgroundColor: 'var(--accent)' } : undefined}
                >
                  <span>{g.label}</span>
                  <ChevronRight className="w-3 h-3 opacity-60" />
                </button>
              );
            })}
          </div>

          {/* Right Actions Column */}
          <div className="flex-1 py-1.5 min-w-[260px]">
            {activeGroup.items.map((item, idx) =>
              item === null ? (
                <div key={`sep-${idx}`} className="my-1 border-t border-[var(--border-subtle)]" />
              ) : (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  disabled={item.disabled}
                  onClick={() => {
                    item.onSelect();
                    setOpen(false);
                  }}
                  className="w-full px-3 py-1.5 text-left text-[11px] flex items-center justify-between gap-4 hover:bg-[var(--accent)] hover:text-white disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text)]"
                >
                  <span>{item.label}</span>
                  {item.shortcut && (
                    <span className="text-[10px] opacity-65 font-mono-num shrink-0">
                      {item.shortcut}
                    </span>
                  )}
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};
