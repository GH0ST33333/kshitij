import { useState } from 'react';

const PARTS: (string | { t: string; q: string })[] = [
  '4 yrs in sales, ',
  { t: 'wants to move into HR', q: 'Which part of HR pulls you in?' },
  '. Manager is supportive. Can study ',
  { t: 'only after 8 pm', q: 'Would recorded classes suit your evenings?' },
  '. Asked twice about ',
  { t: 'exam centres', q: 'Which city would you take exams in?' },
  '. ',
  { t: 'Went quiet at the fee', q: 'Would paying monthly change the picture?' },
  '.',
];
const FOUND = PARTS.filter((p): p is { t: string; q: string } => typeof p !== 'string');

/** Notes in, questions out. The advisor keeps or drops each one. */
export function Notes() {
  const [keep, setKeep] = useState([true, true, false, true]);
  const flip = (i: number) => setKeep(keep.map((v, k) => (k === i ? !v : v)));
  let n = -1;
  return (
    <div className="demo notes">
      <p className="demo-t">Call notes</p>
      <p className="notes-text">
        {PARTS.map((p, i) => {
          if (typeof p === 'string') return <span key={i}>{p}</span>;
          n++;
          const k = n;
          return (
            <button key={i} type="button" aria-pressed={keep[k]} onClick={() => flip(k)}>
              {p.t}
            </button>
          );
        })}
      </p>
      <p className="demo-t">Questions to ask next time</p>
      <ul className="notes-list">
        {FOUND.map((f, i) => (
          <li key={f.q}>
            <label data-off={!keep[i] || undefined}>
              <input type="checkbox" checked={keep[i]} onChange={() => flip(i)} />
              <span>{f.q}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="demo-n">AI suggests, a person decides. Scripted example with an invented learner.</p>
    </div>
  );
}
