import Page from '../../../components/Page';
import { data, pageMeta } from '../../../lib/content';

export const metadata = pageMeta('contact', '/contact');

export default function Contact() {
  const l = data.links;
  return (
    <Page current="/contact" eyebrow="Contact" title={data.contact.heading}>
      <div className="wrap contact">
        <a className="email" href={l.email}>khalid.h.tahir<wbr />@gmail.com</a>
        <ul className="rows">
          <li><a href={l.github}><span>GitHub</span><span>github.com/khalidtahir</span></a></li>
          <li><a href={l.linkedin}><span>LinkedIn</span><span>linkedin.com/in/khalidtahir1</span></a></li>
          <li><a href="/resume"><span>Résumé</span><span>Summary and PDF</span></a></li>
        </ul>
      </div>
    </Page>
  );
}
