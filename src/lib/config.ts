// Build-time configuration. Values come from environment variables (see
// .env.example). Defaults target the local verification setup:
// API on 127.0.0.1:5099 with the disposable Bilgiotu database.

function trimSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/** API origin used at build time (server-side only). */
export const API_ORIGIN = trimSlash(process.env.BILGIOTU_API_ORIGIN ?? 'http://127.0.0.1:5099');

/** Explicit AutoPress site key. Never falls back to another site. */
export const SITE_KEY = (process.env.BILGIOTU_SITE_KEY ?? 'bilgiotu').trim().toLowerCase();

/** Canonical public origin (canonical URLs, sitemap, RSS). */
export const SITE_URL = trimSlash(process.env.PUBLIC_SITE_URL ?? 'https://bilgiotu.com');

/**
 * Origin that serves media. Legacy uploads keep absolute bilgiotu.com URLs in
 * the imported content; rewriting them to "" (same origin) lets Nginx map
 * /wp-content/uploads to migrated files or proxy them to the legacy host.
 */
export const MEDIA_ORIGIN = trimSlash(process.env.PUBLIC_MEDIA_ORIGIN ?? '');

/** Origin used by the client-side search page. */
export const CLIENT_API_ORIGIN = trimSlash(
  import.meta.env.PUBLIC_API_ORIGIN ?? process.env.PUBLIC_API_ORIGIN ?? API_ORIGIN,
);

/** Posts per archive page (matches the API default). */
export const PER_PAGE = 15;

/** Site title as used by the MinimalistBlogger port (WP option blogname). */
export const SITE_NAME = 'Bilgi Otu';

/** Site tagline (WP option blogdescription). */
export const SITE_TAGLINE = 'Bilgi Paylaştıkça Çoğalır';

/**
 * Header menu. Mirrors the live WP menu (Başlangıç + Reklam + Referanslı
 * Linkler); "Arama" is added because the Astro port exposes client-side
 * search at /arama/ while the WP site used the default ?s= query.
 */
export const SITE_MENU: { label: string; href: string }[] = [
  { label: 'Başlangıç', href: '/' },
  { label: 'Reklam', href: '/reklam/' },
  { label: 'Referanslı Linkler', href: '/referansli-linkler/' },
  { label: 'Arama', href: '/arama/' },
];
