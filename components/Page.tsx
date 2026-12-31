import SiteNav from './SiteNav';
import { data, identity } from '../lib/content';

export const resumeFile = '/Khalid_Tahir_Resume.pdf';

export function ContactLinks({ resume = true }: { resume?: boolean }) {
  return (
    <ul className="links">
      <li><a href={data.links.email}>{data.contact.email}</a></li>
      <li><a href={data.links.github}>GitHub</a></li>
      <li><a href={data.links.linkedin}>LinkedIn</a></li>
      {resume && <li><a href="/resume">Résumé</a></li>}
    </ul>
  );
}

/** Every inner page: the same navigation, a waterline under the heading, and a way back into the water. */
export default function Page({ current, eyebrow, title, lead, children, footer = true }: {
  current?: string; eyebrow?: string; title: React.ReactNode; lead?: React.ReactNode; children?: React.ReactNode; footer?: boolean;
}) {
  return (
    <div className="page">
      <SiteNav current={current} />
      <main id="main" tabIndex={-1}>
        <div className="masthead">
          <div className="wrap">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1>{title}</h1>
            {lead && <p className="lead">{lead}</p>}
          </div>
        </div>
        <div className="below">{children}</div>
      </main>
      {footer && <Foot />}
    </div>
  );
}

export function Foot() {
  return (
    <footer className="foot">
      <div className="wrap">
        <p className="dive"><a className="go" href="/">Back to the water <span aria-hidden="true">↓</span></a><a href="/shore">The shore</a></p>
        <p className="sign">{identity.name}</p>
        <ContactLinks />
      </div>
    </footer>
  );
}
