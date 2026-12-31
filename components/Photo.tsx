import { data } from '../lib/content';

const NAMES = ['portrait', 'soccer', 'rugby', 'year-exec'] as const;
export default function Photo({ i, sizes, className }: { i: 0 | 1 | 2 | 3; sizes: string; className?: string }) {
  const p = data.shore.photos[i], n = NAMES[i], small = i === 0 || i === 3 ? (i === 0 ? 720 : 640) : 640;
  const caption = (p as { caption?: string }).caption;
  return (
    <figure className={`photo ${className ?? ''}`}>
      <img src={`/photos/${n}.webp`} srcSet={`/photos/${n}-${small}.webp ${small}w, /photos/${n}.webp ${p.width}w`} sizes={sizes} width={p.width} height={p.height} alt={p.alt} loading="lazy" />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
