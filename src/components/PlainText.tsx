import { memo, type ReactNode } from 'react';
import { STATUS } from '../field/content.ts';
import { contactLinks } from '../lib/links.ts';
import { site } from '../site.config.ts';

const { hero, about, journey, lab, learners, beyond, contact } = site;

function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={`text-${id}`} className="mt-20 border-t border-line pt-8">
      <h2 className="text-[2rem] leading-[1.05] font-semibold tracking-[-0.04em] text-balance sm:text-5xl">{title}</h2>
      {children}
    </section>
  );
}
const Head = ({ children }: { children: ReactNode }) => <h3 className="mt-9 text-2xl font-semibold tracking-tight">{children}</h3>;
const Say = ({ children }: { children: ReactNode }) => <p className="mt-2 max-w-[60ch] text-soft">{children}</p>;

/**
 * The whole site as ordinary text. Screen readers use it all the time, search engines read it, and it
 * takes over when a browser cannot draw the letters or when someone prefers to just read.
 */
export const PlainText = memo(function PlainText({ shown, onBack }: { shown: boolean; onBack?: () => void }) {
  // While the letters are on screen these links must not catch the Tab key.
  const tab = shown ? undefined : -1;
  const out = { target: '_blank', rel: 'noopener noreferrer', tabIndex: tab, className: 'text-blue underline underline-offset-4' };
  return (
    <main className="plain" id="text">
      <p className="flex items-center justify-between gap-4">
        <span className="font-semibold">{site.name}</span>
        {onBack && shown && (
          <button type="button" className="min-h-11 text-blue underline underline-offset-4" onClick={onBack}>
            Back to the letters
          </button>
        )}
      </p>
      <h1 className="mt-12 text-[2.5rem] leading-none font-semibold tracking-[-0.045em] sm:text-7xl">
        {hero.headline.map((h) => (
          <span key={h[0]} className="block">
            {h.join(' ')}{' '}
          </span>
        ))}
      </h1>
      <p className="mt-6 max-w-[42ch] text-xl">{hero.intro}</p>
      <Say>
        {site.role} at {site.employer}. {site.location}.
      </Say>

      <Part id="about" title={about.title}>
        <Say>{about.intro}</Say>
        <Say>{about.core.text}</Say>
        {about.interests.map((i) => (
          <div key={i.id}>
            <Head>{i.label}</Head>
            <Say>{i.line}</Say>
            <dl className="mt-3 max-w-[60ch]">
              {i.ideas.map((d) => (
                <div key={d.label} className="mt-3">
                  <dt className="font-medium">{d.label}</dt>
                  <dd className="text-soft">{d.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </Part>

      <Part id="journey" title={journey.title}>
        <Say>{journey.intro}</Say>
        <ol>
          {journey.roles.map((r) => (
            <li key={r.company}>
              <Head>{r.company}</Head>
              <p className="mt-1 font-medium">
                {r.role}
                {(r.period || r.current) && `. ${r.period || 'Now'}`}
              </p>
              <Say>{r.text}</Say>
              <p className="mt-3 font-medium">+ {r.strand.label}</p>
              <Say>{r.strand.text}</Say>
              {r.highlights.map((h) => (
                <Say key={h}>{h}</Say>
              ))}
            </li>
          ))}
        </ol>
      </Part>

      <Part id="lab" title={lab.title}>
        <Say>{lab.dataNote}</Say>
        {lab.projects.map((p) => (
          <article key={p.id}>
            <Head>{p.name}</Head>
            <p className="mt-1 font-medium">{STATUS[p.status].label}</p>
            <Say>{p.description}</Say>
            <Say>
              <b className="font-medium text-ink">The problem.</b> {p.problem}
            </Say>
            <Say>
              <b className="font-medium text-ink">The aim.</b> {p.outcome}
            </Say>
            {p.link && (
              <a href={p.link.href} {...out}>
                {p.link.label}
              </a>
            )}
          </article>
        ))}
      </Part>

      <Part id="learners" title={learners.title}>
        <Say>{learners.intro}</Say>
        {learners.topics.map((t) => (
          <div key={t.label}>
            <Head>{t.label}</Head>
            <Say>{t.text}</Say>
          </div>
        ))}
        <Say>{learners.promise}</Say>
      </Part>

      <Part id="beyond" title={beyond.title}>
        <Say>{beyond.intro}</Say>
        {beyond.items.map((b) => (
          <div key={b.label}>
            <Head>{b.label}</Head>
            <p className="mt-1 font-medium">{b.question}</p>
            <Say>{b.text}</Say>
          </div>
        ))}
      </Part>

      <Part id="contact" title={contact.title}>
        <Say>{contact.text}</Say>
        <ul className="mt-6 space-y-3">
          {contactLinks(site).map((l) => (
            <li key={l.id}>
              <span className="font-medium">{l.label}</span>{' '}
              {l.href ? (
                <a href={l.href} {...out}>
                  {l.display}
                </a>
              ) : (
                <span className="text-soft">Not set yet</span>
              )}
            </li>
          ))}
        </ul>
        <Say>{site.footer.note}</Say>
      </Part>
    </main>
  );
});
