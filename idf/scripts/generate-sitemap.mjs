/**
 * Generates dist/sitemap.xml and dist/robots.txt from the real routes in
 * src/App.tsx plus every category and product in public/catalog.json.
 *
 * Also automatically replaces the canonical domain placeholder inside
 * dist/index.html, dist/llms.txt, and dist/llms-full.txt when SITE_URL,
 * VITE_SITE_URL, or VERCEL_PROJECT_PRODUCTION_URL is set.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const DEFAULT_FALLBACK_URL = 'https://www.indesignfabrics.com';

function resolveSiteUrl() {
  const candidate =
    process.env.SITE_URL ||
    process.env.VITE_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : '') ||
    DEFAULT_FALLBACK_URL;

  const trimmed = candidate.trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const siteUrl = resolveSiteUrl();
const today = new Date().toISOString().slice(0, 10);

// Real public routes from src/App.tsx
const staticRoutes = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/shop', priority: '0.95', changefreq: 'daily' },
  { path: '/collections', priority: '0.9', changefreq: 'weekly' },
  { path: '/lookbook', priority: '0.85', changefreq: 'weekly' },
  { path: '/about', priority: '0.8', changefreq: 'monthly' },
  { path: '/reviews', priority: '0.8', changefreq: 'weekly' },
  { path: '/visit', priority: '0.8', changefreq: 'monthly' },
  { path: '/contact', priority: '0.75', changefreq: 'monthly' },
];

// Category slugs matching src/lib/categories.ts
const DEFAULT_CATEGORIES = [
  { slug: 'bridal' },
  { slug: 'heritage' },
  { slug: 'contemporary' },
  { slug: 'dyeable-fabrics' },
  { slug: 'printed' },
  { slug: 'plain' },
  { slug: 'imported-fabrics' },
  { slug: 'brocade' },
  { slug: 'handprint-fabrics' },
];

const categoryRoutes = DEFAULT_CATEGORIES.map((c) => ({
  path: `/shop/${c.slug}`,
  priority: '0.85',
  changefreq: 'weekly',
}));

let productRoutes = [];
try {
  const catalog = JSON.parse(readFileSync('public/catalog.json', 'utf8'));
  productRoutes = (catalog.items ?? [])
    .filter((item) => item?.id)
    .map((item) => {
      const rawImg = item.image || '';
      const imgUrl = rawImg
        ? /^https?:\/\//i.test(rawImg)
          ? rawImg
          : `${siteUrl}${rawImg.startsWith('/') ? rawImg : `/${rawImg}`}`
        : '';
      return {
        path: `/shop/product/${item.id}`,
        priority: '0.8',
        changefreq: 'weekly',
        image: imgUrl,
        title: item.name || item.id,
      };
    });
} catch (err) {
  console.warn('generate-sitemap: could not read catalog.json —', err.message);
}

const routes = [...staticRoutes, ...categoryRoutes, ...productRoutes];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${routes
  .map((r) => {
    const imageBlock = r.image
      ? `\n    <image:image>\n      <image:loc>${escapeXml(r.image)}</image:loc>\n      <image:title>${escapeXml(r.title)}</image:title>\n    </image:image>`
      : '';
    return `  <url>
    <loc>${escapeXml(`${siteUrl}${r.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${r.changefreq}</changefreq>
    <priority>${r.priority}</priority>${imageBlock}
  </url>`;
  })
  .join('\n')}
</urlset>
`;

const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /account
Disallow: /checkout
Disallow: /login
Disallow: /wishlist

# Explicitly welcome AI Search & Answer Engine crawlers (GEO / AEO)
User-agent: GPTBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: anthropic-ai
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

User-agent: CCBot
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
`;

function rewriteDomainInFile(filePath) {
  if (!existsSync(filePath) || siteUrl === DEFAULT_FALLBACK_URL) return;
  const content = readFileSync(filePath, 'utf8');
  const updated = content.replaceAll(DEFAULT_FALLBACK_URL, siteUrl);
  if (updated !== content) {
    writeFileSync(filePath, updated);
    console.log(`Domain synced in ${filePath} -> ${siteUrl}`);
  }
}

if (existsSync('dist')) {
  writeFileSync('dist/sitemap.xml', xml);
  writeFileSync('dist/robots.txt', robots);
  rewriteDomainInFile('dist/index.html');
  rewriteDomainInFile('dist/llms.txt');
  rewriteDomainInFile('dist/llms-full.txt');
  console.log(`Sitemap written: ${routes.length} URLs at ${siteUrl}`);
} else {
  console.warn('generate-sitemap: no dist/ folder — run after vite build');
}
