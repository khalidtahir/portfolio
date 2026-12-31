import type { MetadataRoute } from 'next';
import { SITE_URL, slugs } from '../lib/content';

export default function sitemap(): MetadataRoute.Sitemap {
  const projects = Object.values(slugs).map((s) => `/projects/${s}`);
  return ['', '/experience', '/projects', ...projects, '/about', '/resume', '/contact', '/shore'].map((path) => ({ url: `${SITE_URL}${path}` }));
}
