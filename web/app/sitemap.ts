import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { projects } from '@/data/projects';
import { projectDetailComponents } from '@/components/projects/detail';

const BASE_URL = 'https://roman-fard.vercel.app';

const staticPaths = [
  '',
  '/about',
  '/projects',
  '/research',
  '/services',
  '/contact',
  '/imprint',
  '/privacy',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...staticPaths,
    ...projects
      .filter((p) => p.slug in projectDetailComponents)
      .map((p) => `/projects/${p.slug}`),
  ];

  return paths.map((path) => ({
    url: `${BASE_URL}/${routing.defaultLocale}${path}`,
    lastModified: new Date(),
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [locale, `${BASE_URL}/${locale}${path}`])
      ),
    },
  }));
}