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
    root /var/www/bilgiotu/published/current;  # atomic release target
    index index.html;

    # WordPress permalink convention with trailing slashes.
    location / {
        try_files $uri $uri/ =404;
    }
    error_page 404 /404.html;
    location = /404.html { internal; }

    # Legacy media paths. Proxy to the old host until files are moved
    # or copy them to /srv/bilgiotu/uploads and serve them directly.
    location /wp-content/uploads/ {
        # temporary legacy hosting dependency
        proxy_pass https://legacy-bilgiotu.example;   # preserve the original request path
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

A failed build can remove `dist/`. GitHub Actions keeps the live release in a separate directory.

## GitHub Actions releases

`npm test` builds against a local fixture API and checks representative routes, canonical URLs, feeds, sitemap exclusions, and build failure when content is unavailable. The workflow runs that test on pull requests and version tag pushes, and can be started manually. Pushing `main` together with a release tag triggers only the tag run.

Before enabling production deployment, register and import Bilgiotu on the production API. Configure Nginx and TLS on the target and give the deployment user write access to `/home/autopress`. Keep persistent media outside the release directories.

Set repository variables `BILGIOTU_API_ORIGIN`, `BILGIOTU_PUBLIC_API_ORIGIN`, `BILGIOTU_DEPLOY_HOST`, and `BILGIOTU_DEPLOY_USER`. Set `BILGIOTU_PUBLIC_MEDIA_ORIGIN` if serving uploads on a separate domain. Configure the `DEPLOY_SSH_KEY` and `DEPLOY_KNOWN_HOSTS` secrets and verify the host key. Set `BILGIOTU_DEPLOY_ENABLED=true` after confirming the production API and target are ready.

Push a tag matching the package version, such as `v0.1.0`. Tags pushed before deployment is enabled run tests only. Once configured, dispatch the workflow against the existing tag using `gh workflow run deploy.yml --ref v0.1.0`.

A successful deployment stages the tagged build under `/home/autopress` and promotes it to a versioned directory under `/var/www/bilgiotu/published/releases`. Nginx follows `/var/www/bilgiotu/published/current`. Install `scripts/promote-release.sh` and `scripts/prune-releases.sh` as `/home/autopress/.ssh/bilgiotu-promote-release` and `/home/autopress/.ssh/bilgiotu-prune-releases`, and give the deploy account ownership of the dedicated `published` directory. The installer promotes the new build and then retains only the active release and the previous distinct version under both roots. To roll back, set `previous_release` to the target of `/var/www/bilgiotu/published/previous` and run on the server:

```sh
ln -s "$previous_release" /var/www/bilgiotu/published/.rollback &&
  mv -Tf /var/www/bilgiotu/published/.rollback /var/www/bilgiotu/published/current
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
- Approved comments are rendered on article pages (threaded replies included, plain text, HTML-escaped by the frontend). New comment submission is disabled by design (`POST /comments` returns 501).
- The 42 approved comments attached to the `ziyaretci-defteri` PAGE in the export are not imported: comments currently bind to posts only (report field `comments.notImportedUnsupportedParent`). Adding page-comment support is a separate decision if the guestbook should stay alive.
- The build also fetches `/comments`; an API without the comments endpoint fails the build loudly (an API with zero comments builds normally).
