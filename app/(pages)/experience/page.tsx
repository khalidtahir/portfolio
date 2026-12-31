import Page from '../../../components/Page';
import { data, pageMeta } from '../../../lib/content';

export const metadata = pageMeta('experience', '/experience');

export default function Experience() {
  const { items, education: ed, heading } = data.experience;
  return (
    <Page current="/experience" eyebrow="Experience" title={heading}>
      {items.map((j) => {
        const team = 'team' in j ? j.team : '';
        const major = j.current;
        return (
          <section key={j.id} className={`wrap job${major ? ' major' : ''}`} aria-labelledby={j.id}>
            <div className="side">
              <h2 id={j.id}>{j.org}</h2>
              <p className="role">{j.role}</p>
              {team && <p>{team}</p>}
              <p className="dates">{j.dates}</p>
            </div>
            <div>
              {'summary' in j && <p className="intro">{j.summary}</p>}
              <ul className="points">{j.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
            </div>
          </section>
        );
      })}
      <section className="wrap job" aria-labelledby="education">
        <div className="side">
          <h2 id="education">Education</h2>
          <p className="role">{ed.degree}</p>
          <p>{ed.school}, {ed.unit}</p>
          <p className="dates">{ed.dates} · {ed.graduated}</p>
        </div>
        <ul className="points">{ed.details.map((d) => <li key={d}>{d}</li>)}</ul>
      </section>
    </Page>
  );
}
