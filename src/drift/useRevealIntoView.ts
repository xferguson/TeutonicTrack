import { useEffect, useRef } from 'preact/hooks';

/**
 * Once `shown` turns true, scroll the returned element into view and move focus to its `[data-next]` button,
 * so the learner sees the answer that appeared below the choices. Smooth only when motion is welcome.
 */
export function useRevealIntoView<T extends HTMLElement>(shown: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!shown || !el) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
    el.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
    el.querySelector<HTMLElement>('[data-next]')?.focus({ preventScroll: true });
  }, [shown]);
  return ref;
}
