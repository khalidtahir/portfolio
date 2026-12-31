import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Page from '../../../../components/Page';
import { Illustration, Race } from '../../../../components/CaseDemo';
import { data, meta, projects, slugs } from '../../../../lib/content';
import { RN_DIAGRAM } from '../../../../lib/rn-diagram';
import { ORDER, PATHS } from '../../../../lib/scene';

export const dynamicParams = false;
export const generateStaticParams = () => ORDER.map((id) => ({ slug: slugs[id] }));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  const id = ORDER.find((i) => slugs[i] === slug);
  if (!id) return {};
  const { title, description } = data.pages[slugs[id]];
  return meta(`Case study · ${title}`, description, `/projects/${slug}`);
}

export default async function CaseStudy({ params }: Props) {
  const slug = (await params).slug;
  const id = ORDER.find((i) => slugs[i] === slug);
  if (!id) notFound();
  const p = projects[id], src = data.projects.find((x) => x.id === slug)!;
  const next = ORDER[(ORDER.indexOf(id) + 1) % ORDER.length];
  const deep = src.deepDive, tech = src.technologies as { mine?: string[]; project?: string[]; team?: string[]; secondContributor?: string[] };
  const list = (l: string[]) => l.map((x) => <p key={x}>{x}</p>);
  const gap = (deep as { knownGap?: string }).knownGap;
  const stack: [string, string[] | undefined][] = [['My part', tech.mine], ['Second contributor', tech.secondContributor], ['Team', tech.team], ['Built with', tech.project]];
  const wide = p.shots[0].w > p.shots[0].h;
  return (
    <Page current="/projects" eyebrow={`Case study · ${p.kind}`} title={p.name} lead={src.purpose}>
      {id === 'rnsync' && (
        <figure className="wrap diagram">
          <div dangerouslySetInnerHTML={{ __html: RN_DIAGRAM }} />
          <figcaption>{data.diagramCaption}</figcaption>
        </figure>
      )}
      <figure className={`wrap screens${wide ? ' wide' : ''}`}>
        <div>{p.shots.map((s) => <img key={s.src} src={s.src} width={s.w} height={s.h} alt={s.alt} />)}</div>
        <figcaption>{p.caption || data.chotimeCaption}</figcaption>
      </figure>
      <section className="wrap part" aria-labelledby="what">
        <h2 id="what">What it is</h2>
        <div>
          {list(src.functionality)}
          <p>{src.status}</p>
        </div>
      </section>
      {src.contribution.length > 0 && (
        <section className="wrap part" aria-labelledby="mine">
          <h2 id="mine">My part</h2>
          <div>{list(src.contribution)}{list(src.othersContribution)}</div>
        </section>
      )}
      <section className="wrap part engineering" aria-labelledby="deep">
        <div>
          <h2 id="deep">{deep.title}</h2>
          {list(deep.body)}
          {gap && <p className="gap"><b>Known gap.</b> {gap}</p>}
        </div>
        <div>
          <p>{deep.demo.description}</p>
          {id === 'chotime' ? <Race /> : <Illustration id={id} />}
          <p className="fine">{deep.demo.label}</p>
        </div>
      </section>
      <section className="wrap part" aria-labelledby="stack">
        <h2 id="stack">Technologies</h2>
        <div>
          {stack.map(([label, t]) => t && <p key={label}>{stack.filter((s) => s[1]).length > 1 && <b>{label}: </b>}{t.join(', ')}</p>)}
          {src.links.map((l) => { const link = l as { label: string; href: string }; return <p key={link.href}><a href={link.href}>{link.label}</a></p>; })}
        </div>
      </section>
      <nav className="wrap onward" aria-label="More projects">
        <a href={PATHS[id]}>Dive under {p.name} ↓</a>
        <a href={`/projects/${slugs[next]}`}>Next: {projects[next].name} →</a>
      </nav>
    </Page>
  );
}
