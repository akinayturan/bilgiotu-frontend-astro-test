import type { APIRoute } from 'astro';
import { allPosts, categoryList, pages } from '../lib/api';
import { SITE_URL } from '../lib/config';
import { escapeXml, isNoIndex, seoFor } from '../lib/seo';

function lastmod(...values: (string | null | undefined)[]): string | null {
  let best: number | null = null;
  for (const value of values) {
    if (!value) continue;
    const time = new Date(value).getTime();
    if (!Number.isNaN(time) && (best === null || time > best)) best = time;
  }
  return best === null ? null : new Date(best).toISOString();
}

function urlEntry(path: string, modified: string | null, priority?: string): string {
  const loc = path === '/' ? `${SITE_URL}/` : `${SITE_URL}/${path.replace(/^\/+|\/+$/g, '')}/`;
  const lines = [`  <url>`, `    <loc>${escapeXml(loc)}</loc>`];
  if (modified) lines.push(`    <lastmod>${modified}</lastmod>`);
  if (priority) lines.push(`    <priority>${priority}</priority>`);
  lines.push('  </url>');
  return lines.join('\n');
}

export const GET: APIRoute = async () => {
  const [posts, pageItems, categories] = await Promise.all([allPosts(), pages(), categoryList()]);

  const entries: string[] = [urlEntry('/', lastmod(...posts.map((post) => post.updatedAt ?? post.publishedAt)), '1.0')];

  for (const post of posts) {
    // noindex içerik site haritasına girmez.
    if (isNoIndex(seoFor(post).robots)) continue;
    entries.push(urlEntry(`/${post.slug}/`, lastmod(post.updatedAt, post.publishedAt), '0.7'));
  }

  for (const page of pageItems) {
    if (isNoIndex(seoFor(page).robots)) continue;
    entries.push(urlEntry(`/${page.slug}/`, lastmod(page.updatedAt, page.publishedAt), '0.5'));
  }

  for (const category of categories) {
    if (category.publishedPostCount <= 0) continue;
    entries.push(urlEntry(`/kategori/${category.slug}/`, null, '0.4'));
  }
  // Etiket arşivleri noindex; site haritasına alınmaz.

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: { 'content-type': 'application/xml; charset=utf-8' },
  });
};
