import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const category = { id: 1, slug: 'teknoloji', titleTr: 'Teknoloji', publishedPostCount: 1 };
const post = {
  id: 1,
  websiteId: 2,
  slug: 'eski-yazi',
  titleTr: 'Örnek yazı',
  contentTr: '<p>Örnek yazı içeriği</p>',
  status: 1,
  publishedAt: '2020-01-01T00:00:00Z',
  createdAt: '2020-01-01T00:00:00Z',
  seoMetadata: [],
  categories: [category],
  tags: [],
};
const page = {
  ...post,
  id: 2,
  slug: 'baskent',
  titleTr: 'Başkent',
  seoMetadata: [{ id: 1, languageCode: 'tr', robots: 'noindex,follow' }],
};
const paginate = (data) => ({ data, currentPage: 1, pageCount: 1, itemCount: data.length });
// The public comments contract already serves plain text (the API strips HTML).
const comment = {
  id: 101,
  postId: 1,
  postSlug: 'eski-yazi',
  parentCommentId: null,
  authorName: 'Ahmet',
  content: 'Harika yazı!\nİkinci satır, 1 < 2 & 3 > 2',
  publishedAt: '2020-02-01T10:00:00Z',
};
const reply = {
  id: 102,
  postId: 1,
  postSlug: 'eski-yazi',
  parentCommentId: 101,
  authorName: 'Ayşe',
  content: 'Katılıyorum.',
  publishedAt: '2020-02-02T10:00:00Z',
};
let available = true;
const api = createServer((request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const data = {
    '/api/sites/bilgiotu/posts': paginate([post]),
    '/api/sites/bilgiotu/pages': paginate([page]),
    '/api/sites/bilgiotu/pages/by': page,
    '/api/sites/bilgiotu/categories': [category],
    '/api/sites/bilgiotu/tags': [],
    '/api/sites/bilgiotu/comments': paginate([comment, reply]),
  }[path];

  response.writeHead(available && data ? 200 : 404, { 'content-type': 'application/json' });
  response.end(JSON.stringify(available ? data ?? null : null));
});
const directory = await mkdtemp(join(tmpdir(), 'bilgiotu-build-'));
const output = join(directory, 'dist');
api.listen(0, '127.0.0.1');

try {
  await once(api, 'listening');
  const origin = `http://127.0.0.1:${api.address().port}`;
  const env = {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: '1',
    BILGIOTU_API_ORIGIN: origin,
    BILGIOTU_SITE_KEY: 'bilgiotu',
    PUBLIC_API_ORIGIN: origin,
    PUBLIC_SITE_URL: 'https://bilgiotu.com',
  };
  const build = async () => {
    const child = spawn(process.execPath, ['node_modules/astro/astro.js', 'build', '--outDir', output], {
      env,
      stdio: 'inherit',
    });
    const [code] = await once(child, 'exit');
    assert.notEqual(code, null);
    return code;
  };
  const read = (file) => readFile(join(output, file), 'utf8');

  assert.equal(await build(), 0);
  assert.match(await read('index.html'), /eski-yazi/);
  const article = await read('eski-yazi/index.html');
  assert.match(article, /Örnek yazı içeriği/);
  assert.match(article, /rel="canonical" href="https:\/\/bilgiotu\.com\/eski-yazi\//);
  assert.match(article, /Yorumlar \(2\)/);
  assert.match(article, /Harika yazı!<br \/>İkinci satır, 1 &lt; 2 &amp; 3 &gt; 2/);
  assert.match(article, /class="comment-replies"[\s\S]*Katılıyorum\./);
  assert.match(await read('baskent/index.html'), /noindex,follow/);
  assert.match(await read('kategori/teknoloji/index.html'), /eski-yazi/);
  const sitemap = await read('sitemap.xml');
  assert.match(sitemap, /eski-yazi/);
  assert.doesNotMatch(sitemap, /\/baskent\//);
  assert.match(await read('rss.xml'), /eski-yazi/);
  assert.match(await read('robots.txt'), /https:\/\/bilgiotu\.com\/sitemap\.xml/);
  assert.match(await read('404.html'), /404/);
  assert.match(await read('arama/index.html'), /[Aa]ra/);

  available = false;
  assert.notEqual(await build(), 0, 'An unavailable content API must fail the build');
  console.log('Build, route, metadata, feed, and unavailable-API checks passed.');
} finally {
  api.close();
  await rm(directory, { recursive: true, force: true });
}
