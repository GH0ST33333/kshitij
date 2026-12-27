/**
 * Every character, drawn once and turned into a distance field: a picture that stays sharp when a
 * letter fills the screen and can be softened to any degree when it should look out of focus.
 */
const EM = 48;
const CELL = 72;
const LEFT = 12;
const BASE = 52;
const REACH = 10;
const COLS = 16;

export const MONO = 0;
export const SANS = 1;
export type Face = 0 | 1;

const CHARS = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join('') + '’“”–—…·₹→';
const FONTS = ['500 48px "Geist Mono Variable", monospace', '600 48px "Geist Variable", sans-serif'];

export interface Atlas {
  width: number;
  height: number;
  data: Uint8Array;
  cols: number;
  rows: number;
  /** Letters A to Z and a to z, for noise. */
  noise: [number, number];
  index(face: Face, ch: string): number;
  /** Width of a character in ems. */
  advance(face: Face, ch: string): number;
}

/** Centre of a glyph's square relative to its origin on the baseline, and half its size, in ems. */
export const GLYPH = { cx: (CELL / 2 - LEFT) / EM, cy: (CELL / 2 - BASE) / EM, half: CELL / 2 / EM, reach: REACH / EM };

function edt1d(f: Float64Array, d: Float64Array, v: Int16Array, z: Float64Array, offset: number, stride: number, n: number) {
  v[0] = 0;
  z[0] = -1e20;
  z[1] = 1e20;
  for (let q = 0; q < n; q++) f[q] = d[offset + q * stride];
  let k = 0;
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k];
    d[offset + q * stride] = f[r] + (q - r) ** 2;
  }
}

export async function makeAtlas(used: [Set<string>, Set<string>]): Promise<Atlas> {
  await Promise.all(FONTS.map((f) => document.fonts.load(f, 'Ag→↓₹'))).catch(() => {});
  const count = CHARS.length * 2;
  const rows = Math.ceil(count / COLS);
  const width = COLS * CELL;
  const height = rows * CELL;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.textBaseline = 'alphabetic';
  const adv: Map<string, number>[] = [new Map(), new Map()];
  FONTS.forEach((font, face) => {
    c.font = font;
    adv[face].set(' ', c.measureText(' ').width / EM);
    [...CHARS].forEach((ch, i) => {
      const n = i + face * CHARS.length;
      adv[face].set(ch, c.measureText(ch).width / EM);
      c.fillText(ch, (n % COLS) * CELL + LEFT, Math.floor(n / COLS) * CELL + BASE);
    });
  });

  const px = c.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  const out = new Float64Array(CELL * CELL);
  const inn = new Float64Array(CELL * CELL);
  const f = new Float64Array(CELL);
  const z = new Float64Array(CELL + 1);
  const v = new Int16Array(CELL);
  for (let n = 0; n < count; n++) {
    if (!used[n < CHARS.length ? 0 : 1].has(CHARS[n % CHARS.length])) continue;
    const ox = (n % COLS) * CELL;
    const oy = Math.floor(n / COLS) * CELL;
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const a = px[((oy + y) * width + ox + x) * 4 + 3] / 255;
        const i = y * CELL + x;
        out[i] = a === 1 ? 0 : a === 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2;
        inn[i] = a === 1 ? 1e20 : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2;
      }
    }
    for (const grid of [out, inn]) {
      for (let x = 0; x < CELL; x++) edt1d(f, grid, v, z, x, CELL, CELL);
      for (let y = 0; y < CELL; y++) edt1d(f, grid, v, z, y * CELL, 1, CELL);
    }
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const i = y * CELL + x;
        const d = Math.sqrt(out[i]) - Math.sqrt(inn[i]);
        data[(oy + y) * width + ox + x] = Math.max(0, Math.min(255, Math.round(255 * (0.5 - d / (2 * REACH)))));
      }
    }
  }

  return {
    width,
    height,
    data,
    cols: COLS,
    rows,
    noise: [CHARS.indexOf('a'), 26],
    index(face, ch) {
      const i = CHARS.indexOf(ch);
      return i < 0 ? CHARS.indexOf('·') : i + face * CHARS.length;
    },
    advance: (face, ch) => adv[face].get(ch) ?? 0.6,
  };
}
