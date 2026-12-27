import { useCallback, useEffect, useRef, useState } from 'react';
import { site } from '../site.config.ts';
import { coloursOf, cssOf, decodeLook, encodeLook, isLight, PLAIN, type Look } from './look.ts';

const KEY = 'look';
const CSS = 'look-css';

/** The look the owner chose for everyone. */
export const OWNERS: Look = decodeLook(site.look) ?? PLAIN;

/** The look to begin with: the one in the link, the one kept on this device, or the owner's. */
export function firstLook(): Look {
  const asked = decodeLook(new URLSearchParams(location.search).get('look'));
  if (asked) return asked;
  try {
    const kept = decodeLook(localStorage.getItem(KEY));
    if (kept) return kept;
    // Before there were settings, only light or dark was remembered.
    if (localStorage.getItem('ground') === 'light') return decodeLook('paper')!;
  } catch {
    // Private windows may refuse to remember anything.
  }
  return OWNERS;
}

function apply(look: Look) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(cssOf(look))) root.style.setProperty(name, value);
  root.dataset.ground = isLight(look) ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', coloursOf(look)[1]);
}

/** The look of the page, and the ways to change it. Changes stay on this device. */
export function useLook() {
  const [look, setLook] = useState(OWNERS);
  const now = useRef(look);
  const show = useCallback((next: Look) => {
    now.current = next;
    apply(next);
    setLook(next);
  }, []);
  useEffect(() => show(firstLook()), [show]);

  const change = useCallback(
    (part: Partial<Look>) => {
      const next = { ...now.current, ...part };
      show(next);
      try {
        localStorage.setItem(KEY, encodeLook(next));
        // The page head paints with these before anything else has loaded.
        localStorage.setItem(CSS, JSON.stringify({ ...cssOf(next), kind: isLight(next) ? 'light' : 'dark' }));
        localStorage.removeItem('ground');
      } catch {
        // The change then lasts for this visit.
      }
      forgetLink();
    },
    [show],
  );
  const reset = useCallback(() => {
    show(OWNERS);
    try {
      for (const key of [KEY, CSS, 'ground']) localStorage.removeItem(key);
    } catch {
      // Nothing was remembered.
    }
    forgetLink();
  }, [show]);
  return { look, change, reset };
}

/** Once someone changes the look themselves, the one in the link no longer counts. */
function forgetLink() {
  if (!new URLSearchParams(location.search).has('look')) return;
  try {
    history.replaceState(null, '', location.pathname + location.hash);
  } catch {
    // Some embedded viewers do not allow it.
  }
}

export const linkTo = (look: Look) => `${location.origin}${location.pathname}?look=${encodeLook(look)}`;
