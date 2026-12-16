import type { APIRoute } from 'astro';
import { allPosts } from '../lib/api';
import { SITE_URL } from '../lib/config';
import { escapeXml, plainText } from '../lib/seo';

const MAX_ITEMS = 100;

export const GET: APIRoute = async () => {
  const posts = await allPosts();
  const siteLink = `${SITE_URL}/`;
  const now = new Date().toUTCString();

  const items = posts
    .slice(0, MAX_ITEMS)
    .map((post) => {
      const link = `${SITE_URL}/${post.slug}/`;
      const pubDate = post.publishedAt ? new Date(post.publishedAt).toUTCString() : now;
      const description = post.subtitleTr ?? plainText(post.contentTr, 400);
      return [
        '    <item>',
        `      <title>${escapeXml(post.titleTr ?? post.slug)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(description)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Bilgiotu</title>
    <link>${escapeXml(siteLink)}</link>
    <description>Teknoloji, yazılım, internet ve günlük yaşam üzerine rehberler.</description>
    <language>tr</language>
    <lastBuildDate>${now}</lastBuildDate>
    <atom:link href="${escapeXml(`${siteLink}rss.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
  });
};
