import Page, { resumeFile } from '../../../components/Page';
import { data, identity, pageMeta } from '../../../lib/content';

export const metadata = pageMeta('resume', '/resume');

export default function Resume() {
  const { items, education: ed } = data.experience;
  return (
    <Page current="/resume" eyebrow="Résumé" title={identity.name} lead={identity.claim}>
      <p className="wrap actions pdf"><a className="go" href={resumeFile} target="_blank" rel="noopener">Open the PDF</a><a href={resumeFile} download>Download</a></p>
      <section className="wrap part" aria-labelledby="work">
        <h2 id="work">Work</h2>
        <ul className="timeline">
          {items.map((j) => <li key={j.id}><h3>{j.role}</h3><p>{j.org}{'team' in j ? `, ${j.team}` : ''}</p><p className="dates">{j.dates}</p></li>)}
        </ul>
      </section>
      <section className="wrap part" aria-labelledby="edu">
        <h2 id="edu">Education</h2>
        <div><p>{ed.degree}</p><p>{ed.school}, {ed.unit}</p><p className="dates">{ed.dates} · {ed.graduated}</p></div>
      </section>
      <p className="wrap actions"><a href="/experience">Experience in detail →</a></p>
    </Page>
  );
}
