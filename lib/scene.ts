// The world itself, shared by both renderers: where things stand, how the camera moves, what is painted on them.

export type Id = 'chotime' | 'wats' | 'sawalif' | 'rnsync';
export type Place = 'surface' | Id | `${Id}/demo`;
export type V3 = [number, number, number];

/** Presentation order: the hidden list, the phone row and "next project" all follow it. */
export const ORDER: Id[] = ['chotime', 'wats', 'sawalif', 'rnsync'];
const SLUG: Record<Id, [string, string]> = { chotime: ['chotime', 'race'], wats: ['wats-next', 'review'], sawalif: ['sawalif', 'limit'], rnsync: ['rn-sync', 'reading'] };
export const PATHS = Object.fromEntries([['surface', '/'], ...ORDER.flatMap((id) => [[id, `/${SLUG[id][0]}`], [`${id}/demo`, `/${SLUG[id].join('/')}`]])]) as Record<Place, string>;
export const placeFor = (path: string): Place =>
  (Object.keys(PATHS) as Place[]).find((p) => PATHS[p] === (path.replace(/\/+$/, '') || '/')) ?? 'surface';
export const idOf = (p: Place): Id | null => (p === 'surface' ? null : (p.split('/')[0] as Id));
export const isDemo = (p: Place) => p.endsWith('/demo');

/* A destination is a row here, its slugs above and its panel. `wide` is x, y, z, turn; `tall` is its x in the phone row. */
export const SCREENS: Record<Id, { name: string; w: number; h: number; r: number; src: string; wide: number[]; mid: number[]; tall: number }> = {
  wats: { name: 'Wats Next?', w: 4.4, h: 2.83, r: .14, src: '/shots/wats-review.webp', wide: [3.85, 2.05, -8, -.12], mid: [-.75, 2.05, -.8, .03], tall: 3.9 },
  rnsync: { name: 'RN Sync', w: 1.72, h: 3.72, r: .24, src: '/shots/rn-patients.webp', wide: [8.62, 1.66, -3.6, -.34], mid: [4.95, 1.86, -.3, -.2], tall: 10.9 },
  sawalif: { name: 'Sawalif', w: 1.78, h: 3.85, r: .26, src: '/shots/sawalif-journey.webp', wide: [5.15, 1.7, .2, -.3], mid: [2.7, 1.93, 0, -.1], tall: 7.9 },
  chotime: { name: 'ChoTime', w: 2.3, h: 4.72, r: .26, src: '/shots/chotime-today.webp', wide: [-.15, 2.12, 1, -.11], mid: [-4.55, 2.36, .5, .17], tall: 0 },
};
export const IDS = Object.keys(SCREENS) as Id[]; // back to front
/* Three compositions, matching the media queries in globals.css: a phone held upright, a tablet held upright, and everything wider. */
const high = () => (typeof innerHeight === 'number' ? innerHeight : 900);
export const isTall = (w: number) => w <= 500 || (w <= 760 && high() > 500);
export const isMid = (w: number) => !isTall(w) && w / high() < 10 / 11;
export const spot = (id: Id, w: number) => {
  const s = SCREENS[id];
  if (isTall(w)) return { x: s.tall, y: id === 'wats' ? 1.95 : id === 'chotime' ? 2.1 : 1.7, z: 0, ry: 0 };
  const [x, y, z, ry] = isMid(w) ? s.mid : s.wide;
  // nearly square windows stand further back, which closes the gaps between neighbours: open them again
  const apart = !isMid(w) && w / high() < 1.25 ? { chotime: 0, wats: -.18, sawalif: .18, rnsync: .12 }[id] : 0;
  return { x: x + apart, y, z, ry };
};
/** Origin of the structure under each app. */
export const under = (id: Id, w: number): V3 => [spot(id, w).x, id === 'chotime' ? 1.2 : 0, spot(id, w).z];

/** How much each destination counts right now; they sum to 1. Moving between projects slides this. */
export type Weights = Record<Id, number>;
export const only = (id: Id): Weights => ({ chotime: 0, wats: 0, sawalif: 0, rnsync: 0, [id]: 1 });
/** The phone row's scroll position, in world units. */
export const row = { x: 0 };

/* ---------- camera ---------- */
export type Cam = { eye: V3; aim: V3; fov: number; w: number; h: number };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const cubic = (k: number) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function pose(dest: Id | null, w: number, h: number): { eye: V3; aim: V3 } {
  const a = w / h, s = Math.max(1, 1.6 / a);
  if (!dest && isMid(w)) {
    // far enough back for the four to stand in one row across the width, below the words
    const z = 6.4 / (Math.tan((18 * Math.PI) / 180) * a);
    return { eye: [0, 4.9, z], aim: [0, 4.8, 0] };
  }
  if (!dest && isTall(w) && h < 620) return { eye: [row.x, 3.5, 19], aim: [row.x, 5, 0] };
  if (!dest) return isTall(w) ? { eye: [row.x, 3.5, 15.2], aim: [row.x, 3.6, 0] } : { eye: [0, 3.5, 15.5 * s * (a < 1.25 ? 1.12 : 1)], aim: [0, 2.45, 0] };
  const [x, , z] = under(dest, w), chot = dest === 'chotime';
  if (isTall(w) && h < 620 && !chot) return { eye: [x, -5.9, z + 22], aim: [x, -5.9, z] };
  if (isTall(w)) {
    // a short phone leaves less room between the words and the controls, so stand further back
    const short = h < 740, y = chot ? (short ? -5.35 : -5.9) : short ? -4.4 : -4.9;
    return { eye: [x, y, z + (chot ? (short ? 21 : 19.5) : short ? 20.3 : 17)], aim: [x, y, z] };
  }
  if (isMid(w)) {
    const y = chot ? -5.6 : -5.25;
    return { eye: [x, y, z + (chot ? 28 : 23.5)], aim: [x, y, z] };
  }
  const d = (chot ? 16.2 : 12.6) * s, off = d * Math.tan((18 * Math.PI) / 180) * a * .34, y = chot ? -5.35 : -5.2;
  return { eye: [x - off, y + .3, z + d], aim: [x - off, y, z] };
}

/** The camera at `d` of the way from the surface to beneath the weighted apps. d = 0 is exactly the opening framing. */
export function camera(d: number, w: number, h: number, weights: Weights = only('chotime')): Cam {
  const A = pose(null, w, h), B = { eye: [0, 0, 0] as V3, aim: [0, 0, 0] as V3 };
  let top = 0;
  for (const id of IDS) {
    const k = weights[id];
    if (!k) continue;
    top = Math.max(top, k);
    const p = pose(id, w, h);
    for (let i = 0; i < 3; i++) { B.eye[i] += p.eye[i] * k; B.aim[i] += p.aim[i] * k; }
  }
  const lift = (1 - top) * 2.4; // swimming from one to another rises a little, then settles
  B.eye[1] += lift; B.aim[1] += lift;
  const turn = cubic(span(d, 0, .85)), sink = cubic(span(d, .04, 1));
  const at = (p: V3, q: V3): V3 => [mix(p[0], q[0], turn), mix(p[1], q[1], sink), mix(p[2], q[2], turn)];
  return { eye: at(A.eye, B.eye), aim: at(A.aim, B.aim), fov: isTall(w) ? 50 : 36, w, h };
}

/**
 * How visible the structure under an app is. All four show through the surface and clear as soon as a dive starts, so
 * nothing but the chosen app travels down with the visitor. One comes back only when its demonstration is asked for.
 */
export function presence(id: Id, d: number, r: Weights) {
  return Math.max(1 - span(d, .08, .38), span(r[id], .15, .6));
}
export const ease = (k: number) => k * k * (3 - 2 * k);
/** How far below its place a structure still is while the visitor goes under the screen to it. */
export const sunk = (r: number) => (r > 0 ? (1 - ease(span(r, .15, 1))) * 4.5 : 0);
/** How far a surface screen other than the chosen one has dimmed. Zero at the opening. */
export const dimmed = (d: number, k: number) => span(d, 0, .3) * (1 - k);

/** How much of the frame, from the bottom, is already under water: the waterline sweeping up the glass. */
export const submerged = (camY: number) => clamp((1.1 - camY) / 2.2);

export function basis(c: Cam) {
  const [ex, ey, ez] = c.eye;
  let fx = c.aim[0] - ex, fy = c.aim[1] - ey, fz = c.aim[2] - ez;
  const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
  let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;
  return { f: [fx, fy, fz] as V3, r: [rx, 0, rz] as V3, u: [-rz * fy, rz * fx - rx * fz, rx * fy] as V3, t: Math.tan((c.fov * Math.PI) / 360) };
}

/** World point to CSS pixels. `k` is pixels per world unit at that depth; behind the camera gives k = 0. */
export function projector(c: Cam) {
  const { f, r, u, t } = basis(c), a = c.w / c.h;
  return (p: V3) => {
    const x = p[0] - c.eye[0], y = p[1] - c.eye[1], z = p[2] - c.eye[2];
    const depth = f[0] * x + f[1] * y + f[2] * z;
    const X = (r[0] * x + r[1] * y + r[2] * z) / (depth * t * a), Y = (u[0] * x + u[1] * y + u[2] * z) / (depth * t);
    return { x: ((X + 1) / 2) * c.w, y: ((1 - Y) / 2) * c.h, k: depth > .1 ? c.h / (2 * t * depth) : 0 };
  };
}

/** A point on a screen: local x, y from its centre. */
export function onScreen(id: Id, w: number, x: number, y: number): V3 {
  const s = spot(id, w);
  return [s.x + Math.cos(s.ry) * x, s.y + y, s.z - Math.sin(s.ry) * x];
}

/** CSS matrix3d that lays a flat element of size ew x eh onto a screen's plane, in true perspective. */
export function screenMatrix(c: Cam, id: Id, ww: number, wh: number, ew: number, eh: number) {
  const { f, r, u, t } = basis(c), a = c.w / c.h;
  const p0 = onScreen(id, c.w, -ww / 2, wh / 2), px = onScreen(id, c.w, ww / 2, wh / 2), py = onScreen(id, c.w, -ww / 2, -wh / 2);
  const dot = (m: V3, n: V3) => m[0] * n[0] + m[1] * n[1] + m[2] * n[2];
  const col = (v: V3) => {
    const z = dot(f, v), x = dot(r, v) / (t * a), y = dot(u, v) / t;
    return [(c.w / 2) * (x + z), (c.h / 2) * (z - y), z];
  };
  const U = col([(px[0] - p0[0]) / ew, (px[1] - p0[1]) / ew, (px[2] - p0[2]) / ew]);
  const V = col([(py[0] - p0[0]) / eh, (py[1] - p0[1]) / eh, (py[2] - p0[2]) / eh]);
  const O = col([p0[0] - c.eye[0], p0[1] - c.eye[1], p0[2] - c.eye[2]]);
  if (O[2] <= .1) return null;
  const n = (v: number) => +(v / O[2]).toFixed(9);
  return `matrix3d(${n(U[0])},${n(U[1])},0,${n(U[2])},${n(V[0])},${n(V[1])},0,${n(V[2])},0,0,1,0,${n(O[0])},${n(O[1])},0,1)`;
}

/* ---------- smaller copies of the captures (public/shots/name-width.webp), so small frames are not aliased ---------- */
const sizes = (natural: number) => (natural > 1500 ? [338, 676, 1014, 1352] : [195, 390, 585, 780]);
export const variant = (src: string, natural: number, need: number) => {
  const w = sizes(natural).find((v) => v >= need * .92);
  return w ? src.replace('.webp', `-${w}.webp`) : src;
};
export const srcSet = (src: string, natural: number) => [...sizes(natural).map((w) => `${src.replace('.webp', `-${w}.webp`)} ${w}w`), `${src} ${natural}w`].join(', ');

/* ---------- beneath ---------- */
export const GOLD = '#ffbe5c', CORAL = '#ff7563', DIM = '#2c6a72';
export const Y0 = -8.85, STEP = .49;
export const ROWS = ['set 1', 'set 2', 'set 3', 'meal'];
export const slotAt = (i: number): { p: V3; a: number } => {
  const a = (i - 1.5) * .5;
  return { p: [Math.sin(a) * 1.72, -10.06, Math.cos(a) * 1.72], a };
};
export const PILLS = [{ text: 'Save workout', color: GOLD, p: [-2.35, -2.65, .05] as V3 }, { text: 'Save meal', color: CORAL, p: [2.35, -2.65, .05] as V3 }];
export const LINES: { a: V3; b: V3; color: string; r: number }[] = [
  { a: [0, -2.5, 0], b: [0, -3.55, 0], color: '#4aa6a8', r: .03 },
  { a: [-2.35, -2.75, 0], b: [-.55, -3.55, 0], color: GOLD, r: .035 },
  { a: [2.35, -2.75, 0], b: [.55, -3.55, 0], color: CORAL, r: .035 },
];
/** The S-shaped run of a cable between two points. */
export const bend = (a: V3, b: V3): V3[] =>
  a[0] === b[0] && a[2] === b[2] ? [a, b] : [a, [a[0], (a[1] + b[1]) / 2, a[2]], [b[0], (a[1] + b[1]) / 2, b[2]], b];

/** tone: 0 someone else's or plain, 1 my part, 2 lit without saying whose. */
type Row = [string, string, 0 | 1 | 2, number];
export type OtherId = Exclude<Id, 'chotime'>;
export const OTHERS: OtherId[] = ['wats', 'rnsync', 'sawalif'];
const STRATA: Record<OtherId, Row[]> = {
  wats: [['Meeting transcript', '', 0, -.3], ['Extraction service', 'FastAPI', 1, .3], ['Schema check', 'Pydantic, before any record', 1, -.3], ['Review screen', 'approve or revise', 0, .3], ['Reconciliation by ID', 'code updates the records', 1, -.3]],
  sawalif: [['Browser', 'short-lived call token', 2, -.3], ['Node.js server', 'issues the call token', 2, .3], ['One statement', 'reserves voice time', 2, -.3], ['SQLite', 'summaries and vocabulary', 2, .3]],
  rnsync: [['API Gateway', 'WebSocket API', 0, -.3], ['Lambda', 'handler', 0, .3], ['Supabase connection', '', 1, -.3], ['PostgreSQL schema', 'patients, readings, files', 1, .3], ['Migration and seed', 'scripts', 1, -.3], ['First Express backend', 'later replaced with AWS Lambda', 1, .3]],
};
const APART = 5; // the replaced backend stands below, off the path
export const rowY = (i: number) => -2.5 - i * 1.2 - (i === APART ? .25 : 0);
export function strata(id: OtherId) {
  let prev: V3 = [0, -(SCREENS[id].h / 2 - .3), 0];
  return STRATA[id].map(([label, sub, tone, dx], i) => {
    const y = rowY(i);
    const out = { label, sub, tone, p: [dx, y, 0] as V3, ry: -dx * .12, from: prev, to: [dx, y + .42, 0] as V3, linked: !(id === 'rnsync' && i === APART) };
    prev = [dx, y - .42, 0];
    return out;
  });
}
/** Where the travelling signal is: -1 is just under the screen, whole numbers rest where the cable meets a slab. */
export function along(id: OtherId, at: number): V3 {
  const rows = strata(id), i = Math.min(rows.length - 1, Math.max(0, Math.ceil(at))), k = at - (i - 1);
  const a: V3 = i === 0 ? [0, -2.1, 0] : rows[i - 1].to, b = rows[i].to;
  return [mix(a[0], b[0], clamp(k)), mix(a[1], b[1], clamp(k)) + .03, .34];
}
/** The row of records or reserved time under a structure. */
export const cellAt = (i: number, n: number): V3 => [(i - (n - 1) / 2) * (n > 3 ? .98 : 1.12), rowY(4) - (n > 3 ? 1.25 : 1.2), .2];
export const CELL = { w: .92, h: .58 };
export type CellState = { title: string; note: string; on: 0 | 1 | 2 | 3 }; // empty, gold, teal, pending

/* ---------- painted faces (used as textures and drawn directly) ---------- */
type X = CanvasRenderingContext2D;
export function face(w: number, h: number, draw: (x: X, w: number, h: number) => void, into?: HTMLCanvasElement) {
  const c = into ?? document.createElement('canvas');
  if (c.width !== w) { c.width = w; c.height = h; }
  const x = c.getContext('2d')!;
  x.clearRect(0, 0, w, h); x.save(); draw(x, w, h); x.restore();
  return c;
}
const UI = '"Instrument Sans", sans-serif', SERIF = 'Newsreader, serif';
export const TONE = ['#0c2a33', '#ffc56b', '#2f8a8c'];
export const paintSlab = (label: string, sub: string, tone: number) => (x: X, W: number, H: number) => {
  x.fillStyle = TONE[tone]; x.fillRect(0, 0, W, H);
  x.fillStyle = ['#b9d6d6', '#1d1304', '#f1fbfa'][tone]; let size = H * .34; x.font = `600 ${size}px ${UI}`; while (x.measureText(label).width > W - H * .5) x.font = `600 ${--size}px ${UI}`; x.fillText(label, H * .34, H * (sub ? .46 : .62));
  if (sub) { x.font = `400 ${H * .23}px ${UI}`; x.globalAlpha = .82; x.fillText(sub, H * .34, H * .8); }
};
export const paintPill = (text: string, color: string) => (x: X) => {
  x.fillStyle = color; x.beginPath(); x.roundRect(4, 4, 504, 120, 60); x.fill();
  x.fillStyle = '#180d06'; x.font = `600 52px ${UI}`; x.textAlign = 'center'; x.fillText(text, 256, 82);
};
export type SlotState = { on: 0 | 1 | 2; lost: boolean };
export const paintSlot = (name: string, s: SlotState) => (x: X) => {
  const color = name === 'meal' ? CORAL : GOLD;
  x.beginPath(); x.roundRect(5, 5, 246, 150, 26);
  x.fillStyle = s.on ? color : '#061c24'; x.fill(); x.lineWidth = 6; x.strokeStyle = s.on ? color : '#4b8589'; if (!s.on) x.setLineDash([16, 12]); x.stroke();
  x.textAlign = 'center'; x.fillStyle = s.on ? '#1b0f05' : '#9cc2c4'; x.font = `600 48px ${UI}`; x.fillText(name[0].toUpperCase() + name.slice(1), 128, 72);
  x.font = `400 34px ${UI}`; x.fillText(s.on === 1 ? 'saved' : s.on === 2 ? 'pending' : s.lost ? 'lost' : 'not yet', 128, 124);
};
export const paintCell = (c: CellState) => (x: X) => {
  const fill = ['#061c24', '#ffc56b', '#57c3bd', '#0d3540'][c.on];
  x.beginPath(); x.roundRect(5, 5, 246, 150, 26); x.fillStyle = fill; x.fill();
  x.lineWidth = 6; x.strokeStyle = c.on === 0 ? '#4b8589' : c.on === 3 ? '#ffc56b' : fill; if (c.on === 0 || c.on === 3) x.setLineDash([16, 12]); x.stroke();
  x.textAlign = 'center'; x.fillStyle = c.on === 1 || c.on === 2 ? '#04181b' : '#cde6e6'; x.font = `600 44px ${UI}`; x.fillText(c.title, 128, 70);
  x.font = `400 32px ${UI}`; x.fillText(c.note, 128, 122);
};
export type Statement = { who: string; sql: string; row?: string; error?: string | null; auto?: boolean; saved: string[]; pending: string[] };
export const paintBlock = (f: Statement) => (x: X, W: number, H: number) => {
  const color = f.who === 'meal' ? CORAL : GOLD;
  x.fillStyle = f.error ? '#2a0f14' : color; x.fillRect(0, 0, W, H);
  x.fillStyle = f.error ? '#ff9484' : '#1b0f05'; x.font = `600 76px ${UI}`; x.fillText(f.sql === 'INSERT' ? f.row! : f.sql, 40, 114);
  const note = f.error ? 'fails' : f.auto ? 'on its own' : '';
  if (note) { x.textAlign = 'right'; x.font = `italic 400 62px ${SERIF}`; x.fillText(note, W - 36, 112); }
  if (f.error) { x.strokeStyle = '#ff7563'; x.lineWidth = 12; x.strokeRect(6, 6, W - 12, H - 12); }
};
/** Waits for the faces painted onto slabs, but not for ever: a stalled font request must not hold up the scene. */
export const fontsReady = () =>
  Promise.race([
    Promise.all(['300 100px Newsreader', 'italic 400 60px Newsreader', '600 50px "Instrument Sans"', '400 30px "Instrument Sans"'].map((f) => document.fonts.load(f))).catch(() => []),
    new Promise((done) => setTimeout(done, 3000)),
  ]);

/* ---------- the renderer contract ---------- */
/** d: surface to beneath; r: per app, its purpose to its problem; k: which app. All positions on one timeline. */
export type Frame = {
  d: number; r: Weights; k: Weights; w: number; h: number; time: number; calm: boolean;
  /** Screens the page is carrying down itself: not to be drawn a second time (their reflections stay). */
  carried?: Partial<Record<Id, boolean>>;
};
export interface Renderer {
  /** Draw the world at this point of the timeline. */
  travel(frame: Frame): void;
  resize(w: number, h: number): void;
  /** Stop anything that runs by itself (films), until the next drawing. */
  pause?(): void;
  /** Fetch and decode what a later drawing will need. */
  warm?(): Promise<unknown>;
  dispose(): void;
}
