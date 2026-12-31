// The lightweight renderer: pictures and films rendered from the live 3D scene (see plates.ts), composited as the camera
// moves, with the screens laid out in CSS perspective on top. No 3D context is ever requested here. Same camera maths as
// the live version, so framing matches. Nothing is a film of a move: every move is composed live, so it can be any
// window shape and be turned round at any moment.
import * as S from './scene';
import * as demo from './demo';
import * as D from './demos';
import { LOOP_SPARE, SEA_SPARE, SHAPES, STRUCT, shapeFor, type Shape } from './plates';

type P = ReturnType<typeof S.projector>;
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const url = (name: string) => `/plates/${name}`;

/** `motion` false: stills only (data saver, or the live 3D is on its way and will replace this). */
export function createLight(host: HTMLElement, width: number, height: number, motion = true): S.Renderer {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement) => { const n = document.createElement(tag); n.className = cls; parent.append(n); return n; };
  const root = el('div', 'light', host);
  // back to front: the still sea, the moving water, the screens, the deep, and what moves underwater
  const sea = el('img', 'plate', root), water = el('div', 'light-water', root), standing = el('div', 'light-screens', root);
  const deep = el('video', 'light-deep', root), front = el('canvas', 'light-c', root);
  const fx = front.getContext('2d')!;
  let loaded = 0; // pictures that arrived since the last drawing
  const arrived = () => { loaded++; root.dispatchEvent(new Event('load')); }; // lets a still picture redraw
  sea.alt = ''; sea.onload = arrived;

  const film = (v: HTMLVideoElement) => {
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none'; v.tabIndex = -1; v.disableRemotePlayback = true;
    return v;
  };
  const run = (v: HTMLVideoElement, name: string, on: boolean) => {
    if (on && motion) {
      if (!v.getAttribute('src')) v.src = url(`${name}.mp4`);
      if (v.paused) void v.play().catch(() => {}); // refused: the poster stays
    } else if (!v.paused) v.pause();
  };
  film(deep);

  const shots = {} as Record<S.Id, { el: HTMLDivElement; art: HTMLImageElement; iw: number; ih: number; got: number }>;
  for (const id of S.IDS) {
    const { w, h, r } = S.SCREENS[id];
    const box = el('div', 'light-screen', standing), inner = el('div', 'light-face', box);
    const art = new Image(); art.alt = ''; art.fetchPriority = 'high';
    inner.append(art);
    box.style.borderRadius = `${((r + .07) / (w + .14)) * 100}% / ${((r + .07) / (h + .14)) * 100}%`;
    inner.style.borderRadius = `${(r / w) * 100}% / ${(r / h) * 100}%`;
    shots[id] = { el: box, art, iw: 0, ih: 0, got: 0 };
  }

  let W = 0, H = 0, dpr = 1, shape: Shape = 'wide', drawn = '';
  type Loop = { name: string; row: number; box: HTMLDivElement; video: HTMLVideoElement; under: HTMLImageElement };
  let loops: Loop[] = [];
  const faces = new Map<string, HTMLCanvasElement>();
  const cached = (key: string, w: number, h: number, draw: Parameters<typeof S.face>[2]) => {
    let c = faces.get(key);
    if (!c) faces.set(key, (c = S.face(w, h, draw)));
    return c;
  };
  void S.fontsReady().then(() => { faces.clear(); drawn = ''; });
  const stills = new Map<S.Id, HTMLImageElement>();
  const still = (id: S.Id) => {
    let i = stills.get(id);
    if (!i) { stills.set(id, (i = new Image())); i.onload = arrived; i.src = url(`struct-${id}.webp`); void i.decode().catch(() => {}); }
    return i;
  };

  const size = (n: HTMLElement, w: number, h: number) => { n.style.width = `${w}px`; n.style.height = `${h}px`; };
  function reshape(next: Shape) {
    shape = next;
    const p = SHAPES[shape];
    sea.src = url(`${shape}-sea.webp`);
    size(sea, p.w * (1 + 2 * LOOP_SPARE), p.h * (1 + 2 * SEA_SPARE));
    for (const l of loops) { l.video.removeAttribute('src'); l.video.load(); l.box.remove(); }
    // on a phone the row pans: each app has its own water, with the reflections as seen from in front of it
    loops = (shape === 'tall' ? [...S.ORDER] : [null]).map((id) => {
      const name = id ? `tall-${id}` : shape, box = el('div', 'light-loop', water);
      const video = film(el('video', 'plate', box)), under = el('img', 'plate', box);
      under.alt = ''; under.onload = arrived;
      for (const n of [video, under]) size(n, p.w * (1 + 2 * LOOP_SPARE), p.h * (1 + 2 * LOOP_SPARE));
      return { name, row: id ? S.spot(id, p.w).x : 0, box, video, under };
    });
  }

  function resize(w: number, h: number) {
    W = w; H = h; dpr = Math.min(window.devicePixelRatio, 1.5); drawn = '';
    front.width = Math.round(w * dpr); front.height = Math.round(h * dpr);
    if (!loops.length || shapeFor(w, h) !== shape) reshape(shapeFor(w, h));
    const P = S.projector(S.camera(0, w, h));
    for (const id of S.IDS) {
      const s = S.SCREENS[id], at = S.spot(id, w), k = P([at.x, at.y, at.z]).k;
      // laid out near its on-screen size so the browser resamples the capture once, sharply
      const eh = Math.round(s.h * k * 1.04), ew = Math.round(eh * (s.w / s.h)), b = (.07 / s.h) * eh;
      Object.assign(shots[id], { iw: ew, ih: eh });
      const need = ew * window.devicePixelRatio; // only ever swapped for a larger copy
      if (need > shots[id].got) {
        const url = S.variant(s.src, id === 'wats' ? 2028 : 1170, need);
        shots[id].got = need;
        if (shots[id].art.getAttribute('src') !== url) shots[id].art.src = url;
      }
      Object.assign(shots[id].el.style, { width: ew + 2 * b + 'px', height: eh + 2 * b + 'px', padding: b + 'px' });
    }
  }
  resize(width, height);

  /** The camera with the phone row at `row`: plates are matched to the row they were framed for. */
  const cameraAt = (row: number, d: number, w: number, h: number, k: S.Weights) => {
    const was = S.row.x; S.row.x = row;
    const c = S.camera(d, w, h, k); S.row.x = was; return c;
  };
  const horizon = (c: S.Cam) => S.projector(c)([c.eye[0], c.eye[1], -100000]).y;

  /** The water, its reflections and what shows through it: held to the foot of the screens as the camera moves. */
  function surface(d: number, k: S.Weights, calm: boolean, line: number) {
    const p = SHAPES[shape], mx = p.w * LOOP_SPARE, my = p.h * LOOP_SPARE, air = line < .999;
    water.style.visibility = sea.style.visibility = air ? '' : 'hidden';
    let at = 0; // which pair of phone loops the row is between
    while (at < loops.length - 2 && S.row.x > loops[at + 1].row) at++;
    // the reflections stay until the waterline has covered them
    const fade = 1 - S.ease(S.span(d, .46, .6)), leaning = S.span(d, 0, .2), moved = S.span(d, 0, .15);
    loops.forEach((l, i) => {
      const t = loops.length === 1 ? 1 : i === at ? 1 : i === at + 1 ? clamp((S.row.x - loops[at].row) / (l.row - loops[at].row)) : 0;
      const seen = t * fade;
      l.box.style.display = seen > .002 && air ? '' : 'none';
      run(l.video, l.name, seen > .002 && air && !calm);
      if (seen <= .002 || !air) { if (i !== at && i !== at + 1) return; }
      if (!l.video.poster) { l.video.poster = url(`${l.name}.webp`); l.under.src = url(`${l.name}-under.webp`); }
      l.box.style.opacity = seen.toFixed(3);
      l.under.style.opacity = (1 - S.span(d, .08, .38)).toFixed(3);
      const ref = cameraAt(l.row, 0, p.w, p.h, k), now = cameraAt(l.row, d, W, H, k);
      const R = S.projector(ref), N = S.projector(now);
      // held at the foot of the chosen screen once the camera moves; square to the plate at rest
      let x = ref.eye[0], z = 0;
      if (leaning) {
        let fx = 0, fz = 0;
        for (const id of S.IDS) { const at = S.spot(id, W); fx += at.x * k[id]; fz += at.z * k[id]; }
        x += (fx - x) * leaning; z += fz * leaning;
      }
      const a = R([x, 0, z]), a2 = N([x, 0, z]), b = R([x + 3, 0, z]), b2 = N([x + 3, 0, z]);
      let s = (b2.x - a2.x) / (b.x - a.x);
      const apx = a.x + mx, apy = a.y + my, hz = horizon(ref);
      // the water flattens as the eye sinks: follow the horizon, but never squash the reflections far
      let sy = Math.max(s * .7, Math.min(s, (a2.y - horizon(now)) / (a.y - hz)));
      sy = s + (sy - s) * moved;
      // and no edge of the plate may come into the frame: wider if a side would show, taller downwards if the foot would
      const cover = Math.max(1, a2.x / (apx * s), (W - a2.x) / ((p.w + 2 * mx - apx) * s));
      // a short phone's plate is narrower than its window even at rest: widen it then too, sideways only
      const tall = shape === 'tall', wide = Math.min(cover, tall ? 1.5 : 1.3) - 1;
      s *= 1 + wide * (tall ? 1 : moved); sy *= 1 + wide * moved;
      sy += Math.max(0, (H - a2.y) / (p.h + 2 * my - apy) - sy) * moved;
      const move = `translate(${(a2.x - s * apx).toFixed(2)}px, ${(a2.y - sy * apy).toFixed(2)}px) scale(${s.toFixed(5)}, ${sy.toFixed(5)})`;
      l.video.style.transform = l.under.style.transform = move;
    });
    if (!air) return;
    // the still sea slides with the horizon
    const ref = S.camera(0, p.w, p.h), now = S.camera(d, W, H, k), s = Math.max(H / p.h, W / p.w);
    sea.style.transform = `translate(${(W / 2 - s * (p.w / 2 + mx)).toFixed(2)}px, ${(horizon(now) - s * (horizon(ref) + p.h * SEA_SPARE)).toFixed(2)}px) scale(${s.toFixed(5)})`;
  }

  /** Everything that moves below the surface: the structure asked for, its signal, records and blocks. */
  function structures(cam: S.Cam, d: number, r: S.Weights, calm: boolean) {
    const P = S.projector(cam), below = cam.eye[1] < 0, now = calm ? Infinity : performance.now();
    for (const id of S.IDS) {
      const seen = S.span(r[id], .15, .6);
      if (seen <= .002) continue;
      const [x, y, z] = S.under(id, W), o: S.V3 = [x, y - S.sunk(r[id]), z];
      // seen from above, through the water, it is dimmer, and it has gone before the surface is reached
      const sub = S.span(-cam.eye[1], -1.5, 1);
      fx.globalAlpha = seen * (.3 + .7 * sub) * (sub || S.span(d, .05, .4));
      model(P, id, o);
      if (id === 'chotime') column(P, o, calm); else stack(P, o, id, below, now);
    }
    fx.globalAlpha = 1;
  }
  /** The structure's picture, from the one reference camera, scaled into place. */
  function model(P: P, id: S.Id, o: S.V3) {
    const art = still(id);
    if (!art.complete || !art.naturalWidth) return;
    const ref = S.projector(S.camera(1, STRUCT.w, STRUCT.h, S.only(id)));
    const [ux, uy, uz] = S.under(id, STRUCT.w), cy = id === 'chotime' ? -7 : -5;
    const a = ref([ux - 1.5, uy + cy, uz]), b = ref([ux + 1.5, uy + cy, uz]);
    const a2 = P([o[0] - 1.5, o[1] + cy, o[2]]), b2 = P([o[0] + 1.5, o[1] + cy, o[2]]);
    if (!a2.k || !b2.k) return;
    const s = (b2.x - a2.x) / (b.x - a.x);
    fx.drawImage(art, a2.x - s * a.x, a2.y - s * (a.y + STRUCT.h * STRUCT.spare), s * STRUCT.w, s * STRUCT.h * (1 + 2 * STRUCT.spare));
  }
  function stack(P: P, o: S.V3, id: S.OtherId, below: boolean, now: number) {
    const add = (p: S.V3): S.V3 => [o[0] + p[0], o[1] + p[1], o[2] + p[2]];
    const v = D.look(id, now), alpha = fx.globalAlpha;
    if (v.hot >= 0) { const row = S.strata(id)[v.hot]; if (row) glow(P, add(row.p), '255,226,170', 4.6, 1.9, .28); }
    fx.globalAlpha = alpha;
    if (below) v.cells.forEach((c, i) => panel(P, cached(`cell ${c.title} ${c.note} ${c.on}`, 256, 160, S.paintCell(c)), add(S.cellAt(i, v.cells.length)), S.CELL.w, S.CELL.h, 0, .1));
    if (v.at !== null) {
      const at = add(S.along(id, v.at)), p = P(at);
      glow(P, at, '255,214,150', 1, 1, .75);
      if (p.k) { fx.fillStyle = v.color; fx.beginPath(); fx.arc(p.x, p.y, .14 * p.k, 0, 7); fx.fill(); }
    }
  }
  function column(P: P, o: S.V3, calm: boolean) {
    const at = (x: number, y: number, z = 0): S.V3 => [o[0] + x, o[1] + y, o[2] + z];
    const v = demo.view(calm ? Infinity : performance.now());
    for (const b of v.blocks) {
      if (!b.visible) continue;
      const f = b.f, key = `block ${f.who} ${f.sql} ${f.row} ${!!f.error} ${!!f.auto}`;
      panel(P, cached(key, 768, 176, S.paintBlock(f)), at(b.p[0], b.p[1], b.p[2] + .21), 1.66, .38, 0, .06, .34, f.error ? '#57202a' : f.who === 'meal' ? '#a8473b' : '#a8772f');
    }
    v.slots.forEach((s, i) => {
      const { p, a } = S.slotAt(i);
      panel(P, cached(`slot ${i} ${s.on} ${s.lost}`, 256, 160, S.paintSlot(S.ROWS[i], s)), at(...p), .84, .54, a, .1);
    });
  }

  /** A painted face set into the world, squared to its projected centre line. */
  function panel(P: P, art: HTMLCanvasElement, at: S.V3, w: number, h: number, ry: number, radius: number, depth = 0, edge = '') {
    const c = (Math.cos(ry) * w) / 2, s = (Math.sin(ry) * w) / 2;
    const L = P([at[0] - c, at[1], at[2] + s]), R = P([at[0] + c, at[1], at[2] - s]), M = P(at);
    if (!M.k || !L.k || !R.k) return;
    const pw = R.x - L.x, ph = h * M.k;
    fx.save(); fx.translate((L.x + R.x) / 2, M.y);
    if (depth) { fx.fillStyle = edge; fx.beginPath(); fx.roundRect(-pw / 2 - 2, -ph / 2 - 2, pw + 4, ph + depth * M.k * .3 + 2, radius * M.k * 1.4); fx.fill(); }
    fx.beginPath(); fx.roundRect(-pw / 2, -ph / 2, pw, ph, radius * M.k); fx.clip();
    fx.drawImage(art, -pw / 2, -ph / 2, pw, ph);
    fx.restore();
  }
  const glow = (P: P, at: S.V3, rgb: string, w: number, h: number, a: number) => {
    const p = P(at); if (!p.k) return;
    fx.save(); fx.translate(p.x, p.y); fx.scale((w * p.k) / 2, (h * p.k) / 2); fx.globalCompositeOperation = 'lighter';
    const g = fx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    fx.fillStyle = g; fx.fillRect(-1, -1, 2, 2); fx.restore();
  };

  return {
    travel({ d, r, k, w, h, time, calm, carried }) {
      if (w !== W || h !== H) resize(w, h);
      const cam = S.camera(d, w, h, k), P = S.projector(cam), t = calm ? 3 : time, camY = cam.eye[1];
      const line = S.submerged(camY), lineY = H * (1 - line), sweeping = line > .001 && line < .999;
      const edge = (px: number) => lineY - H * (.012 * Math.sin((px / W) * 11 + t * 1.7) + .007 * Math.sin((px / W) * 29 - t * 2.3));
      const under = S.IDS.some((id) => r[id] > .15);
      // a demonstration in motion, or one that has just stopped, is drawn again
      const playing = under && !calm && (D.running(performance.now() - 200) || performance.now() < demo.demo.start + (demo.demo.frames.length + 2) * 480);
      // otherwise nothing is touched while nothing changes: the films run by themselves
      const key = [d, ...S.IDS.map((id) => `${r[id]} ${k[id]} ${!!carried?.[id]}`), W, H, S.row.x, calm, loaded, D.demos.version, under ? demo.view(Infinity).key + demo.demo.start : ''].join();
      if (key === drawn && !playing && !sweeping) return;
      drawn = key;

      surface(d, k, calm, line);
      // the screens belong to the air: the waterline sweeping up the glass wipes them
      standing.style.visibility = line < .999 ? '' : 'hidden';
      let above = '';
      if (line > .001 && line < .999) {
        const pts = [];
        for (let px = W + 20; px >= 0; px -= 20) pts.push(`${px}px ${edge(px).toFixed(1)}px`);
        above = `polygon(0 -60px, ${W + 20}px -60px, ${pts.join(', ')})`;
      }
      standing.style.clipPath = above;
      for (const id of S.IDS) {
        const s = S.SCREENS[id], { el: box, iw, ih } = shots[id], pad = (.07 / s.h) * ih;
        const m = S.screenMatrix(cam, id, s.w + .14, s.h + .14, iw + 2 * pad, ih + 2 * pad);
        box.style.display = m ? '' : 'none';
        if (!m) continue;
        box.style.visibility = carried?.[id] ? 'hidden' : '';
        const dim = S.dimmed(d, k[id]);
        // the live scene dims in linear light; a CSS filter works on encoded values
        box.style.filter = dim ? `brightness(${((1 - .65 * dim) ** (1 / 2.2)).toFixed(3)})` : '';
        // At rest in the phone row a screen is square to the eye: lay it out at its drawn size, so the capture is
        // resampled once. A scaled 3D layer breaks up small text when there is no GPU.
        const corner = (x: number, y: number) => P(S.onScreen(id, W, (x * (s.w + .14)) / 2, (y * (s.h + .14)) / 2));
        const a = corner(-1, 1), z = corner(1, -1);
        const flat = d === 0 && S.isTall(W) && Math.abs(corner(1, 1).x - z.x) < 1.5 && Math.abs(corner(-1, -1).x - a.x) < 1.5;
        const scale = flat ? (z.y - a.y) / (ih + 2 * pad) : 1, snap = (v: number) => Math.round(v * window.devicePixelRatio) / window.devicePixelRatio;
        box.style.width = `${flat ? snap(z.x - a.x) : iw + 2 * pad}px`;
        box.style.height = `${flat ? snap(z.y - a.y) : ih + 2 * pad}px`;
        box.style.padding = `${pad * scale}px`;
        box.style.transform = flat ? `translate(${snap(a.x)}px, ${snap(a.y)}px)` : m;
        const wet = clamp((.07 - (S.spot(id, W).y - s.h / 2)) / (s.h + .14));
        box.style.clipPath = wet > 0 ? `inset(-60px -60px ${wet * 100}% -60px)` : '';
      }

      // the deep: its own film, up to the waterline
      deep.style.visibility = line > .001 ? '' : 'hidden';
      if (d > 0 && !deep.poster) deep.poster = url('deep.webp');
      run(deep, 'deep', line > .001 && !calm);
      let below = '';
      if (sweeping) {
        const pts = [];
        for (let px = 0; px <= W + 20; px += 40) pts.push(`${px}px ${edge(px).toFixed(1)}px`);
        below = `polygon(${pts.join(', ')}, ${W + 40}px ${H + 40}px, 0 ${H + 40}px)`;
      }
      deep.style.clipPath = below;
      // fetch a structure on the way down, so it is there when asked for
      if (d > .5) for (const id of S.IDS) if (k[id] === 1) still(id);

      front.style.display = under || sweeping ? '' : 'none';
      if (!under && !sweeping) return;
      fx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fx.clearRect(0, 0, W, H);
      if (under) structures(cam, d, r, calm);
      if (sweeping) {
        fx.strokeStyle = 'rgba(244,232,205,.75)'; fx.lineWidth = 2; fx.beginPath();
        for (let px = 0; px <= W + 20; px += 20) fx.lineTo(px, edge(px));
        fx.stroke();
      }
    },
    resize,
    pause() { for (const v of [deep, ...loops.map((l) => l.video)]) v.pause(); drawn = ''; },
    warm() {
      const names = [`${shape}-sea`, 'deep', ...loops.flatMap((l) => [l.name, `${l.name}-under`])];
      return Promise.all([...S.IDS.map(still), ...names.map((n) => { const i = new Image(); i.src = url(`${n}.webp`); return i; })].map((i) => i.decode().catch(() => {})));
    },
    dispose() { for (const v of [deep, ...loops.map((l) => l.video)]) { v.pause(); v.removeAttribute('src'); v.load(); } root.remove(); },
  };
}
