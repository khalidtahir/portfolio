import type { Metadata } from 'next';
import { PATHS, idOf, isDemo, placeFor } from '../../../lib/scene';
import { data, meta, pageMeta, slugs } from '../../../lib/content';

// Every address of the world renders the same scene (see the layout); this only declares which exist.
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.values(PATHS).map((p) => ({ slug: p.split('/').filter(Boolean) }));
}
export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }): Promise<Metadata> {
  const place = placeFor(`/${((await params).slug ?? []).join('/')}`), id = idOf(place);
  const key = id ? slugs[id] : 'home', path = PATHS[place];
  return isDemo(place) ? meta(`Under the screen · ${data.pages[key].title}`, data.pages[key].description, path) : pageMeta(key, path);
}
export default function Page() {
  return null;
}
