// ChoTime's save race, run on a JavaScript copy. Nothing here touches the app.

// Copy of ChoTime src/db/serialize.ts (types removed).
export function serializeTransactions(db) {
  let tail = Promise.resolve();
  const run = db.withTransactionAsync.bind(db);
  db.withTransactionAsync = (task) => {
    const next = tail.then(() => run(task));
    tail = next.catch(() => undefined);
    return next;
  };
  return db;
}

// Model of one SQLite connection. Statements run one at a time, in the order they were issued.
function makeConnection() {
  return {
    queue: [], tx: null, saved: [], rolledBack: [],
    execAsync(sql, who, row) {
      return new Promise((resolve, reject) => this.queue.push({ sql, who, row, resolve, reject }));
    },
    // Same control flow as expo-sqlite's withTransactionAsync. `task.who` only labels the log.
    async withTransactionAsync(task) {
      try {
        await this.execAsync('BEGIN', task.who);
        await task();
        await this.execAsync('COMMIT', task.who);
      } catch (e) {
        try { await this.execAsync('ROLLBACK', task.who); } catch { /* keep the first error */ }
        throw e;
      }
    },
    run({ sql, row }) {
      if (sql === 'BEGIN') {
        if (this.tx) throw new Error('cannot start a transaction within a transaction');
        this.tx = [];
      } else if (sql === 'COMMIT') {
        if (!this.tx) throw new Error('cannot commit - no transaction is active');
        this.saved.push(...this.tx); this.tx = null;
      } else if (sql === 'ROLLBACK') {
        if (!this.tx) throw new Error('cannot rollback - no transaction is active');
        this.rolledBack.push(...this.tx); this.tx = null;
      } else {
        (this.tx || this.saved).push(row); // no open transaction means autocommit
      }
    },
  };
}

// Let every pending promise continuation run, without timers.
const settle = async () => { for (let i = 0; i < 40; i++) await null; };

const ROWS = ['set 1', 'set 2', 'set 3', 'meal'];

/** Run both saves. The meal save starts once `arriveAfter` statements have executed. */
export async function recordRace({ arriveAfter, queued }) {
  const db = makeConnection();
  if (queued) serializeTransactions(db);
  const frames = [];
  const snap = (extra) => frames.push({ ...extra, saved: [...db.saved], pending: db.tx ? [...db.tx] : [], rolledBack: [...db.rolledBack] });
  const save = (who, rows) => {
    const task = async () => { for (const row of rows) await db.execAsync('INSERT', who, row); };
    task.who = who;
    return db.withTransactionAsync(task).catch(() => {});
  };
  const all = [save('workout', ROWS.slice(0, 3))];
  let executed = 0, mealStarted = false;
  await settle();
  for (;;) {
    if (!mealStarted && (executed >= arriveAfter || !db.queue.length)) {
      mealStarted = true;
      snap({ who: 'meal', sql: 'TAP' });
      all.push(save('meal', ['meal']));
      await settle();
    }
    const s = db.queue.shift();
    if (!s) break;
    let error = null;
    const wasInTx = !!db.tx;
    try { db.run(s); } catch (e) { error = e; }
    executed++;
    snap({ who: s.who, sql: s.sql, row: s.row, error: error && error.message, auto: s.sql === 'INSERT' && !wasInTx });
    error ? s.reject(error) : s.resolve();
    await settle();
  }
  await Promise.all(all);
  return frames;
}

const ARRIVALS = ['at the same moment', 'just after the workout save begins', 'after set 1', 'after set 2', 'after set 3'];
const STATE = { saved: 'saved', pending: 'not committed yet', rolled: 'rolled back', none: 'not written', wait: 'not yet' };
const slot = (f, row, last) => f.saved.includes(row) ? 'saved' : f.pending.includes(row) ? 'pending' : f.rolledBack.includes(row) ? 'rolled' : last ? 'none' : 'wait';

function sentence(f) {
  const who = f.who === 'meal' ? 'Meal save' : 'Workout save';
  if (f.sql === 'TAP') return 'The meal is saved while the workout save is still running.';
  if (f.error) return `${who}: ${f.sql} fails, “${f.error}”.`;
  if (f.sql === 'ROLLBACK') return `${who} rolls back, which ends the one open transaction, whoever started it.`;
  if (f.auto) return `${who}: ${f.row} is written with no transaction open, so it is saved on its own.`;
  if (f.sql === 'BEGIN') return `${who} opens a transaction.`;
  if (f.sql === 'COMMIT') return `${who} commits.`;
  return `${who} writes ${f.row} inside the open transaction.`;
}

function verdict(saved) {
  const sets = ROWS.slice(0, 3).filter((r) => saved.includes(r));
  const meal = saved.includes('meal');
  if (sets.length === 3 && meal) return 'Both saves arrive whole.';
  const workout = sets.length === 3 ? 'The workout is saved' : sets.length ? `Only part of the workout is saved (${sets.join(', ')})` : 'The workout is lost';
  return `${workout}; the meal is ${meal ? 'saved' : 'lost'}.`;
}

// One card per statement, in the order the database ran them.
function card(f) {
  const cls = [f.who === 'meal' ? 'meal' : 'workout', f.sql === 'TAP' && 'tap', f.error && 'err', f.auto && 'auto'].filter(Boolean).join(' ');
  const label = f.sql === 'TAP' ? 'Meal saved' : f.sql === 'INSERT' ? f.row : f.sql;
  const note = f.error ? '<i>fails</i>' : f.auto ? '<i>on its own</i>' : '';
  return `<li class="${cls}"><span class="card">${label}${note}<span class="sr">, ${f.who} save</span></span></li>`;
}

const root = globalThis.document?.getElementById('race');
if (root) {
  const $ = (s) => root.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let frames = [], timer = 0, ticket = 0;

  const show = (i) => {
    const f = frames[i];
    const last = i === frames.length - 1;
    $('.db').innerHTML = ROWS.map((r) => {
      const s = slot(f, r, last);
      return `<li data-s="${s}"><strong>${r[0].toUpperCase()}${r.slice(1)}</strong><span>${STATE[s]}</span></li>`;
    }).join('');
    [...$('.steps').children].forEach((li, k) => {
      li.classList.toggle('future', k > i);
      li.classList.toggle('now', !last && k === i);
    });
  };
  const stop = () => { clearTimeout(timer); timer = 0; };

  // Before Play: nothing about the outcome is on screen.
  const idle = () => {
    stop();
    $('.db').innerHTML = ROWS.map((r) => `<li data-s="wait"><strong>${r[0].toUpperCase()}${r.slice(1)}</strong><span>${STATE.wait}</span></li>`).join('');
    [...$('.steps').children].forEach((li) => { li.classList.add('future'); li.classList.remove('now'); });
    $('.step').textContent = '';
    const v = $('.verdict');
    v.textContent = 'Pick a timing, then press Play.';
    v.className = 'verdict';
  };

  const finish = () => {
    stop();
    show(frames.length - 1);
    const failed = frames.find((f) => f.error);
    $('.step').textContent = failed ? `First failure. ${sentence(failed)}` : 'Every statement succeeds.';
    const saved = frames[frames.length - 1].saved;
    const v = $('.verdict');
    v.textContent = verdict(saved);
    v.className = `verdict ${saved.length === ROWS.length ? 'good' : 'bad'}`;
  };

  async function load() {
    const mine = ++ticket;
    stop();
    const queued = root.querySelector('[name=fix]:checked').value === 'after';
    const range = $('input[type=range]');
    const at = Number(range.value);
    $('output').textContent = ARRIVALS[at];
    range.setAttribute('aria-valuetext', ARRIVALS[at]);
    const next = await recordRace({ arriveAfter: at, queued });
    if (mine !== ticket) return;
    frames = next;
    $('.steps').innerHTML = frames.map(card).join('');
    idle();
  }

  function play() {
    stop();
    if (calm.matches) return finish(); // with motion off, Play goes straight to the result
    $('.verdict').textContent = '';
    let i = 0;
    const tick = () => {
      if (i >= frames.length) return finish();
      show(i);
      $('.step').textContent = sentence(frames[i]);
      i++;
      timer = setTimeout(tick, 600);
    };
    tick();
    if (matchMedia('(max-width: 640px)').matches) $('.lanes').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  root.addEventListener('input', load);
  $('.play').addEventListener('click', play);
  $('.live').hidden = false;
  load();
}
