// The captures on the Projects page: scaled copies, described once so that the page and the warming ask for the same file.
import { projects } from './content';
import { ORDER, srcSet, variant } from './scene';

export const thumb = (s: { src: string; w: number; h: number }) => ({
  // as .thumbs img is laid out in pages.css
  sizes: s.w > s.h ? '(max-width: 900px) 58vw, 360px' : '(max-width: 900px) 36vw, 190px',
  // never the full-size original: once another page has it cached, the browser would ask for that instead
  srcSet: srcSet(s.src, s.w).split(', ').slice(0, -1).join(', '),
  src: variant(s.src, s.w, s.w > s.h ? 676 : 390),
});

const warmed: HTMLImageElement[] = []; // kept, so the decoded pictures are still there when the page asks
export function warmThumbs() {
  if (warmed.length) return;
  for (const s of ORDER.flatMap((id) => projects[id].shots)) {
    const i = new Image(), t = thumb(s);
    i.sizes = t.sizes; i.srcset = t.srcSet; i.src = t.src;
    void i.decode().catch(() => {});
    warmed.push(i);
  }
}
