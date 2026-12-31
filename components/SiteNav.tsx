import { identity, nav } from '../lib/content';

/** The one navigation, for the world and for inner pages. In the world, links marked `data-place` move the camera. */
export default function SiteNav({ current }: { current?: string }) {
  return (
    <header>
      <a className="skip" href="#main">Skip to content</a>
      <a className="mark" href="/" data-place>{identity.name}</a>
      <nav aria-label="Main">
        {nav.map(([label, href]) => (
          <a key={label} href={href} aria-current={current === href ? 'page' : undefined} {...(href === '/' ? { 'data-place': true } : {})}>{label}</a>
        ))}
      </nav>
    </header>
  );
}
