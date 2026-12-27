import { clamp, damp, lerp, range, smoother } from '../lib/math.ts';
import { REDUCED } from '../lib/media.ts';
import { makeAtlas } from './atlas.ts';
import { flight, type View } from './camera.ts';
import { lettersUsed, SECTIONS, type Panel } from './content.ts';
import { makeCrawler } from './crawler.ts';
import { makeRenderer } from './gl.ts';
import { readPicture } from './portrait.ts';
import { makeWorld, type Block, type Link, type World } from './world.ts';

export interface FieldParts {
  gl: HTMLCanvasElement;
  ink: HTMLCanvasElement;
  stage: HTMLElement;
  spacer: HTMLElement;
  links: HTMLElement;
}
export interface FieldState {
  /** -1 is the whole name. */
  section: number;
  detail: string | null;
  /** The whole name is in view and the headline may show. */
  home: boolean;
}
export interface FieldOptions {
  light: boolean;
  /** Address of the photo, or empty. */
  photo: string;
  onState(s: FieldState): void;
  onPanel(p: Panel): void;
  onPlain(): void;
}
export interface Field {
  /** Fly to a page by number, or to any page or detail by its name. */
  open(id: string): boolean;
  light(on: boolean): void;
  /** Rest while the page is shown as text, and carry on afterwards. */
  rest(on: boolean): void;
  go(section: number): void;
  back(): void;
  /** One level in (1) or out (-1): the name, a page, the small print. */
  zoom(way: 1 | -1): void;
  destroy(): void;
}

const step = (v: number, a: number, b: number) => {
  const t = range(v, a, b);
  return t * t * (3 - 2 * t);
};

export async function startField(parts: FieldParts, options: FieldOptions): Promise<Field | null> {
  const { stage, spacer, links: linkBox } = parts;
  const calm = window.matchMedia(REDUCED).matches;
  const [atlas, picture] = await Promise.all([makeAtlas(lettersUsed()), options.photo ? readPicture(options.photo) : null]);
  let light = options.light;
  let renderer = makeRenderer(parts.gl, atlas);
  const g = parts.ink.getContext('2d');
  if (!renderer || !g) return null;
  renderer.theme(light);

  let vw = 0;
  let vh = 0;
  let dpr = 1;
  let top = 60;
  let bottom = 64;
  let world!: World;
  let blocks: Block[] = [];
  let portrait = true;
  /** Lowered on slow devices, so movement stays smooth. */
  let sharp = 2;
  const forms = new Float32Array(64);

  // ------------------------------------------------------------ The journey
  /** Stops along the scroll: first the whole name, then each letter. */
  let stops: { from: number; to: number; view: (t: number) => View }[] = [];
  let legs: ReturnType<typeof flight>[] = [];
  const homeView = (): View => ({ x: world.home.x, y: world.home.y, w: vw });

  function viewOf(b: Block, t: number): View {
    const pad = 12;
    const free = vh - top - bottom;
    const tall = b.h * b.zoom + pad * 2 > free;
    const high = b.y - (top + pad - vh / 2) / b.zoom;
    const low = b.y + b.h - (vh - bottom - pad - vh / 2) / b.zoom;
    const y = tall ? lerp(high, low, t) : b.y + b.h / 2 - ((top - bottom) / 2) / b.zoom;
    return { x: b.x + b.w / 2, y, w: vw / b.zoom };
  }

  function plan() {
    const H = vh;
    stops = [{ from: 0, to: H * 0.1, view: homeView }];
    let at = H * 1.3;
    blocks.forEach((b, i) => {
      const len = H * 0.5 + over(b);
      const from = at;
      stops.push({ from, to: from + len, view: (t) => viewOf(b, t) });
      at = from + len + (i < blocks.length - 1 ? H * 1.05 : 0);
    });
    legs = stops.slice(0, -1).map((s, i) => flight(s.view(1), stops[i + 1].view(0)));
    spacer.style.height = `${Math.round(at + H)}px`;
  }

  function pathAt(scroll: number): View {
    for (let i = 0; i < stops.length; i++) {
      const s = stops[i];
      if (scroll <= s.to || i === stops.length - 1) return s.view(range(scroll, s.from + vh * 0.18, s.to - vh * 0.26));
      const next = stops[i + 1];
      if (scroll < next.from) {
        const t = range(scroll, s.to, next.from);
        return legs[i].at(lerp(t, smoother(t), 0.6));
      }
    }
    return homeView();
  }

  // ------------------------------------------------------------- The camera
  const free = { x: 0, y: 0, z: 0 };
  const glideBy = { x: 0, y: 0 };
  let cam = { x: 0, y: 0, zoom: 1 };
  let scroll = 0;
  let scrollTo = 0;
  let detail: Block | null = null;
  let detailScroll = 0;
  let flying: { path: ReturnType<typeof flight>; from: number; ms: number } | null = null;

  /** How much of a page does not fit on the screen, in pixels. */
  const over = (b: Block) => Math.max(0, b.h * b.zoom + 24 - (vh - top - bottom));
  const base = (): View => {
    if (!detail) return pathAt(scroll);
    // Small print longer than the screen scrolls like any page.
    const rest = over(detail);
    return viewOf(detail, rest ? clamp((scroll - detailScroll) / rest) : 0);
  };
  const current = (): View => ({ x: cam.x, y: cam.y, w: vw / cam.zoom });

  function fly(before: View, ms?: number) {
    const path = flight(before, base(), 1.35);
    free.x = free.y = free.z = 0;
    glideBy.x = glideBy.y = 0;
    flying = calm ? null : { path, from: performance.now(), ms: ms ?? clamp(520 + path.length * 430, 650, 2300) };
  }
  function setScroll(y: number) {
    window.scrollTo({ top: y, behavior: 'instant' });
    scroll = scrollTo = window.scrollY;
  }
  function go(section: number) {
    const before = current();
    detail = null;
    const s = stops[section + 1];
    setScroll(section < 0 ? 0 : s.from + vh * 0.12);
    fly(before);
  }
  function openDetail(id: string) {
    const d = world.details.find((k) => k.id === id);
    if (!d) return;
    const before = current();
    if (sectionAt() !== d.section) setScroll(stops[d.section + 1].from + vh * 0.12);
    detail = d;
    detailScroll = window.scrollY;
    fly(before);
  }
  function back() {
    if (!detail) return go(-1);
    const before = current();
    detail = null;
    fly(before);
  }
  function zoomAt(factor: number, sx = vw / 2, sy = vh / 2) {
    // Only the small print beside a link is worth the deepest zoom.
    const deepest = world.details.some((d) => Math.abs(d.x - cam.x) * cam.zoom < vw && Math.abs(d.y - cam.y) * cam.zoom < vh) ? 80 : blocks[0].zoom * 2.6;
    const next = clamp(cam.zoom * factor, 0.55, Math.max(deepest, cam.zoom));
    const wx = cam.x + (sx - vw / 2) / cam.zoom;
    const wy = cam.y + (sy - vh / 2) / cam.zoom;
    free.z += Math.log(next / cam.zoom);
    free.x += wx - (sx - vw / 2) / next - cam.x;
    free.y += wy - (sy - vh / 2) / next - cam.y;
    cam = { x: wx - (sx - vw / 2) / next, y: wy - (sy - vh / 2) / next, zoom: next };
  }
  const sectionAt = () => {
    let best = -1;
    blocks.forEach((_, i) => {
      if (scrollTo >= stops[i + 1].from - vh * 0.42) best = i;
    });
    return best;
  };
  /** After a pinch or a drag, settle: deep in, on the nearest page; far out, on the whole name. */
  function dock() {
    if (flying || drag || pinch) return;
    // Pulling back from the small print returns to the page it belongs to.
    if (detail && cam.zoom < detail.zoom * 0.74) return back();
    const inner = world.details.find((d) => {
      const dx = (Math.abs(d.x + d.w / 2 - cam.x) * cam.zoom) / vw;
      const dy = (Math.max(0, Math.abs(d.y + d.h / 2 - cam.y) - d.h / 2) * cam.zoom) / vh;
      return Math.max(dx, dy) < 0.5 && cam.zoom > d.zoom * 0.42;
    });
    if (inner) {
      if (detail !== inner) openDetail(inner.id);
      else fly(current(), 500);
      return;
    }
    if (cam.zoom > blocks[0].zoom * 0.5) {
      const before = current();
      let i = 0;
      const far = (k: number) => Math.hypot(world.letters[k].x - cam.x, world.letters[k].y - cam.y);
      blocks.forEach((_, k) => {
        if (far(k) < far(i)) i = k;
      });
      detail = null;
      if (sectionAt() !== i || forms[i] < 0.5) setScroll(stops[i + 1].from + vh * 0.12);
      fly(before, 800);
    } else if (detail || sectionAt() >= 0) {
      if (cam.zoom < 1.6) go(-1);
    } else if (cam.zoom < 1.35) fly(current(), 700);
  }

  // ------------------------------------------------------------- The pointer
  const pointer = { x: -1e4, y: -1e4, on: 0, want: 0, seen: 0, mouse: false };
  let drag: { x: number; y: number; moved: number; sx: number; sy: number; t: number } | null = null;
  let pinch: { d: number; x: number; y: number } | null = null;
  let quietScroll = 0;
  let hot = -1;
  const local = (e: { clientX: number; clientY: number }) => {
    const r = stage.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const panBy = (dx: number, dy: number) => {
    if (flying) return;
    free.x -= dx / cam.zoom;
    free.y -= dy / cam.zoom;
  };

  const onDown = (e: PointerEvent) => {
    if ((e.target as Element).closest('button,a')) return;
    const p = local(e);
    drag = { x: p.x, y: p.y, sx: p.x, sy: p.y, moved: 0, t: performance.now() };
    glideBy.x = glideBy.y = 0;
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.mouse = e.pointerType === 'mouse';
    pointer.want = 1;
    pointer.seen = performance.now();
    if (pointer.mouse) stage.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    const p = local(e);
    if (e.pointerType === 'mouse' || drag) {
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.want = 1;
      pointer.seen = performance.now();
      pointer.mouse = e.pointerType === 'mouse';
    }
    if (!drag || pinch) return;
    const dx = p.x - drag.x;
    const dy = p.y - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5) {
      stage.dataset.drag = '';
      panBy(dx, dy);
      glideBy.x = lerp(glideBy.x, dx * 60, 0.4);
      glideBy.y = lerp(glideBy.y, dy * 60, 0.4);
    }
    drag.x = p.x;
    drag.y = p.y;
  };
  const onUp = (e: PointerEvent) => {
    const was = drag;
    drag = null;
    delete stage.dataset.drag;
    if (e.pointerType !== 'mouse') pointer.want = 0;
    if (!was) return;
    if (e.type === 'pointerup' && was.moved < 8 && performance.now() - was.t < 450) {
      // A tap on the big name dives into that letter.
      if (cam.zoom < 2.4) {
        const wx = cam.x + (was.sx - vw / 2) / cam.zoom;
        const wy = cam.y + (was.sy - vh / 2) / cam.zoom;
        const i = world.letters.findIndex((l) => Math.abs(wx - l.x) < l.w / 2 && Math.abs(wy - l.y) < l.h / 2);
        if (i >= 0) go(i);
      }
      return;
    }
    if (was.moved > 8) setTimeout(dock, 420);
  };
  const onLeave = () => {
    pointer.want = 0;
  };
  const onWheel = (e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) {
        e.preventDefault();
        panBy(-e.deltaX, 0);
      }
      return;
    }
    e.preventDefault();
    const p = local(e);
    if (flying) return;
    zoomAt(Math.exp(-clamp(e.deltaY, -40, 40) * 0.0095), p.x, p.y);
    clearTimeout(quietScroll);
    quietScroll = window.setTimeout(dock, 380);
  };
  const onTouch = (e: TouchEvent) => {
    if (e.touches.length !== 2) {
      if (pinch && e.touches.length < 2) {
        pinch = null;
        drag = null;
        setTimeout(dock, 60);
      }
      return;
    }
    if (e.cancelable) e.preventDefault();
    const [a, b] = [local(e.touches[0]), local(e.touches[1])];
    const now = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (pinch && !flying) {
      panBy(now.x - pinch.x, now.y - pinch.y);
      zoomAt(now.d / Math.max(20, pinch.d), now.x, now.y);
    }
    pinch = now;
    drag = null;
    pointer.want = 0;
  };
  const onDouble = (e: MouseEvent) => {
    if ((e.target as Element).closest('button,a')) return;
    const p = local(e);
    if (cam.zoom >= 2.4) {
      zoomAt(1.8, p.x, p.y);
      setTimeout(dock, 300);
    }
  };
  const onScroll = () => {
    if (resting) return;
    awake = performance.now();
    const y = window.scrollY;
    const moved = Math.abs(y - scrollTo);
    scrollTo = y;
    const past = y - detailScroll;
    if (detail && (past < -36 || past > (over(detail) ? over(detail) + 150 : 52))) {
      const before = current();
      detail = null;
      setScroll(detailScroll);
      fly(before, 900);
    } else if (moved && !flying) {
      const k = Math.exp(-moved / (vh * 0.16));
      free.x *= k;
      free.y *= k;
      free.z *= k;
    }
  };

  // ------------------------------------------------------------- The crawler
  const pitch = () => world.pitch;
  const crawler = makeCrawler({
    at: (h) => ({ x: (h.x - cam.x) * cam.zoom + vw / 2, y: (h.y - cam.y) * cam.zoom + vh / 2 }),
    pick: (x, y) => {
      const p = pitch();
      const wx = cam.x + (x - vw / 2) / cam.zoom;
      const wy = cam.y + (y - vh / 2) / cam.zoom;
      const s = Math.min(1, 3 / cam.zoom);
      return { x: Math.round(wx / (p.x * s)) * p.x * s, y: Math.round(wy / (p.y * s)) * p.y * s };
    },
  });
  const roam = { x: 0, y: 0, tx: 0, ty: 0, until: 0 };
  let thread: { box: { x: number; y: number; w: number; h: number }; t: number } | null = null;
  let nextThread = 2.4;
  let seen = { x: 0, y: 0, zoom: 1 };

  function moveCrawler(now: number, dt: number, home: number) {
    const b = crawler.body;
    // How fast the letters under it are moving.
    const wx = seen.x + (b.x - vw / 2) / seen.zoom;
    const wy = seen.y + (b.y - vh / 2) / seen.zoom;
    const sv = {
      x: ((wx - cam.x) * cam.zoom + vw / 2 - b.x) / dt,
      y: ((wy - cam.y) * cam.zoom + vh / 2 - b.y) / dt,
    };
    seen = { ...cam };
    crawler.S = lerp(portrait ? 5 : 8.5, portrait ? 6.6 : 9.5, home);
    const S = crawler.S;
    let gx: number;
    let gy: number;
    let pace = 95;
    const active = activeBlock();
    if (pointer.mouse && pointer.want && now - pointer.seen < 2600 && home > 0.5) {
      gx = pointer.x + S * 5;
      gy = pointer.y + S * 2;
      pace = 420;
    } else if (active && home < 0.5) {
      const right = (active.x + active.w - cam.x) * cam.zoom + vw / 2;
      const head = (active.y - cam.y) * cam.zoom + vh / 2;
      gx = portrait ? vw - S * 10 : right + S * 9;
      gy = portrait ? Math.max(top + S * 4, head - S * 8) : clamp(head + S * 9, top + S * 9, vh - bottom - S * 10);
      pace = 520;
    } else {
      if (now > roam.until) {
        const l = world.letters[Math.floor(Math.random() * world.letters.length)];
        roam.tx = l.x + (Math.random() - 0.5) * l.w * 0.7;
        roam.ty = l.y + (Math.random() - 0.5) * l.h * 0.6;
        roam.until = now + 2600 + Math.random() * 3000;
      }
      gx = (roam.tx - cam.x) * cam.zoom + vw / 2;
      gy = (roam.ty - cam.y) * cam.zoom + vh / 2;
    }
    const dx = gx - crawler.goal.x;
    const dy = gy - crawler.goal.y;
    const d = Math.hypot(dx, dy);
    const v = Math.min(pace, d * 3);
    crawler.goal.vx = d > 0.5 ? (dx / d) * v : 0;
    crawler.goal.vy = d > 0.5 ? (dy / d) * v : 0;
    crawler.goal.x += crawler.goal.vx * dt;
    crawler.goal.y += crawler.goal.vy * dt;
    if (!Number.isFinite(b.x + b.y) || Math.hypot(b.x - vw / 2, b.y - vh / 2) > (vw + vh) * 2) crawler.put(vw / 2, vh / 2);
    crawler.look(thread ? { x: crawler.goal.x, y: crawler.goal.y } : null);
    crawler.update(dt, sv);

    // Now and then it reads a word: a thread goes out, the word lights up.
    nextThread -= dt;
    if (nextThread < 0 && home > 0.7 && !flying) {
      nextThread = 0.9 + Math.random() * 1.1;
      const a = Math.random() * 6.28;
      const r = (8 + Math.random() * 7) * S;
      const w = world.word(cam.x + (b.x + Math.cos(a) * r - vw / 2) / cam.zoom, cam.y + (b.y + Math.sin(a) * r - vh / 2) / cam.zoom);
      if (w) thread = { box: w, t: 0 };
    }
    if (thread) {
      thread.t += dt;
      if (thread.t > 0.85 || home < 0.4) thread = null;
    }
  }

  function drawInk(alpha: number) {
    g!.setTransform(dpr, 0, 0, dpr, 0, 0);
    g!.clearRect(0, 0, vw, vh);
    if (alpha < 0.01) return;
    if (thread) {
      const { box, t } = thread;
      const x = (box.x - cam.x) * cam.zoom + vw / 2;
      const y = (box.y - cam.y) * cam.zoom + vh / 2;
      const w = box.w * cam.zoom;
      const h = box.h * cam.zoom;
      const [ex, ey] = crawler.eye();
      const out = 1 - (1 - clamp(t / 0.14)) ** 3;
      g!.globalAlpha = alpha * (1 - range(t, 0.55, 0.85));
      g!.strokeStyle = light ? '#1546f0' : '#8fb0ff';
      g!.lineWidth = 1;
      g!.beginPath();
      g!.moveTo(ex, ey);
      g!.lineTo(lerp(ex, clamp(ex, x, x + w), out), lerp(ey, clamp(ey, y, y + h), out));
      g!.stroke();
      if (t > 0.1) {
        g!.fillStyle = light ? 'rgba(21,70,240,.12)' : 'rgba(77,125,255,.22)';
        g!.fillRect(x - 3, y - 1, w + 5, h + 3);
        g!.strokeRect(x - 3.5, y - 1.5, w + 6, h + 4);
      }
      g!.globalAlpha = 1;
    }
    crawler.draw(g!, alpha, light);
  }

  // ------------------------------------------------------------- Things to tap
  const buttons: { el: HTMLElement; link: Link; shown: boolean }[] = [];
  let byKey = false;
  function act(l: Link) {
    const a = l.action;
    if (a.kind === 'go') go(a.to);
    else if (a.kind === 'zoom') openDetail(a.detail);
    else if (a.kind === 'panel') options.onPanel(a.panel);
    else if (a.kind === 'plain') options.onPlain();
  }
  function makeLinks() {
    linkBox.textContent = '';
    buttons.length = 0;
    for (const link of world.links) {
      const a = link.action;
      const el = document.createElement(a.kind === 'open' ? 'a' : 'button');
      if (a.kind === 'open') {
        (el as HTMLAnchorElement).href = a.href;
        (el as HTMLAnchorElement).target = '_blank';
        (el as HTMLAnchorElement).rel = 'noopener noreferrer';
      } else (el as HTMLButtonElement).type = 'button';
      el.setAttribute('aria-label', link.label);
      el.hidden = true;
      el.addEventListener('click', () => act(link));
      el.addEventListener('pointerenter', () => (hot = link.id));
      el.addEventListener('pointerleave', () => (hot = -1));
      el.addEventListener('focus', () => (hot = link.id));
      el.addEventListener('blur', () => (hot = -1));
      linkBox.append(el);
      buttons.push({ el, link, shown: false });
    }
  }
  const activeBlock = (): Block | null => {
    let best: Block | null = null;
    let most = 0.25;
    blocks.forEach((b, i) => {
      if (forms[i] > most) {
        most = forms[i];
        best = b;
      }
    });
    world.details.forEach((d, i) => {
      if (forms[7 + i] > 0.3) best = d;
    });
    return best;
  };
  function placeLinks(active: Block | null, formed: number) {
    for (const b of buttons) {
      const show = Boolean(active && formed > 0.72 && b.link.block === active.id);
      if (show !== b.shown) {
        b.shown = show;
        b.el.hidden = !show;
        // Someone travelling by keyboard lands on the first thing they can use.
        if (show && byKey && (document.activeElement === document.body || !document.activeElement)) b.el.focus({ preventScroll: true });
      }
      if (!show) continue;
      const pad = 7;
      b.el.style.transform = `translate(${((b.link.x - cam.x) * cam.zoom + vw / 2 - pad).toFixed(1)}px,${((b.link.y - cam.y) * cam.zoom + vh / 2 - pad).toFixed(1)}px)`;
      b.el.style.width = `${(b.link.w * cam.zoom + pad * 2).toFixed(1)}px`;
      b.el.style.height = `${(b.link.h * cam.zoom + pad * 2).toFixed(1)}px`;
    }
  }

  // ------------------------------------------------------------- Every frame
  let raf = 0;
  let last = performance.now();
  const born = last;
  let told = '';
  let travel = 0;
  let awake = last;
  let lost = false;
  let resting = false;
  let parked = 0;
  let pace = 0;
  let paced = 0;
  let skip = false;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    // When nobody has touched the page for a while, half the frames are enough.
    skip = !skip && now - pointer.seen > 20000 && now - awake > 20000 && !flying;
    if (skip || lost) return;
    const gap = now - last;
    const dt = clamp(gap / 1000, 0.001, 0.05);
    last = now;
    // Slow device? Draw a little less sharp rather than less smooth.
    if (!calm && now - born > 3000 && now - awake < 20000 && gap < 200) {
      pace += gap;
      if (++paced === 80) {
        if (pace / paced > 25 && sharp > 1) {
          sharp = Math.max(1, sharp - 0.4);
          resharpen();
        }
        pace = paced = 0;
      }
    }
    const t = (now - born) / 1000;
    scroll = Math.abs(scrollTo - scroll) < 0.3 ? scrollTo : damp(scroll, scrollTo, calm ? 60 : 13, dt);
    if (!drag && (glideBy.x || glideBy.y)) {
      panBy(glideBy.x * dt, glideBy.y * dt);
      const k = Math.exp(-dt * 5);
      glideBy.x *= k;
      glideBy.y *= k;
      if (Math.hypot(glideBy.x, glideBy.y) < 4) glideBy.x = glideBy.y = 0;
    }
    let v = base();
    if (flying) {
      const p = clamp((now - flying.from) / flying.ms);
      v = flying.path.at(p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
      if (p >= 1) flying = null;
    }
    const before = cam;
    cam = { x: v.x + free.x, y: v.y + free.y, zoom: clamp((vw / v.w) * Math.exp(free.z), 0.5, 95) };
    const speed = Math.abs(Math.log(cam.zoom / before.zoom)) / dt + (Math.hypot(cam.x - before.x, cam.y - before.y) * cam.zoom) / dt / Math.max(vw, vh);
    travel = damp(travel, clamp(speed * 0.035, 0, 0.05), 6, dt);

    const home = 1 - step(Math.log2(Math.max(0.5, cam.zoom)), 0.3, 1.9);
    blocks.concat(world.details).forEach((b, i) => {
      const inner = i >= 7;
      const z = cam.zoom / b.zoom;
      const dx = (Math.abs(b.x + b.w / 2 - cam.x) * cam.zoom) / vw;
      const dy = (Math.max(0, Math.abs(b.y + b.h / 2 - cam.y) - b.h / 2) * cam.zoom) / vh;
      const want = inner && detail && detail !== b ? 0 : step(z, inner ? 0.32 : 0.36, inner ? 0.7 : 0.78) * (1 - step(Math.max(dx, dy) * 1.5, 0.36, 0.95)) * (inner || z < 4 ? 1 : 0.999);
      forms[i] = calm ? want : damp(forms[i], want, want > forms[i] ? 4.6 : 7, dt);
    });
    let inner = 0;
    for (let i = 7; i < 7 + world.details.length; i++) inner = Math.max(inner, forms[i]);
    const active = activeBlock();
    const formed = active ? forms[active.zoom > 12 ? 7 + world.details.indexOf(active) : active.section] : 0;

    pointer.on = damp(pointer.on, pointer.want, pointer.want ? 9 : 4, dt);
    const reach = (portrait ? 84 : 150) / cam.zoom;
    const px = cam.x + (pointer.x - vw / 2) / cam.zoom;
    const py = cam.y + (pointer.y - vh / 2) / cam.zoom;
    const intro = calm ? 0 : (1 - clamp(t / 2.6)) ** 3;
    const seenBug = clamp((t - 1.5) / 0.8);
    if (!calm) moveCrawler(now, dt, home);
    else if (!crawler.body.x) crawler.put(vw * 0.7, vh * 0.3);
    const bx = cam.x + (crawler.body.x - vw / 2) / cam.zoom;
    const by = cam.y + (crawler.body.y - vh / 2) / cam.zoom;

    renderer!.draw({
      t: calm ? 0 : t,
      cam,
      tilt: calm ? { x: 0, y: 0 } : { x: Math.sin(t * 0.17) * 0.05 + (pointer.x - vw / 2) * pointer.on * -0.00012, y: Math.cos(t * 0.13) * 0.05 },
      forms,
      home,
      scatter: clamp(intro + travel * (1 - home * 0.5), 0, 1),
      near: formed,
      detail: inner,
      block: active ? [active.x, active.y, active.x + active.w, active.y + active.h] : [0, 0, 0, 0],
      pointer: [px, py, reach, pointer.on * home],
      bug: [bx, by, ((portrait ? 46 : 62) * 1) / cam.zoom, seenBug * (0.35 + 0.65 * home)],
      hot,
      ink: clamp(t / 0.5),
    });
    drawInk(seenBug * (calm ? home : 1));
    placeLinks(active, formed);

    const section = home > 0.55 && cam.zoom < 1.9 ? -1 : active ? active.section : told ? Number(told.split('|')[0]) : -1;
    const whole = cam.zoom < 1.22 && cam.zoom > 0.8;
    const key = `${section}|${inner > 0.4 && active ? active.id : ''}|${whole}`;
    if (key !== told) {
      told = key;
      options.onState({ section, detail: inner > 0.4 && active ? active.id : null, home: whole });
    }
  }

  // ------------------------------------------------------------- Size
  function resharpen() {
    dpr = Math.min(window.devicePixelRatio || 1, sharp, Math.sqrt(3.6e6 / (vw * vh)));
    parts.ink.width = Math.round(vw * dpr);
    parts.ink.height = Math.round(vh * dpr);
    renderer!.size(vw, vh, dpr);
  }
  function measure(first = false, force = false) {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    if (!w || !h) return;
    if (!first && !force && w === vw && Math.abs(h - vh) < 110) return;
    const keep = first ? -1 : sectionAt();
    const inner = first ? null : detail?.id;
    vw = w;
    vh = h;
    portrait = vw / vh < 0.82;
    top = portrait ? 56 : 68;
    bottom = portrait ? 66 : 76;
    // The headline keeps the space under the big name.
    const hello = stage.querySelector<HTMLElement>('.hello');
    world = makeWorld(atlas, vw, vh, top, hello ? vh - hello.offsetTop + 8 : bottom, { picture, light });
    blocks = world.blocks;
    renderer!.load(world);
    resharpen();
    forms.fill(0);
    detail = null;
    flying = null;
    free.x = free.y = free.z = 0;
    makeLinks();
    plan();
    if (!first) setScroll(keep < 0 ? 0 : stops[keep + 1].from + vh * 0.12);
    scroll = scrollTo = window.scrollY;
    detail = world.details.find((d) => d.id === inner) ?? null;
    detailScroll = window.scrollY;
    const v = base();
    cam = { x: v.x, y: v.y, zoom: vw / v.w };
    seen = { ...cam };
    crawler.S = portrait ? 6.6 : 9.5;
    crawler.put(vw * 0.62, vh * 0.34);
  }
  measure(true);
  let timer = 0;
  const sizes = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = window.setTimeout(() => measure(), 160);
  });
  sizes.observe(stage);

  const onKey = (e: KeyboardEvent) => {
    byKey = true;
    awake = performance.now();
    if (resting || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.key === 'Escape') {
      if (detail || sectionAt() >= 0) back();
    } else if (e.key === '+' || e.key === '=') field.zoom(1);
    else if (e.key === '-') field.zoom(-1);
  };
  const onTouchAny = () => {
    byKey = false;
    awake = performance.now();
  };
  // Phones may take the graphics away while the page is in the background. Draw everything again.
  const onLost = (e: Event) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    renderer = makeRenderer(parts.gl, atlas) ?? renderer;
    renderer!.theme(light);
    renderer!.load(world);
    resharpen();
    lost = false;
  };
  parts.gl.addEventListener('webglcontextlost', onLost);
  parts.gl.addEventListener('webglcontextrestored', onRestored);
  window.addEventListener('keydown', onKey);
  window.addEventListener('pointerdown', onTouchAny);
  stage.addEventListener('pointerdown', onDown);
  stage.addEventListener('pointermove', onMove);
  stage.addEventListener('pointerup', onUp);
  stage.addEventListener('pointercancel', onUp);
  stage.addEventListener('pointerleave', onLeave);
  stage.addEventListener('dblclick', onDouble);
  stage.addEventListener('wheel', onWheel, { passive: false });
  stage.addEventListener('touchstart', onTouch, { passive: false });
  stage.addEventListener('touchmove', onTouch, { passive: false });
  stage.addEventListener('touchend', onTouch, { passive: false });
  window.addEventListener('scroll', onScroll, { passive: true });
  raf = requestAnimationFrame(frame);

  const field: Field = {
    open(id) {
      const i = SECTIONS.findIndex((x) => x.id === id);
      if (i >= 0) go(i);
      else if (world.details.some((d) => d.id === id)) openDetail(id);
      else return false;
      return true;
    },
    light(on) {
      if (on === light) return;
      light = on;
      renderer!.theme(on);
      // The photo is drawn with light on black and with shade on paper.
      if (picture) measure(false, true);
    },
    rest(on) {
      cancelAnimationFrame(raf);
      if (on) {
        parked = window.scrollY;
        resting = true;
        return;
      }
      resting = false;
      setScroll(parked);
      detailScroll = parked;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    go,
    back,
    zoom(way) {
      if (flying) return;
      const section = sectionAt();
      const away = cam.zoom < 2;
      if (way < 0) {
        if (detail) back();
        else if (!away) go(-1);
      } else if (away) go(Math.max(0, section));
      else if (!detail) {
        const inner = world.details.find((d) => d.section === section);
        if (inner) openDetail(inner.id);
      }
    },
    destroy() {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      window.removeEventListener('scroll', onScroll);
      parts.gl.removeEventListener('webglcontextlost', onLost);
      parts.gl.removeEventListener('webglcontextrestored', onRestored);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onTouchAny);
      renderer!.destroy();
    },
  };
  return field;
}
