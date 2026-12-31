'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import World from './World';
import { inWorld, stage } from '../lib/stage';
import { warmThumbs } from '../lib/thumbs';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const lightly = (url: URL) => {
  // the forced lightweight mode stays with the visitor from link to link
  if (new URLSearchParams(location.search).get('render') === 'light') url.searchParams.set('render', 'light');
  return url.pathname + url.search;
};

/**
 * The whole site is one document. The world is built once and kept: on an inner page it is hidden and stands still,
 * so coming back to the water shows it at once. Links change page at once: nothing is drawn over either page.
 */
export default function Site({ children }: { children: React.ReactNode }) {
  const path = usePathname(), router = useRouter();
  const on = inWorld(path);
  const [kept, setKept] = useState(on);
  if (on && !kept) setKept(true);
  const followed = useRef(false); // a link was followed: put the keyboard at the top of what arrives
  // where each page was scrolled to, for Back and Forward: the browser tries before the page it wants is there
  const at = useRef(path), scrolled = useRef(new Map<string, number>()), returning = useRef(false);

  useEffect(() => {
    const keep = () => { if (location.pathname === at.current) scrolled.current.set(at.current, window.scrollY); };
    const back = () => { returning.current = true; };
    window.addEventListener('scroll', keep, { passive: true }); window.addEventListener('popstate', back);
    return () => { window.removeEventListener('scroll', keep); window.removeEventListener('popstate', back); };
  }, []);
  useLayoutEffect(() => {
    at.current = path;
    if (!returning.current) return;
    returning.current = false;
    const y = scrolled.current.get(path) ?? 0;
    window.scrollTo({ top: y, behavior: 'instant' });
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
  }, [path]);

  useEffect(() => {
    stage.want = () => setKept(true);
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
      if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin || /\.\w+$/.test(a.pathname)) return;
      if (a.getAttribute('href')!.startsWith('#')) return;
      // inside the water the world's own links move the camera instead
      if (a.hasAttribute('data-place') && inWorld(location.pathname)) return;
      e.preventDefault();
      if (a.pathname === location.pathname) { window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); return; }
      const url = new URL(a.href);
      if (inWorld(url.pathname)) stage.want();
      followed.current = true;
      router.push(lightly(url));
    };
    // pointing at a way back to the water is reason enough to have it ready
    const onOver = (e: Event) => {
      const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
      if (a && a.origin === location.origin && inWorld(a.pathname)) stage.want();
    };
    window.addEventListener('click', onClick, true);
    window.addEventListener('pointerover', onOver, { passive: true });
    window.addEventListener('focusin', onOver);
    return () => {
      window.removeEventListener('click', onClick, true); window.removeEventListener('pointerover', onOver);
      window.removeEventListener('focusin', onOver);
    };
  }, [router]);

  // Once a page has settled, get everything else ready behind it: the other pages, the fonts and the water itself.
  useEffect(() => {
    const ready = () => {
      document.querySelectorAll<HTMLAnchorElement>('a[href^="/"]').forEach((a) => {
        if (!a.target && !a.hasAttribute('download') && !/\.\w+$/.test(a.pathname)) router.prefetch(lightly(new URL(a.href)));
      });
      for (const f of ['300 40px Newsreader', 'italic 400 20px Newsreader', '400 16px "Instrument Sans"', '600 14px "Instrument Sans"']) void document.fonts.load(f);
      if (!(navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData) { setKept(true); warmThumbs(); }
    };
    // not after `load`: slow web fonts hold that back, and the water should be on its way by then
    const later = window.setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(ready, { timeout: 1000 }) : ready()), 300);
    return () => clearTimeout(later);
  }, [path, router]);

  // The clicked link is often gone with its page: give the keyboard the new page's heading, not the body.
  useEffect(() => {
    if (!followed.current) return;
    followed.current = false;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement && document.activeElement !== document.body) return;
      const h = document.querySelector<HTMLElement>(inWorld(path) ? '#app section:not([inert]) h1' : '.page h1');
      if (!h) return;
      h.tabIndex = -1; h.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [path]);

  return (
    <>
      {kept && <World on={on} />}
      {children}
    </>
  );
}
