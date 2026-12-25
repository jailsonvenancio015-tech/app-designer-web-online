export type ThrottledFn<A extends unknown[]> = ((...args: A) => void) & {
  flush: () => void;
  cancel: () => void;
};

/**
 * Throttles high-frequency pointer handlers to at most once per animation frame,
 * keeping the latest arguments so drag/resize/rotate stay crisp at 60-120fps.
 */
export function perFrame<A extends unknown[]>(fn: (...args: A) => void): ThrottledFn<A> {
  let rafId = 0;
  let pending: A | null = null;

  const run = ((...args: A) => {
    pending = args;
    if (rafId) return;
    rafId = window.requestAnimationFrame(() => {
      rafId = 0;
      const next = pending;
      pending = null;
      if (next) fn(...next);
    });
  }) as ThrottledFn<A>;

  run.flush = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    const next = pending;
    pending = null;
    if (next) fn(...next);
  };

  run.cancel = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    pending = null;
  };

  return run;
}
