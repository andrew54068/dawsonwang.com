import { test, expect } from 'vitest';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadAllDays } from '../src/lib/content-loader';
import { parseManifest } from '../src/lib/parse-manifest';
import { publishedAtForManifest } from '../src/lib/publish-metadata';

test('parses full manifest with all platforms', () => {
  const raw = {
    day: 121,
    threads: {
      published_at: '2026-05-01T16:02:54.088Z',
      post_url: 'https://www.threads.com/@andrew54068/post/DXzVGSSGrEl',
      stats: { views: 16487 },
    },
    facebook: {
      published_at: '2026-05-01T16:00:00.000Z',
      post_url: 'https://www.facebook.com/permalink/123',
      stats: { reactions: 42 },
    },
    linkedin: {
      published_at: '2026-05-01T16:02:43.617Z',
      post_url: 'https://www.linkedin.com/feed/update/urn:li:activity:7456010154363281408/',
      stats: { impressions: 12, comments: 1 },
    },
  };
  const result = parseManifest(raw);
  expect(result.day).toBe(121);
  expect(result.threads?.postUrl).toBe('https://www.threads.com/@andrew54068/post/DXzVGSSGrEl');
  expect(result.threads?.stats.views).toBe(16487);
  expect(result.facebook?.stats.reactions).toBe(42);
  expect(result.linkedin?.stats.impressions).toBe(12);
});

test('handles missing platforms (early days without LinkedIn)', () => {
  const raw = {
    day: 50,
    threads: { published_at: '2026-02-19T00:00:00Z', post_url: 'https://...' },
  };
  const result = parseManifest(raw);
  expect(result.linkedin).toBeUndefined();
  expect(result.facebook).toBeUndefined();
  expect(result.threads?.stats).toEqual({});
});

test('normalizes blank published_at values to undefined without dropping the platform record', () => {
  const raw = {
    day: 44,
    threads: {
      published_at: '   ',
      post_url: 'https://www.threads.com/@andrew54068/post/DUtUFc8k9Um',
    },
  };
  const result = parseManifest(raw);
  expect(result.threads?.publishedAt).toBeUndefined();
  expect(result.threads?.postUrl).toBe('https://www.threads.com/@andrew54068/post/DUtUFc8k9Um');
  expect(result.threads?.stats).toEqual({});
});

test('returns no-stats record when stats not yet collected', () => {
  const raw = {
    day: 122,
    threads: { published_at: '2026-05-03T00:00:00Z', post_url: 'https://x' },
  };
  const result = parseManifest(raw);
  expect(result.threads?.stats).toEqual({});
});

test('reads engagement from the current `latest` snapshot format, stripping null fields', () => {
  const raw = {
    day: 87,
    threads: {
      published_at: '2026-03-28T17:04:18.752Z',
      post_url: 'https://www.threads.com/@andrew54068/post/DWbxol1mleQ',
      latest: { views: 179, likes: 4, reposts: 1, replies: null, quotes: null, follows: null, collected_at: '2026-04-17T05:54:20.114Z' },
      snapshots: [{ views: 179, interval: 'legacy', collected_at: '2026-04-17T05:54:20.114Z' }],
    },
    facebook: {
      published_at: '2026-03-28T16:00:00.000Z',
      post_url: 'https://www.facebook.com/permalink/1',
      latest: { reach: 320, reactions: 12, comments: null, shares: null, saves: null, views: null, collected_at: '2026-04-01T00:00:00Z' },
    },
    linkedin: {
      published_at: '2026-03-28T16:02:00.000Z',
      post_url: 'https://www.linkedin.com/feed/update/urn:li:activity:1/',
      latest: { impressions: 540, reactions: 3, comments: null, reposts: null, collected_at: '2026-04-01T00:00:00Z' },
    },
  };
  const result = parseManifest(raw);
  expect(result.threads?.stats).toEqual({ views: 179, likes: 4, reposts: 1 });
  expect(result.facebook?.stats).toEqual({ reach: 320, reactions: 12 });
  expect(result.linkedin?.stats).toEqual({ impressions: 540, reactions: 3 });
});

test('returns empty stats when the latest snapshot has no numbers collected yet', () => {
  const raw = {
    day: 165,
    facebook: {
      published_at: '2026-06-14T16:39:40.676Z',
      post_url: 'https://www.facebook.com/permalink/2',
      latest: { reactions: null, comments: null, shares: null, reach: null, saves: null, views: null, collected_at: null },
    },
  };
  const result = parseManifest(raw);
  expect(result.facebook?.stats).toEqual({});
});

test('prefers the current latest snapshot over a legacy stats block when both are present', () => {
  const raw = {
    day: 100,
    threads: {
      published_at: '2026-04-10T17:32:54.291Z',
      post_url: 'https://x',
      stats: { views: 11 },
      latest: { views: 9000 },
    },
  };
  const result = parseManifest(raw);
  expect(result.threads?.stats.views).toBe(9000);
});

test('tolerates unposted platform blocks with null published_at and null post_url without discarding the manifest', () => {
  const raw = {
    day: 348,
    threads: {
      published_at: '2026-12-14T19:49:49.911Z',
      post_url: 'https://www.threads.com/@dawson54068/post/DTest348',
      latest: { views: 310, likes: 9, reposts: null, replies: null, quotes: null, follows: null, collected_at: '2026-12-15T00:00:00.000Z' },
    },
    facebook: {
      published_at: null,
      post_url: null,
      latest: { reactions: null, comments: null, shares: null, reach: null, saves: null, views: null, collected_at: null },
    },
    linkedin: {
      published_at: null,
      post_url: null,
      latest: { impressions: null, reactions: null, comments: null, collected_at: null },
    },
  };
  const result = parseManifest(raw);
  expect(result.day).toBe(348);
  expect(result.threads?.publishedAt).toBe('2026-12-14T19:49:49.911Z');
  expect(result.threads?.postUrl).toBe('https://www.threads.com/@dawson54068/post/DTest348');
  expect(result.threads?.stats).toEqual({ views: 310, likes: 9 });
  expect(result.facebook).toBeUndefined();
  expect(result.linkedin).toBeUndefined();
  expect(publishedAtForManifest(result)).toBe('2026-12-14T19:49:49.911Z');
});

test('keeps platform postUrl when published_at is null while preserving publishedAt fallback order', () => {
  const day319 = parseManifest({
    day: 319,
    threads: {
      published_at: '2026-11-14T18:32:26.000Z',
      post_url: 'https://www.threads.com/@dawson54068/post/Dfu21-rEdJ7',
    },
    facebook: {
      published_at: null,
      post_url: 'https://www.facebook.com/reel/1495662035781880/',
    },
  });
  expect(day319.threads?.publishedAt).toBe('2026-11-14T18:32:26.000Z');
  expect(day319.facebook?.publishedAt).toBeUndefined();
  expect(day319.facebook?.postUrl).toBe('https://www.facebook.com/reel/1495662035781880/');
  expect(publishedAtForManifest(day319)).toBe('2026-11-14T18:32:26.000Z');

  const timestampWithoutUrl = parseManifest({
    day: 326,
    threads: { published_at: null, post_url: null },
    facebook: { published_at: null, post_url: 'https://www.facebook.com/reel/1495662035781880/' },
    linkedin: { published_at: '2026-11-21T19:20:40.000Z', post_url: null },
  });
  expect(timestampWithoutUrl.threads).toBeUndefined();
  expect(timestampWithoutUrl.facebook?.postUrl).toBe('https://www.facebook.com/reel/1495662035781880/');
  expect(timestampWithoutUrl.linkedin?.publishedAt).toBe('2026-11-21T19:20:40.000Z');
  expect(timestampWithoutUrl.linkedin?.postUrl).toBeUndefined();
  expect(publishedAtForManifest(timestampWithoutUrl)).toBe('2026-11-21T19:20:40.000Z');
});

test('loadAllDays retains day manifest when unposted platforms contain null fields', async () => {
  const tmp = await mkdtemp(path.join(tmpdir(), 'manifest-null-loader-'));
  const dayDir = path.join(tmp, 'day348');
  try {
    await mkdir(dayDir, { recursive: true });
    await writeFile(path.join(dayDir, 'source.md'), 'Day 348 測試文章\n\n測試內文內容超過十個字以上。', 'utf8');
    await writeFile(
      path.join(dayDir, 'publish-manifest.json'),
      JSON.stringify({
        day: 348,
        threads: {
          published_at: '2026-12-14T19:49:49.911Z',
          post_url: 'https://www.threads.com/@dawson54068/post/DTest348',
        },
        facebook: { published_at: null, post_url: null },
        linkedin: { published_at: null, post_url: null },
      }),
      'utf8',
    );
    const days = await loadAllDays(tmp);
    expect(days).toHaveLength(1);
    expect(days[0]?.manifest?.day).toBe(348);
    expect(publishedAtForManifest(days[0]?.manifest)).toBe('2026-12-14T19:49:49.911Z');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
