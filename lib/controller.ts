// One timeline for every move. Everything on screen is a function of (d, k, r, row), so a move can be
// reversed, retargeted or resized part-way and nothing can be left out of step.
import { IDS, ORDER, SCREENS, idOf, isDemo, only, row, type Id, type Place, type Weights } from './scene';

const DIVE = 2.2, SWAP = 1, SWIM = 1.1; // seconds end to end
const SHUT = .55; // seconds to close the structure of a project being left

export function createController(initial: Place) {
  const first = idOf(initial) ?? 'chotime';
  const s = {
    place: initial, dest: first as Id, d: initial === 'surface' ? 0 : 1, vd: 0, since: 0, vk: 0,
    k: only(first), r: { chotime: 0, wats: 0, sawalif: 0, rnsync: 0 } as Weights,
    // how far each structure is showing. It follows r, except for a project being left: its screens stay lifted (r)
    // while the structure closes, or the old introduction would come back on the way out
    open: { chotime: 0, wats: 0, sawalif: 0, rnsync: 0 } as Weights,
    slot: ORDER.indexOf(first), // the app centred in the phone row
  };
  const goalD = () => (s.place === 'surface' ? 0 : 1);
  const goalR = (id: Id) => (isDemo(s.place) && s.dest === id ? 1 : 0);
  const rowGoal = () => SCREENS[ORDER[s.slot]].tall;

  function finish() {
    s.d = goalD(); s.vd = 0; s.vk = 0; s.k = only(s.dest);
    for (const id of IDS) s.open[id] = s.r[id] = goalR(id);
    row.x = rowGoal();
  }
  finish();

  return {
    s,
    get moving() {
      // a surface address needs no check of r: reaching the surface clears it
      return s.d !== goalD() || s.k[s.dest] !== 1 || (s.place !== 'surface' && IDS.some((id) => s.r[id] !== goalR(id) || s.open[id] !== goalR(id))) || Math.abs(row.x - rowGoal()) > .001;
    },
    go(place: Place, instant: boolean) {
      if (place !== s.place) s.since = performance.now();
      const id = idOf(place);
      if (id) {
        if (id !== s.dest) s.vk = 0;
        s.dest = id;
        s.slot = ORDER.indexOf(id);
        if (s.d === 0) s.k = only(id); // at the surface the camera does not depend on it
      }
      s.place = place;
      if (instant) finish();
    },
    /** Scroll the phone row. */
    look(slot: number) { s.slot = Math.min(ORDER.length - 1, Math.max(0, slot)); },
    finish,
    tick(dt: number) {
      const g = goalD(), rg = rowGoal();
      row.x = Math.abs(row.x - rg) < .01 ? rg : row.x + (rg - row.x) * Math.min(1, dt * 7);
      // nothing swims while another project's structure is still there: close it first, or it sweeps across the words
      const closing = g === 1 && s.d > 0 && IDS.some((id) => id !== s.dest && s.open[id] > .4);
      if (s.k[s.dest] !== 1 && !closing) {
        // a straight slide towards the new app, from wherever the last one had got to
        s.vk = Math.min(1 / SWIM, s.vk + dt * 6);
        const left = 1 - s.k[s.dest], step = Math.min(left, dt * Math.min(s.vk, left * 4 + .08));
        const f = step / left;
        if (f > .999) s.k = only(s.dest);
        else for (const id of IDS) s.k[id] += ((id === s.dest ? 1 : 0) - s.k[id]) * f;
      }
      for (const id of IDS) {
        // a project being left slides away as it stands: its introduction does not come back first
        if (id !== s.dest && g === 1) {
          s.open[id] = Math.max(0, s.open[id] - dt / SHUT);
          // screens caught part-way up carry on out of sight rather than hang behind the header
          if (s.r[id] > .05) s.r[id] = Math.max(s.r[id], Math.min(.6, s.r[id] + dt * 1.6));
          s.r[id] = Math.min(s.r[id], s.k[id] * 5);
          continue;
        }
        // the problem view only exists underwater: arrive before entering it, and close it on the way out, so that
        // surfacing is the reverse of the way down and nothing can be left half-open
        const want = goalR(id) === 0 || (s.d > .92 && s.k[id] > .92) ? goalR(id) : s.r[id];
        const was = s.r[id];
        s.r[id] = s.d === 0 && g === 0 ? 0 : s.r[id] < want ? Math.min(want, s.r[id] + dt / SWAP) : Math.max(want, s.r[id] - dt / SWAP);
        // a structure only opens when its demonstration is asked for and reached; one already closing carries on closing
        if (goalR(id) === 1) { if (s.d > .92 && s.k[id] > .92) s.open[id] = Math.min(s.r[id], s.open[id] + dt / SWAP); }
        else s.open[id] = s.open[id] >= was - 1e-6 ? s.r[id] : Math.min(s.r[id], Math.max(0, s.open[id] - dt / SHUT));
      }
      if (s.d === g) { s.vd = 0; return; }
      const want = Math.sign(g - s.d) / DIVE;
      s.vd += (want - s.vd) * Math.min(1, dt * 7); // a reversal slows and turns, never snaps
      const next = Math.min(1, Math.max(0, s.d + s.vd * dt));
      s.d = (s.d - g) * (next - g) <= 0 && Math.sign(s.vd) === Math.sign(g - s.d) ? g : next;
      if (s.d === g) s.vd = 0;
    },
  };
}
