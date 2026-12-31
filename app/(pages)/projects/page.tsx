import Page from '../../../components/Page';
import { data, pageMeta, projects, slugs } from '../../../lib/content';
import { ORDER, PATHS } from '../../../lib/scene';
import { thumb } from '../../../lib/thumbs';

export const metadata = pageMeta('projects', '/projects');

export default function Projects() {
  return (
    <Page current="/projects" title="Projects">
      <ul className="wrap index">
        {ORDER.map((id, n) => {
          const p = projects[id], src = data.projects.find((x) => x.id === slugs[id])!;
          return (
            <li key={id}>
              <a className={`thumbs ${p.shots[0].w > p.shots[0].h ? 'wide' : ''}`} href={`/projects/${slugs[id]}`} tabIndex={-1} aria-hidden="true">
                {p.shots.map((s) => <img key={s.src} {...thumb(s)} width={s.w} height={s.h} alt="" loading={n < 2 ? 'eager' : 'lazy'} />)}
              </a>
              <div>
                <p className="eyebrow">{p.kind}</p>
                <h2><a href={`/projects/${slugs[id]}`}>{p.name}</a></h2>
                <p>{src.purpose}</p>
                <p className="actions"><a href={`/projects/${slugs[id]}`} aria-label={`${p.name} case study`}>Case study →</a><a href={PATHS[id]} aria-label={`Dive under ${p.name}`}>Dive under ↓</a></p>
              </div>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
