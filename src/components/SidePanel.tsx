import React, { useEffect, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';

interface SidePanelProps {
  side: 'left' | 'right';
  label: string;
  defaultWidth: number;
  minWidth?: number;
  maxWidth?: number;
  children: React.ReactNode;
}

/**
 * Floating rounded, collapsible, and edge-resizable side panel that
 * automatically defaults to collapsed on narrow screens (<= 900px) and
 * persists user width/open preferences in localStorage.
 */
export const SidePanel: React.FC<SidePanelProps> = ({
  side,
  label,
  defaultWidth,
  minWidth = 216,
  maxWidth = 460,
  children,
}) => {
  const openKey = `forma-panel-open:${side}`;
  const widthKey = `forma-panel-w:${side}`;

  const [open, setOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 900) return false;
    try {
      const stored = localStorage.getItem(openKey);
      return stored === null ? true : stored === '1';
    } catch {
      return true;
    }
  });

  const [width, setWidth] = useState<number>(() => {
    try {
      const stored = Number(localStorage.getItem(widthKey));
      if (Number.isFinite(stored) && stored >= minWidth && stored <= maxWidth) return stored;
    } catch {
      // ignore storage errors
    }
    return defaultWidth;
  });

  useEffect(() => {
    try {
      localStorage.setItem(openKey, open ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [open, openKey]);

  useEffect(() => {
    try {
      localStorage.setItem(widthKey, String(Math.round(width)));
    } catch {
      // ignore storage errors
    }
  }, [width, widthKey]);

  // Collapse gracefully if viewport shrinks across the mobile breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: PointerEvent) => {
      const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX;
      const maxAllowed = Math.min(maxWidth, Math.max(minWidth, window.innerWidth - 56));
      setWidth(Math.max(minWidth, Math.min(maxAllowed, startW + delta)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (!open) {
    const Icon = side === 'left' ? PanelLeftOpen : PanelRightOpen;
    return (
      <div
        className={`floating-side-toggle ${side === 'left' ? 'left-3' : 'right-3'}`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Abrir ${label.toLowerCase()}`}
          title={`Abrir ${label.toLowerCase()}`}
          className="floating-pill-btn h-9 px-3.5 text-[11.5px] font-medium text-[var(--text)] flex items-center gap-1.5 whitespace-nowrap"
        >
          <Icon className="w-3.5 h-3.5 opacity-80" />
          <span>{label}</span>
        </button>
      </div>
    );
  }

  const CloseIcon = side === 'left' ? PanelLeftClose : PanelRightClose;

  return (
    <div
      data-side-panel={side}
      className={`floating-side-panel ${side === 'left' ? 'left-3' : 'right-3'}`}
      style={{ width: `${Math.round(width)}px` }}
    >
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {children}
      </div>

      {/* Edge Resize Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Redimensionar ${label.toLowerCase()}`}
        title="Arraste para redimensionar"
        onPointerDown={startResize}
        className={`hidden sm:flex absolute top-6 bottom-12 w-2 cursor-ew-resize z-30 items-center justify-center group ${
          side === 'left' ? '-right-1' : '-left-1'
        }`}
      >
        <span className="w-0.5 h-10 rounded-full bg-transparent group-hover:bg-[var(--accent)] transition-colors" />
      </div>

      {/* Floating Collapse Bar */}
      <div className="h-9 px-2.5 border-t border-[var(--border-subtle)] bg-[var(--bg-panel-alt)]/90 flex items-center justify-between shrink-0">
        <span className="text-[10.5px] text-[var(--text-muted)] font-medium truncate">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={`Ocultar ${label.toLowerCase()}`}
          title={`Ocultar ${label.toLowerCase()}`}
          className="h-6 px-2.5 rounded-full text-[10.5px] font-medium text-[var(--text-sec)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)] flex items-center gap-1 transition-colors"
        >
          <CloseIcon className="w-3 h-3" />
          <span>Ocultar</span>
        </button>
      </div>
    </div>
  );
};
