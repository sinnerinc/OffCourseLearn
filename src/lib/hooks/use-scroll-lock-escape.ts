'use client';

import { useCallback, useRef } from 'react';

/**
 * Radix's Dialog locks page scrolling with react-remove-scroll, which
 * `preventDefault()`s every wheel/touchmove event originating outside the
 * dialog's own DOM subtree. Popover content is portalled to `document.body`,
 * so any scrollable list inside a popover opened from within a dialog stops
 * responding to the mouse wheel.
 *
 * The lock listens on `document` in the bubble phase, so stopping propagation
 * on the scroll container keeps the event from ever reaching it. Pair this
 * with `overscroll-contain` so the scroll doesn't chain to the page behind.
 *
 * Returns a callback ref — the node it guards is usually mounted lazily
 * (when the popover opens), so listeners are attached as the node appears.
 */
export function useScrollLockEscape<T extends HTMLElement = HTMLDivElement>() {
  const detach = useRef<(() => void) | null>(null);

  return useCallback((node: T | null) => {
    detach.current?.();
    detach.current = null;
    if (!node) return;

    const stop = (e: Event) => e.stopPropagation();
    node.addEventListener('wheel', stop, { passive: false });
    node.addEventListener('touchmove', stop, { passive: false });
    detach.current = () => {
      node.removeEventListener('wheel', stop);
      node.removeEventListener('touchmove', stop);
    };
  }, []);
}
