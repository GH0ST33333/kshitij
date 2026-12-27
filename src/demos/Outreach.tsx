import { useMemo, useState } from 'react';
import { seeded } from '../lib/math.ts';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOURS = Array.from({ length: 10 }, (_, i) => 9 + i);
const RANGES = [
  { label: 'All day', from: 9, to: 18 },
  { label: 'Morning', from: 9, to: 12 },
  { label: 'Evening', from: 16, to: 18 },
];

/** Invented calls: people pick up late in the morning and best in the evening. */
const cells = (() => {
  const r = seeded(9);
  return DAYS.flatMap((day, d) =>
    HOURS.map((hour) => {
      const calls = 10 + Math.round(r() * 12);
      const mood = Math.exp(-(((hour - 17.2) / 1.5) ** 2)) * 0.62 + Math.exp(-(((hour - 11.3) / 1.2) ** 2)) * 0.4 + 0.12;
      const up = Math.round(calls * Math.min(0.85, mood * (d === 5 ? 0.6 : 1) * (0.85 + r() * 0.3)));
      return { day, hour, calls, up, booked: Math.round(up * (0.2 + r() * 0.22)) };
    }),
  );
})();

export function Outreach() {
  const [range, setRange] = useState(0);
  const [at, setAt] = useState<number | null>(null);
  const { from, to } = RANGES[range];
  const sum = useMemo(() => {
    const s = cells.filter((c) => c.hour >= from && c.hour <= to);
    const add = (k: 'calls' | 'up' | 'booked') => s.reduce((n, c) => n + c[k], 0);
    return { calls: add('calls'), up: add('up'), booked: add('booked') };
  }, [from, to]);
  const spot = at === null ? null : cells[at];
  const share = Math.round((sum.up / sum.calls) * 100);

  return (
    <div className="demo out">
      <div className="out-top">
        <p className="demo-t" aria-live="polite">
          {spot ? `${spot.day} ${spot.hour}:00. ${spot.up} of ${spot.calls} picked up.` : `${share}% picked up.`}
        </p>
        <div className="out-range" role="group" aria-label="Time of day">
          {RANGES.map((r, i) => (
            <button key={r.label} type="button" aria-pressed={range === i} onClick={() => (setRange(i), setAt(null))}>
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="out-grid" onPointerLeave={() => setAt(null)}>
        {DAYS.map((d, y) => (
          <div key={d} className="out-row">
            <span>{d}</span>
            {HOURS.map((h, x) => {
              const c = cells[y * HOURS.length + x];
              const i = y * HOURS.length + x;
              return (
                <button
                  key={h}
                  type="button"
                  aria-label={`${d} ${h}:00, ${c.up} of ${c.calls} picked up`}
                  data-off={h < from || h > to || undefined}
                  data-at={at === i || undefined}
                  style={{ '--v': `${Math.round(8 + (c.up / c.calls) * 118)}%` } as React.CSSProperties}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setAt(i)}
                  onClick={() => setAt(at === i ? null : i)}
                />
              );
            })}
          </div>
        ))}
        <div className="out-row out-hours" aria-hidden="true">
          <span />
          {HOURS.map((h) => (
            <span key={h}>{h}</span>
          ))}
        </div>
      </div>
      <dl className="out-funnel">
        {(
          [
            ['Calls', sum.calls],
            ['Picked up', sum.up],
            ['Sessions', sum.booked],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              <i style={{ width: `${(v / sum.calls) * 100}%` }} />
              <b>{v}</b>
            </dd>
          </div>
        ))}
      </dl>
      <p className="demo-n">Darker squares mean more people picked up. The calls are invented.</p>
    </div>
  );
}
