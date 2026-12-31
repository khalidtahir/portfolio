import type { Metadata, Viewport } from 'next';
import './globals.css';
import './pages.css';
import Site from '../components/Site';
import { SITE_URL, data, identity, meta } from '../lib/content';

export const metadata: Metadata = { metadataBase: new URL(SITE_URL), ...meta(identity.name, data.pages.home.description) };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', colorScheme: 'dark' };

const PHONE = '(max-width:760px) and (min-height:501px), (max-width:500px)';
const FIRST = [
  ['tall', PHONE],
  ['mid', '(min-width:761px) and (max-aspect-ratio:10/11)'],
  ['wide', '(min-aspect-ratio:79/50) and (min-width:761px), (min-aspect-ratio:79/50) and (min-width:501px) and (max-height:500px)'],
  ['laptop', '(min-width:761px) and (min-aspect-ratio:61/50) and (max-aspect-ratio:157/100)'],
  ['square', '(min-width:761px) and (min-aspect-ratio:91/100) and (max-aspect-ratio:121/100)'],
];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* the opening's picture for this window shape, ahead of everything: the same queries as globals.css */}
        {FIRST.map(([shape, media]) => <link key={shape} rel="preload" as="image" href={`/plates/${shape}-first.webp`} media={media} fetchPriority="high" />)}
        {['newsreader-latin-opsz-normal', 'newsreader-latin-opsz-italic', 'instrument-sans-latin-wght-normal'].map((f) => (
          <link key={f} rel="preload" as="font" type="font/woff2" href={`/fonts/${f}.woff2`} crossOrigin="anonymous" />
        ))}
      </head>
      <body><Site>{children}</Site></body>
    </html>
  );
}
