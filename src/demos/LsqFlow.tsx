import { useEffect, useRef, useState } from 'react';

const FIELDS = ['Stage', 'Follow-up', 'Note', 'WhatsApp', 'Next step'];
const OUTCOMES = [
  { label: 'Interested, session booked', values: ['Counselling booked', 'Thursday, 11:00', 'Comparing two online MBAs, evenings only', 'Session details, ready to send', 'Share the comparison sheet'] },
  { label: 'Call back later', values: ['Call back', 'Tomorrow, 18:30', 'In a meeting, asked for an evening call', '“Talk tomorrow at 6:30?”, ready to send', 'Call tomorrow evening'] },
  { label: 'Not the right fit', values: ['Closed, not a fit', 'None', 'Needs a full-time campus course', 'A kind goodbye, ready to send', 'Nothing'] },
];

/** One tap after a call, and the whole record fills itself. */
export function LsqFlow() {
  const [picked, setPicked] = useState<number | null>(null);
  const [filled, setFilled] = useState(0);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const pick = (i: number) => {
    timers.current.forEach(clearTimeout);
    setPicked(i);
    setFilled(0);
    timers.current = FIELDS.map((_, k) => window.setTimeout(() => setFilled(k + 1), 160 + k * 170));
  };

  return (
    <div className="demo lsq">
      <div className="lsq-ask">
        <p className="demo-t">The call just ended. What happened?</p>
        <div className="lsq-opts">
          {OUTCOMES.map((o, i) => (
            <button key={o.label} type="button" aria-pressed={picked === i} onClick={() => pick(i)}>
              {o.label}
            </button>
          ))}
        </div>
      </div>
      <dl className="lsq-rec" aria-live="polite">
        {FIELDS.map((f, k) => {
          const on = picked !== null && filled > k;
          return (
            <div key={f} data-on={on || undefined}>
              <dt>{f}</dt>
              <dd>{on ? OUTCOMES[picked].values[k] : (
                <>
                  <i aria-hidden="true" />
                  <span className="sr-only">Empty</span>
                </>
              )}</dd>
            </div>
          );
        })}
      </dl>
      <p className="demo-n">{filled === FIELDS.length ? 'One tap, five updates.' : 'Tap an outcome and watch the record.'} The learner is invented.</p>
    </div>
  );
}
