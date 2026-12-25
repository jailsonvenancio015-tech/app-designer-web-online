import { useEffect, useRef } from 'react';

interface StoredRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Makes a floating popover/dialog draggable by its top header bar, resizable,
 * viewport-clamped, Escape-dismissible, and persisted in localStorage.
 */
export function useFloating(key: string, onClose: () => void, active = true) {
  const elRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const el = elRef.current;
    if (!active || !el) return;

    const storageKey = `forma-float:${key}`;

    const clampPlace = (x: number, y: number) => {
      const maxX = Math.max(8, window.innerWidth - el.offsetWidth - 8);
      const maxY = Math.max(8, window.innerHeight - el.offsetHeight - 8);
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.left = `${Math.max(8, Math.min(x, maxX))}px`;
      el.style.top = `${Math.max(8, Math.min(y, maxY))}px`;
    };

    el.style.resize = 'both';
    el.style.overflow = 'auto';
    el.style.minWidth = '240px';
    el.style.minHeight = '180px';
    el.style.maxWidth = 'calc(100vw - 16px)';
    el.style.maxHeight = 'calc(100vh - 16px)';

    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null') as StoredRect | null;
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        if (saved.w >= 240) el.style.width = `${Math.min(saved.w, window.innerWidth - 16)}px`;
        if (saved.h >= 180) el.style.height = `${Math.min(saved.h, window.innerHeight - 16)}px`;
        clampPlace(saved.x, saved.y);
      } else {
        const rect = el.getBoundingClientRect();
        clampPlace(rect.left, rect.top);
      }
    } catch {
      const rect = el.getBoundingClientRect();
      clampPlace(rect.left, rect.top);
    }

    const persist = () => {
      const rect = el.getBoundingClientRect();
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ x: Math.round(rect.left), y: Math.round(rect.top), w: Math.round(rect.width), h: Math.round(rect.height) })
        );
      } catch {
        // storage unavailable
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const target = e.target as HTMLElement | null;
      const onHandle = Boolean(target?.closest('[data-float-handle]'));
      if (!onHandle && e.clientY - rect.top > 42) return;
      if (target?.closest('button, input, select, textarea, a')) return;
      e.preventDefault();
      const dx = e.clientX - rect.left;
      const dy = e.clientY - rect.top;
      const onMove = (ev: PointerEvent) => clampPlace(ev.clientX - dx, ev.clientY - dy);
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        persist();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const onResize = () => {
      const rect = el.getBoundingClientRect();
      clampPlace(rect.left, rect.top);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      }
    };

    const onPointerUp = () => persist();

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointerup', onPointerUp);
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [key, active]);

  return elRef;
}
