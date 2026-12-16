const ESKIPANO_RSS_URL = 'https://eskipano.com/rss.xml';
const ESKIPANO_RSS_COUNT = 10;

interface FeedItem {
  title: string;
  url: string;
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&')
    .trim();
}

function parseRssItems(xml: string): FeedItem[] {
  const items: FeedItem[] = [];
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const title = /<title>([\s\S]*?)<\/title>/i.exec(match[1])?.[1];
    const href = /<link>([\s\S]*?)<\/link>/i.exec(match[1])?.[1];
    if (title && href) items.push({ title: decodeXml(title), url: decodeXml(href) });
  }
  return items;
}

let feed: Promise<FeedItem[]> | undefined;

export function eskipanoFeed(): Promise<FeedItem[]> {
  feed ??= loadFeed();
  return feed;
}

async function loadFeed(): Promise<FeedItem[]> {
  try {
    const response = await fetch(ESKIPANO_RSS_URL, {
      signal: AbortSignal.timeout(4000),
      headers: { accept: 'application/rss+xml, application/xml;q=0.9, */*;q=0.8' },
    });
    if (response.ok) {
      return parseRssItems(await response.text()).slice(0, ESKIPANO_RSS_COUNT);
    }
  } catch {
    // The optional widget is omitted if the feed is unavailable.
  }
  return [];
}
