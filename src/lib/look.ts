/**
 * How the page looks: everything that can be changed in Settings, and nothing else.
 * Only plain calculations in here, so the build can use it as well as the page.
 */

export type RGB = [number, number, number];

export interface Look {
  version: VersionId | 'own';
  /** Own colours: letters, background, highlights. Used when version is 'own'. */
  own: [string, string, string];
  /** 0: the big name stands out. 100: it melts into the words around it. */
  blend: number;
  font: FontId;
  /** 0 thin to 4 heavy. */
  weight: number;
  /** Size of the small letters, 0 fine to 4 large. */
  size: number;
  /** 0 still, 50 as designed, 100 lively. */
  motion: number;
  crawler: boolean;
}

// ------------------------------------------------------------------ Colours

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;
const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const light = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const WHITE: RGB = [1, 1, 1];
const BLACK: RGB = [0, 0, 0];
const against = (c: RGB) => (contrast(WHITE, c) >= contrast(BLACK, c) ? WHITE : BLACK);
/** The same colour, moved just far enough from its background to be read. */
const readable = (c: RGB, on: RGB, least = 4.6) => {
  const away = against(on);
  for (let t = 0; t < 1; t += 0.04) {
    const m = mix(c, away, t);
    if (contrast(m, on) >= least) return m;
  }
  return away;
};

export type VersionId = 'white' | 'red' | 'blue' | 'green' | 'gold' | 'paper';

interface Version {
  label: string;
  /** Letters, background, highlights. */
  colours: [string, string, string];
  /** How far the name blends into the words when this version is chosen. */
  blend: number;
  /** Values set by hand. Anything missing is worked out from the three colours. */
  css?: Partial<Record<CssName, string>>;
}

export const VERSIONS: Record<VersionId, Version> = {
  white: {
    label: 'White',
    colours: ['#eef1ff', '#000000', '#6f95ff'],
    blend: 0,
    css: { panel: '#0a0b0f', raise: '#14161c', soft: '#a9b2d0', faint: '#8d96b5', line: '#ffffff3d', fill: '#2f5bff', on: '#ffffff', veil: '#000000bb' },
  },
  red: { label: 'Red', colours: ['#ff3d30', '#050000', '#ff8379'], blend: 30 },
  blue: { label: 'Blue', colours: ['#7d9fff', '#00020a', '#bccdff'], blend: 30 },
  green: { label: 'Green', colours: ['#45e883', '#000301', '#a9ffca'], blend: 30 },
  gold: { label: 'Gold', colours: ['#ffbe45', '#050200', '#ffe0a0'], blend: 30 },
  paper: {
    label: 'Paper',
    colours: ['#101114', '#f1eee8', '#1546f0'],
    blend: 20,
    css: { panel: '#faf8f4', raise: '#efebe3', soft: '#4d4f58', faint: '#5f616b', line: '#10111433', fill: '#1546f0', on: '#ffffff', veil: '#f1eee8c9' },
  },
};

export const coloursOf = (look: Look): [string, string, string] => (look.version === 'own' ? look.own : VERSIONS[look.version].colours);
export const isLight = (look: Look) => against(rgb(coloursOf(look)[1])) === BLACK;

type CssName = 'ground' | 'panel' | 'raise' | 'ink' | 'soft' | 'faint' | 'line' | 'blue' | 'fill' | 'on' | 'veil';

/** The page's CSS variables for a look, lettering included. */
export function cssOf(look: Look): Record<string, string> {
  const [ink, ground, accent] = coloursOf(look).map(rgb);
  const raise = mix(ground, ink, 0.09);
  const ink2 = readable(ink, raise);
  const colours: Record<CssName, string> = {
    ground: hex(ground),
    panel: hex(mix(ground, ink, 0.05)),
    raise: hex(raise),
    ink: hex(ink2),
    soft: hex(readable(mix(ground, ink2, 0.78), raise)),
    faint: hex(readable(mix(ground, ink2, 0.66), raise)),
    line: `${hex(ink2)}4d`,
    blue: hex(readable(accent, raise)),
    fill: hex(ink2),
    on: hex(contrast(ground, ink2) >= 4.5 ? ground : against(ink2)),
    veil: `${hex(ground)}bb`,
    ...(look.version !== 'own' && VERSIONS[look.version].css),
  };
  const f = FONTS[look.font];
  const w = weightsOf(look);
  return {
    ...Object.fromEntries(Object.entries(colours).map(([k, v]) => [`--${k}`, v])),
    '--face': `${f.big}, 'Geist Variable', system-ui, sans-serif`,
    '--face-small': `${f.small}, 'Geist Mono Variable', ui-monospace, monospace`,
    '--say': String(w.say),
    '--say-size': String(f.fit),
  };
}

/** How the letters are put on the background. */
export interface Paint {
  /** Light adds up on dark, ink takes light away on paper, and anything else simply covers. */
  mode: 'add' | 'absorb' | 'cover';
  ground: RGB;
  name: RGB;
  words: RGB;
  text: RGB;
  accent: RGB;
  glow: number;
  blend: number;
  bold: number;
  motion: number;
  /** Lifts the quieter text until it can be read. Deep colours need that, white does not. */
  quiet: number;
}

export function paintOf(look: Look): Paint {
  const [ink, ground, accent] = coloursOf(look).map(rgb);
  let seen = 0.6;
  while (seen < 1 && contrast(mix(ground, ink, seen), ground) < 4.5) seen += 0.02;
  const rest = { blend: look.blend / 100, bold: weightsOf(look).bold, motion: look.motion / 50, quiet: Math.min(1, (seen - 0.6) / 0.4) };
  if (look.version === 'white') {
    const w: RGB = [0.93, 0.95, 1];
    return { mode: 'add', ground, name: w, words: w, text: w, accent: [0.3, 0.5, 1], glow: 1, ...rest };
  }
  // The words sink a little deeper into their own colour than the name does.
  const least = Math.min(...ink);
  const words = ink.map((v) => v - least * 0.45) as RGB;
  const all = [ink, words, accent];
  if (all.every((c) => c.every((v, i) => v >= ground[i] - 0.02))) {
    const add = (c: RGB) => c.map((v, i) => Math.max(0, v - ground[i])) as RGB;
    return { mode: 'add', ground, name: add(ink), words: add(words), text: add(ink), accent: add(accent), glow: 1, ...rest };
  }
  if ([ink, accent].every((c) => c.every((v, i) => v <= ground[i] + 0.02))) {
    const absorb = (c: RGB) => c.map((v, i) => Math.max(0, 1 - v / Math.max(0.01, ground[i]))) as RGB;
    return { mode: 'absorb', ground, name: absorb(ink), words: absorb(ink), text: absorb(ink), accent: absorb(accent), glow: 0.25, ...rest };
  }
  return { mode: 'cover', ground, name: ink, words: ink, text: ink, accent, glow: 0.3, ...rest };
}

/** Colours of the crawler. */
export function crawlerOf(look: Look) {
  const [ink, ground, accent] = coloursOf(look).map(rgb);
  if (look.version === 'white') return { leg: '#4d7dff', edge: '#7ea0ff', joint: '#e6edff', eye: '#ffffff', body: '#0a1330', bar: '#03060f', halo: '#4d7dff1f', gap: '#00000099', thread: '#8fb0ff', mark: '#4d7dff38' };
  if (look.version === 'paper') return { leg: '#1546f0', edge: '#1546f0', joint: '#0b1a55', eye: '#0b1a55', body: '#dfe5ff', bar: '#ffffff', halo: '#1546f01a', gap: '#f1eee8bf', thread: '#1546f0', mark: '#1546f01f' };
  const a = hex(accent);
  const strong = hex(mix(accent, against(ground), 0.6));
  return { leg: a, edge: a, joint: strong, eye: strong, body: hex(mix(ground, ink, 0.3)), bar: hex(ground), halo: `${a}1f`, gap: `${hex(ground)}99`, thread: a, mark: `${a}38` };
}
export type CrawlerColours = ReturnType<typeof crawlerOf>;

// ---------------------------------------------------------------- Lettering

export type FontId = 'clean' | 'typewriter' | 'book' | 'tall' | 'wide' | 'pixel';

interface Font {
  label: string;
  /** Families for the words and paragraphs, for headings, and for the big name. */
  small: string;
  big: string;
  name: string;
  /** Every letter of the name gets the same width. */
  even?: boolean;
  weights: [number, number];
  /** Evens out how large the typefaces look beside each other. */
  fit: number;
}

export const FONTS: Record<FontId, Font> = {
  clean: { label: 'Clean', small: "'Geist Mono Variable'", big: "'Geist Variable'", name: "'Geist Mono Variable'", even: true, weights: [100, 900], fit: 1 },
  typewriter: { label: 'Typewriter', small: "'Courier Prime'", big: "'Courier Prime'", name: "'Courier Prime'", even: true, weights: [400, 700], fit: 0.94 },
  book: { label: 'Book', small: "'Source Serif 4 Variable'", big: "'Source Serif 4 Variable'", name: "'Source Serif 4 Variable'", weights: [200, 900], fit: 1.06 },
  tall: { label: 'Tall', small: "'Oswald Variable'", big: "'Oswald Variable'", name: "'Oswald Variable'", weights: [200, 700], fit: 1.02 },
  wide: { label: 'Wide', small: "'Unbounded Variable'", big: "'Unbounded Variable'", name: "'Unbounded Variable'", weights: [200, 900], fit: 0.76 },
  pixel: { label: 'Pixel', small: "'Pixelify Sans Variable'", big: "'Pixelify Sans Variable'", name: "'Pixelify Sans Variable'", weights: [400, 700], fit: 1.08 },
};

export const WEIGHTS = ['Thin', 'Light', 'Regular', 'Bold', 'Heavy'];
export const SIZES = ['Finest', 'Fine', 'Normal', 'Large', 'Largest'];

export function weightsOf(look: Look) {
  const [low, high] = FONTS[look.font].weights;
  const at = (...steps: number[]) => Math.min(high, Math.max(low, steps[look.weight]));
  return {
    small: at(200, 300, 400, 500, 700),
    big: at(250, 350, 450, 600, 750),
    say: at(250, 340, 440, 560, 720),
    name: at(200, 380, 600, 850, 900),
    /** Extra thickness for the letters inside the big name. */
    bold: [-0.35, -0.1, 0.2, 0.55, 0.8][look.weight],
  };
}
/** Size of the small letters against the designed size. */
export const sizeOf = (look: Look) => [0.74, 0.86, 1, 1.3, 1.7][look.size];

// ------------------------------------------------------- Keeping and sharing

export const PLAIN: Look = { version: 'white', own: ['#ffffff', '#101820', '#ffb300'], blend: 0, font: 'clean', weight: 3, size: 2, motion: 50, crawler: true };

/** A look as a short word for a link, such as "red" or "gold.blend-20.font-tall". */
export function encodeLook(look: Look): string {
  const v = look.version === 'own' ? `own-${look.own.map((c) => c.slice(1)).join('-')}` : look.version;
  const usual = look.version === 'own' ? 0 : VERSIONS[look.version].blend;
  const parts = [v];
  if (look.blend !== usual) parts.push(`blend-${look.blend}`);
  if (look.font !== PLAIN.font) parts.push(`font-${look.font}`);
  if (look.weight !== PLAIN.weight) parts.push(`weight-${look.weight}`);
  if (look.size !== PLAIN.size) parts.push(`size-${look.size}`);
  if (look.motion !== PLAIN.motion) parts.push(`motion-${look.motion}`);
  if (!look.crawler) parts.push('nocrawler');
  return parts.join('.');
}

/** Reads such a word back. Anything it does not know is left as designed. */
export function decodeLook(code: string | null | undefined): Look | null {
  const [head, ...parts] = (code ?? '').toLowerCase().split('.');
  const own = /^own-([0-9a-f]{6})-([0-9a-f]{6})-([0-9a-f]{6})$/.exec(head);
  const look: Look = { ...PLAIN };
  if (own) {
    look.version = 'own';
    look.own = [`#${own[1]}`, `#${own[2]}`, `#${own[3]}`];
  } else if (Object.hasOwn(VERSIONS, head)) {
    look.version = head as VersionId;
    look.blend = VERSIONS[look.version as VersionId].blend;
  } else return null;
  for (const part of parts) {
    const [key, value] = part.split('-');
    const n = Math.round(Number(value));
    const within = (most: number) => Number.isFinite(n) && n >= 0 && n <= most;
    if (key === 'nocrawler') look.crawler = false;
    else if (key === 'font' && Object.hasOwn(FONTS, value)) look.font = value as FontId;
    else if (key === 'blend' && within(100)) look.blend = n;
    else if (key === 'motion' && within(100)) look.motion = n;
    else if (key === 'weight' && within(4)) look.weight = n;
    else if (key === 'size' && within(4)) look.size = n;
  }
  return look;
}
