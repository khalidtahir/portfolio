import Page from '../components/Page';
import { identity, meta } from '../lib/content';

export const metadata = meta(`Page not found · ${identity.name}`, 'There is no page at this address.');

export default function NotFound() {
  return (
    <Page eyebrow="404" title="Nothing down here." lead="There is no page at this address.">
      <p className="wrap actions"><a href="/">Home →</a><a href="/projects">Projects →</a><a href="/experience">Experience →</a></p>
    </Page>
  );
}
