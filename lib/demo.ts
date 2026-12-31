// The save-race demonstration's state. Renderers only read it, so it survives a change of renderer.
import { recordRace } from './race.js';
import { ROWS, STEP, Y0, type SlotState, type Statement, type V3 } from './scene';

export const demo = {
  fixed: false,
  arrive: 2,
  frames: [] as Statement[],
  version: 0, // changes whenever the statements do
  start: -Infinity as number,
  played: false,
  listeners: new Set<() => void>(),
};
let ticket = 0;
const emit = () => demo.listeners.forEach((f) => f());

export async function run(animate: boolean, quiet = false) {
  const mine = ++ticket;
  const all = await recordRace({ arriveAfter: demo.arrive, queued: demo.fixed });
  if (mine !== ticket) return;
  demo.frames = (all as Statement[]).filter((f) => f.sql !== 'TAP');
  demo.version++;
  // until it has been played the glass stays empty
  demo.start = animate ? performance.now() : quiet ? Infinity : -Infinity;
  if (!quiet) demo.played = true;
  emit();
}
export function set(patch: { fixed?: boolean; arrive?: number }, animate: boolean) {
  Object.assign(demo, patch);
  emit();
  return run(animate);
}

/** Where every block and record stands at this moment. */
export function view(now: number) {
  const t = demo.start === Infinity ? -1 : (now - demo.start) / 480, n = demo.frames.length;
  let landed = -1;
  const blocks = demo.frames.map((f, i) => {
    const k = Math.min(1, Math.max(0, t - i)), e = 1 - Math.pow(1 - k, 3);
    if (k >= 1) landed = i;
    const from: V3 = [f.who === 'meal' ? 2.2 : -2.2, -3, .1], to: V3 = [0, Y0 + i * STEP, 0];
    const p: V3 = [from[0] * (1 - Math.min(1, e * 1.8)), from[1] + (to[1] - from[1]) * e, from[2] * (1 - e)];
    return { f, p, visible: k > 0 };
  });
  const done = n > 0 && landed === n - 1;
  const at = demo.frames[landed];
  const slots: SlotState[] = ROWS.map((name) => {
    const on = at?.saved.includes(name) ? 1 : at?.pending.includes(name) ? 2 : 0;
    return { on, lost: !on && done };
  });
  return { blocks, slots, done, key: `${demo.version}:${landed}` };
}
export function verdict() {
  const last = demo.frames.at(-1);
  if (!last) return { text: '', good: false };
  const sets = last.saved.filter((r) => r !== 'meal').length, meal = last.saved.includes('meal');
  const work = sets === 3 ? 'The workout is saved' : sets ? 'Only part of the workout is saved' : 'The workout is lost';
  const whole = sets === 3 && meal;
  return { text: whole ? 'Both saves arrive whole.' : `${work}; the meal is ${meal ? 'saved' : 'lost'}.`, good: whole };
}
