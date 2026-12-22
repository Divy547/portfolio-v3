/** Static export: `next build` writes a host-agnostic site to out/. No server features. */
const config = {
  output: 'export',
  trailingSlash: true, // /work/x/ -> out/work/x/index.html, so any static host resolves it without rewrites
  images: { unoptimized: true }, // media is pre-sized by cinematic-assets; we render <picture> ourselves
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
