import { lerp, seeded } from '../lib/math.ts';
import { GLYPH, MONO, SANS, type Atlas, type Face } from './atlas.ts';
import { corpus, NAME, SECTIONS, type Action, type Run } from './content.ts';
import type { Picture } from './portrait.ts';

/** What the picture on the Hello page is drawn from, and on which ground. */
export interface Drawing {
  picture: Picture | null;
  light: boolean;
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
  letters: { x: number; y: number; w: number; h: number }[];
  blocks: Block[];
  details: Block[];
  links: Link[];
  pitch: { x: number; y: number };
  /** The word printed at a spot in the sheet, as a box, or null between words. */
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
function typeset(runs: Run[], atlas: Atlas, x0: number, y0: number, width: number, unit: number, links: Link[], block: string, drawing?: Drawing) {
  const out: Glyph[] = [];
  let y = y0;
  runs.forEach((run, n) => {
    if (run.picture) {
      const pic = drawing?.picture;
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
    const size = unit * (run.scale ?? 1);
    const lead = (run.lead ?? 1.5) * size;
    const track = face === SANS && (run.scale ?? 1) > 1.6 ? -0.03 : face === SANS ? -0.012 : -0.02;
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

export function makeWorld(atlas: Atlas, vw: number, vh: number, top: number, bottom: number, drawing: Drawing): World {
  const rnd = seeded(7);
  const portrait = vw / vh < 0.82;
  const cols = portrait ? 3 : vw / vh < 1.25 ? 4 : 7;
  const rows = Math.ceil(NAME.length / cols);
  const room = vh - top - bottom;
  const side = portrait ? 14 : 28;

  // ---- The seven big letters
  const cellW = (vw - side * 2) / cols;
  const cellH = Math.min(cellW * 1.36, room / rows);
  const nameW = cellW * cols;
  const nameH = cellH * rows;
  const nx = (vw - nameW) / 2;
  const ny = top + Math.max(0, (room - nameH) * (portrait ? 0.2 : 0.42));
  const mask = document.createElement('canvas');
  mask.width = Math.ceil(vw);
  mask.height = Math.ceil(vh);
  const m = mask.getContext('2d', { willReadFrequently: true })!;
  m.fillStyle = '#fff';
  m.textAlign = 'center';
  // The spare cell after the name points the way: down.
  const spare = cols * rows > NAME.length ? '↓' : '';
  const letters = [...NAME, ...spare].map((ch, i) => {
    const x = nx + (i % cols) * cellW + cellW / 2;
    const y = ny + Math.floor(i / cols) * cellH + cellH / 2;
    // Monospaced and heavy: every letter fills an equal cell.
    const size = Math.min((cellW * 0.97) / 0.6, (cellH * 0.9) / 0.71);
    m.save();
    m.globalAlpha = i < NAME.length ? 1 : 0.42;
    m.translate(x, y + size * 0.355);
    m.scale(Math.min(1.35, (cellW * 0.97) / 0.6 / size), 1);
    m.font = `850 ${size}px "Geist Mono Variable", monospace`;
    m.fillText(ch, 0, 0);
    m.restore();
    return { x, y, w: cellW, h: cellH };
  });
  letters.length = NAME.length;
  const ink = m.getImageData(0, 0, mask.width, mask.height).data;
  const inside = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < mask.width && y < mask.height ? ink[(Math.floor(y) * mask.width + Math.floor(x)) * 4 + 3] / 255 : 0;

  // ---- The sheet: rows of small letters across the whole screen and a bit beyond
  const small = portrait ? Math.max(5.6, cellW / 20) : Math.max(8, cellW / 21);
  const pitch = { x: small * 0.6, y: small * 1.12 };
  const words = corpus();
  const x0 = -vw * 0.12;
  const y0 = -vh * 0.1;
  const nCols = Math.ceil((vw * 1.24) / pitch.x);
  const nRows = Math.ceil((vh * 1.2) / pitch.y);
  const cells: { x: number; y: number; ch: string; m: number; taken: boolean }[] = [];
  const spans: Int16Array[] = [];
  for (let r = 0; r < nRows; r++) {
    let line = '';
    const span = new Int16Array(nCols * 2);
    while (line.length < nCols) {
      const w = words[Math.floor(rnd() * words.length)];
      for (let k = 0; k < w.length && line.length + k < nCols; k++) {
        span[(line.length + k) * 2] = line.length;
        span[(line.length + k) * 2 + 1] = Math.min(nCols, line.length + w.length);
      }
      line += w;
    }
    spans.push(span);
    for (let c = 0; c < nCols; c++) {
      const x = x0 + c * pitch.x;
      const y = y0 + r * pitch.y;
      cells.push({ x, y, ch: line[c], m: inside(x + pitch.x / 2, y - small * 0.34), taken: false });
    }
  }

  // ---- What each letter holds
  const links: Link[] = [];
  const sets: { glyphs: Glyph[]; section: number; detail: boolean }[] = [];
  const blocks: Block[] = [];
  const details: Block[] = [];
  const read = portrait ? Math.min(15.5, vw / 24.5) : 18;
  const colW = Math.min(vw - (portrait ? 44 : 90), read * 25);
  const deep = portrait ? 7 : 5.4;
  SECTIONS.forEach((s, i) => {
    const unit = read / deep;
    const width = colW / deep;
    const l = letters[i];
    const first = typeset(s.runs, atlas, 0, 0, width, unit, [], '', drawing);
    const x = l.x - width / 2;
    const y = l.y - first.height / 2;
    const { out, height } = typeset(s.runs, atlas, x, y, width, unit, links, s.id, drawing);
    blocks.push({ id: s.id, label: s.label, section: i, x, y, w: width, h: height, zoom: deep });
    sets.push({ glyphs: out, section: i, detail: false });
    // One level further in: small print beside the thing it explains.
    s.details.forEach((d) => {
      const from = links.find((k) => k.block === s.id && k.action.kind === 'zoom' && k.action.detail === d.id)!;
      const z = deep * 6.5;
      const w2 = colW / z;
      const set = typeset(d.runs, atlas, from.x + from.w + unit * 0.9, 0, w2, read / z, [], '');
      const dy = from.y + from.h / 2 - set.height / 2;
      let dx = Math.min(from.x + from.w + unit * 0.8, x + width + unit * 0.4);
      // Small print never lies on top of other small print.
      const clash = () => details.some((o) => Math.abs(o.x - dx) < w2 * 1.7 && dy < o.y + o.h + unit * 0.5 && o.y < dy + set.height + unit * 0.5);
      while (clash()) dx += w2 * 0.6;
      const real = typeset(d.runs, atlas, dx, dy, w2, read / z, links, d.id);
      details.push({ id: d.id, label: d.label, section: i, x: dx, y: dy, w: w2, h: real.height, zoom: z });
      sets.push({ glyphs: real.out, section: 7 + details.length - 1, detail: true });
    });
  });

  // ---- Pack everything for the graphics card
  const drift = portrait ? 1900 : 3200;
  const dust = portrait ? 9000 : 15000;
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
  const near = letters.map(() => [] as number[]);
  cells.forEach((c, i) => {
    let best = -1;
    let dist = 1e9;
    letters.forEach((l, k) => {
      const d = Math.max(Math.abs(c.x - l.x) / l.w, Math.abs(c.y - l.y) / l.h);
      if (d < 0.62 && d < dist) {
        dist = d;
        best = k;
      }
    });
    if (best >= 0) near[best].push(i);
  });
  near.forEach((list) => list.sort((a, b) => cells[b].m + (((b * 7919) % 997) / 997) * 0.8 - cells[a].m - (((a * 7919) % 997) / 997) * 0.8));
  const cx = (g: { x: number; size: number }) => g.x + GLYPH.cx * g.size;
  const cy = (g: { y: number; size: number }) => g.y + GLYPH.cy * g.size;

  for (const set of sets) {
    const pool = set.detail ? [] : near[set.section];
    let k = 0;
    for (const g of set.glyphs) {
      const i = pool[k++];
      const cell = i === undefined ? undefined : cells[i];
      if (cell) cell.taken = true;
      const hx = cell ? cell.x + GLYPH.cx * small : cx(g) + (rnd() - 0.5) * g.size * 14;
      const hy = cell ? cell.y + GLYPH.cy * small : cy(g) + (rnd() - 0.5) * g.size * 14;
      put(
        [hx, hy, 0, cell ? small : g.size * 0.8],
        [cx(g), cy(g), g.size, set.section],
        atlas.index(MONO, cell?.ch ?? g.ch),
        atlas.index(g.face, g.ch),
        cell ? cell.m : -1,
        [g.alpha, g.blue, g.bold, g.link],
      );
    }
  }
  for (const c of cells) {
    if (c.taken) continue;
    put([c.x + GLYPH.cx * small, c.y + GLYPH.cy * small, 0, small], [0, 0, 0, -1], atlas.index(MONO, c.ch), 0, c.m, [0, 0, 0, -1]);
  }
  const abc = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < drift; i++) {
    const q = rnd();
    // Some float far behind, some in front, and some only a breath away from the text.
    const z = q < 0.34 ? -60 - rnd() * 1300 : q < 0.62 ? 60 + rnd() * 560 : (rnd() - 0.42) * 170;
    const spread = q < 0.34 ? 2.3 : q < 0.62 ? 1.15 : 1.25;
    put(
      [vw / 2 + (rnd() - 0.5) * vw * spread, vh / 2 + (rnd() - 0.5) * vh * spread, z, small * lerp(0.7, 1.7, rnd() ** 2)],
      [0, 0, 0, -2],
      atlas.index(MONO, abc[Math.floor(rnd() * 52)]),
      0,
      -1,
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
      -1,
      [0, 0, 0, -1],
    );
  }

  return {
    count: n,
    data: data.subarray(0, n * STRIDE),
    home: { x: vw / 2, y: vh / 2, zoom: 1 },
    name: { x: nx, y: ny, w: nameW, h: nameH },
    letters,
    blocks,
    details,
    links,
    pitch,
    word(x, y) {
      const r = Math.round((y + small * 0.34 - y0) / pitch.y);
      const c = Math.floor((x - x0) / pitch.x);
      const span = spans[r];
      if (!span || c < 0 || c >= nCols) return null;
      const a = span[c * 2];
      const b = span[c * 2 + 1];
      return { x: x0 + a * pitch.x, y: y0 + r * pitch.y - small * 0.86, w: (b - a) * pitch.x, h: small * 1.12 };
    },
  };
}
