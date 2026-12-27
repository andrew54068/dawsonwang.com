import classification from '../data/article-classification.json';
import { LEVEL_SLUGS, TOPICS } from '../data/topics';
import { DEFAULT_SEARCH_MODE, parseSearchParams, type SearchMode } from './search-params';

export const ARTICLE_TYPES = [
  { slug: 'fundamentals', title: '基本觀念', blurb: '理解名詞、運作原理，以及能力與限制。' },
  { slug: 'methods', title: '方法與流程', blurb: '可以反覆運用的判斷原則與做事方法。' },
  { slug: 'tutorials', title: '實作教學', blurb: '跟著具體步驟，完成一件事。' },
  { slug: 'tools', title: '工具介紹與評測', blurb: '認識工具的能力、比較與使用限制。' },
  { slug: 'cases', title: '案例與復盤', blurb: '從真實問題、嘗試、結果與踩坑中學習。' },
  { slug: 'reflections', title: '觀點與反思', blurb: '關於工作、學習、產品與 AI 的思考。' },
  { slug: 'updates', title: '動態與紀錄', blurb: '產品更新、活動現場與當時的生活紀錄。' },
] as const;

export const FRESHNESS = [
  { slug: 'evergreen', title: '長期參考', blurb: '核心是較少依賴當下產品的原理、方法或經驗；不代表每個細節都不會改變。' },
  { slug: 'versioned', title: '版本相關', blurb: '包含特定工具、模型、操作、價格或實測結果，使用前請留意版本。' },
  { slug: 'timely', title: '時效資訊', blurb: '主要與當時的新聞、活動、優惠或公告有關。' },
] as const;

/** Levels are stored as topic slugs in DAY_TOPICS but filter as a separate axis. */
export const LEVELS = TOPICS.filter(t => LEVEL_SLUGS.includes(t.slug));

export interface ArticleClassification {
  types: string[];
  freshness: string[];
  reason: string;
  sourceHash: string;
}

export interface ArticleFilters {
  types: string[];
  levels: string[];
  topics: string[];
  freshness: string[];
  query: string;
  mode?: SearchMode;
}

export interface ArticleBrowserState extends ArticleFilters {
  mode: SearchMode;
}

export interface FilterableArticle {
  dayNumber: number;
  title: string;
  types: string[];
  topics: string[];
  freshness: string[];
}

export interface ClassificationLink {
  readonly slug: string;
  readonly title: string;
  readonly blurb: string;
  axis: 'type' | 'freshness';
  href: string;
}

export function classificationForDay(day: number): ArticleClassification | undefined {
  return (classification as Record<number, ArticleClassification>)[day];
}

export function parseArticleFilters(params: URLSearchParams): ArticleFilters {
  const values = (key: string, vocabulary: readonly { slug: string }[]): string[] => {
    const known = new Set(vocabulary.map(t => t.slug));
    return [...new Set(params.getAll(key).filter(value => known.has(value)))];
  };
  const topics = values('topic', TOPICS);
  return {
    types: values('type', ARTICLE_TYPES),
    // Links shared before levels had their own axis used ?topic=beginner.
    levels: [...new Set([...values('level', LEVELS), ...topics.filter(slug => LEVEL_SLUGS.includes(slug))])],
    topics: topics.filter(slug => !LEVEL_SLUGS.includes(slug)),
    freshness: values('freshness', FRESHNESS),
    query: parseSearchParams(params).query.slice(0, 200),
  };
}

export function parseArticleBrowserState(input: string | URLSearchParams): ArticleBrowserState {
  const params = typeof input === 'string' ? new URLSearchParams(input) : input;
  const filters = parseArticleFilters(params);
  const { mode } = parseSearchParams(params);
  return { ...filters, mode };
}

export function articleFilterQuery(filters: ArticleFilters): string {
  const params = new URLSearchParams();
  for (const value of filters.types) params.append('type', value);
  for (const value of filters.levels) params.append('level', value);
  for (const value of filters.topics) params.append('topic', value);
  for (const value of filters.freshness) params.append('freshness', value);
  const query = filters.query.trim().slice(0, 200);
  if (query) params.set('q', query);
  if (filters.mode && filters.mode !== DEFAULT_SEARCH_MODE) params.set('mode', filters.mode);
  return params.toString();
}

export function matchesArticleFacets(
  article: FilterableArticle,
  filters: Pick<ArticleFilters, 'types' | 'levels' | 'topics' | 'freshness'>,
): boolean {
  const matchesLevel = filters.levels.length === 0 || filters.levels.some(slug => article.topics.includes(slug));
  return matchesLevel && (['types', 'topics', 'freshness'] as const).every(axis =>
    filters[axis].length === 0 || filters[axis].some(slug => article[axis].includes(slug)),
  );
}

export function matchesArticleFilters(article: FilterableArticle, filters: ArticleFilters): boolean {
  return matchesArticleFacets(article, filters) && (
    !filters.query ||
    `${article.title} ${article.dayNumber}`.toLocaleLowerCase().includes(filters.query.toLocaleLowerCase())
  );
}

export function classificationLinksForDay(day: number): ClassificationLink[] {
  const value = classificationForDay(day);
  return [
    ...ARTICLE_TYPES.filter(t => value?.types.includes(t.slug)).map(t => ({ ...t, axis: 'type' as const, href: `/days?type=${t.slug}` })),
    ...FRESHNESS.filter(t => value?.freshness.includes(t.slug)).map(t => ({ ...t, axis: 'freshness' as const, href: `/days?freshness=${t.slug}` })),
  ];
}
