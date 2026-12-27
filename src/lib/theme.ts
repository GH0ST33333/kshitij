import { useEffect, useState } from 'react';
import { site } from '../site.config.ts';

const KEY = 'ground';

/** Dark or light, remembered on this device. The page head sets the same attribute before anything is drawn. */
export function useTheme() {
  const [light, setLight] = useState(site.theme === 'light');
  useEffect(() => {
    setLight(document.documentElement.dataset.ground === 'light');
  }, []);
  const toggle = () => {
    const next = !light;
    document.documentElement.dataset.ground = next ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next ? '#f1eee8' : '#000000');
    try {
      localStorage.setItem(KEY, next ? 'light' : 'dark');
    } catch {
      // Private windows may refuse. The choice then lasts for this visit.
    }
    setLight(next);
  };
  return { light, toggle };
}
