import type { MetadataRoute } from 'next';

const CATEGORIES = [
  'restaurants',
  'groceries',
  'coffee',
  'flowers',
  'pharmacy',
  'pets',
  'market',
  'cosmetics',
];

const STORES = [
  'dodo-pizza',
  'paul-bakery',
  'qala-lavka',
  'sakura-asian',
  'amelie-flowers',
  'qala-roastery',
  'europharma',
  'zoo-planet',
  'glow-cosmetics',
  'qala-home-market',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://myqala.kz';
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const lang of ['ru', 'kz']) {
    entries.push(
      { url: `${base}/${lang}`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
      { url: `${base}/${lang}/categories`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
      { url: `${base}/${lang}/become-partner`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
      { url: `${base}/${lang}/become-courier`, lastModified: now, changeFrequency: 'weekly', priority: 0.7 }
    );
    for (const cat of CATEGORIES) {
      entries.push({
        url: `${base}/${lang}/${cat}`,
        lastModified: now,
        changeFrequency: 'hourly',
        priority: 0.85,
      });
    }
    for (const st of STORES) {
      entries.push({
        url: `${base}/${lang}/store/${st}`,
        lastModified: now,
        changeFrequency: 'hourly',
        priority: 0.8,
      });
    }
  }

  return entries;
}
