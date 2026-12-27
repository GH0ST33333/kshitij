import { useCallback, useSyncExternalStore } from 'react';

export const REDUCED = '(prefers-reduced-motion: reduce)';

/**
 * When this matches, the opening and the career timeline are pinned scenes driven by scroll.
 * Otherwise both are ordinary stacked sections. src/styles/index.css uses the same query.
 */
export const CINEMATIC =
  '(min-width: 64rem) and (min-height: 37.5rem) and (prefers-reduced-motion: no-preference) and (scripting: enabled)';

export function useMedia(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const m = window.matchMedia(query);
      m.addEventListener('change', notify);
      return () => m.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const prefersReducedMotion = () => window.matchMedia(REDUCED).matches;
