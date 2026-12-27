import { contours } from 'd3-contour';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../lib/media.ts';

const TASTES = ['Numbers', 'People', 'Making things', 'Ideas'];
/** Fields of study as hills: where each stands, and how much each taste lifts it. */
const HILLS: { name: string; x: number; y: number; w: number; lift: number[] }[] = [
  { name: 'Data', x: 0.68, y: 0.27, w: 0.12, lift: [1, 0, 0.35, 0.3] },
  { name: 'Finance', x: 0.42, y: 0.16, w: 0.11, lift: [0.95, 0.15, 0, 0.05] },
  { name: 'Management', x: 0.3, y: 0.46, w: 0.13, lift: [0.4, 0.8, 0.1, 0.25] },
  { name: 'Psychology', x: 0.17, y: 0.78, w: 0.11, lift: [0.05, 0.9, 0, 0.75] },
  { name: 'Design', x: 0.52, y: 0.72, w: 0.12, lift: [0, 0.4, 0.9, 0.7] },
  { name: 'Software', x: 0.85, y: 0.6, w: 0.12, lift: [0.55, 0, 1, 0.3] },
];
const NX = 84;
const NY = 62;
const LEVELS = Array.from({ length: 15 }, (_, i) => 0.1 + i * 0.082);

const heights = (on: boolean[]) => {
  const n = on.filter(Boolean).length;
  return HILLS.map((h) => 0.34 + (n ? (h.lift.reduce((s, v, i) => s + (on[i] ? v : 0), 0) / n) * 0.86 : 0.28));
};

/** A map of subjects whose hills rise and sink with what you like. */
export function Atlas() {
  const [on, setOn] = useState([true, false, false, false]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(heights(on));
  const redraw = useRef<() => void>(() => {});
  const target = heights(on);
  const best = HILLS.map((h, i) => ({ name: h.name, v: target[i] })).sort((a, b) => b.v - a.v);

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext('2d')!;
    const grid = new Float64Array(NX * NY);
    let w = 0;
    let h = 0;
    const draw = () => {
      if (!w) return;
      const css = getComputedStyle(el);
      const col = (n: string) => css.getPropertyValue(n).trim();
      const ink = col('--d-ink');
      for (let j = 0; j < NY; j++) {
        for (let i = 0; i < NX; i++) {
          const u = i / (NX - 1);
          const v = j / (NY - 1);
          let z = 0.045 * Math.sin(u * 9 + v * 4) * Math.cos(v * 7 - u * 3);
          HILLS.forEach((k, n) => {
            z += now.current[n] * Math.exp(-(((u - k.x) ** 2 * (w / h) ** 2 * 0.55 + (v - k.y) ** 2) / (2 * k.w ** 2)));
          });
          grid[j * NX + i] = z;
        }
      }
      c.clearRect(0, 0, el.width, el.height);
      const sx = el.width / (NX - 1);
      const sy = el.height / (NY - 1);
      contours()
        .size([NX, NY])
        .thresholds(LEVELS)(Array.from(grid))
        .forEach((level, n) => {
          c.beginPath();
          for (const poly of level.coordinates) for (const ring of poly) ring.forEach(([x, y], i) => (i ? c.lineTo((x - 0.5) * sx, (y - 0.5) * sy) : c.moveTo((x - 0.5) * sx, (y - 0.5) * sy)));
          c.globalAlpha = 0.085;
          c.fillStyle = col('--d-accent');
          c.fill();
          c.globalAlpha = n % 4 ? 0.3 : 0.75;
          c.strokeStyle = n % 4 ? ink : col('--d-accent');
          c.lineWidth = (n % 4 ? 0.7 : 1.3) * (el.width / w);
          c.stroke();
        });
      c.globalAlpha = 1;
    };
    redraw.current = draw;
    const ro = new ResizeObserver(() => {
      w = el.clientWidth;
      h = el.clientHeight;
      const k = Math.min(window.devicePixelRatio || 1, 2);
      el.width = w * k;
      el.height = h * k;
      draw();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const from = [...now.current];
    const to = heights(on);
    if (prefersReducedMotion()) {
      now.current = to;
      redraw.current();
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / 800));
      const e = 1 - (1 - p) ** 4;
      now.current = from.map((v, i) => v + (to[i] - v) * e);
      redraw.current();
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on]);

  return (
    <div className="demo atlas">
      <p className="demo-t">What do you enjoy?</p>
      <div className="chips">
        {TASTES.map((t, i) => (
          <button key={t} type="button" aria-pressed={on[i]} onClick={() => setOn(on.map((v, k) => (k === i ? !v : v)))}>
            {t}
          </button>
        ))}
      </div>
      <div className="atlas-map">
        <canvas ref={canvas} aria-hidden="true" />
        {HILLS.map((h, i) => (
          <span key={h.name} style={{ left: `${h.x * 100}%`, top: `${h.y * 100}%`, opacity: 0.35 + Math.min(1, Math.max(0, target[i] - 0.42) * 2) * 0.65 }} data-best={h.name === best[0].name || undefined}>
            {h.name}
          </span>
        ))}
      </div>
      <p className="demo-n" aria-live="polite">
        {on.some(Boolean) ? `Highest ground for you: ${best[0].name}, then ${best[1].name}.` : 'Pick at least one and the hills will rise.'} A sketch of the idea, not real programs.
      </p>
    </div>
  );
}
