// Bilgiotu static frontend. The published Bilgiotu API is the content source;
// all content fetching happens at build time (see src/lib/api.ts, which fails
// the build loudly when required content cannot be fetched).
const site = (process.env.PUBLIC_SITE_URL ?? 'https://bilgiotu.com').replace(/\/+$/, '');

export default {
  site,
  output: 'static',
  // The WordPress export used root-level permalinks with a trailing slash
  // (https://bilgiotu.com/<slug>/). Keep that convention.
  trailingSlash: 'always',
};
