import { DEMOS } from '../demos/index.ts';
import type { ProjectStatus } from '../lib/config-types.ts';
import { contactLinks } from '../lib/links.ts';
import { site } from '../site.config.ts';
import { MONO, SANS, type Face } from './atlas.ts';

/** One paragraph of letters. */
export interface Run {
  text: string;
  face?: Face;
  /** Size against the reading size. */
  scale?: number;
  alpha?: number;
  /** Blue, for things you can tap. */
  blue?: boolean;
  bold?: number;
  lead?: number;
  /** Space above, in lines of reading text. */
  gap?: number;
  link?: Action;
  /** A picture made of letters instead of text. */
  picture?: true;
}

export type Panel = { kind: 'demo'; project: string } | { kind: 'message'; topic?: number };
export type Action =
  | { kind: 'go'; to: number }
  | { kind: 'open'; href: string }
  | { kind: 'zoom'; detail: string }
  | { kind: 'panel'; panel: Panel }
  | { kind: 'plain' };

export interface Section {
  id: string;
  label: string;
  runs: Run[];
  details: { id: string; label: string; runs: Run[] }[];
}

const title = (text: string, scale = 2.35): Run => ({ text, face: SANS, scale, lead: 1.06, bold: 0.15 });
const heading = (text: string, gap = 1.1, scale = 1.25): Run => ({ text, face: SANS, scale, gap, lead: 1.35 });
const body = (text: string, gap = 1): Run => ({ text, face: MONO, gap, alpha: 0.86 });
const quiet = (text: string, gap = 0): Run => ({ text, face: MONO, gap, alpha: 0.6 });
const link = (text: string, action: Action, gap = 0.6): Run => ({ text: `${text} →`, face: SANS, scale: 1.28, blue: true, gap, link: action, bold: 0.05, lead: 1.3 });

/** A solid line is finished, a dashed one is on its way, dots are an experiment or an idea. */
export const STATUS: Record<ProjectStatus, { mark: string; label: string }> = {
  completed: { mark: '———', label: 'Completed' },
  'in-progress': { mark: '– – –', label: 'In progress' },
  experiment: { mark: '· · · ·', label: 'Experiment' },
  concept: { mark: '· · · ·', label: 'Concept' },
};
const marked = (s: ProjectStatus) => `${STATUS[s].mark} ${STATUS[s].label}`;

const { hero, about, journey, lab, learners, beyond, contact, portrait } = site;

export const NAME = site.firstName.toUpperCase();

/** The name has seven letters and the site has seven parts, so each part lives inside one letter. */
export const SECTIONS: Section[] = [
  {
    id: 'hello',
    label: 'Hello',
    runs: [
      ...(portrait.src ? [{ text: portrait.alt, picture: true } as Run] : []),
      { ...title(hero.helloTitle, 2.9), gap: 0.5 },
      body(hero.helloText),
      quiet(hero.helloFacts, 0.9),
      link(hero.exploreLabel, { kind: 'go', to: 3 }, 1.4),
      link(hero.connectLabel, { kind: 'go', to: 6 }, 0.5),
    ],
    details: [],
  },
  {
    id: 'about',
    label: 'About',
    runs: [
      title(about.title),
      ...about.interests.flatMap((i): Run[] => [
        { text: i.label, face: SANS, scale: 1.5, gap: 1.1, lead: 1.3, blue: true, link: { kind: 'zoom', detail: i.id } },
        body(i.line, 0),
      ]),
      quiet(about.core.text, 1.2),
    ],
    details: about.interests.map((i) => ({
      id: i.id,
      label: i.label,
      runs: [title(i.label), ...i.ideas.flatMap((d): Run[] => [heading(d.label, 1), body(d.text, 0)])],
    })),
  },
  {
    id: 'journey',
    label: 'Journey',
    runs: [
      title(journey.title),
      ...journey.roles.flatMap((r, i): Run[] => [
        { text: r.company, face: SANS, scale: 1.7, gap: i ? 1 : 1.2, lead: 1.2, blue: true, link: { kind: 'zoom', detail: `role-${i}` } },
        body(r.role, 0),
        ...(r.period || r.current ? [quiet(r.period || 'Now')] : []),
      ]),
    ],
    details: journey.roles.map((r, i) => ({
      id: `role-${i}`,
      label: r.company,
      runs: [
        title(r.company),
        quiet(r.role, 0.5),
        body(r.text),
        heading(`+ ${r.strand.label}`, 1.2, 1.3),
        body(r.strand.text, 0.1),
        ...r.highlights.map((h) => body(h, 0.6)),
        ...(journey.roles[i + 1] ? [link(journey.roles[i + 1].company, { kind: 'zoom', detail: `role-${i + 1}` }, 1.3)] : []),
      ],
    })),
  },
  {
    id: 'lab',
    label: 'The Lab',
    runs: [
      title(lab.title, 2.9),
      quiet(lab.intro, 0.4),
      ...lab.projects.flatMap((p): Run[] => [
        { text: p.name, face: SANS, scale: 1.62, gap: 1.15, lead: 1.2, blue: true, link: { kind: 'zoom', detail: p.id } },
        body(p.tagline, 0),
        quiet(marked(p.status)),
      ]),
    ],
    details: lab.projects.map((p) => ({
      id: p.id,
      label: p.name,
      runs: [
        title(p.name),
        quiet(marked(p.status), 0.4),
        body(p.description),
        ...(DEMOS[p.id] ? [link('Try it', { kind: 'panel', panel: { kind: 'demo', project: p.id } }, 0.9)] : []),
        heading('The problem'),
        body(p.problem, 0),
        heading('The aim'),
        body(p.outcome, 0),
        ...(p.link ? [link(p.link.label, { kind: 'open', href: p.link.href }, 1)] : []),
      ],
    })),
  },
  {
    id: 'learners',
    label: 'For learners',
    runs: [
      title(learners.title),
      ...learners.topics.map((t, i): Run => ({ text: t.label, face: SANS, scale: 1.22, gap: i ? 0.55 : 1.2, lead: 1.3, blue: true, link: { kind: 'zoom', detail: `topic-${i}` } })),
      body(learners.promise, 1.2),
      link(learners.ctaLabel, { kind: 'panel', panel: { kind: 'message' } }, 0.9),
    ],
    details: learners.topics.map((t, i) => ({
      id: `topic-${i}`,
      label: t.label,
      runs: [title(t.label, 1.9), body(t.text), link(learners.askLabel, { kind: 'panel', panel: { kind: 'message', topic: i } }, 1.2)],
    })),
  },
  {
    id: 'beyond',
    label: 'Beyond work',
    runs: [
      title(beyond.title),
      ...beyond.items.flatMap((b, i): Run[] => [
        { text: b.label, face: SANS, scale: 1.35, gap: i ? 0.75 : 1.2, lead: 1.25, blue: true, link: { kind: 'zoom', detail: `mind-${i}` } },
        quiet(b.question),
      ]),
    ],
    // One thought leads to the next: every link here flies to another part of the same mind.
    details: beyond.items.map((b, i) => ({
      id: `mind-${i}`,
      label: b.label,
      runs: [
        title(b.label),
        heading(b.question, 1, 1.3),
        body(b.text, 0.3),
        quiet('Which makes me think of', 1.3),
        ...b.related.flatMap((name) => {
          const k = beyond.items.findIndex((x) => x.label === name);
          return k < 0 ? [] : [link(name, { kind: 'zoom', detail: `mind-${k}` }, 0.4)];
        }),
      ],
    })),
  },
  {
    id: 'contact',
    label: 'Contact',
    runs: [
      title(contact.title, 2.7),
      body(contact.text),
      ...contactLinks(site).flatMap((l, i): Run[] => [
        l.href ? link(l.label, { kind: 'open', href: l.href }, i ? 0.55 : 1.2) : heading(l.label, i ? 0.55 : 1.2, 1.28),
        quiet(l.href ? l.display : 'Your link goes here'),
      ]),
      link('Read this site as plain text', { kind: 'plain' }, 1.3),
    ],
    details: [],
  },
];

/** Words from the whole site, run together. They fill the field, so wherever you zoom in you find something to read. */
export function corpus(): string[] {
  const words: string[] = [];
  const read = (v: unknown): void => {
    if (typeof v === 'string') words.push(...(v.match(/[A-Za-z]{4,}/g) ?? []));
    else if (v && typeof v === 'object') Object.values(v).forEach(read);
  };
  read([about, journey, lab, learners, beyond, hero.intro]);
  return [...new Set(words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()))];
}

/** Every character each typeface has to draw, so nothing is prepared in vain. */
export function lettersUsed(): [Set<string>, Set<string>] {
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ·';
  const used: [Set<string>, Set<string>] = [new Set(abc), new Set()];
  for (const s of SECTIONS) for (const b of [s, ...s.details]) for (const r of b.runs) for (const ch of r.text.replace(/'/g, '’')) used[r.face ?? MONO].add(ch);
  return used;
}
