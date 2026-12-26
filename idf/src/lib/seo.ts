import { useEffect } from 'react';
import { BUSINESS, SITE_URL } from './constants';

export interface SeoConfig {
  title: string;
  description: string;
  path?: string;
  image?: string;
  type?: 'website' | 'product' | 'article';
  robots?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function toAbsoluteUrl(urlOrPath: string): string {
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return `${SITE_URL}${normalized}`;
}

export function buildBreadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

/**
 * Updates page-level SEO, Open Graph, Twitter Card, canonical URL, and
 * route-specific JSON-LD structured data for SEO, AEO, and GEO.
 */
export function useSeo({
  title,
  description,
  path = '/',
  image = '/images/og.jpg',
  type = 'website',
  robots = 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1',
  jsonLd,
}: SeoConfig) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : '';

  useEffect(() => {
    const canonicalUrl = toAbsoluteUrl(path === '/' ? '/' : path.replace(/\/+$/, ''));
    const imageUrl = toAbsoluteUrl(image);

    document.title = title;
    setCanonical(canonicalUrl);
    setMetaTag('name', 'description', description);
    setMetaTag('name', 'robots', robots);

    // Open Graph
    setMetaTag('property', 'og:type', type);
    setMetaTag('property', 'og:site_name', BUSINESS.name);
    setMetaTag('property', 'og:title', title);
    setMetaTag('property', 'og:description', description);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('property', 'og:image', imageUrl);
    setMetaTag('property', 'og:locale', 'en_IN');

    // Twitter / X
    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', title);
    setMetaTag('name', 'twitter:description', description);
    setMetaTag('name', 'twitter:image', imageUrl);

    // Dynamic per-page JSON-LD
    document.head
      .querySelectorAll('script[data-dynamic-seo-jsonld="true"]')
      .forEach((node) => node.remove());

    if (jsonLdString) {
      const parsed = JSON.parse(jsonLdString);
      const schemas = Array.isArray(parsed) ? parsed : [parsed];
      schemas.forEach((schema) => {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-dynamic-seo-jsonld', 'true');
        script.textContent = JSON.stringify(schema);
        document.head.appendChild(script);
      });
    }

    return () => {
      document.head
        .querySelectorAll('script[data-dynamic-seo-jsonld="true"]')
        .forEach((node) => node.remove());
    };
  }, [title, description, path, image, type, robots, jsonLdString]);
}
