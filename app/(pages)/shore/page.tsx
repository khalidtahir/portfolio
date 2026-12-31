import type { Metadata } from 'next';
import SiteNav from '../../../components/SiteNav';
import { ContactLinks } from '../../../components/Page';
import Photo from '../../../components/Photo';
import ShoreScene from '../../../components/ShoreScene';
import { data, identity, meta } from '../../../lib/content';

export const metadata: Metadata = meta(`Shore · ${identity.name}`, data.shore.intro[0], '/shore');

export default function Shore() {
  const s = data.shore;
  return (
    <div className="page shore">
      <SiteNav />
      <main id="main" tabIndex={-1}>
        <div className="beach">
          <ShoreScene />
          <div className="wrap words">
            <p className="eyebrow">Ashore</p>
            <h1>{s.heading}</h1>
            {s.intro.map((l) => <p key={l} className="lead">{l}</p>)}
          </div>
        </div>
        <section className="wrap album" aria-label="Photos">
          {([0, 1, 2, 3] as const).map((i) => <Photo key={i} i={i} sizes="(max-width:760px) 90vw, 24vw" />)}
        </section>
        <section className="wrap farewell" aria-labelledby="say">
          <h2 id="say">{data.contact.heading}</h2>
          <p className="sign">{identity.name}</p>
          <ContactLinks />
          <p className="actions"><a className="go" href="/">Back to the water <span aria-hidden="true">↓</span></a><a href="/about">More about me →</a></p>
        </section>
      </main>
    </div>
  );
}
