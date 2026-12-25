import React, { useEffect, useState } from 'react';
import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react';

interface SidePanelProps {
  side: 'left' | 'right';
  label: string;
  defaultWidth: number;
  minWidth?: number;
  maxWidth?: number;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Real Figma UI3 floating side panel (full-height inset card at top/bottom 12px)
 * with edge resize handle, compact collapse toggle, and mobile auto-collapse.
 */
export const SidePanel: React.FC<SidePanelProps> = ({
  side,
  label,
  defaultWidth,
  minWidth = 224,
  maxWidth = 440,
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
      const maxAllowed = Math.min(maxWidth, Math.max(minWidth, window.innerWidth - 48));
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
        className={`figma-side-toggle ${side === 'left' ? 'left-3' : 'right-3'}`}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Abrir ${label.toLowerCase()}`}
          title={`Abrir ${label.toLowerCase()}`}
          className="figma-floating-btn h-8 px-2.5 text-[11px] font-medium text-[var(--text)] flex items-center gap-1.5 whitespace-nowrap"
        >
          <Icon className="w-3.5 h-3.5 opacity-80" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      </div>
    );
  }

  const CloseIcon = side === 'left' ? PanelLeftClose : PanelRightClose;

  return (
    <div
      data-side-panel={side}
      className={`figma-side-panel ${side === 'left' ? 'left-3' : 'right-3'}`}
      style={{ width: `${Math.round(width)}px` }}
    >
      {/* Subtle floating collapse button on inner corner */}
      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-label={`Ocultar ${label.toLowerCase()}`}
        title={`Ocultar ${label.toLowerCase()}`}
        className={`absolute top-2 z-40 w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)] transition-colors ${
          side === 'left' ? 'right-2' : 'left-2'
        }`}
      >
        <CloseIcon className="w-3.5 h-3.5" />
      </button>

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
        className={`hidden sm:flex absolute top-4 bottom-4 w-2 cursor-ew-resize z-30 items-center justify-center group ${
          side === 'left' ? '-right-1' : '-left-1'
        }`}
      >
        <span className="w-0.5 h-10 rounded-full bg-transparent group-hover:bg-[var(--accent)] transition-colors" />
      </div>
    </div>
  );
};
