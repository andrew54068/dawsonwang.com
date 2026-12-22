import { getCollection } from 'astro:content';
import { SITE_URL } from '../lib/seo';
import { topicsWithPosts, daysForTopic } from '../lib/topics';
import { latestDefinedPublishedAt, publishedAtForManifest } from '../lib/publish-metadata';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function entry(path: string, priority: string, changefreq: string, lastmod?: string): string {
  const loc = `${SITE_URL}${path}`;
  return [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${escapeXml(lastmod)}</lastmod>` : '',
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ].filter(Boolean).join('\n');
}

export async function GET(): Promise<Response> {
  const days = await getCollection('days');
  const validDayNumbers = days.map(day => day.data.dayNumber);
  const topics = topicsWithPosts(validDayNumbers);
  const dayPublishedAtByNumber = new Map(days.map(day => [day.data.dayNumber, publishedAtForManifest(day.data.manifest)]));
  const latestPublishedAt = latestDefinedPublishedAt(dayPublishedAtByNumber.values());
  const topicPublishedAt = (slug: string): string | undefined => latestDefinedPublishedAt(
    daysForTopic(slug, validDayNumbers).map(dayNumber => dayPublishedAtByNumber.get(dayNumber))
  );

  const urls = [
    entry('/', '1.0', 'weekly'),
    entry('/cases', '0.9', 'weekly'),
    entry('/projects', '0.9', 'weekly'),
    entry('/speaking', '0.9', 'weekly'),
    entry('/tech-profile', '0.9', 'monthly'),
    entry('/business-registration', '0.7', 'yearly'),
    entry('/days', '0.9', 'daily', latestPublishedAt),
    entry('/topics', '0.7', 'weekly', latestPublishedAt),
    entry('/rss.xml', '0.6', 'daily', latestPublishedAt),
    ...topics.map(topic => entry(`/topics/${topic.slug}`, '0.7', 'weekly', topicPublishedAt(topic.slug))),
    ...days
      .sort((a, b) => b.data.dayNumber - a.data.dayNumber)
      .map(day => {
        const publishedAt = publishedAtForManifest(day.data.manifest);
        return entry(`/day/${day.data.dayNumber}`, '0.8', 'monthly', publishedAt);
      }),
  ];

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
}
