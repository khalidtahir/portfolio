const nextConfig = {
  devIndicators: false,
  // the captures are asked for again on every page that shows them: do not check back each time
  async headers() {
    return [{ source: '/shots/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] }];
  },
  // addresses of the earlier version of the site
  async redirects() {
    return [
      ['/Resume.pdf', '/Khalid_Tahir_Resume.pdf'],
      ['/background', '/experience'],
      ['/headshot.jpg', '/photos/portrait.webp'],
      ['/soccer.jpg', '/photos/soccer.webp'],
      ['/rugby.jpg', '/photos/rugby.webp'],
      ['/year-exec.jpg', '/photos/year-exec.webp'],
      ['/projects/wats-next-workflow.svg', '/projects/wats-next'],
      ['/projects/wats-next-workflow-mobile.svg', '/projects/wats-next'],
      ['/projects/rn-sync-architecture.svg', '/projects/rn-sync'],
      ['/projects/rn-sync-architecture-mobile.svg', '/projects/rn-sync'],
    ].map(([source, destination]) => ({ source, destination, permanent: true }));
  },
};

export default nextConfig;
