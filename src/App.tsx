import { useCallback, useEffect, useRef, useState } from 'react';
import { Message } from './components/Message.tsx';
import { Panel } from './components/Panel.tsx';
import { PlainText } from './components/PlainText.tsx';
import { DEMOS } from './demos/index.ts';
import { NAME, SECTIONS, type Panel as PanelContent } from './field/content.ts';
import { startField, type Field, type FieldState } from './field/field.ts';
import { useTheme } from './lib/theme.ts';
import { site } from './site.config.ts';

const { hero, role, employer, name, lab, learners, portrait } = site;
const LAB = SECTIONS.findIndex((s) => s.id === 'lab');
const CONTACT = SECTIONS.findIndex((s) => s.id === 'contact');

export function App() {
  const gl = useRef<HTMLCanvasElement>(null);
  const ink = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spacer = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLDivElement>(null);
  const field = useRef<Field>(null);
  const [state, setState] = useState<FieldState>({ section: -1, detail: null, home: true });
  const [mode, setMode] = useState<'loading' | 'ready' | 'plain'>('loading');
  const [works, setWorks] = useState(true);
  const [panel, setPanel] = useState<PanelContent | null>(null);
  const [showing, setShowing] = useState<PanelContent | null>(null);
  const { light, toggle } = useTheme();

  const plain = mode === 'plain';
  const read = useCallback((on: boolean) => {
    if (on) field.current?.rest(true);
    setMode(on ? 'plain' : 'ready');
    if (on) requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    // The letters take their place on screen first, then carry on where they were.
    else requestAnimationFrame(() => field.current?.rest(false));
  }, []);

  useEffect(() => {
    let live = true;
    startField(
      { gl: gl.current!, ink: ink.current!, stage: stage.current!, spacer: spacer.current!, links: links.current! },
      {
        light: document.documentElement.dataset.ground === 'light',
        photo: portrait.src && import.meta.env.BASE_URL + portrait.src.replace(/^\//, ''),
        onState: (s) => live && setState(s),
        onPanel: (p) => {
          setShowing(p);
          setPanel(p);
        },
        onPlain: () => read(true),
      },
    )
      .then((f) => {
        if (!live) return f?.destroy();
        field.current = f;
        if (!f) setWorks(false);
        setMode(f ? 'ready' : 'plain');
        const id = location.hash.slice(1);
        if (id) f?.open(id);
      })
      .catch((e: unknown) => {
        console.warn(e);
        if (!live) return;
        setWorks(false);
        setMode('plain');
      });
    const onHash = () => field.current?.open(location.hash.slice(1));
    window.addEventListener('hashchange', onHash);
    return () => {
      live = false;
      window.removeEventListener('hashchange', onHash);
      field.current?.destroy();
      field.current = null;
    };
  }, [read]);

  useEffect(() => {
    field.current?.light(light);
  }, [light, mode]);

  const here = state.section >= 0 ? SECTIONS[state.section] : null;
  const inner = here?.details.find((d) => d.id === state.detail);
  const spot = state.home ? '' : (inner?.id ?? here?.id ?? '');
  useEffect(() => {
    if (mode !== 'ready') return;
    // The address follows along, so any page can be shared.
    const t = setTimeout(() => {
      try {
        history.replaceState(null, '', spot ? `#${spot}` : location.pathname + location.search);
      } catch {
        // Some embedded viewers do not allow it. Nothing else depends on it.
      }
    }, 500);
    return () => clearTimeout(t);
  }, [spot, mode]);

  const go = (i: number) => field.current?.go(i);
  const close = useCallback(() => setPanel(null), []);
  const project = showing?.kind === 'demo' ? lab.projects.find((p) => p.id === showing.project) : undefined;
  const Demo = project && DEMOS[project.id];

  return (
    <div className="letters" data-mode={mode} data-home={state.home || undefined} data-panel={panel ? '' : undefined}>
      <div ref={spacer} className="spacer" aria-hidden="true" />
      <div ref={stage} className="stage">
        <canvas ref={gl} aria-hidden="true" />
        <canvas ref={ink} aria-hidden="true" />

        <header className="bar">
          <button type="button" onClick={() => go(-1)}>
            {name}
          </button>
          <span className="where" aria-live="polite">
            {inner ? (
              <button type="button" className="chip" onClick={() => field.current?.back()}>
                ← {here!.label}
              </button>
            ) : (
              (here?.label ?? (
                <>
                  <span className="touch">Scroll, pinch or tap</span>
                  <span className="mouse">Scroll, drag or click</span>
                </>
              ))
            )}
          </span>
          <button type="button" className="sun" aria-label={light ? 'Switch to dark' : 'Switch to light'} onClick={toggle}>
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <circle cx="9" cy="9" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M9 1.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
            </svg>
          </button>
        </header>

        <section className="hello" aria-label="Start">
          {/* The text version below carries the heading for screen readers. */}
          <p className="say" aria-hidden="true">
            {hero.headline.map((pair) => (
              <span key={pair[0]}>{pair.join(' ')} </span>
            ))}
          </p>
          <p aria-hidden="true">
            {role} at {employer}
          </p>
          <div className="acts">
            <button type="button" className="btn fill" onClick={() => go(LAB)}>
              {hero.exploreLabel}
            </button>
            <button type="button" className="btn" onClick={() => go(CONTACT)}>
              {hero.connectLabel}
            </button>
          </div>
        </section>

        <footer className="deck">
          <nav aria-label="Pages">
            {[...NAME].map((ch, i) => (
              <button key={i} type="button" aria-label={SECTIONS[i]?.label} aria-current={state.section === i ? 'true' : undefined} onClick={() => go(i)}>
                {ch}
              </button>
            ))}
          </nav>
          <div className="zoom">
            <button type="button" aria-label="Zoom out" onClick={() => field.current?.zoom(-1)}>
              −
            </button>
            <button type="button" aria-label="Zoom in" onClick={() => field.current?.zoom(1)}>
              +
            </button>
          </div>
        </footer>

        <div ref={links} className="links" role="navigation" aria-label="On this page" />
      </div>

      <Panel title={project?.name ?? learners.ctaLabel} open={Boolean(panel)} onClose={close}>
        {Demo && <Demo />}
        {showing?.kind === 'message' && <Message key={showing.topic ?? 'any'} topic={showing.topic} />}
      </Panel>

      <PlainText shown={plain} onBack={works ? () => read(false) : undefined} />
    </div>
  );
}
