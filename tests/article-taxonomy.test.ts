import { expect, test } from 'vitest';
import {
  ARTICLE_TYPES,
  FRESHNESS,
  classificationForDay,
  matchesArticleFacets,
  matchesArticleFilters,
  parseArticleBrowserState,
  parseArticleFilters,
  articleFilterQuery,
} from '../src/lib/article-taxonomy';

test('article types and freshness are separate vocabularies', () => {
  expect(ARTICLE_TYPES).toHaveLength(7);
  expect(FRESHNESS).toHaveLength(3);
  expect(ARTICLE_TYPES.find(t => t.slug === 'fundamentals')?.title).toBe('基本觀念');
});

test('filter URLs ignore invalid values and deduplicate valid values', () => {
  expect(parseArticleFilters(new URLSearchParams('type=fundamentals&type=bogus&type=fundamentals&topic=local-llm&freshness=evergreen&q= 量化 '))).toEqual({
    types: ['fundamentals'], levels: [], topics: ['local-llm'], freshness: ['evergreen'], query: '量化',
  });
  const filters = parseArticleFilters(new URLSearchParams('type=methods&type=fundamentals&topic=security&q=權限'));
  expect(parseArticleFilters(new URLSearchParams(articleFilterQuery(filters)))).toEqual(filters);
});

test('filter values are case sensitive and search input is bounded', () => {
  const filters = parseArticleFilters(new URLSearchParams(`type=Fundamentals&topic=<script>&q=${'a'.repeat(250)}`));
  expect(filters.types).toEqual([]);
  expect(filters.topics).toEqual([]);
  expect(filters.query).toHaveLength(200);
});

const record = { dayNumber: 1, title: 'Q4 Q8 FP16 差在哪', topics: ['local-llm', 'model-fundamentals'], types: ['fundamentals'], freshness: ['evergreen', 'versioned'] };
const empty = { types: [], levels: [], topics: [], freshness: [], query: '' };

test('OR within an axis and AND between axes, including mixed freshness', () => {
  expect(matchesArticleFilters(record, { ...empty, types: ['fundamentals', 'tools'], topics: ['security', 'local-llm'], freshness: ['evergreen'] })).toBe(true);
  expect(matchesArticleFilters(record, { ...empty, types: ['tools'], topics: ['local-llm'] })).toBe(false);
  expect(matchesArticleFilters(record, { ...empty, freshness: ['versioned'], query: 'fp16' })).toBe(true);
  expect(matchesArticleFilters(record, { ...empty, query: '不存在' })).toBe(false);
});

test('reading level narrows other axes, and old topic links still select it', () => {
  const article = { ...record, topics: ['security', 'beginner'] };
  const filters = parseArticleFilters(new URLSearchParams('topic=security&level=beginner'));
  expect(matchesArticleFilters(article, filters)).toBe(true);
  expect(matchesArticleFilters({ ...article, topics: ['security', 'advanced'] }, filters)).toBe(false);
  expect(matchesArticleFilters({ ...article, topics: ['agents', 'beginner'] }, filters)).toBe(false);

  const legacy = parseArticleFilters(new URLSearchParams('topic=beginner&topic=security'));
  expect(legacy).toEqual(filters);
  expect(articleFilterQuery(legacy)).toBe('level=beginner&topic=security');
});

test('new articles without editorial tags remain visible without inventing long-term value', () => {
  expect(classificationForDay(99999)).toBeUndefined();
  const unreviewed = { dayNumber: 99999, title: '新文章', topics: ['agents'], types: [], freshness: [] };
  expect(matchesArticleFilters(unreviewed, empty)).toBe(true);
  expect(matchesArticleFilters(unreviewed, { ...empty, freshness: ['evergreen'] })).toBe(false);
  expect(matchesArticleFilters(unreviewed, { ...empty, topics: ['agents'] })).toBe(true);
});

test('combined facets + q + mode round-trip and omit default keyword mode', () => {
  const semanticState = parseArticleBrowserState(
    '?type=fundamentals&topic=local-llm&freshness=evergreen&q=量化&mode=semantic',
  );
  expect(semanticState).toEqual({
    types: ['fundamentals'],
    levels: [],
    topics: ['local-llm'],
    freshness: ['evergreen'],
    query: '量化',
    mode: 'semantic',
  });
  const semanticQuery = articleFilterQuery(semanticState);
  expect(semanticQuery).toBe(
    'type=fundamentals&topic=local-llm&freshness=evergreen&q=%E9%87%8F%E5%8C%96&mode=semantic',
  );
  expect(parseArticleBrowserState(semanticQuery)).toEqual(semanticState);

  const keywordState = parseArticleBrowserState('?type=methods&q=MCP&mode=keyword');
  expect(keywordState).toEqual({
    types: ['methods'],
    levels: [],
    topics: [],
    freshness: [],
    query: 'MCP',
    mode: 'keyword',
  });
  expect(articleFilterQuery(keywordState)).toBe('type=methods&q=MCP');
});

test('normalizes legacy /search ?keywords=...&type=semantic aliases without colliding with ARTICLE_TYPES', () => {
  const legacyOnly = parseArticleBrowserState('?keywords=自動化&type=semantic');
  expect(legacyOnly).toEqual({
    types: [],
    levels: [],
    topics: [],
    freshness: [],
    query: '自動化',
    mode: 'semantic',
  });
  expect(articleFilterQuery(legacyOnly)).toBe('q=%E8%87%AA%E5%8B%95%E5%8C%96&mode=semantic');

  const mixedWithTaxonomyType = parseArticleBrowserState('?type=fundamentals&type=semantic&query=本地模型');
  expect(mixedWithTaxonomyType).toEqual({
    types: ['fundamentals'],
    levels: [],
    topics: [],
    freshness: [],
    query: '本地模型',
    mode: 'semantic',
  });
  expect(articleFilterQuery(mixedWithTaxonomyType)).toBe(
    'type=fundamentals&q=%E6%9C%AC%E5%9C%B0%E6%A8%A1%E5%9E%8B&mode=semantic',
  );
});

test('matchesArticleFacets checks facet axes independently of literal title matching', () => {
  expect(
    matchesArticleFacets(record, { types: ['fundamentals'], levels: [], topics: ['local-llm'], freshness: ['evergreen'] }),
  ).toBe(true);
  expect(
    matchesArticleFacets(record, { types: ['tutorials'], levels: [], topics: ['local-llm'], freshness: ['evergreen'] }),
  ).toBe(false);
});

test('article-browser helpers extract Pagefind days, sanitize excerpts, and summarize state', async () => {
  const {
    dayFromKeywordHit,
    formatFilterSummary,
    hasActiveFacets,
    hasActiveFilters,
    hasLegacySearchAliases,
    safePagefindExcerptHtml,
    semanticTopKForState,
  } = await import('../src/lib/article-browser');

  expect(dayFromKeywordHit({ url: '/day/186/', excerpt: 'FP16', meta: { day: '186' } })).toBe(186);
  expect(dayFromKeywordHit({ url: '/day/42', excerpt: 'MCP' })).toBe(42);
  expect(dayFromKeywordHit({ url: '/projects/', excerpt: '作品集' })).toBeNull();

  expect(safePagefindExcerptHtml('串接 <mark>MCP</mark> 與 <a href="/x">link</a>')).toBe(
    '串接 <mark>MCP</mark> 與 &lt;a href="/x"&gt;link&lt;/a&gt;',
  );

  expect(hasLegacySearchAliases('?keywords=自動化')).toBe(true);
  expect(hasLegacySearchAliases('?type=semantic&q=mcp')).toBe(true);
  expect(hasLegacySearchAliases('?type=fundamentals&q=mcp')).toBe(false);
  expect(hasLegacySearchAliases('?q=mcp&mode=semantic')).toBe(false);

  expect(formatFilterSummary(parseArticleBrowserState('?type=cases'))).toBe('案例與復盤');
  expect(formatFilterSummary(parseArticleBrowserState('?type=fundamentals&q=量化&mode=semantic'))).toBe(
    '基本觀念 × 語意：量化',
  );

  expect(hasActiveFilters(parseArticleBrowserState(''))).toBe(false);
  expect(hasActiveFilters(parseArticleBrowserState('?mode=semantic'))).toBe(false);
  expect(hasActiveFilters(parseArticleBrowserState('?type=fundamentals'))).toBe(true);
  expect(hasActiveFilters(parseArticleBrowserState('?q=mcp'))).toBe(true);

  expect(hasActiveFacets(parseArticleBrowserState('?q=mcp&mode=semantic'))).toBe(false);
  expect(semanticTopKForState(parseArticleBrowserState('?q=mcp&mode=semantic'))).toBe(30);
  expect(semanticTopKForState(parseArticleBrowserState('?type=fundamentals&q=mcp&mode=semantic'))).toBe(100);
  expect(semanticTopKForState(parseArticleBrowserState('?topic=local-llm&q=mcp&mode=semantic'))).toBe(100);
  expect(semanticTopKForState(parseArticleBrowserState('?freshness=evergreen&q=mcp&mode=semantic'))).toBe(100);
});
