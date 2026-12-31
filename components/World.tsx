'use client';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import SiteNav from './SiteNav';
import { createController } from '../lib/controller';
import { createLight } from '../lib/light';
import type { Live } from '../lib/enhanced';
import * as demoState from '../lib/demo';
import * as D from '../lib/demos';
import * as S from '../lib/scene';
import { inWorld } from '../lib/stage';
import { data, identity, opening, projects, roles, slugs } from '../lib/content';

const title = (p: S.Place) => {
  const id = S.idOf(p);
  return id ? `${S.isDemo(p) ? 'Under the screen · ' : ''}${data.pages[slugs[id]].title}` : data.pages.home.title;
};

/** The words and controls of one illustration. Its state lives in lib/demos so both renderers can show it. */
function Illustration({ id }: { id: S.OtherId }) {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    D.demos.listeners.add(f);
    return () => void D.demos.listeners.delete(f);
  }, []);
  const b = (act: string, label: string, main = true) => <button key={act} type="button" data-act={act} className={main ? 'main' : ''}>{label}</button>;
  if (id === 'wats') {
    const { phase, rev } = D.wats;
    return (
      <>
        <ul className="ledger" aria-label="Action items">{D.watsRecords().map((x) => <li key={x.name}><span>{x.name}</span><span>{x.state}</span></li>)}</ul>
        <p className="say" aria-live="polite">{D.watsSay()}</p>
        <div className="controls">
          {phase === 'start' && b('wats:propose', 'Propose changes')}
          {phase === 'proposed' && [b('wats:approve', 'Approve'), ...(rev ? [] : [b('wats:reject', 'Reject with feedback', false)])]}
          {phase === 'rejected' && b('wats:revise', 'Get a revised proposal')}
          {phase === 'applied' && b('wats:reset', 'Start again')}
        </div>
      </>
    );
  }
  return (
    <>
      <p className="say" aria-live="polite">{id === 'sawalif' ? D.sawalifSay() : D.rnSay()}</p>
      <div className="controls">
        {id === 'sawalif' ? [b('sawalif:call', 'Start a call'), b('sawalif:reset', 'New day', false)] : b('rnsync:send', 'Send a reading')}
      </div>
    </>
  );
}

/** The CSS transform that lays a w x h box onto four corners (clockwise from top left), relative to the box. */
function warp(w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: number[][]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, sx = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, k = (dx1 * sy - sx * dy1) / den;
  const n = (v: number) => +v.toFixed(9);
  return `matrix3d(${n((x1 - x0 + g * x1) / w)},${n((y1 - y0 + g * y1) / w)},0,${n(g / w)},${n((x3 - x0 + k * x3) / h)},${n((y3 - y0 + k * y3) / h)},0,${n(k / h)},0,0,1,0,${n(x0)},${n(y0)},0,1)`;
}

/** `on` is false while an inner page is being read: the world stays built, out of sight, and draws nothing. */
export default function World({ on }: { on: boolean }) {
  const app = useRef<HTMLDivElement>(null);
  const shown = useRef<(on: boolean) => void>(null);
  // only for the still picture shown before the script has run: underwater addresses must not flash the opening
  const path = usePathname(), under = S.placeFor(path) !== 'surface';

  useLayoutEffect(() => {
    const root = app.current!;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const host = $('#stage');
    const canvas = $<HTMLCanvasElement>('#world');
    const hero = $('#p-surface');
    const panel = (p: S.Place) => (p === 'surface' ? hero : $(`[data-panel="${p}"]`));
    const each = <T,>(f: (id: S.Id) => T) => Object.fromEntries(S.IDS.map((id) => [id, f(id)])) as Record<S.Id, T>;
    const parts = each((id) => ({ tag: $(`[data-tag=${id}]`), hit: $(`[data-hit=${id}]`), about: panel(id), demo: panel(`${id}/demo`), shots: $(`[data-shots=${id}]`) }));
    const mark = $('header .mark'), dots = $('.dots');
    const places = $('.places'), veil = $('#veil'), vignette = $('.vignette'), verdictEl = $('#verdict');
    const ctl = createController(S.placeFor(location.pathname));
    // a device that will get the live 3D only needs the stills beneath it
    const capable = allowed();
    let renderer: S.Renderer = createLight(host, innerWidth, innerHeight, !capable);
    let live: Live | null = null;
    let active = false;
    let raf = 0, last = 0, arrived: S.Place | null = ctl.s.place, dead = false, liveSince = 0, level = 0, bad = 0;
    const gaps: number[] = [];
    let focusNext = false, frames = 0;

    const stills = each((id) => {
      const [first, second] = parts[id].shots.querySelectorAll<HTMLElement>('figure');
      return { first, second, img: first.querySelector('img')!, caption: parts[id].shots.querySelector<HTMLElement>('.caption') };
    });
    const loaded = (id: S.Id) => stills[id].img.complete && stills[id].img.naturalWidth > 0;
    // how much of an app's screens is here: moving between projects, one slides out as the next slides in
    const near = (id: S.Id) => S.span(ctl.s.k[id], .2, .8);
    // how far the screens are lifted away for the demonstration. Only deep down: whatever else is going on, a screen
    // cannot be left up there while the visitor is near the surface
    const lifted = (id: S.Id) => ctl.s.r[id] * S.span(ctl.s.d, .5, .8);
    /** The surface screens the page has taken over: from the first moments of a dive, its own capture is that screen. */
    const carried = () => each((id) => ctl.s.d >= .06 && near(id) > .5 && lifted(id) < .5 && loaded(id));
    // apps whose introduction must not flash back on the way up from their demonstration
    const quiet = new Set<S.Id>();

    /**
     * The chosen screen comes down with the visitor. Its first capture starts exactly where the screen stands at the
     * surface and eases into its place underwater, as one object, in perspective.
     */
    function carry(id: S.Id, p: number, cam: S.Cam, P: ReturnType<typeof S.projector>) {
      const { first } = stills[id], { shots } = parts[id];
      if (p >= 1) { first.style.transform = ''; return; }
      const s = S.SCREENS[id], x = shots.offsetLeft + first.offsetLeft, y = shots.offsetTop + first.offsetTop - (S.isTall(cam.w) ? parts[id].about.scrollTop : 0), w = first.offsetWidth, h = first.offsetHeight;
      if (!w || !h) return;
      const quad = [[-1, 1, 0, 0], [1, 1, w, 0], [1, -1, w, h], [-1, -1, 0, h]].map(([sx, sy, ex, ey]) => {
        const at = P(S.onScreen(id, cam.w, (sx * (s.w + .14)) / 2, (sy * (s.h + .14)) / 2));
        return [(at.x - x) * (1 - p) + ex * p, (at.y - y) * (1 - p) + ey * p];
      });
      first.style.transform = warp(w, h, quad);
    }

    /* page elements: every one of them is a function of the timeline */
    const fade = (el: HTMLElement, o: number, x: number, y: number, usable: boolean) => {
      el.style.opacity = o.toFixed(3);
      el.style.visibility = o > .002 ? '' : 'hidden';
      el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      el.inert = !usable;
    };
    function page() {
      const { d, r, k, open, place } = ctl.s;
      const top = 1 - S.span(d, 0, .2), inDeep = S.span(d, .7, .98), W = innerWidth, H = innerHeight, tall = S.isTall(W), stacked = tall || S.isMid(W);
      fade(hero, top, 0, -40 * (1 - top), place === 'surface');
      // the corner name waits until the large one has left
      mark.style.setProperty('--in', (1 - top).toFixed(3));
      mark.toggleAttribute('data-gone', top > .998);
      const cam = S.camera(d, W, H, k), P = S.projector(cam);
      // words arrive once the screen is nearly in place: name and heading first, then the rest
      const named = S.span(d, .6, .85), detail = S.span(d, .75, 1);
      const travelled = S.ease(S.span(d, .3, .8)), beside = S.ease(S.span(d, .75, 1));
      // where the screen is taken from: it stops following the sinking camera before it could leave the frame
      const from = S.camera(Math.min(d, .3), W, H, k), Pfrom = S.projector(from);
      const centre = S.IDS.reduce((x, i) => x + S.under(i, W)[0] * k[i], 0);
      let dry = 0;
      for (const id of S.IDS) {
        const el = parts[id], a = r[id];
        // words change one at a time; screens overlap, so there is always something in the water
        const words = S.span(k[id], .5, .9), under = S.span(Math.min(a, open[id]), .65, 1);
        dry += k[id] * open[id];
        if (place !== 'surface' || d === 0) quiet.delete(id); else if (a > .22) quiet.add(id);
        fade(el.about, quiet.has(id) ? 0 : named * words * (1 - S.span(a, 0, .22)), 0, 36 * (1 - named * words), place === id);
        el.about.style.setProperty('--rest', detail.toFixed(3));
        fade(el.demo, inDeep * words * under, 0, 36 * (1 - inDeep * words) + 16 * (1 - under), place === `${id}/demo`);
        // on a phone the captures sit in a gap inside the scrolling words and move with them
        const scrolled = tall ? el.about.scrollTop : 0;
        if (tall) {
          if (place === id) {
            const room = el.about.querySelector<HTMLElement>('.room')!;
            room.style.height = `${el.shots.offsetHeight}px`;
            el.shots.style.top = `${room.offsetTop}px`;
          }
        } else {
          // held upright, the captures take whatever height the words leave
          el.shots.style.top = stacked && place === id ? `${Math.max(el.about.offsetTop + el.about.offsetHeight + 8, H * .42)}px` : stacked ? el.shots.style.top : '';
        }
        // screens of the app being swum towards come in from its side; going under a screen lifts it out of the top
        const side = Math.sign(S.under(id, W)[0] - centre), up = lifted(id), lift = S.ease(S.span(up, 0, .7));
        // side by side with the words, screens go only a little way left, so they never cross them
        const reach = side < 0 && !stacked ? .18 : .45;
        const here = loaded(id) ? near(id) * S.span(d, 0, .06) : near(id) * S.span(d, .8, 1);
        const shown = here * (1 - S.span(up, .2, .55)); // gone before they reach the header
        fade(el.shots, shown, side * W * reach * (1 - k[id]) * travelled, -H * lift - scrolled, place === id);
        if (shown <= .002) continue;
        carry(id, travelled, from, Pfrom);
        const { first, second, caption } = stills[id];
        if (second) {
          second.style.opacity = beside.toFixed(3);
          second.style.translate = beside < 1 ? `${((first.offsetLeft - second.offsetLeft) * (1 - beside)).toFixed(1)}px ${((first.offsetTop - second.offsetTop) * (1 - beside)).toFixed(1)}px` : '';
        }
        if (caption) caption.style.opacity = beside.toFixed(3);
      }
      fade(places, inDeep, 0, 0, place !== 'surface');
      fade(dots, top, 0, 0, place === 'surface');
      dots.querySelectorAll('button').forEach((b, i) => b.toggleAttribute('aria-current', i === ctl.s.slot));
      veil.style.opacity = (S.span(d, .6, .95) * (1 - dry)).toFixed(3);
      vignette.style.opacity = String(1 - .7 * S.span(d, .3, .8));
      for (const id of S.IDS) {
        const s = S.SCREENS[id], p = P(S.onScreen(id, W, 0, s.h / 2 + .28)), { tag, hit } = parts[id];
        const off = !p.k || p.x < 30 || p.x > W - 30, up = place === 'surface' && d < .05;
        // off-screen names stay focusable in the phone row, so a keyboard can bring each app into view
        fade(tag, off ? 0 : 1 - S.span(d, 0, .16), 0, 0, place === 'surface' && (!off || tall));
        if (tall && off && up) tag.style.visibility = '';
        // upright tablets: the row of apps stands under the words, and a name must not cover them
        const floor = stacked ? hero.querySelector<HTMLElement>('.roles')!.getBoundingClientRect().bottom + 8 + tag.offsetHeight : 0;
        tag.style.left = Math.max(40, Math.min(W - 40, p.x)) + 'px'; tag.style.top = Math.max(p.y, floor) + 'px';
        // the screen itself is a way in
        const m = up ? S.screenMatrix(cam, id, s.w, s.h, 100, 100 * (s.h / s.w)) : null;
        hit.style.display = m ? '' : 'none';
        if (m) hit.style.transform = m;
      }
    }

    const raceRunning = () => demoState.demo.start !== Infinity && performance.now() < demoState.demo.start + (demoState.demo.frames.length + 1) * 480;
    function draw(now: number) {
      renderer.travel({ d: ctl.s.d, r: ctl.s.open, k: ctl.s.k, w: innerWidth, h: innerHeight, time: now / 1000, calm: calm.matches, carried: carried() });
    }
    function frame(now: number) {
      raf = 0;
      const gap = last ? now - last : 16;
      last = now;
      ctl.tick(Math.min(.05, gap / 1000));
      draw(now);
      page();
      verdictNow();
      root.dataset.d = ctl.s.d.toFixed(3); root.dataset.k = ctl.s.k[ctl.s.dest].toFixed(3); root.dataset.frames = String(++frames);
      if (!ctl.moving && arrived !== ctl.s.place) {
        arrived = ctl.s.place;
        if (focusNext) panel(arrived).querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
        if (arrived === 'chotime/demo' && !demoState.demo.played) void demoState.run(!calm.matches);
      }
      // steadily slow frames: a few fewer pixels at a time, and only then the lightweight mode. Each look takes the middle
      // of 90 frames and two bad looks in a row, so loading stutters and a 30 fps battery saver change nothing
      if (live && renderer === live && gap < 1000 && now - liveSince > 4000 && gaps.push(gap) >= 90) {
        const middle = gaps.sort((a, b) => a - b)[45];
        gaps.length = 0;
        bad = middle > (level < 2 ? 40 : 66) ? bad + 1 : 0;
        if (bad >= 2) {
          bad = 0;
          if (level < 2) live.quality(++level);
          else downgrade('the frame rate stayed too low');
        }
      }
      if (ctl.moving || !calm.matches || raceRunning() || D.running(now)) schedule();
    }
    function schedule() { if (!raf && !dead && active && !document.hidden) raf = requestAnimationFrame(frame); }
    const wake = () => { last = 0; schedule(); };

    function verdictNow() {
      const done = demoState.view(calm.matches ? Infinity : performance.now()).done;
      const v = demoState.verdict(), text = done ? v.text : '';
      if (verdictEl.textContent !== text) { verdictEl.textContent = text; verdictEl.className = text ? (v.good ? 'good' : 'bad') : ''; }
    }
    function controls() {
      root.querySelectorAll<HTMLButtonElement>('[data-fix]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.fix === '1') === demoState.demo.fixed)));
      $<HTMLSelectElement>('#when').value = String(demoState.demo.arrive);
      wake();
    }
    demoState.demo.listeners.add(controls);
    D.demos.listeners.add(wake);

    // the underwater captures wait until the opening has its pictures, or until someone dives
    const loadShots = () => root.querySelectorAll<HTMLImageElement>('.shots img[data-src]').forEach((i) => {
      i.srcset = i.dataset.srcset!; i.src = i.dataset.src!; i.removeAttribute('data-src');
      void i.decode().catch(() => {}); // ahead of the first dive, not during it
    });

    /* navigation: the address is the only input to where we are */
    function apply(initial: boolean) {
      const place = S.placeFor(location.pathname);
      const changed = place !== ctl.s.place;
      ctl.go(place, initial || calm.matches);
      if (place !== 'surface') loadShots();
      document.body.dataset.view = place;
      if (changed && place !== 'surface') panel(place).scrollTop = 0;
      document.title = title(place);
      root.querySelectorAll('header nav a').forEach((a) => {
        const on = a.getAttribute('href') === (place === 'surface' ? '/' : '/projects');
        if (on) a.setAttribute('aria-current', place === 'surface' ? 'page' : 'true'); else a.removeAttribute('aria-current');
      });
      root.querySelectorAll('.places a').forEach((a) => a.toggleAttribute('aria-current', S.idOf(place) === S.idOf(S.placeFor(a.getAttribute('href')!))));
      if (!initial && changed) {
        focusNext = true;
        arrived = null;
        if (calm.matches) root.animate([{ opacity: .15 }, { opacity: 1 }], 200);
      }
      wake();
    }
    function navigate(path: string) {
      if (path !== location.pathname) history.pushState(null, '', path + location.search);
      apply(false);
    }
    /** One drawing while nothing is shown, so shaders, textures and pictures are ready before they are looked at. */
    function still() {
      if (dead || active) return;
      renderer.travel({ d: ctl.s.d, r: ctl.s.open, k: ctl.s.k, w: innerWidth, h: innerHeight, time: 3, calm: true, carried: carried() });
      page();
      renderer.pause?.();
    }
    shown.current = (next: boolean) => {
      if (next === active) return;
      active = next;
      if (!active) {
        cancelAnimationFrame(raf); raf = 0; touch = null;
        renderer.pause?.();
        delete document.body.dataset.view;
        return;
      }
      // arrived from a page: already there, drawn before the browser paints
      apply(true);
      focusNext = false; arrived = null; last = 0; gaps.length = 0; liveSince = performance.now();
      draw(liveSince); page();
    };
    let dragged = 0;
    const onClick = (e: MouseEvent) => {
      if (!active) return;
      const target = e.target as Element;
      const a = target.closest<HTMLAnchorElement>('a[data-place]');
      if (a && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        if (performance.now() - dragged > 350) navigate(a.getAttribute('href')!);
        return;
      }
      const dot = target.closest<HTMLElement>('[data-slot]');
      if (dot) { ctl.look(+dot.dataset.slot!); wake(); return; }
      const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act) {
        const box = target.closest('section')!;
        D.act(act, !calm.matches);
        // the button just used may be gone: keep the keyboard in the same place
        requestAnimationFrame(() => { if (!box.contains(document.activeElement)) box.querySelector<HTMLElement>('[data-act]')?.focus({ preventScroll: true }); });
      }
    };
    const inRow = () => S.isTall(innerWidth) && ctl.s.place === 'surface';
    const look = (step: number) => { ctl.look(ctl.s.slot + step); wake(); };
    const onKey = (e: KeyboardEvent) => {
      if (!active) return;
      if (inRow() && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { look(e.key === 'ArrowLeft' ? -1 : 1); return; }
      if (e.key !== 'Escape') return;
      // part-way down, this turns round and comes back up the way it went
      if (ctl.s.place !== 'surface') navigate('/');
    };
    const onFocus = (e: FocusEvent) => {
      if (!active) return;
      const id = (e.target as HTMLElement).dataset?.tag as S.Id | undefined;
      if (id && inRow()) { ctl.look(S.ORDER.indexOf(id)); wake(); }
    };
    let wheelAt = 0, touch: { x: number; y: number } | null = null;
    const swipe = (dir: number) => {
      if (performance.now() - wheelAt < 900) return;
      wheelAt = performance.now();
      // down dives under the app in front (the phone row's centred one); up returns
      if (dir > 0 && ctl.s.place === 'surface') navigate(S.PATHS[S.isTall(innerWidth) ? S.ORDER[ctl.s.slot] : 'chotime']);
      else if (dir < 0 && ctl.s.place !== 'surface') navigate('/');
    };
    const onWheel = (e: WheelEvent) => {
      if (!active) return;
      if (inRow() && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { if (Math.abs(e.deltaX) > 12 && performance.now() - wheelAt > 450) { wheelAt = performance.now(); look(Math.sign(e.deltaX)); } return; }
      // a narrow window: the wheel reads the introduction, it does not surface
      const page = (e.target as Element).closest?.('.panel.about');
      if (page && page.scrollHeight > page.clientHeight) return;
      if (Math.abs(e.deltaY) > 12) swipe(e.deltaY);
    };
    const onTouchStart = (e: TouchEvent) => { if (!active) return; touch = (e.target as Element).closest('#stage, .vignette, #veil, .hit, [data-tag]') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
    const onTouchEnd = (e: TouchEvent) => {
      if (!touch) return;
      const dx = touch.x - e.changedTouches[0].clientX, dy = touch.y - e.changedTouches[0].clientY;
      touch = null;
      if (Math.hypot(dx, dy) > 12) dragged = performance.now();
      if (inRow() && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) look(Math.sign(dx));
      else if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) swipe(dy);
    };
    // leaving for a page, or coming back from one, is the shell's business: only moves within the water are animated
    const onPop = () => { if (active && inWorld(location.pathname)) apply(false); };
    const onVisible = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; renderer.pause?.(); } else wake(); };
    const onSeg = (e: Event) => { const b = (e.target as Element).closest<HTMLElement>('[data-fix]'); if (b) void demoState.set({ fixed: b.dataset.fix === '1' }, !calm.matches); };
    const onWhen = () => void demoState.set({ arrive: +$<HTMLSelectElement>('#when').value }, !calm.matches);
    const onPlay = () => void demoState.run(!calm.matches);

    /* the live layer: added over the lightweight picture only when this device can carry it */
    function allowed() {
      if (new URLSearchParams(location.search).get('render') === 'light') return false;
      if ((navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
      const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      // a software renderer is not always reported as a caveat: ask it by name
      const info = probe?.getExtension('WEBGL_debug_renderer_info');
      const soft = !!info && /swiftshader|llvmpipe|software|basic render/i.test(String(probe!.getParameter(info.UNMASKED_RENDERER_WEBGL)));
      probe?.getExtension('WEBGL_lose_context')?.loseContext();
      return !!probe && !soft;
    }
    function downgrade(why: string) {
      if (!live) return;
      console.info('Waterline: using the lightweight mode, ' + why);
      renderer = createLight(host, innerWidth, innerHeight);
      canvas.classList.remove('on'); root.dataset.mode = 'light';
      live.dispose(); live = null; wake();
    }
    const onLost = (e: Event) => { e.preventDefault(); downgrade('the 3D context was lost'); };
    async function upgrade() {
      try {
        const { createEnhanced } = await import('../lib/enhanced');
        const next = await createEnhanced(canvas, innerWidth, innerHeight);
        // unseen: draw each kind of view once, so shaders and textures are not first built during someone's dive
        for (const [d, open] of [[0, 0], [.42, 1], [.56, 1], [1, 1]]) {
          if (dead) break;
          next.travel({ d, r: each(() => open), k: ctl.s.k, w: innerWidth, h: innerHeight, time: 3, calm: true });
          await new Promise((done) => setTimeout(done, 30));
        }
        if (dead) return next.dispose();
        const old = renderer;
        live = next; renderer = next; liveSince = performance.now();
        if (active) draw(liveSince); else still();
        // underwater the two renderers would show doubled labels while cross-fading: change over at once
        canvas.style.transition = ctl.s.d > 0 || !active ? 'none' : '';
        canvas.classList.add('on'); root.dataset.mode = 'enhanced'; root.dataset.gpu = next.gpu;
        setTimeout(() => old.dispose(), 700);
        wake();
      } catch (e) {
        console.warn('Waterline: 3D could not start', e);
        renderer.dispose(); renderer = createLight(host, innerWidth, innerHeight); wake(); // the lightweight mode, moving
      }
    }
    // a still picture (reduced motion) is redrawn once late things arrive: captures, fonts, the repainted sea
    let settle = 0;
    const onResize = () => {
      clearTimeout(settle);
      if (!active) { settle = window.setTimeout(() => { renderer.resize(innerWidth, innerHeight); still(); }, 260); return; }
      ctl.look(ctl.s.slot); renderer.resize(innerWidth, innerHeight); wake(); settle = window.setTimeout(wake, 260);
    };

    root.dataset.mode = 'light';
    void demoState.run(false, true);
    ctl.go(S.placeFor(location.pathname), true);
    if (ctl.s.place !== 'surface') loadShots();
    root.classList.add('ready');
    const decoded = (s: string, within: HTMLElement) => Promise.all([...within.querySelectorAll<HTMLImageElement>(s)].map((i) => i.decode().catch(() => {})));
    const faces = decoded('.light-face img', host).then(() => { if (!dead) loadShots(); });
    // until the pictures are decoded the sky and water stand alone: no blank screens while captures arrive
    const pictured = () => { if (!dead) root.classList.add('pictured'); };
    const patience = window.setTimeout(pictured, 5000);
    // one drawing first, so the water's pictures have been asked for and can be waited for
    draw(performance.now());
    const posters = Promise.all([...host.querySelectorAll('video[poster]')].map((v) => { const i = new Image(); i.src = v.getAttribute('poster')!; return i.decode().catch(() => {}); }));
    void Promise.all([decoded('.light img[src]', host), posters, S.placeFor(location.pathname) === 'surface' ? null : faces.then(() => decoded('.shots img', root))]).then(pictured);
    const upgraded = capable ? upgrade() : Promise.resolve();
    void Promise.all([faces.then(() => decoded('.shots img', root)), upgraded, document.fonts.ready])
      .then(() => (live || dead ? undefined : renderer.warm?.()))
      .then(() => still());
    const onScroll = () => { if (active) page(); };
    root.addEventListener('scroll', onScroll, true);
    host.addEventListener('load', wake, true); root.addEventListener('load', wake, true); void document.fonts.ready.then(wake);

    addEventListener('click', onClick); addEventListener('keydown', onKey); addEventListener('popstate', onPop); addEventListener('focusin', onFocus);
    addEventListener('wheel', onWheel, { passive: true }); addEventListener('touchstart', onTouchStart, { passive: true }); addEventListener('touchend', onTouchEnd);
    addEventListener('resize', onResize); document.addEventListener('visibilitychange', onVisible); calm.addEventListener('change', wake);
    canvas.addEventListener('webglcontextlost', onLost);
    $('.seg').addEventListener('click', onSeg); $('#when').addEventListener('change', onWhen); $('#play').addEventListener('click', onPlay);
    return () => {
      root.removeEventListener('scroll', onScroll, true);
      dead = true; cancelAnimationFrame(raf); clearTimeout(settle); host.removeEventListener('load', wake, true); root.removeEventListener('load', wake, true); renderer.dispose(); demoState.demo.listeners.delete(controls); D.demos.listeners.delete(wake);
      removeEventListener('click', onClick); removeEventListener('keydown', onKey); removeEventListener('popstate', onPop); removeEventListener('focusin', onFocus);
      removeEventListener('wheel', onWheel); removeEventListener('touchstart', onTouchStart); removeEventListener('touchend', onTouchEnd);
      removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVisible); calm.removeEventListener('change', wake);
      canvas.removeEventListener('webglcontextlost', onLost);
      $('.seg').removeEventListener('click', onSeg); $('#when').removeEventListener('change', onWhen); $('#play').removeEventListener('click', onPlay);
      shown.current = null; clearTimeout(patience);
    };
  }, []);
  useLayoutEffect(() => shown.current?.(on), [on]);

  const front = S.IDS.slice().reverse();
  return (
    <div id="app" ref={app} data-under={under || undefined} data-off={!on || undefined} inert={!on}>
      <div id="stage" aria-hidden="true"><canvas id="world" /></div>
      <div className="vignette" aria-hidden="true" />
      <div id="veil" aria-hidden="true" />

      <SiteNav />

      {S.IDS.map((id) => <a key={id} className="hit" data-hit={id} href={S.PATHS[id]} data-place tabIndex={-1} aria-hidden="true" style={{ height: 100 * (S.SCREENS[id].h / S.SCREENS[id].w) }} />)}
      <div id="labels">
        {S.ORDER.map((id) => <a key={id} data-tag={id} href={S.PATHS[id]} data-place>{S.SCREENS[id].name}</a>)}
      </div>

      <div className="dots" role="group" aria-label="Choose an app">
        {S.ORDER.map((id, i) => <button key={id} type="button" data-slot={i} aria-label={S.SCREENS[id].name} />)}
      </div>

      {front.map((id) => {
        const p = projects[id];
        return (
          <div key={id} className={`shots ${p.shots[0].w > p.shots[0].h ? 'wide' : 'phones'}`} data-shots={id}>
            <div className="frames">
              {p.shots.map((s) => <figure key={s.src} style={{ aspectRatio: `${s.w}/${s.h}` }}><img data-src={s.src} data-srcset={S.srcSet(s.src, s.w)} sizes={s.w > s.h ? '(max-width:760px) 92vw, min(38vw, 56vh)' : '(max-width:760px) 74vw, min(22vw, 34vh)'} width={s.w} height={s.h} alt={s.alt} /></figure>)}
            </div>
            {p.caption && <p className="caption">{p.caption}</p>}
          </div>
        );
      })}

      <main id={on ? 'main' : undefined} tabIndex={-1}>
        <section id="p-surface" className="panel hero">
          <h1 tabIndex={-1}>{identity.name.split(' ').map((w, i) => <span key={i}>{w} </span>)}</h1>
          <p className="claim">{identity.claim}</p>
          <p className="roles">{roles[0]}<br />{roles[1]}</p>
          <p className="hint">{opening.hint}</p>
          <a className="go" href={S.PATHS.chotime} data-place>{opening.dive} <span aria-hidden="true">↓</span></a>
          <p className="renders">{opening.note}</p>
        </section>

        {S.ORDER.map((id, i) => {
          const p = projects[id], next = S.ORDER[(i + 1) % S.ORDER.length];
          return (
            <Fragment key={id}>
              <section data-panel={id} className="panel deep about">
                <p className="who">{p.name} · {p.kind}</p>
                <h1 tabIndex={-1}>{p.heading[0]}<br /><em>{p.heading[1]}</em></h1>
                <p className="body">{p.about}</p>
                {p.mine && <p className="mine-line"><i />{p.mine}</p>}
                {p.others && <p className="mine-line others"><i />{p.others}</p>}
                <div className="room" aria-hidden="true" />
                <a className="go" href={S.PATHS[`${id}/demo`]} data-place>{p.demo.link} <span aria-hidden="true">↓</span></a>
                <p className="back"><a href="/" data-place>↑ Surface</a> · <a href={`/projects/${slugs[id]}`}>Case study</a> · {i === S.ORDER.length - 1 ? <a href="/shore">Ashore →</a> : <a href={S.PATHS[next]} data-place>Next: {projects[next].name} →</a>}</p>
              </section>
              <section data-panel={`${id}/demo`} className={`panel deep demo ${id}`}>
                <p className="who">{p.name} · under the screen</p>
                <h1 tabIndex={-1}>{p.demo.heading[0]}<br /><em>{p.demo.heading[1]}</em></h1>
                <p className="body">{p.demo.body}</p>
                {id === 'chotime' ? (
                  <>
                    <div className="controls">
                      <div className="seg" role="group" aria-label="Version">
                        <button type="button" data-fix="0" aria-pressed="true">Before the fix</button>
                        <button type="button" data-fix="1" aria-pressed="false">After the fix</button>
                      </div>
                      <label className="when">Meal saved
                        <select id="when" defaultValue="2">
                          <option value="0">at the same moment</option>
                          <option value="1">just after the workout save begins</option>
                          <option value="2">after set 1</option>
                          <option value="3">after set 2</option>
                          <option value="4">after set 3</option>
                        </select>
                      </label>
                      <button type="button" id="play">Play it</button>
                    </div>
                    <p id="verdict" aria-live="polite" />
                  </>
                ) : <Illustration id={id} />}
                {p.demo.note && <p className="note"><b>Known gap.</b> {p.demo.note}</p>}
                <p className="small">{p.demo.label}</p>
                <p className="back"><a href={S.PATHS[id]} data-place>← About {p.name}</a> · <a href="/" data-place>↑ Surface</a> · <a href="/shore">Ashore →</a></p>
              </section>
            </Fragment>
          );
        })}
      </main>

      <nav className="places" aria-label="Projects">
        {S.ORDER.map((id) => <a key={id} href={S.PATHS[id]} data-place>{S.SCREENS[id].name}</a>)}
      </nav>

      {/* without scripts nothing moves: show the apps' screens, each leading to its case study */}
      <noscript>
        {/* at an underwater address, the named project's words stand in place of the opening's */}
        {/* sky and water, or the deep, without the opening picture: its screens would lie under the list */}
        <style>{'#app #stage{background-image:linear-gradient(#1b2148,#3d3562 18%,#8a5572 31%,#f2a574 39.6%,#8d566a 41.5%,#2a3450 55%,#0b2231 80%,#071520)!important}#app[data-under] #stage{background-image:linear-gradient(#135058,#0b2c3a 45%,#071520)!important}'}</style>
        <style>{under ? `#app .hero{display:none}#app [data-panel="${S.placeFor(path)}"]{visibility:visible!important;opacity:1}#app :is(.deep .go,.deep .controls,.places){display:none}` : '#app .hero{visibility:visible!important}#app :is(.hero .go,.hint,.places){display:none}'}</style>
        <ul className="nojs">
          {S.ORDER.map((id) => {
            const s = projects[id].shots[0];
            return <li key={id} className={s.w > s.h ? 'wide' : ''}><a href={`/projects/${slugs[id]}`}><img src={S.variant(s.src, s.w, s.w > s.h ? 676 : 390)} width={s.w} height={s.h} alt={s.alt} /><span>{projects[id].name}</span></a></li>;
          })}
        </ul>
      </noscript>
    </div>
  );
}
