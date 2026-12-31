'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { identity, nav } from '../lib/content';

/** The one navigation, for the world and for inner pages. In the world, links marked `data-place` move the camera.
    On a phone the links sit behind a Menu button. */
export default function SiteNav({ current }: { current?: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!(e.target as Element).closest('header')) setOpen(false); };
    addEventListener('pointerdown', away);
    return () => removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <header data-open={open || undefined} onKeyDown={(e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false); } }}>
      <a className="skip" href="#main">Skip to content</a>
      <a className="mark" href="/" data-place>{identity.name}</a>
      <button type="button" className="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav aria-label="Main">
        {nav.map(([label, href]) => (
          <a key={label} href={href} onClick={() => setOpen(false)} aria-current={current === href ? 'page' : undefined} {...(href === '/' ? { 'data-place': true } : {})}>{label}</a>
        ))}
      </nav>
      <noscript><style>{'header nav{display:flex!important;position:static!important;flex-direction:row!important;flex-wrap:wrap}header .menu{display:none!important}'}</style></noscript>
    </header>
  );
}
