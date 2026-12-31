import Page from '../../../components/Page';
import Photo from '../../../components/Photo';
import { data, identity, pageMeta, roles } from '../../../lib/content';

export const metadata = pageMeta('about', '/about');

export default function About() {
  const s = data.shore;
  return (
    <Page current="/about" eyebrow="About" title={identity.name} lead={identity.claim}>
      <section className="wrap intro-split" aria-label="Background">
        <Photo i={0} sizes="(max-width:760px) 90vw, 36vw" />
        <div>
          <p className="intro">{identity.summary}</p>
          <p>{roles[0]}<br />{roles[1]}</p>
          {s.intro.map((l) => <p key={l}>{l}</p>)}
          <p>{s.projectsLine} {s.sawalifLine}</p>
          <p className="actions"><a href="/experience">Experience →</a><a href="/projects">Projects →</a></p>
        </div>
      </section>
      <section className="wrap pair" aria-label="Sport">
        <Photo i={1} sizes="(max-width:760px) 90vw, 40vw" />
        <Photo i={2} sizes="(max-width:760px) 90vw, 40vw" />
      </section>
      <section className="wrap community" aria-labelledby="queens">
        <div>
          <h2 id="queens">{s.community.heading}</h2>
          <ul className="points">{s.community.roles.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
        <Photo i={3} sizes="(max-width:760px) 90vw, 45vw" />
      </section>
    </Page>
  );
}
