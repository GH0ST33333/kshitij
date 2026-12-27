import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { coloursOf, FONTS, SIZES, VERSIONS, WEIGHTS, type FontId, type Look, type VersionId } from '../lib/look.ts';
import { linkTo } from '../lib/useLook.ts';
import { site } from '../site.config.ts';

const TABS = ['Colour', 'Letters', 'Movement'];
const COLOURS = ['Letters', 'Background', 'Highlights'];
const blendWord = (v: number) => (v < 12 ? 'Stands out' : v < 38 ? 'A little soft' : v < 70 ? 'Soft' : 'Melts in');
const motionWord = (v: number) => (v < 5 ? 'Still' : v < 38 ? 'Calm' : v < 63 ? 'Normal' : 'Lively');

interface Props {
  look: Look;
  change: (part: Partial<Look>) => void;
  reset: () => void;
  onClose: () => void;
}

function Slider({ id, label, word, value, max, onChange }: { id: string; label: string; word: string; value: number; max: number; onChange: (v: number) => void }) {
  return (
    <div className="slide">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{word}</output>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={max > 10 ? 5 : 1}
        value={value}
        aria-valuetext={word}
        style={{ '--at': value / max } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/** Everything about the look, changed while the page keeps running behind it. */
export function Settings({ look, change, reset, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState(0);
  const [copied, setCopied] = useState<'' | 'yes' | 'no'>('');
  const colours = coloursOf(look);

  useEffect(() => {
    const el = box.current!;
    const app = el.closest<HTMLElement>('.letters')!;
    // The headline moves up to stay in sight above this sheet.
    const sizes = new ResizeObserver(() => app.style.setProperty('--sheet', `${el.offsetHeight}px`));
    sizes.observe(el);
    el.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    return () => {
      sizes.disconnect();
      app.style.removeProperty('--sheet');
    };
  }, []);
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const tabKeys = (e: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!move) return;
    e.preventDefault();
    const next = (tab + move + TABS.length) % TABS.length;
    setTab(next);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  const colour = (i: number, value: string) => {
    const own = [...colours] as Look['own'];
    own[i] = value;
    change({ version: 'own', own });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(linkTo(look));
      setCopied('yes');
      setTimeout(() => setCopied(''), 2200);
    } catch {
      setCopied('no');
    }
  };

  return (
    <div ref={box} className="settings" role="dialog" aria-label="Settings" data-open="">
      <div className="settings-top">
        <div role="tablist" aria-label="Settings" onKeyDown={tabKeys}>
          {TABS.map((t, i) => (
            <button key={t} type="button" role="tab" id={`tab-${i}`} aria-selected={tab === i} aria-controls="settings-body" tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}>
              {t}
            </button>
          ))}
        </div>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="settings-body" id="settings-body" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === 0 && (
          <>
            <div className="versions" role="group" aria-label="Version">
              {(Object.keys(VERSIONS) as VersionId[]).map((id) => {
                const [ink, ground] = VERSIONS[id].colours;
                return (
                  <button key={id} type="button" aria-pressed={look.version === id} onClick={() => change({ version: id, blend: VERSIONS[id].blend })}>
                    <i style={{ background: ground, color: ink }} aria-hidden="true">
                      {site.firstName[0]}
                    </i>
                    {VERSIONS[id].label}
                  </button>
                );
              })}
            </div>
            <div className="own" role="group" aria-label="Your own colours">
              {COLOURS.map((label, i) => (
                <label key={label}>
                  <input id={`colour-${i}`} type="color" value={colours[i]} onChange={(e) => colour(i, e.target.value)} />
                  {label}
                </label>
              ))}
            </div>
            <Slider id="blend" label="Blend the name in" word={blendWord(look.blend)} value={look.blend} max={100} onChange={(blend) => change({ blend })} />
          </>
        )}
        {tab === 1 && (
          <>
            <div className="fonts" role="group" aria-label="Typeface">
              {(Object.keys(FONTS) as FontId[]).map((id) => (
                <button key={id} type="button" aria-pressed={look.font === id} style={{ fontFamily: FONTS[id].big, fontSize: `${FONTS[id].fit * 1.0625}rem` }} onClick={() => change({ font: id })}>
                  {FONTS[id].label}
                </button>
              ))}
            </div>
            <Slider id="weight" label="Boldness" word={WEIGHTS[look.weight]} value={look.weight} max={4} onChange={(weight) => change({ weight })} />
            <Slider id="size" label="Size of the small letters" word={SIZES[look.size]} value={look.size} max={4} onChange={(size) => change({ size })} />
          </>
        )}
        {tab === 2 && (
          <>
            <Slider id="motion" label="Movement" word={motionWord(look.motion)} value={look.motion} max={100} onChange={(motion) => change({ motion })} />
            <label className="toggle">
              Crawler
              <input id="crawler" type="checkbox" role="switch" checked={look.crawler} onChange={(e) => change({ crawler: e.target.checked })} />
            </label>
          </>
        )}
      </div>

      <div className="settings-end">
        <button type="button" className="btn" onClick={reset}>
          Reset
        </button>
        <button type="button" className="btn fill" onClick={copy}>
          {copied === 'yes' ? 'Copied' : 'Copy link'}
        </button>
        <p aria-live="polite">
          {copied === 'no' ? <input id="look-link" readOnly value={linkTo(look)} aria-label="Link to this look" onFocus={(e) => e.target.select()} /> : 'Only you see this. The link shows it to others.'}
        </p>
      </div>
    </div>
  );
}
