import { clamp, lerp as mix } from '../lib/math.ts';

/**
 * Kshitij's own crawler, from the LSQ desk tool, walking on letters instead of leads.
 * There is no walking loop. A foot holds one real letter and rides with it until its leg runs
 * out of reach, then lets go and swings to a new one.
 */
export interface Hold {
  x: number;
  y: number;
}
interface Swing {
  t: number;
  T: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  to: Hold;
}
interface Leg {
  side: number;
  i: number;
  len: number[];
  max: number;
  root: number[];
  rest: number[];
  bend: number;
  str: number;
  f: number;
  p: number;
  kick: number;
  kv: number;
  kp: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  px: number;
  py: number;
  rx: number;
  ry: number;
  k: number[];
  at: Hold | null;
  sw: Swing | null;
  thr: number;
  reach: number;
  age: number;
}
export interface Surface {
  /** Where a held letter is on screen now. */
  at(h: Hold): { x: number; y: number };
  /** A letter to hold near a point on screen. */
  pick(x: number, y: number): Hold;
}

const HW = 0.53;
const HH = 1.65;
const SEG = [3.36, 3.4, 3.4];
const ROOT = [[HW, -0.33], [HW, 0.26], [HW, 0.74], [HW * 0.92, 1.32]];
const REST = [[4.2, -5.6], [7.5, -1.8], [6.9, 4.9], [4.0, 7.7]];
const BEND = [0.62, 0.84, 0.8, 0.84];
const STRIDES = [1.0, 1.15, 0.92, 0.76];

export function makeCrawler(surface: Surface) {
  const R = Math.random;
  const b = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 };
  const goal = { x: 0, y: 0, vx: 0, vy: 0 };
  const C = { S: 9, b, goal, look: null as { x: number; y: number } | null, fast: false, t: 0 };
  const L: Leg[] = [];
  const rv = { x: 0, y: 0 };
  let push = { x: 0, y: 0 };
  let sup = { x: 0, y: 0 };
  let wind = { x: 0, y: 0 };
  let fidget = 1.2;
  const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
  const glide = (t: number) => t * (1 + t * t * (t * (8 - 3 * t) - 6));
  const hump = (t: number) => (4 * t * (1 - t)) ** 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const j = () => R() - 0.5;
      const len = SEG.map((v) => v * (1 + j() * 0.09));
      L.push({
        side, i, len, max: len[0] + len[1] + len[2],
        root: [ROOT[i][0] * side, ROOT[i][1] + j() * 0.12],
        rest: [(REST[i][0] + j() * 0.9) * side, REST[i][1] + j() * 0.9],
        bend: BEND[i] + j() * 0.22, str: STRIDES[i] * (1 + j() * 0.12), f: 0.35 + R() * 0.5, p: R() * 6.28,
        kick: 0, kv: 0, kp: 0, x: 0, y: 0, vx: 0, vy: 0, px: 0, py: 0, rx: 0, ry: 0, k: [0, 0, 0, 0],
        at: null, sw: null, thr: 0.8 + R() * 0.3, reach: 0.85 + R() * 0.2, age: 0,
      });
    }
  }
  const place = (u: number, v: number, a: number) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [b.x + (u * c + v * s) * C.S, b.y + (-u * s + v * c) * C.S];
  };
  const roots = () => {
    for (const l of L) [l.rx, l.ry] = place(l.root[0], l.root[1], b.a);
  };
  const homeOf = (l: Leg) => place(l.rest[0], l.rest[1], b.a * 0.5);

  function joints(l: Leg) {
    const [A, B, D] = l.len.map((v) => v * C.S);
    const dx = l.x - l.rx;
    const dy = l.y - l.ry;
    const d = Math.max(0.01, Math.hypot(dx, dy));
    const th = Math.atan2(dy, dx);
    const even = Math.acos(clamp(((d / (A + B + D)) * 3 - 1) / 2, -0.5, 1));
    const lift = l.sw ? hump(l.sw.t) * 0.3 : 0;
    const most = Math.acos(clamp((A * A + d * d - (B + D) ** 2) / (2 * A * d), -1, 1));
    const least = Math.acos(clamp((A * A + d * d - (B - D) ** 2) / (2 * A * d), -1, 1));
    const want = l.bend + 0.14 * Math.sin(C.t * l.f * 2 + l.p) + l.kick + lift;
    const room = Math.max(0.001, (most - even) * 0.72);
    const fold = want <= 1 ? even * Math.max(0.1, want) : even + room * Math.tanh(((want - 1) * even) / room);
    const dev = clamp(fold, Math.min(least * 1.001, most * 0.999), most * 0.999);
    const a1 = th - l.side * dev;
    const x1 = l.rx + Math.cos(a1) * A;
    const y1 = l.ry + Math.sin(a1) * A;
    const ex = l.x - x1;
    const ey = l.y - y1;
    const e = Math.max(0.01, Math.hypot(ex, ey));
    const a2 = Math.atan2(ey, ex) - l.side * Math.acos(clamp((B * B + e * e - D * D) / (2 * B * e), -1, 1));
    l.k = [x1, y1, x1 + Math.cos(a2) * B, y1 + Math.sin(a2) * B];
  }
  const swingTime = () => 0.205 * (0.9 + R() * 0.24);
  function lift(l: Leg, to: Hold, T: number) {
    const m = 40 * C.S;
    const rel = (a: number, w: number) => (l.at ? 0 : clamp(a - w, -m, m));
    l.sw = { t: 0, T, x: l.x, y: l.y, vx: rel(l.vx, wind.x), vy: rel(l.vy, wind.y), to };
    l.at = null;
    l.age = 0;
    push.x -= (l.x - b.x) * 0.16;
    push.y -= (l.y - b.y) * 0.1;
    l.kp += 2.2;
  }
  const busy = (l: Leg) => {
    const o = l.side < 0 ? 0 : 4;
    for (const m of [l.i > 0 ? L[o + l.i - 1] : null, l.i < 3 ? L[o + l.i + 1] : null]) if (m?.sw && m.sw.t < 0.75) return true;
    const x = L[((o + 4) % 8) + l.i];
    return Boolean(x.sw && x.sw.t < 0.55);
  };
  const stroke = (sp: number) => C.S * mix(2.6, 7.2, clamp(sp / (C.S * 6), 0, 1));
  function step(l: Leg, sv: { x: number; y: number }, near: number) {
    const S = C.S;
    const T = swingTime();
    const sp = Math.hypot(rv.x, rv.y);
    const nx = sp > 1 ? rv.x / sp : 0;
    const ny = sp > 1 ? rv.y / sp : 0;
    const half = stroke(sp) * 0.5 * l.reach * l.str;
    const h = homeOf(l);
    const bx = clamp(b.vx, -8 * S, 8 * S) * T * 0.9;
    const by = clamp(b.vy, -8 * S, 8 * S) * T * 0.9;
    let ax = h[0] - nx * half + bx + clamp(b.vx, -6 * S, 6 * S) * 0.14 + (R() - 0.5) * 1.3 * S * near;
    let ay = h[1] - ny * half + by + (R() - 0.5) * 1.1 * S * near;
    let to: Hold | null = null;
    for (let k = 0; k < 4; k++) {
      to = surface.pick(ax - sv.x * T, ay - sv.y * T);
      const p = surface.at(to);
      const px = p.x + sv.x * T - (l.rx + bx);
      const py = p.y + sv.y * T - (l.ry + by);
      const d = Math.hypot(px, py);
      const m = l.max * S * 0.91;
      if (d < l.max * S * 0.47 && k < 3) {
        ax += l.side * 1.7 * S;
        ay += (py < 0 ? -0.5 : 0.5) * S;
        continue;
      }
      if (d <= m) break;
      const q = (d - m) / d + 0.05;
      ax -= (ax - l.rx) * q;
      ay -= (ay - l.ry) * q;
    }
    lift(l, to!, T);
    l.thr = 0.8 + R() * 0.34;
    l.reach = 0.82 + R() * 0.26;
  }
  function hold() {
    for (let k = 0; k < 2; k++) {
      roots();
      let x = 0;
      let y = 0;
      let n = 0;
      for (const l of L) {
        if (!l.at) continue;
        const dx = l.x - l.rx;
        const dy = l.y - l.ry;
        const d = Math.hypot(dx, dy);
        const m = l.max * C.S * 0.985;
        if (d > m) {
          x += (dx * (d - m)) / d;
          y += (dy * (d - m)) / d;
          n++;
        }
      }
      if (!n) return;
      b.x += x / Math.sqrt(n);
      b.y += y / Math.sqrt(n);
      b.vx += x * 3;
      b.vy += y * 3;
    }
    roots();
  }
  function around(l: Leg, x: number, y: number, t: number) {
    const S = C.S;
    const v = (y - l.ry) / S;
    const u = ((x - l.rx) * l.side) / S;
    const lo = 3 * Math.exp((-v * v) / 10);
    const z = (u - lo) / 0.6;
    if (z > 8) return x;
    const w = clamp(t / 0.3, 0, 1);
    const e = clamp((1 - t) / 0.3, 0, 1);
    const k = w * w * (3 - 2 * w) * e * e * (3 - 2 * e);
    return x + l.side * S * k * (lo + 0.6 * Math.log(1 + Math.exp(z)) - u);
  }
  function near(l: Leg, x: number, y: number) {
    const dx = x - l.rx;
    const dy = y - l.ry;
    const d = Math.hypot(dx, dy);
    const m = l.max * C.S;
    const a = 0.935 * m;
    if (d > a) {
      const k = (a + 0.04 * m * Math.tanh((d - a) / (0.04 * m))) / d;
      x = l.rx + dx * k;
      y = l.ry + dy * k;
    }
    l.x = x;
    l.y = y;
  }

  return {
    get S() {
      return C.S;
    },
    set S(v: number) {
      C.S = v;
    },
    body: b,
    goal,
    eye: () => place(0, 1.13, b.a),
    legs: L,
    put(x: number, y: number) {
      b.x = goal.x = x;
      b.y = goal.y = y;
      b.vx = b.vy = b.va = 0;
      push = { x: 0, y: 0 };
      sup = { x: 0, y: 0 };
      roots();
      for (const l of L) {
        const h = homeOf(l);
        l.sw = null;
        l.at = surface.pick(h[0], h[1] + (R() - 0.5) * 5 * C.S);
        const p = surface.at(l.at);
        l.x = p.x;
        l.y = p.y;
        l.vx = l.vy = l.kick = l.kv = l.kp = 0;
      }
      hold();
      L.forEach(joints);
    },
    update(dt: number, sv: { x: number; y: number }) {
      const S = C.S;
      C.t += dt;
      wind = { ...sv };
      for (const l of L) {
        l.px = l.x;
        l.py = l.y;
      }
      const top = Math.hypot(sv.x, sv.y);
      if (top > S * 62) C.fast = true;
      else if (top < S * 48) C.fast = false;
      if (C.fast) for (const l of L) l.at = l.sw = null;

      // 1. Held letters carry the feet.
      let ox = 0;
      let oy = 0;
      let held = 0;
      for (const l of L) {
        l.age += dt;
        if (!l.at) continue;
        const p = surface.at(l.at);
        l.x = p.x;
        l.y = p.y;
        const h = homeOf(l);
        ox += l.x - h[0];
        oy += l.y - h[1];
        held++;
      }
      // 2. The body is pulled towards where it wants to be, and by the feet that carry it.
      const w = 7.4;
      const z = 0.74;
      const ks = 1 - Math.exp(-dt * 11);
      sup.x += ((held ? clamp(ox / held, -2.4 * S, 2.4 * S) : 0) - sup.x) * ks;
      sup.y += ((held ? clamp(oy / held, -2.4 * S, 2.4 * S) : 0) - sup.y) * ks;
      let left = dt;
      while (left > 1e-6) {
        const h = Math.min(left, 1 / 240);
        const q = 1 - Math.exp(-h / 0.06);
        left -= h;
        b.vx += push.x * q;
        b.vy += push.y * q;
        push.x -= push.x * q;
        push.y -= push.y * q;
        const gx = goal.x + sup.x * 0.3;
        const gy = goal.y + sup.y * 0.3;
        const vm = 12 * S;
        let axx = w * w * (gx - b.x) + 2 * z * w * (goal.vx - b.vx);
        let ayy = w * w * (gy - b.y) + 2 * z * w * (goal.vy - b.vy);
        const am = 95 * S;
        const an = Math.hypot(axx, ayy);
        if (an > am) {
          axx *= am / an;
          ayy *= am / an;
        }
        b.vx = clamp(b.vx + axx * h, -vm * 3, vm * 3);
        b.vy = clamp(b.vy + ayy * h, -vm * 3, vm * 3);
        b.x += b.vx * h;
        b.y += b.vy * h;
        const lookx = C.look ? clamp((C.look.x - b.x) / (12 * S), -1, 1) : 0;
        const lean = 0.55 * Math.atan2(b.vx - sv.x, Math.max(6 * S, b.vy - sv.y)) + 0.2 * lookx + clamp(sup.x / S, -2, 2) * 0.06;
        b.va += (110 * (clamp(lean, -0.62, 0.62) - b.a) - 15 * b.va) * h;
        b.a += b.va * h;
      }
      hold();
      // 3. Feet in the air swing to their new letter, folding in on the way.
      for (const l of L) {
        if (l.sw) {
          const s = l.sw;
          s.t = Math.min(1, s.t + dt / s.T);
          s.x += sv.x * dt;
          s.y += sv.y * dt;
          const p = surface.at(s.to);
          const e = ease(s.t);
          const g = glide(s.t) * s.T;
          const up = hump(s.t);
          let x = mix(s.x, p.x, e) + s.vx * g;
          let y = mix(s.y, p.y, e) + s.vy * g;
          x += (l.rx - x) * 0.22 * up;
          y += (l.ry - y) * 0.18 * up;
          near(l, around(l, x, y, s.t), y);
          if (s.t >= 1) {
            l.at = s.to;
            l.sw = null;
            l.age = 0;
            push.x += (l.x - b.x) * 0.1;
            push.y += (l.y - b.y) * 0.06;
            l.kp -= 2.6;
          }
        } else if (!l.at) {
          const h = place(l.rest[0] * 0.66, l.rest[1] * 0.62, b.a);
          const q = 1 - Math.exp(-dt * 12);
          near(l, l.x + (h[0] - l.x) * q + b.vx * dt * 0.8, l.y + (h[1] - l.y) * q + b.vy * dt * 0.8);
        }
      }
      // 4. Which legs have run out of reach? The most stretched goes first, and some always stay down.
      const kv = 1 - Math.exp(-dt * 9);
      rv.x += (sv.x - b.vx - rv.x) * kv;
      rv.y += (sv.y - b.vy - rv.y) * kv;
      const sp = Math.hypot(rv.x, rv.y);
      const nx = sp > 1 ? rv.x / sp : 0;
      const ny = sp > 1 ? rv.y / sp : 0;
      const half = stroke(sp) * 0.5;
      let air = L.reduce((n, l) => n + (l.sw ? 1 : 0), 0);
      if (!C.fast) {
        const want: [Leg, number][] = [];
        for (const l of L) {
          if (l.sw) continue;
          if (!l.at) {
            want.push([l, 1.2 + R() * 0.2]);
            continue;
          }
          const h = homeOf(l);
          const dx = l.x - h[0];
          const dy = l.y - h[1];
          const along = dx * nx + dy * ny;
          const across = Math.abs(dx * ny - dy * nx);
          const ext = Math.hypot(l.x - l.rx, l.y - l.ry) / (l.max * S);
          const wide = ((l.x - l.rx) * l.side) / S;
          const need = Math.max(
            sp > S ? along / (half * l.str) / l.thr : 0,
            across / (3 * S),
            Math.hypot(dx, dy) / (6.2 * S),
            wide < 2 ? 1 + (2 - wide) * 0.24 : 0,
            ext < 0.44 ? 1 + (0.44 - ext) * 3.2 : 0,
            ext > 0.94 ? 1.5 : 0,
          );
          if (need >= 1) want.push([l, need]);
        }
        want.sort((p, q) => q[1] - p[1]);
        for (const [l, need] of want) {
          if (air >= 5) break;
          if ((air < 3 && !busy(l)) || need >= 1.42) {
            step(l, sv, 1);
            air++;
          }
        }
        if (sp < S * 0.8 && !want.length && (fidget -= dt) < 0) {
          fidget = 0.9 + R() * 2.1;
          const l = L[Math.floor(R() * 8)];
          if (!l.sw && !busy(l)) step(l, sv, 1.5);
        }
      }
      roots();
      const kq = 1 - Math.exp(-dt / 0.045);
      for (const l of L) {
        l.kv += l.kp * kq;
        l.kp -= l.kp * kq;
        l.kv += (-190 * l.kick - 20 * l.kv) * dt;
        l.kick = clamp(l.kick + l.kv * dt, -0.3, 0.3);
        joints(l);
        l.vx = (l.x - l.px) / dt;
        l.vy = (l.y - l.py) / dt;
      }
    },
    draw(g: CanvasRenderingContext2D, alpha: number, light: boolean) {
      const S = C.S;
      const w = Math.max(1.25, S * 0.13);
      const leg = light ? '#1546f0' : '#4d7dff';
      g.save();
      g.globalAlpha = alpha;
      g.lineCap = g.lineJoin = 'round';
      const path = (l: Leg) => {
        g.moveTo(l.rx, l.ry);
        g.lineTo(l.k[0], l.k[1]);
        g.lineTo(l.k[2], l.k[3]);
        g.lineTo(l.x, l.y);
      };
      g.beginPath();
      L.forEach(path);
      g.strokeStyle = light ? 'rgba(21,70,240,.10)' : 'rgba(77,125,255,.12)';
      g.lineWidth = w * 5;
      g.stroke();
      g.strokeStyle = light ? 'rgba(241,238,232,.75)' : 'rgba(0,0,0,.6)';
      g.lineWidth = w + 2;
      g.stroke();
      g.strokeStyle = leg;
      g.lineWidth = w;
      g.stroke();
      g.save();
      g.translate(b.x, b.y);
      g.rotate(-b.a);
      const hw = HW * S;
      const hh = HH * S;
      const bar = 0.255 * S;
      g.lineJoin = 'miter';
      g.fillStyle = light ? '#dfe5ff' : '#0a1330';
      g.fillRect(-hw, -hh, hw * 2, hh * 2);
      g.fillStyle = light ? '#fff' : '#03060f';
      g.fillRect(-bar, -hh + 0.2 * S, bar * 2, hh * 2 - 0.62 * S);
      g.strokeStyle = light ? '#1546f0' : '#7ea0ff';
      g.lineWidth = w;
      g.strokeRect(-hw, -hh, hw * 2, hh * 2);
      g.fillStyle = light ? '#0b1a55' : '#fff';
      g.beginPath();
      g.arc(0, 1.13 * S, Math.max(1.6, S * 0.28), 0, 7);
      g.fill();
      g.restore();
      g.fillStyle = light ? '#0b1a55' : '#e6edff';
      g.beginPath();
      const j = Math.max(1.3, S * 0.15);
      for (const l of L) {
        for (const [x, y] of [[l.k[0], l.k[1]], [l.k[2], l.k[3]], [l.x, l.y]]) {
          g.moveTo(x + j, y);
          g.arc(x, y, j, 0, 7);
        }
      }
      g.fill();
      g.restore();
    },
    look(at: { x: number; y: number } | null) {
      C.look = at;
    },
  };
}
export type Crawler = ReturnType<typeof makeCrawler>;
