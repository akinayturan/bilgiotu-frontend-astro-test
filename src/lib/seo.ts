import { MEDIA_ORIGIN, SITE_URL } from './config';

/**
 * Import-side safety net for the imported WordPress HTML: strips <script>
 * elements, inline event handlers and javascript: URLs while keeping normal
 * article markup (headings, lists, tables, figures, images, iframes/embeds).
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return '';
  let output = html;
  // <script>...</script> (including multiline) and stray script tags.
  output = output.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script\s*>/gi, '');
  output = output.replace(/<script\b[^>]*>/gi, '');
  output = output.replace(/<\/script\s*>/gi, '');
  // Inline event handlers: onclick=..., onerror=... (quoted or bare).
  output = output.replace(/\son\w+\s*=\s*"[^"]*"/gi, '');
  output = output.replace(/\son\w+\s*=\s*'[^']*'/gi, '');
  output = output.replace(/\son\w+\s*=\s*[^\s>]+/gi, '');
  // javascript: URLs inside common URL attributes.
  output = output.replace(
    /(href|src|action|formaction|xlink:href)(\s*=\s*)(["'])\s*javascript:[^"']*\3/gi,
    '$1$2$3#$3',
  );
  return output;
}

/**
 * Rewrites legacy absolute upload URLs (https://bilgiotu.com/wp-content/...)
 * to the configured media origin so Nginx controls where files are served
 * from. Defaults to same-origin relative paths.
 */
export function rewriteMediaUrls(html: string): string {
  return html
    .replace(/(["'(])https?:\/\/(?:www\.)?bilgiotu\.com\/wp-content\//gi, `$1${MEDIA_ORIGIN || ''}/wp-content/`);
}

/** Renders content safely for insertion into the page. */
export function renderContent(html: string | null | undefined): string {
  return rewriteMediaUrls(sanitizeHtml(html));
}

/** Converts a media URL from the API into a URL served by this site. */
export function mediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const legacy = /^https?:\/\/(?:www\.)?bilgiotu\.com\/(.*)$/i.exec(url);
  if (legacy) {
    return `${MEDIA_ORIGIN}/${legacy[1]}`;
  }
  if (url.startsWith('/')) {
    return `${MEDIA_ORIGIN}${url}`;
  }
  return url;
}

/** Best available share/card image for a post or page. */
export function featuredImageUrl(item: {
  featuredImage?: { publicUrl: string } | null;
  seoMetadata?: { imageMediaFile?: { publicUrl: string } | null }[];
}): string | null {
  const seoImage = item.seoMetadata?.find((meta) => meta.imageMediaFile)?.imageMediaFile?.publicUrl;
  return mediaUrl(seoImage ?? item.featuredImage?.publicUrl);
}

/** SEO title/description/robots from the imported Rank Math/Yoast/AIOSEO rows. */
export function seoFor(item: { seoMetadata?: { languageCode: string; title?: string | null; description?: string | null; robots?: string | null }[] }) {
  const meta = item.seoMetadata?.find((entry) => entry.languageCode === 'tr') ?? item.seoMetadata?.[0];
  return {
    title: meta?.title?.trim() || null,
    description: meta?.description?.trim() || null,
    robots: meta?.robots?.trim() || null,
  };
}

export function isNoIndex(robots: string | null): boolean {
  return !!robots && /noindex/i.test(robots);
}

/** Absolute canonical URL for a root-relative path (trailing slash always). */
export function canonicalUrl(path: string): string {
  if (path.startsWith('http')) return path;
  const trimmed = path.replace(/^\/+/, '').replace(/\/+$/, '');
  return trimmed.length === 0 ? `${SITE_URL}/` : `${SITE_URL}/${trimmed}/`;
}

const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Istanbul',
});

export function formatDate(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

/** Plain-text summary used in RSS; strips tags and collapses whitespace. */
export function plainText(html: string | null | undefined, max = 400): string {
  const text = (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/\s+/g, ' ')
    .trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export { escapeXml };
