# Bilgiotu — Astro Statik Arayüz

`bilgiotu.com` için Astro 5 + TypeScript ile üretilen, tamamen statik (Nginx ile
sunulan) arayüz. İçerik kaynağı AutoPress'in **yayımlanmış Bilgiotu API sözleşmesidir**
(`GET /api/sites/bilgiotu/...`); tüm içerik derleme sırasında çekilir ve HTML'e
gömülür. Ziyaretçi tarafında yalnızca arama sayfası API'yi çağırır.

## Gereksinimler

- Node.js 20.17+ (veya 22.9+), npm
- Ayakta bir AutoPress API örneği ve içinde kayıtlı (`bilgiotu`) site + içe
  aktarılmış içerik (aşağıdaki "Site kaydı ve içe aktarma" bölümüne bakın)

## Ortam değişkenleri (bkz. `.env.example`)

| Değişken | Zaman | Açıklama |
| --- | --- | --- |
| `BILGIOTU_API_ORIGIN` | derleme | İçerik çekilen API kökeni. Örnek: `http://127.0.0.1:5099` |
| `BILGIOTU_SITE_KEY` | derleme | AutoPress site anahtarı (`bilgiotu`). Sunucu sıkı çözümler; geçersiz anaç asla varsayılan siteye (Eski Pano) düşmez. |
| `PUBLIC_SITE_URL` | derleme | Kanonik yayınevi kökeni: `https://bilgiotu.com` |
| `PUBLIC_MEDIA_ORIGIN` | derleme | `/wp-content/uploads` ve `/uploads` yollarını sunan köken. Boş = siteyle aynı kök (Nginx eşlemesi). |
| `PUBLIC_API_ORIGIN` | derleme +istemci | Arama sayfasının çağıracağı, herkese açık API kökeni. |

## Yerel çalıştırma

```sh
npm install
# Eski betikler npm 11'de engelliyse:
#   npm install-scripts approve esbuild && npm rebuild esbuild

# 1) AutoPress API'yi geçici veritabanında başlatın (bkz. backend README aşağıda)
# 2) Derleme:
BILGIOTU_API_ORIGIN=http://127.0.0.1:5099 \
BILGIOTU_SITE_KEY=bilgiotu \
PUBLIC_SITE_URL=https://bilgiotu.com \
PUBLIC_API_ORIGIN=http://127.0.0.1:5099 \
npx astro build
# Çıktı: dist/ (≈2500 sayfa: yazılar, sayfalar, kategori/etiket arşivleri,
# sayfalamalar, sitemap.xml, rss.xml, robots.txt, 404.html)
```

Gerekli içerik çekilemezse (API kapalı, site anahtarı yanlış, sıfır yayımlı
yazı) **derleme hata verir ve boştan çıkar** (`exit 1`); yarım/boş site üretilmez.

## Nginx dağıtımı (statik)

`dist/` içeriğini yayın dizinine alın ve:

```nginx
server {
    listen 443 ssl http2;
    server_name bilgiotu.com;
    root /srv/bilgiotu/current;      # atomik swap hedefi (aşağıya bakın)
    index index.html;

    # WordPress kalıcı bağlantı geleneği: dizinler / ile biter.
    location / {
        try_files $uri $uri/ /404.html =404;   # gerçek 404 durumu korunur
    }

    # Eski medya yolları: dosyalar taşınana kadar eski sunucuya yönlendirin
    # veya /srv/bilgiotu/uploads altına kopyalayıp doğrudan sunun.
    location /wp-content/uploads/ {
        # geçici: miras barındırma bağımlılığı
        proxy_pass https://legacy-bilgiotu.example/;   # gerçek miras host ile değiştirin
        proxy_set_header Host legacy-bilgiotu.example;
        proxy_cache_valid 200 7d;
    }
    # İçe aktarıp /uploads altında kopyalanan medya (varsa):
    location /uploads/ {
        alias /srv/bilgiotu/uploads/;
        expires 30d;
    }

    # Eski besleme adresleri
    location = /feed       { return 301 /rss.xml; }
    location = /feed/      { return 301 /rss.xml; }
    location = /wp-sitemap.xml     { return 301 /sitemap.xml; }
    location = /sitemap_index.xml  { return 301 /sitemap.xml; }
}
```

Başarısız derleme `dist/` dizinini siler; bu yüzden **çalışan yayını asla
doğrudan `dist/` ile ezmediğinizden emin olun**. Önerilen atomik swap:

```sh
npm ci && npx astro build            # hata olursa durur (set -e)
rsync -a --delete dist/ /srv/bilgiotu/new/
ln -sfn /srv/bilgiotu/new /srv/bilgiotu/current.new && \
  mv -Tf /srv/bilgiotu/current.new /srv/bilgiotu/current
```

## Yayınlama tetikleyicisi (yalnızca dokümantasyon — ETKİN DEĞİL)

AutoPress'te yeni bir yazı yayımlandığında arayüzü yeniden derletmek için iki
kabul edilebilir yol:

1. **RSS/son-dakika yoklaması (önerilen, basit):** Bilgiotu API'sinin
   `/api/sites/bilgiotu/posts/recent?take=1` ucunu periyodik yoklayan bir cron
   işi, en yeni `publishedAt` değerini saklanan değerden farklı görürse derleme
   + atomik swap betiğini çalıştırır.
2. **Sunucu tarafı kancası:** `PostService.Publish` sonrası bir webhook'u
   bilgilendirecek şekilde genişletilebilir; şu an böyle bir kanca yok ve bu
   çalışma kapsamında eklenmedi/etkinleştirilmedi.

Her iki durumda da derleme başarısızsa mevcut yayın korunmalı (yukarıdaki swap)
ve üretim veritabanında asla otomatik içe aktarma yapılmamalıdır.

## Site kaydı ve içe aktarma (backend tarafı)

Ayrıntılar: `../../BACKEND-SETUP.md` (bilgiotu kurulum rehberi). Özet:

```sh
cd ../../autopress-backend
dotnet run --project src/AutoPress.Importer -- register-site \
  --site bilgiotu --name Bilgiotu --domain bilgiotu.com --language tr \
  --database "$CONNSTR"
dotnet run --project src/AutoPress.Importer -- import \
  --xml ../bilgiotu/bilgiotu.WordPress.2026-12-16.xml --site bilgiotu --dry-run \
  --report artifacts/wxr-import-bilgiotu-dry-run.json --database "$CONNSTR"
# kuru sonuç doğrulandıysa --dry-run bayrağını kaldırın
```

## Bilinen içerik boşlukları

- **Medya dosyaları yedekte yok:** WXR içe aktarımı 179 ek kaydı içeriyor ancak
  yedek arşivi hiçbir `wp-content/uploads` dosyası taşımıyor. Tüm medya URL'leri
  `/wp-content/uploads/...` olarak kök-göreli yazılır ve Nginx'in bu yolu sunmasına
  (miras host'a proxy veya dosyaların kopyalanması) bağımlıdır.
- OG/özellikli görsellerin bir kısmı ek kaydı olmayan eski dosyalara işaret eder;
  bu kayıtlarda `og:image` boş kalır (raporda `brokenFeatured`).
- `baskent` sayfası `noindex,follow` metaetiquetiyle yayımlanır ve site
  haritasından çıkarılır (kaynak sitedeki robots meta korunur).
- Etiket arşivleri `noindex,follow` olarak üretilir.
- Ekin görüntüleme sayfaları (`/yazi/resim/` biçimindeki WP attachment linkleri)
  korunmaz; içe alma raporunda listelenir.
