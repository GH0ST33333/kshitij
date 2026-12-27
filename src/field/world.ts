import { lerp, seeded } from '../lib/math.ts';
import { GLYPH, MONO, SANS, type Atlas, type Face } from './atlas.ts';
import { corpus, NAME, SECTIONS, type Action, type Run } from './content.ts';
import type { Picture } from './portrait.ts';

/** Everything about the drawing that is not the text itself. */
export interface Drawing {
  picture: Picture | null;
  /** Letters are dark on a light ground, so the photo is drawn with its shade. */
  light: boolean;
  /** Typeface and weight of the big name. Even: every letter gets the same width. */
  name: { family: string; weight: number; even: boolean };
  /** Evens out how large typefaces look. */
  fit: number;
  /** Size of the small letters against the designed size. */
  size: number;
}

export const STRIDE = 16;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Block extends Box {
  id: string;
  label: string;
  section: number;
  /** Zoom at which it fits the screen for reading. */
  zoom: number;
}
export interface Link extends Box {
  id: number;
  label: string;
  action: Action;
  block: string;
}
export interface World {
  count: number;
  data: Float32Array;
  home: { x: number; y: number; zoom: number };
  name: Box;
  letters: Box[];
  blocks: Block[];
  details: Block[];
  links: Link[];
  pitch: { x: number; y: number };
  /** The word printed at a spot in the sheet, as a box, or null outside it. */
  word(x: number, y: number): Box | null;
}

interface Glyph {
  x: number;
  y: number;
  size: number;
  face: Face;
  ch: string;
  alpha: number;
  blue: number;
  bold: number;
  link: number;
}

/** Sets text in lines, letter by letter. */
function typeset(runs: Run[], atlas: Atlas, x0: number, y0: number, width: number, unit: number, links: Link[], block: string, drawing: Drawing) {
  const out: Glyph[] = [];
  let y = y0;
  runs.forEach((run, n) => {
    if (run.picture) {
      const pic = drawing.picture;
      if (!pic) return;
      const w = width * 0.86;
      const px = w / pic.cols;
      const size = px / 0.58;
      const py = px / 0.58;
      const text = corpus().join('').toLowerCase();
      const map = drawing.light ? pic.shade : pic.light;
      for (let i = 0; i < map.length; i++) {
        const v = map[i];
        if (v < 0.07) continue;
        out.push({ x: x0 + (i % pic.cols) * px, y: y + (Math.floor(i / pic.cols) + 0.8) * py, size, face: MONO, ch: text[i % text.length], alpha: v, blue: 0, bold: v * 1.1 - 0.35, link: -1 });
      }
      y += pic.rows * py;
      return;
    }
    const face = run.face ?? MONO;
    const scale = run.scale ?? 1;
    const size = unit * scale * drawing.fit;
    const lead = (run.lead ?? 1.5) * unit * scale;
    const track = face === SANS && scale > 1.6 ? -0.03 : face === SANS ? -0.012 : -0.02;
    if (n) y += (run.gap ?? 0.8) * unit * 1.5;
    const wide = (s: string) => [...s].reduce((w, ch) => w + (atlas.advance(face, ch) + track) * size, 0);
    const lines: string[] = [];
    let line = '';
    for (const w of run.text.replace(/'/g, '’').split(' ')) {
      const next = line ? `${line} ${w}` : w;
      if (line && wide(next) > width) {
        lines.push(line);
        line = w;
      } else line = next;
    }
    lines.push(line);
    const id = run.link ? links.length : -1;
    const top = y;
    let most = 0;
    for (const l of lines) {
      let x = x0;
      const base = y + lead * 0.5 + size * 0.35;
      for (const ch of l) {
        if (ch !== ' ') out.push({ x, y: base, size, face, ch, alpha: run.alpha ?? 1, blue: run.blue ? 1 : 0, bold: run.bold ?? 0, link: id });
        x += (atlas.advance(face, ch) + track) * size;
      }
      most = Math.max(most, x - x0);
      y += lead;
    }
    if (run.link) links.push({ id, label: run.text.replace(/ →$/, ''), action: run.link, block, x: x0, y: top, w: most, h: y - top });
  });
  return { out, height: y - y0 };
}

/** Draws the big name on one line and reads back which spots lie inside its letters. */
function nameShape(vw: number, vh: number, top: number, room: number, portrait: boolean, face: Drawing['name']) {
  const mask = document.createElement('canvas');
  mask.width = Math.ceil(vw);
  mask.height = Math.ceil(vh);
  const m = mask.getContext('2d', { willReadFrequently: true })!;
  m.fillStyle = '#fff';
  m.textAlign = 'center';
  const font = (px: number) => `${face.weight} ${px}px ${face.family}, 'Geist Mono Variable', monospace`;
  m.font = font(200);
  const cap = m.measureText('H').actualBoundingBoxAscent / 200 || 0.71;
  const wide = [...NAME].map((ch) => m.measureText(ch).width / 200 + (face.even ? 0 : 0.035));
  const sum = wide.reduce((a, b) => a + b, 0);

  const full = vw - (portrait ? 28 : 56);
  let size = full / sum;
  // A phone is narrow and tall, so there the letters may grow upwards to keep their presence.
  const natural = size * cap;
  let stretch = Math.min(portrait ? Math.max(1, Math.min(1.8, (vw * 0.3) / natural)) : 1.06, (room * (portrait ? 0.5 : 0.86)) / natural);
  if (stretch < 0.76) {
    size *= stretch / 0.76;
    stretch = 0.76;
  }
  const h = size * cap * stretch;
  const w = size * sum;
  const x0 = (vw - w) / 2;
  const y0 = top + Math.max(0, (room - h) * (portrait ? 0.36 : 0.4));
  let x = x0;
  const letters = [...NAME].map((ch, i) => {
    const lw = wide[i] * size;
    m.save();
    m.translate(x + lw / 2, y0 + h);
    m.scale(1, stretch);
    m.font = font(size * (face.even ? 0.97 : 1));
    m.fillText(ch, 0, 0);
    m.restore();
    x += lw;
    return { x: x - lw / 2, y: y0 + h / 2, w: lw, h: h * 1.12 };
  });

  const crisp = m.getImageData(0, 0, mask.width, mask.height).data;
  // The same picture, very small: its soft edges are what the name melts away with.
  const f = Math.max(2, h / 11);
  const sw = Math.ceil(vw / f);
  const sh = Math.ceil(vh / f);
  const tiny = document.createElement('canvas');
  tiny.width = sw;
  tiny.height = sh;
  const t = tiny.getContext('2d', { willReadFrequently: true })!;
  t.imageSmoothingQuality = 'high';
  t.drawImage(mask, 0, 0, sw, sh);
  const soft = t.getImageData(0, 0, sw, sh).data;
  const at = (i: number, j: number) => soft[(Math.min(sh - 1, Math.max(0, j)) * sw + Math.min(sw - 1, Math.max(0, i))) * 4 + 3] / 255;

  return {
    box: { x: x0, y: y0, w, h },
    letters,
    inside: (px: number, py: number) => (px >= 0 && py >= 0 && px < mask.width && py < mask.height ? crisp[(Math.floor(py) * mask.width + Math.floor(px)) * 4 + 3] / 255 : 0),
    around(px: number, py: number) {
      const u = px / f - 0.5;
      const v = py / f - 0.5;
      const i = Math.floor(u);
      const j = Math.floor(v);
      return lerp(lerp(at(i, j), at(i + 1, j), u - i), lerp(at(i, j + 1), at(i + 1, j + 1), u - i), v - j);
    },
  };
}

export function makeWorld(atlas: Atlas, vw: number, vh: number, top: number, bottom: number, drawing: Drawing): World {
  const rnd = seeded(7);
  const portrait = vw / vh < 0.82;
  const room = vh - top - bottom;
  const { box, letters, inside, around } = nameShape(vw, vh, top, room, portrait, drawing.name);
  const cell = box.w / NAME.length;

  // ---- The sheet: rows of small letters across the whole screen and a bit beyond
  const mean = [...'etaoinshrdlucmfwypvbgk'].reduce((s, ch) => s + atlas.advance(MONO, ch), 0) / 22;
  const spread = { x: vw * 1.16, y: vh * 1.14 };
  const most = portrait ? 40000 : 60000;
  const wish = (portrait ? Math.max(4.5, cell / 12.5) : Math.max(8, cell / 21)) * drawing.size;
  // Never more letters than a device can move smoothly.
  const small = Math.max(wish, Math.sqrt((spread.x * spread.y) / (mean * 1.12 * most)));
  const pitch = { x: small * mean, y: small * 1.12 };
  const words = corpus();
  const x0 = (vw - spread.x) / 2;
  const y0 = (vh - spread.y) / 2;
  const nRows = Math.ceil(spread.y / pitch.y);
  const cells: { x: number; y: number; w: number; ch: string; m: number; soft: number; taken: boolean }[] = [];
  const printed: { from: number; to: number }[][] = [];
  for (let r = 0; r < nRows; r++) {
    const y = y0 + r * pitch.y;
    const row: { from: number; to: number }[] = [];
    let x = x0 - rnd() * pitch.x * 6;
    while (x < x0 + spread.x) {
      const from = x;
      for (const ch of words[Math.floor(rnd() * words.length)]) {
        const w = atlas.advance(MONO, ch) * small;
        const cx = x + w / 2;
        const cy = y - small * 0.34;
        cells.push({ x: cx, y, w, ch, m: inside(cx, cy), soft: around(cx, cy), taken: false });
        x += w;
      }
      row.push({ from, to: x });
    }
    printed.push(row);
  }

  // ---- What each letter holds
  const links: Link[] = [];
  const sets: { glyphs: Glyph[]; section: number; detail: boolean }[] = [];
  const blocks: Block[] = [];
  const details: Block[] = [];
  const read = portrait ? Math.min(15.5, vw / 24.5) : 18;
  const colW = Math.min(vw - (portrait ? 44 : 90), read * 25);
  const deep = portrait ? 7 : 5.4;
  const unit = read / deep;
  const width = colW / deep;
  // Pages sit inside their letter, but never closer together than they are wide.
  const spots = letters.map((l) => l.x);
  for (let pass = 0; pass < 40; pass++) {
    for (let i = 1; i < spots.length; i++) {
      const lack = width * 1.06 - (spots[i] - spots[i - 1]);
      if (lack > 0) {
        spots[i - 1] -= lack / 2;
        spots[i] += lack / 2;
      }
    }
  }
  SECTIONS.forEach((s, i) => {
    const l = letters[i];
    const first = typeset(s.runs, atlas, 0, 0, width, unit, [], '', drawing);
    const x = spots[i] - width / 2;
    const y = l.y - first.height / 2;
    const { out, height } = typeset(s.runs, atlas, x, y, width, unit, links, s.id, drawing);
    blocks.push({ id: s.id, label: s.label, section: i, x, y, w: width, h: height, zoom: deep });
    sets.push({ glyphs: out, section: i, detail: false });
    // One level further in: small print beside the thing it explains.
    s.details.forEach((d) => {
      const from = links.find((k) => k.block === s.id && k.action.kind === 'zoom' && k.action.detail === d.id)!;
      const z = deep * 6.5;
      const w2 = colW / z;
      const set = typeset(d.runs, atlas, from.x + from.w + unit * 0.9, 0, w2, read / z, [], '', drawing);
      const dy = from.y + from.h / 2 - set.height / 2;
      let dx = Math.min(from.x + from.w + unit * 0.8, x + width + unit * 0.4);
      // Small print never lies on top of other small print.
      const clash = () => details.some((o) => Math.abs(o.x - dx) < w2 * 1.7 && dy < o.y + o.h + unit * 0.5 && o.y < dy + set.height + unit * 0.5);
      while (clash()) dx += w2 * 0.6;
      const real = typeset(d.runs, atlas, dx, dy, w2, read / z, links, d.id, drawing);
      details.push({ id: d.id, label: d.label, section: i, x: dx, y: dy, w: w2, h: real.height, zoom: z });
      sets.push({ glyphs: real.out, section: 7 + details.length - 1, detail: true });
    });
  });

  // ---- Pack everything for the graphics card
  const drift = portrait ? 1500 : 3200;
  const dust = portrait ? 8000 : 15000;
  const total = cells.length + drift + dust + sets.reduce((n, s) => n + s.glyphs.length, 0);
  const data = new Float32Array(total * STRIDE);
  let n = 0;
  const put = (
    home: [number, number, number, number],
    text: [number, number, number, number],
    g0: number,
    g1: number,
    macro: number,
    look: [number, number, number, number],
  ) => {
    data.set([...home, ...text, rnd(), g0, g1, macro, ...look], n * STRIDE);
    n++;
  };
  /** Inside the name, once sharply and once softly, in a single number. */
  const both = (c: { m: number; soft: number }) => c.m * 0.9 + 10 * Math.round(c.soft * 100);
  const near = letters.map(() => [] as number[]);
  cells.forEach((c, i) => {
    let best = -1;
    let dist = 1e9;
    letters.forEach((l, k) => {
      const d = Math.max(Math.abs(c.x - spots[k]) / Math.max(l.w, cell), Math.abs(c.y - l.y) / l.h);
      if (d < 0.62 && d < dist) {
        dist = d;
        best = k;
      }
    });
    if (best >= 0) near[best].push(i);
  });
  near.forEach((list) => list.sort((a, b) => cells[b].m + (((b * 7919) % 997) / 997) * 0.8 - cells[a].m - (((a * 7919) % 997) / 997) * 0.8));
  const cx = (g: Glyph) => g.x + (atlas.advance(g.face, g.ch) / 2) * g.size;
  const cy = (g: { y: number }, size: number) => g.y + GLYPH.cy * size;

  for (const set of sets) {
    const pool = set.detail ? [] : near[set.section];
    let k = 0;
    for (const g of set.glyphs) {
      const i = pool[k++];
      const from = i === undefined ? undefined : cells[i];
      if (from) from.taken = true;
      const hx = from ? from.x : cx(g) + (rnd() - 0.5) * g.size * 14;
      const hy = from ? cy(from, small) : cy(g, g.size) + (rnd() - 0.5) * g.size * 14;
      put(
        [hx, hy, 0, from ? small : g.size * 0.8],
        [cx(g), cy(g, g.size), g.size, set.section],
        atlas.index(MONO, from?.ch ?? g.ch),
        atlas.index(g.face, g.ch),
        from ? both(from) : 0,
        [g.alpha, g.blue, g.bold, g.link],
      );
    }
  }
  for (const c of cells) {
    if (c.taken) continue;
    put([c.x, cy(c, small), 0, small], [0, 0, 0, -1], atlas.index(MONO, c.ch), 0, both(c), [0, 0, 0, -1]);
  }
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const loose = portrait ? Math.max(6, small) : small;
  for (let i = 0; i < drift; i++) {
    const q = rnd();
    // Some float far behind, some in front, and some only a breath away from the text.
    const z = q < 0.34 ? -60 - rnd() * 1300 : q < 0.62 ? 60 + rnd() * 560 : (rnd() - 0.42) * 170;
    const reach = q < 0.34 ? 2.3 : q < 0.62 ? 1.15 : 1.25;
    put(
      [vw / 2 + (rnd() - 0.5) * vw * reach, vh / 2 + (rnd() - 0.5) * vh * reach, z, loose * lerp(0.7, 1.7, rnd() ** 2)],
      [0, 0, 0, -2],
      atlas.index(MONO, abc[Math.floor(rnd() * 52)]),
      0,
      0,
      [0, 0, 0, -1],
    );
  }
  // Fine print: almost invisible from far away, all around you once you are inside.
  for (let i = 0; i < dust; i++) {
    put(
      [vw / 2 + (rnd() - 0.5) * vw * 1.12, vh / 2 + (rnd() - 0.5) * vh * 1.12, (rnd() - 0.5) * 44, (read / deep) * lerp(0.55, 1.5, rnd() ** 1.6)],
      [0, 0, 0, -3],
      atlas.index(MONO, abc[Math.floor(rnd() * 52)]),
      0,
      0,
      [0, 0, 0, -1],
    );
  }

  return {
    count: n,
    data: data.subarray(0, n * STRIDE),
    home: { x: vw / 2, y: vh / 2, zoom: 1 },
    name: box,
    letters,
    blocks,
    details,
    links,
    pitch,
    word(x, y) {
      const r = Math.round((y + small * 0.34 - y0) / pitch.y);
      const hit = printed[r]?.find((w) => x >= w.from && x < w.to);
      return hit ? { x: hit.from, y: y0 + r * pitch.y - small * 0.86, w: hit.to - hit.from, h: small * 1.12 } : null;
    },
  };
}
