'use client';
import { useEffect, useRef, useState } from 'react';
import { recordRace } from '../lib/race.js';
import * as D from '../lib/demos';
import type { Statement } from '../lib/scene';

const ARRIVALS = ['at the same moment', 'just after the workout save begins', 'after set 1', 'after set 2', 'after set 3'];
const ROWS = ['set 1', 'set 2', 'set 3', 'meal'];

/** ChoTime's save race: the same JavaScript copy the world plays, listed statement by statement. */
export function Race() {
  const [fixed, setFixed] = useState(false);
  const [arrive, setArrive] = useState(2);
  const [frames, setFrames] = useState<Statement[]>([]);
  const [at, setAt] = useState(-1);
  const timer = useRef(0);
  useEffect(() => {
    let live = true;
    clearInterval(timer.current);
    setAt(-1);
    void recordRace({ arriveAfter: arrive, queued: fixed }).then((all: unknown) => live && setFrames((all as Statement[]).filter((f) => f.sql !== 'TAP')));
    return () => { live = false; clearInterval(timer.current); };
  }, [fixed, arrive]);
  const play = () => {
    clearInterval(timer.current);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setAt(frames.length - 1);
    setAt(0);
    let i = 0;
    timer.current = window.setInterval(() => { if (++i >= frames.length - 1) clearInterval(timer.current); setAt(i); }, 520);
  };
  const done = frames.length > 0 && at === frames.length - 1;
  const now = frames[at];
  const stored = (row: string) => now?.saved.includes(row) ? 'saved' : now?.pending.includes(row) ? 'not committed yet' : done ? 'lost' : at < 0 ? 'press Play' : 'not written';
  const sets = frames.at(-1)?.saved.filter((r) => r !== 'meal').length ?? 0, meal = frames.at(-1)?.saved.includes('meal');
  const verdict = sets === 3 && meal ? 'Both saves arrive whole.'
    : `${sets === 3 ? 'The workout is saved' : sets ? 'Only part of the workout is saved' : 'The workout is lost'}; the meal is ${meal ? 'saved' : 'lost'}.`;
  return (
    <div className="demo-box">
      <div className="controls">
        <div className="seg" role="group" aria-label="Version">
          <button type="button" aria-pressed={!fixed} onClick={() => setFixed(false)}>Before the fix</button>
          <button type="button" aria-pressed={fixed} onClick={() => setFixed(true)}>After the fix</button>
        </div>
        <label className="when">Meal saved
          <select value={arrive} onChange={(e) => setArrive(+e.target.value)}>{ARRIVALS.map((a, i) => <option key={a} value={i}>{a}</option>)}</select>
        </label>
        <button type="button" className="main" onClick={play}>Play it</button>
      </div>
      <ol className="statements" aria-label="Statements in the order the database ran them">
        {frames.map((f, i) => (
          <li key={i} className={`${f.who}${i > at ? ' ahead' : ''}${f.error && i <= at ? ' err' : ''}`}>
            <span>{f.who === 'meal' ? 'Meal save' : 'Workout save'}</span>
            <b>{f.sql === 'INSERT' ? f.row : f.sql}{f.error && i <= at ? ' fails' : ''}</b>
          </li>
        ))}
      </ol>
      <ul className="ledger" aria-label="What the database holds">
        {ROWS.map((r) => <li key={r}><span>{r[0].toUpperCase() + r.slice(1)}</span><span>{stored(r)}</span></li>)}
      </ul>
      <p className={`verdict-line${done ? (sets === 3 && meal ? ' good' : ' bad') : ''}`} aria-live="polite">{done ? verdict : ''}</p>
    </div>
  );
}

const SAID = [
  ['Priya', 'The venue is booked. I got the confirmation this morning.'],
  ['Sam', 'The sponsor email is still half written. I will finish it.'],
  ['Alex', 'I can put the sign-up form together before Friday.'],
  ['Priya', 'The AV supplier has not replied. That could hold us up.'],
];

/** The other three illustrations, on the same state the world uses. */
export function Illustration({ id }: { id: 'wats' | 'sawalif' | 'rnsync' }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    D.demos.listeners.add(f);
    D.reset();
    return () => { D.demos.listeners.delete(f); D.reset(); };
  }, []);
  const b = (act: string, label: string, main = true) => <button key={act} type="button" className={main ? 'main' : ''} onClick={() => D.act(act, false)}>{label}</button>;
  if (id === 'wats') {
    const { phase, rev } = D.wats;
    return (
      <div className="demo-box">
        <ul className="said" aria-label="What was said in the invented meeting">{SAID.map(([who, line]) => <li key={line}><b>{who}</b>{line}</li>)}</ul>
        <ul className="ledger" aria-label="Action items">{D.watsRecords().map((x) => <li key={x.name}><span>{x.name}</span><span>{x.state}</span></li>)}</ul>
        <p className="say" aria-live="polite">{D.watsSay()}</p>
        <div className="controls">
          {phase === 'start' && b('wats:propose', 'Propose changes')}
          {phase === 'proposed' && [b('wats:approve', 'Approve'), ...(rev ? [] : [b('wats:reject', 'Reject with feedback', false)])]}
          {phase === 'rejected' && b('wats:revise', 'Get a revised proposal')}
          {phase === 'applied' && b('wats:reset', 'Start again')}
        </div>
      </div>
    );
  }
  return (
    <div className="demo-box">
      {id === 'sawalif' && <ul className="allowance" aria-label="Allowance">{D.look('sawalif', Infinity).cells.map((c, i) => <li key={i} className={c.on ? 'on' : ''}>{c.title} {c.note}</li>)}</ul>}
      <p className="say" aria-live="polite">{id === 'sawalif' ? D.sawalifSay() : D.rnSay()}</p>
      <div className="controls">
        {id === 'sawalif' ? [b('sawalif:call', 'Start a call'), b('sawalif:reset', 'New day', false)] : b('rnsync:send', 'Send a reading')}
      </div>
    </div>
  );
}
