// State of the three illustrations under Wats Next?, Sawalif and RN Sync. Renderers only read it,
// so it survives a change of renderer, a change of place and a change of mode. Nothing here is real data.
import { CORAL, GOLD, type CellState, type OtherId } from './scene';

type Run = { path: number[]; start: number; cells: CellState[]; before: CellState[]; color: string; rest: boolean };
const HOP = 430;
const listeners = new Set<() => void>();
export const demos = { listeners, version: 0 };

/* Wats Next?: an invented meeting, scripted proposals; the apply step changes records by ID. */
const open = (title: string): CellState => ({ title, note: 'open', on: 3 });
const WATS = [open('Venue'), open('Sponsor'), open('Catering'), { title: '—', note: '', on: 0 } as CellState];
export type WatsAct = 'propose' | 'approve' | 'reject' | 'revise' | 'reset';
export const wats = { phase: 'start' as 'start' | 'proposed' | 'rejected' | 'applied', rev: 0 };
const applied = (rev: number): CellState[] => [
  { title: 'Venue', note: 'completed', on: 1 },
  rev ? { title: 'Sponsor', note: 'carried over', on: 3 } : { title: 'Sponsor', note: 'completed', on: 1 },
  { title: 'Catering', note: 'carried over', on: 3 },
  { title: 'Sign-up', note: 'new, open', on: 2 },
];
export function watsRecords() {
  const names = ['Book the venue', 'Send the sponsor email', 'Confirm catering headcount', 'Put the sign-up form together'];
  const { phase, rev } = wats;
  const state = phase === 'proposed' ? ['proposed: completed', rev ? 'proposed: carry over' : 'proposed: completed', 'not mentioned', 'proposed: new']
    : phase === 'applied' ? ['completed', rev ? 'carried over' : 'completed', 'carried over (not mentioned)', 'open (new)']
    : ['open', 'open', 'open', ''];
  return names.map((name, i) => ({ name, state: state[i] })).filter((x) => x.state);
}
export const watsSay = () => ({
  start: 'A new meeting has ended. Three actions are open.',
  proposed: wats.rev ? 'Revised: the sponsor email is now carried over. Nothing is saved yet.' : 'Venue and sponsor email marked completed. Nothing is saved yet.',
  rejected: 'Rejected, nothing written. The note goes back: “Sam is still writing the sponsor email.”',
  applied: 'Approved. Code applied the changes by ID.',
})[wats.phase];

/* Sawalif: made-up units, every call the same size. */
export const UNITS = 12, PER_CALL = 4;
export const sawalif = { used: 0, refused: false };
export const sawalifSay = () =>
  sawalif.refused ? 'Not enough left. The statement reserves nothing, so this call does not start.'
    : !sawalif.used ? `Today’s allowance: ${UNITS} made-up units. Each call reserves ${PER_CALL}.`
    : `${PER_CALL} units reserved before the call started. ${UNITS - sawalif.used} of ${UNITS} left.`;
const reserved = (): CellState[] => Array.from({ length: UNITS / PER_CALL }, (_, i) =>
  i < sawalif.used / PER_CALL ? { title: `${PER_CALL} units`, note: 'reserved', on: 2 } : { title: `${PER_CALL} units`, note: 'free', on: 0 });

/* RN Sync: one invented reading. */
export const rn = { sent: 0 };
export const rnSay = () => rn.sent ? `Simulated heart rate, ${71 + ((rn.sent * 5) % 9)} bpm: stored in PostgreSQL, ready for the app to read.` : 'No reading sent yet.';

const idle = (cells: CellState[]): Run => ({ path: [], start: 0, cells, before: cells, color: GOLD, rest: false });
const runs: Record<OtherId, Run> = { wats: idle(WATS), sawalif: idle(reserved()), rnsync: idle([]) };
function play(id: OtherId, path: number[], cells: CellState[], animate: boolean, color = GOLD, rest = false) {
  runs[id] = { path, start: animate ? performance.now() : -Infinity, before: runs[id].cells, cells, color, rest };
  demos.version++;
  listeners.forEach((f) => f());
}

/** Back to the start: a case study and the world share this state, and neither should open half-played. */
export function reset() {
  wats.phase = 'start'; wats.rev = 0; sawalif.used = 0; sawalif.refused = false; rn.sent = 0;
  Object.assign(runs, { wats: idle(WATS), sawalif: idle(reserved()), rnsync: idle([]) });
  demos.version++;
  listeners.forEach((f) => f());
}

export function act(name: string, animate: boolean) {
  if (name.startsWith('wats:')) {
    const a = name.slice(5) as WatsAct;
    if (a === 'propose') { wats.phase = 'proposed'; play('wats', [-1, 0, 1, 2, 3], WATS, animate, GOLD, true); }
    else if (a === 'reject') { wats.phase = 'rejected'; play('wats', [3, 2, 1], WATS, animate, CORAL, true); }
    else if (a === 'revise') { wats.phase = 'proposed'; wats.rev = 1; play('wats', [1, 2, 3], WATS, animate, GOLD, true); }
    else if (a === 'approve') { wats.phase = 'applied'; play('wats', [3, 4], applied(wats.rev), animate); }
    else { wats.phase = 'start'; wats.rev = 0; play('wats', [], WATS, animate); }
  } else if (name === 'sawalif:call') {
    sawalif.refused = sawalif.used + PER_CALL > UNITS;
    if (sawalif.refused) play('sawalif', [-1, 0, 1, 2], reserved(), animate, CORAL, true);
    else { sawalif.used += PER_CALL; play('sawalif', [-1, 0, 1, 2, 3], reserved(), animate, '#7fe6df'); }
  } else if (name === 'sawalif:reset') { sawalif.used = 0; sawalif.refused = false; play('sawalif', [], reserved(), animate); }
  else if (name === 'rnsync:send') { rn.sent++; play('rnsync', [-1, 0, 1, 2, 3], [], animate, '#ffd08a', true); }
}

/** Where the signal is, which slab it is on, and what is stored, at this moment. */
export function look(id: OtherId, now: number) {
  const run = runs[id], n = run.path.length;
  if (!n) return { at: null as number | null, hot: -1, cells: run.cells, color: run.color, done: true };
  const t = Math.min(n - 1, Math.max(0, (now - run.start) / HOP)), i = Math.min(n - 2, Math.floor(t)), f = t - i;
  const at = n < 2 ? run.path[0] : run.path[i] + (run.path[i + 1] - run.path[i]) * (f * f * (3 - 2 * f));
  const done = t >= n - 1;
  return { at: done && !run.rest ? null : at, hot: Math.abs(at - Math.round(at)) < .3 ? Math.round(at) : -1, cells: done ? run.cells : run.before, color: run.color, done };
}
export const running = (now: number) => Object.values(runs).some((r) => r.path.length && now < r.start + r.path.length * HOP);
