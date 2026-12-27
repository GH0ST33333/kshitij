import { useEffect, useRef, useState } from 'react';
import { site } from '../site.config.ts';

interface Props {
  onHome: () => void;
  onSettings: () => void;
  onPlain: () => void;
}

/** The three dots: every page of the site, and the settings. */
export function Menu({ onHome, onSettings, onPlain }: Props) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    list.current?.querySelector<HTMLElement>('button,a')?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      const items = [...(list.current?.querySelectorAll<HTMLElement>('button,a') ?? [])];
      const move = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      } else if (move) {
        e.preventDefault();
        const at = items.indexOf(document.activeElement as HTMLElement);
        items[(at + move + items.length) % items.length]?.focus();
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open]);

  const pick = (run: () => void) => () => {
    setOpen(false);
    run();
  };
  return (
    <>
      <button ref={button} type="button" className="dots" aria-label="Menu" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <circle cx="10" cy="3.5" r="1.75" />
          <circle cx="10" cy="10" r="1.75" />
          <circle cx="10" cy="16.5" r="1.75" />
        </svg>
      </button>
      {open && (
        <>
          <div className="menu-out" onPointerDown={() => setOpen(false)} />
          <div ref={list} id="menu" className="menu" data-open="">
            <button type="button" aria-current="page" onClick={pick(onHome)}>
              Home
            </button>
            {site.pages.map((p) => (
              <a key={p.href} href={p.href}>
                {p.label}
              </a>
            ))}
            <hr />
            <button type="button" onClick={pick(onSettings)}>
              Settings
            </button>
            <button type="button" onClick={pick(onPlain)}>
              Plain text
            </button>
          </div>
        </>
      )}
    </>
  );
}
