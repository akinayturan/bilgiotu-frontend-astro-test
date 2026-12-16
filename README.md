# Bilgiotu Astro Frontend

A static frontend for [Bilgiotu](https://bilgiotu.com), built with Astro 5 and TypeScript and served by Nginx. The build fetches published content from AutoPress through `GET /api/sites/bilgiotu/...` and renders it to HTML. Only the search page calls the API from the browser.

## Requirements

- Node.js 20.17+ or 22.9+ and npm
- A running AutoPress API with a registered `bilgiotu` site and imported content. See [Site registration and import](#site-registration-and-import).

## Environment variables

See [`.env.example`](.env.example).

| Variable | When used | Purpose |
| --- | --- | --- |
| `BILGIOTU_API_ORIGIN` | Build | Content API origin, such as `http://127.0.0.1:5099`. |
| `BILGIOTU_SITE_KEY` | Build | AutoPress site key (`bilgiotu`). An invalid key returns HTTP 404. |
| `PUBLIC_SITE_URL` | Build | Canonical site origin, `https://bilgiotu.com`. |
| `PUBLIC_MEDIA_ORIGIN` | Build | Origin serving `/wp-content/uploads` and `/uploads`. Leave empty to serve media from the site origin through Nginx. |
| `PUBLIC_API_ORIGIN` | Build and browser | Public API origin used by the search page. |

## Local build

```sh
npm install
# If npm 11 blocks dependency scripts:
#   npm install-scripts approve esbuild && npm rebuild esbuild

# 1) Start the AutoPress API against a disposable database (see the backend guide below)
# 2) Build:
BILGIOTU_API_ORIGIN=http://127.0.0.1:5099 \
BILGIOTU_SITE_KEY=bilgiotu \
PUBLIC_SITE_URL=https://bilgiotu.com \
PUBLIC_API_ORIGIN=http://127.0.0.1:5099 \
npx astro build
# Output: dist/ (about 2,500 pages, including articles, pages, category and tag archives,
# pagination, sitemap.xml, rss.xml, robots.txt, and 404.html)
```

The build exits with status 1 if the API is unavailable, the site key is invalid, or there are no published posts. It produces no partial site.

## Nginx deployment

Serve the contents of `dist/` from the publication directory.

```nginx
server {
    listen 443 ssl http2;
    server_name bilgiotu.com;
    root /srv/bilgiotu/current;      # atomic release target (see below)
    index index.html;

    # WordPress permalink convention with trailing slashes.
    location / {
        try_files $uri $uri/ /404.html =404;   # preserve the HTTP 404 status
    }

    # Legacy media paths. Proxy to the old host until files are moved
    # or copy them to /srv/bilgiotu/uploads and serve them directly.
    location /wp-content/uploads/ {
        # temporary legacy hosting dependency
        proxy_pass https://legacy-bilgiotu.example/;   # replace with the actual legacy host
        proxy_set_header Host legacy-bilgiotu.example;
        proxy_cache_valid 200 7d;
    }
    # Imported media copied to /uploads, if available:
    location /uploads/ {
        alias /srv/bilgiotu/uploads/;
        expires 30d;
    }

    # Legacy feed and sitemap URLs
    location = /feed       { return 301 /rss.xml; }
    location = /feed/      { return 301 /rss.xml; }
    location = /wp-sitemap.xml     { return 301 /sitemap.xml; }
    location = /sitemap_index.xml  { return 301 /sitemap.xml; }
}
```

A failed build removes `dist/`. Keep the live release in a separate directory. The following example assumes the shell exits on errors and that `/srv/bilgiotu/new` is an inactive release directory.

```sh
npm ci && npx astro build            # stop on errors (set -e)
rsync -a --delete dist/ /srv/bilgiotu/new/
ln -sfn /srv/bilgiotu/new /srv/bilgiotu/current.new && \
  mv -Tf /srv/bilgiotu/current.new /srv/bilgiotu/current
```

## Rebuild after publication

The following are deployment options. Neither trigger is enabled.

1. **Poll the latest published post.** A cron job can request `/api/sites/bilgiotu/posts/recent?take=1` and run the build and release switch when the newest `publishedAt` changes.
2. **Add a server-side webhook.** A future change could send a webhook after `PostService.Publish` succeeds.

Keep the current release if the build fails. Keep production imports separate from the rebuild process.

## Site registration and import

See `BACKEND-SETUP.md` in the parent AutoPress workspace. Run the following from this frontend directory within that workspace.

```sh
cd ../../autopress-backend
dotnet run --project src/AutoPress.Importer -- register-site \
  --site bilgiotu --name Bilgiotu --domain bilgiotu.com --language tr \
  --database "$CONNSTR"
dotnet run --project src/AutoPress.Importer -- import \
  --xml ../bilgiotu/bilgiotu.WordPress.2026-12-16.xml --site bilgiotu --dry-run \
  --report artifacts/wxr-import-bilgiotu-dry-run.json --database "$CONNSTR"
# Remove --dry-run after reviewing the dry-run report.
```

## Known content gaps

- The WXR import includes 179 attachment records. The backup has no corresponding `wp-content/uploads` files. Nginx must serve recovered files or proxy the preserved URLs to the legacy host.
- Some Open Graph and featured images refer to legacy paths that lack attachment records. The affected records omit `og:image`. See `brokenFeatured` in the import report.
- The `baskent` page retains its source `noindex,follow` metadata and is excluded from the sitemap. Tag archives also use `noindex,follow`.
- Legacy WordPress attachment-view pages such as `/yazi/resim/` are listed in the import report and have no matching frontend routes.
