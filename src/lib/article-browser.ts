import {
  ARTICLE_TYPES,
  FRESHNESS,
  LEVELS,
  articleFilterQuery,
  matchesArticleFacets,
  matchesArticleFilters,
  parseArticleBrowserState,
  type ArticleBrowserState,
  type FilterableArticle,
} from './article-taxonomy';
import { loadPagefind, type KeywordHit } from './keyword-search-client';
import { semanticSearch, warmUpSemantic, type SemanticHit } from './semantic-search-client';
import { DEFAULT_SEARCH_MODE, parseSearchParams, type SearchMode } from './search-params';
import { TOPICS } from '../data/topics';

const KEYWORD_DEBOUNCE_MS = 120;
const SEMANTIC_DEBOUNCE_MS = 350;
const PAGEFIND_MAX_RESULTS = 50;
const SEMANTIC_TOP_K = 30;
const SEMANTIC_FACETED_TOP_K = 100;

interface ArticleRow {
  element: HTMLElement;
  article: FilterableArticle;
}

interface CachedKeywordHits {
  query: string;
  matchedDays: Set<number>;
  excerptByDay: Map<number, string>;
}

interface CachedSemanticHits {
  query: string;
  topK: number;
  hits: SemanticHit[];
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function safePagefindExcerptHtml(raw: string): string {
  return raw
    .replace(/<mark>/g, '\u0000MARK_OPEN\u0000')
    .replace(/<\/mark>/g, '\u0000MARK_CLOSE\u0000')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u0000MARK_OPEN\u0000/g, '<mark>')
    .replace(/\u0000MARK_CLOSE\u0000/g, '</mark>');
}

export function dayFromKeywordHit(hit: KeywordHit): number | null {
  const fromMeta = Number.parseInt(hit.meta?.day ?? '', 10);
  if (Number.isFinite(fromMeta) && fromMeta > 0) return fromMeta;
  const match = hit.url.match(/\/day\/([1-9]\d*)(?:\/|$|\?|#)/);
  if (!match) return null;
  const fromUrl = Number.parseInt(match[1], 10);
  return Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : null;
}

export function hasLegacySearchAliases(rawSearch: string): boolean {
  const params = new URLSearchParams(rawSearch);
  if (params.has('keywords') || params.has('query')) return true;
  return !params.has('mode') && parseSearchParams(params).mode === 'semantic';
}

export function formatFilterSummary(state: ArticleBrowserState): string {
  const groups = [[state.types, ARTICLE_TYPES], [state.levels, LEVELS], [state.topics, TOPICS], [state.freshness, FRESHNESS]] as const;
  const descriptions = groups
    .filter(([values]) => values.length)
    .map(([values, vocabulary]) => values.map(slug => vocabulary.find(t => t.slug === slug)?.title).join(' 或 '));
  if (state.query) {
    descriptions.push(`${state.mode === 'semantic' ? '語意' : '關鍵字'}：${state.query}`);
  }
  return descriptions.join(' × ');
}

export function hasActiveFacets(
  state: Pick<ArticleBrowserState, 'types' | 'levels' | 'topics' | 'freshness'>,
): boolean {
  return Boolean(state.types.length || state.levels.length || state.topics.length || state.freshness.length);
}

export function semanticTopKForState(
  state: Pick<ArticleBrowserState, 'types' | 'levels' | 'topics' | 'freshness'>,
): number {
  return hasActiveFacets(state) ? SEMANTIC_FACETED_TOP_K : SEMANTIC_TOP_K;
}

export function hasActiveFilters(state: ArticleBrowserState): boolean {
  return Boolean(state.query || hasActiveFacets(state));
}

export function setupArticleBrowser(root: HTMLElement): void {
  const form = root.querySelector<HTMLFormElement>('form')!;
  const query = form.querySelector<HTMLInputElement>('[name="q"]')!;
  const checkboxes = [...form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')];
  const modeRadios = [...form.querySelectorAll<HTMLInputElement>('input[name="mode"]')];
  const rows: ArticleRow[] = [...root.querySelectorAll<HTMLElement>('[data-article-row]')].map(element => ({
    element,
    article: JSON.parse(element.dataset.articleRow!) as FilterableArticle,
  }));
  const rowByDay = new Map<number, ArticleRow>(rows.map(row => [row.article.dayNumber, row]));
  const postList = root.querySelector<HTMLElement>('.post-list') ?? rows[0]?.element.parentElement ?? null;
  const list = root.querySelector<HTMLElement>('[data-filter-results]')!;
  const empty = root.querySelector<HTMLElement>('[data-filter-empty]')!;
  const emptyHint = empty.querySelector<HTMLElement>('[data-empty-hint]') ?? empty.querySelector<HTMLElement>('p');
  const defaultEmptyHint = emptyHint?.textContent ?? '試著少選一組條件，或換個標題關鍵字。';
  const resultCount = root.querySelector<HTMLElement>('[data-result-count]')!;
  const filterSummary = root.querySelector<HTMLElement>('[data-filter-summary]')!;
  const statusEl = root.querySelector<HTMLElement>('#search-status');
  const shareBtn = root.querySelector<HTMLButtonElement>('#share-link');

  let debounceTimer: number | undefined;
  let shareResetTimer: number | undefined;
  let requestSeq = 0;
  let isReordered = false;
  let semanticWarmed = false;
  let cachedKeywordHits: CachedKeywordHits | null = null;
  let cachedSemanticHits: CachedSemanticHits | null = null;

  function setMode(mode: SearchMode): void {
    for (const radio of modeRadios) {
      radio.checked = radio.value === mode;
    }
  }

  function setStatus(text: string): void {
    if (statusEl) statusEl.textContent = text;
  }

  function setEmptyMessage(text = defaultEmptyHint): void {
    if (emptyHint) emptyHint.textContent = text;
  }

  function refreshShareButton(state: ArticleBrowserState): void {
    if (!shareBtn) return;
    shareBtn.disabled = !hasActiveFilters(state);
    if (!shareResetTimer) shareBtn.textContent = '複製搜尋連結';
  }

  function clearRowDecorations(): void {
    for (const { element } of rows) {
      element
        .querySelectorAll('.post-excerpt, [data-semantic-score], [data-semantic-tags]')
        .forEach(node => node.remove());
    }
  }

  function restoreOriginalOrder(): void {
    if (!isReordered || !postList) return;
    for (const { element } of rows) {
      postList.appendChild(element);
    }
    isReordered = false;
  }

  function updateCountAndVisibility(count: number): void {
    resultCount.textContent = `共 ${count} 篇文章`;
    empty.hidden = count !== 0;
    list.hidden = count === 0;
  }

  function applyKeywordWithPagefind(state: ArticleBrowserState, hits: CachedKeywordHits): void {
    restoreOriginalOrder();
    clearRowDecorations();
    setEmptyMessage();
    let count = 0;
    for (const { element, article } of rows) {
      const titleOrDayMatch = matchesArticleFilters(article, state);
      const bodyMatch = hits.matchedDays.has(article.dayNumber) && matchesArticleFacets(article, state);
      const visible = titleOrDayMatch || bodyMatch;
      element.hidden = !visible;
      if (visible) {
        count++;
        const excerpt = hits.excerptByDay.get(article.dayNumber);
        if (excerpt) {
          element
            .querySelector<HTMLElement>('.post-title')
            ?.insertAdjacentHTML('beforeend', `<span class="post-excerpt">${safePagefindExcerptHtml(excerpt)}</span>`);
        }
      }
    }
    updateCountAndVisibility(count);
  }

  function applySemanticHits(state: ArticleBrowserState, hits: SemanticHit[]): void {
    clearRowDecorations();
    setEmptyMessage();
    const matchedRows: Array<{ row: ArticleRow; hit: SemanticHit }> = [];
    const seenDays = new Set<number>();
    for (const hit of hits) {
      if (seenDays.has(hit.doc.day)) continue;
      const row = rowByDay.get(hit.doc.day);
      if (!row || !matchesArticleFacets(row.article, state)) continue;
      seenDays.add(hit.doc.day);
      matchedRows.push({ row, hit });
    }
    matchedRows.sort((a, b) => b.hit.score - a.hit.score || b.row.article.dayNumber - a.row.article.dayNumber);

    for (const { element, article } of rows) {
      element.hidden = !seenDays.has(article.dayNumber);
    }

    if (postList && matchedRows.length > 0) {
      for (const { row } of matchedRows) {
        postList.appendChild(row.element);
      }
      isReordered = true;
    }

    for (const { row, hit } of matchedRows) {
      if (hit.doc.snippet) {
        row.element
          .querySelector<HTMLElement>('.post-title')
          ?.insertAdjacentHTML('beforeend', `<span class="post-excerpt">${escapeHtml(hit.doc.snippet)}</span>`);
      }
      let tagsEl = row.element.querySelector<HTMLElement>('.post-tags');
      if (!tagsEl) {
        tagsEl = document.createElement('span');
        tagsEl.className = 'post-tags';
        tagsEl.dataset.semanticTags = 'true';
        row.element.appendChild(tagsEl);
      }
      tagsEl.insertAdjacentHTML(
        'afterbegin',
        `<span class="tag tag-teal" data-semantic-score>相似度 ${(hit.score * 100).toFixed(0)}%</span>`,
      );
    }

    updateCountAndVisibility(matchedRows.length);
    setStatus(`找到 ${matchedRows.length} 篇相近文章 · 語意`);
  }

  async function runKeywordEnhancement(state: ArticleBrowserState, seq: number): Promise<void> {
    try {
      const pf = await loadPagefind();
      if (seq !== requestSeq) return;
      const search = await pf.search(state.query);
      if (seq !== requestSeq) return;
      const loaded = await Promise.all(search.results.slice(0, PAGEFIND_MAX_RESULTS).map(r => r.data()));
      if (seq !== requestSeq) return;
      const matchedDays = new Set<number>();
      const excerptByDay = new Map<number, string>();
      for (const hit of loaded) {
        const day = dayFromKeywordHit(hit);
        if (day === null || matchedDays.has(day)) continue;
        matchedDays.add(day);
        if (hit.excerpt) excerptByDay.set(day, hit.excerpt);
      }
      cachedKeywordHits = { query: state.query, matchedDays, excerptByDay };
      applyKeywordWithPagefind(state, cachedKeywordHits);
    } catch {
      // Pagefind bundle is absent in dev mode; leave synchronous title/day matches intact.
    }
  }

  async function runSemanticSearch(state: ArticleBrowserState, seq: number): Promise<void> {
    try {
      empty.hidden = true;
      if (!semanticWarmed) {
        setStatus('正在載入語意索引…');
        await warmUpSemantic();
        if (seq !== requestSeq) return;
        semanticWarmed = true;
      }
      setStatus('語意比對中…');
      const topK = semanticTopKForState(state);
      const hits = await semanticSearch(state.query, topK);
      if (seq !== requestSeq) return;
      cachedSemanticHits = { query: state.query, topK, hits };
      applySemanticHits(state, hits);
    } catch (err) {
      if (seq !== requestSeq) return;
      const message = err instanceof Error ? err.message : '語意搜尋失敗';
      clearRowDecorations();
      restoreOriginalOrder();
      for (const { element } of rows) element.hidden = true;
      setEmptyMessage(message);
      updateCountAndVisibility(0);
      setStatus(message);
    }
  }

  function render(syncForm = false): void {
    if (debounceTimer) {
      window.clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
    const seq = ++requestSeq;
    const state = parseArticleBrowserState(window.location.search);

    if (syncForm) {
      for (const input of checkboxes) {
        const values: Record<string, string[]> = {
          type: state.types, level: state.levels, topic: state.topics, freshness: state.freshness,
        };
        input.checked = values[input.name]?.includes(input.value) ?? false;
      }
      query.value = state.query;
      setMode(state.mode);
      const details = form.querySelector('details');
      if (details && state.topics.length) details.open = true;

      if (hasLegacySearchAliases(window.location.search)) {
        const canonicalSearch = articleFilterQuery(state);
        const canonicalUrl = `${window.location.pathname}${canonicalSearch ? `?${canonicalSearch}` : ''}${window.location.hash}`;
        if (canonicalUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
          window.history.replaceState(null, '', canonicalUrl);
        }
      }
    }

    filterSummary.textContent = formatFilterSummary(state);
    refreshShareButton(state);

    if (state.mode === 'semantic' && state.query) {
      const topK = semanticTopKForState(state);
      if (
        cachedSemanticHits &&
        cachedSemanticHits.query === state.query &&
        cachedSemanticHits.topK >= topK
      ) {
        applySemanticHits(state, cachedSemanticHits.hits.slice(0, topK));
        return;
      }
      clearRowDecorations();
      setEmptyMessage();
      empty.hidden = true;
      setStatus(semanticWarmed ? '語意比對中…' : '正在載入語意索引…');
      debounceTimer = window.setTimeout(() => {
        void runSemanticSearch(state, seq);
      }, SEMANTIC_DEBOUNCE_MS);
      return;
    }

    // Default / empty query / keyword mode: synchronous first pass on the same tick.
    restoreOriginalOrder();
    clearRowDecorations();
    setEmptyMessage();
    setStatus('');

    if (state.query && cachedKeywordHits && cachedKeywordHits.query === state.query) {
      applyKeywordWithPagefind(state, cachedKeywordHits);
      return;
    }

    let count = 0;
    for (const { element, article } of rows) {
      element.hidden = !matchesArticleFilters(article, state);
      if (!element.hidden) count++;
    }
    updateCountAndVisibility(count);

    if (state.query) {
      debounceTimer = window.setTimeout(() => {
        void runKeywordEnhancement(state, seq);
      }, KEYWORD_DEBOUNCE_MS);
    }
  }

  function update(replace = false): void {
    const params = new URLSearchParams();
    for (const [name, value] of new FormData(form)) {
      if (typeof value === 'string') params.append(name, value);
    }
    const search = articleFilterQuery(parseArticleBrowserState(params));
    const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      if (replace) window.history.replaceState(null, '', url);
      else window.history.pushState(null, '', url);
    }
    render();
  }

  checkboxes.forEach(input => input.addEventListener('change', () => update(false)));
  modeRadios.forEach(radio => radio.addEventListener('change', () => update(true)));
  query.addEventListener('input', () => update(true));
  form.addEventListener('submit', event => {
    event.preventDefault();
    update(true);
  });
  root.querySelectorAll('[data-clear-filters]').forEach(button =>
    button.addEventListener('click', () => {
      form.reset();
      query.value = '';
      setMode(DEFAULT_SEARCH_MODE);
      update(false);
    }),
  );

  shareBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      shareBtn.textContent = '已複製 ✓';
    } catch {
      shareBtn.textContent = '請手動複製網址列';
    }
    if (shareResetTimer) window.clearTimeout(shareResetTimer);
    shareResetTimer = window.setTimeout(() => {
      shareResetTimer = undefined;
      shareBtn.textContent = '複製搜尋連結';
    }, 2000);
  });

  window.addEventListener('popstate', () => render(true));
  render(true);

  // Pre-warm Pagefind lazily in the background; semantic stays lazy until selected.
  loadPagefind().catch(() => { /* graceful in dev */ });
}
