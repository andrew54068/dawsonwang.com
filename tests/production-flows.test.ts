import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const source = (relativePath: string) => readFileSync(path.join(root, relativePath), 'utf8');

describe('production-critical website flows', () => {
  test('initializes Amplitude only from the browser analytics entry point', () => {
    const siteAnalytics = source('src/components/SiteAnalytics.astro');
    const frontmatter = siteAnalytics.slice(0, siteAnalytics.indexOf('---'));

    expect(frontmatter).not.toContain('@amplitude/unified');
    expect(siteAnalytics).toContain(
      "const { amplitudeBridge, initializeAmplitude } = await import('../lib/amplitude-client');",
    );
    expect(siteAnalytics).toContain("if (config.provider === 'amplitude')");
    expect(siteAnalytics).toContain('window.dwAmplitude = amplitudeBridge;');
    expect(siteAnalytics).toContain('initializeAmplitude()');
    expect(siteAnalytics).not.toContain(
      "import { amplitudeBridge, initializeAmplitude } from '../lib/amplitude-client';",
    );
    expect(siteAnalytics).toContain(
      "{analyticsConfig.provider === 'vercel' && analyticsConfig.enableSpeedInsights && <SpeedInsights />}",
    );
  });

  test('homepage renders the correct business page and appointment request form', () => {
    const home = source('src/pages/index.astro');
    const inquiryForm = source('src/components/InquiryForm.astro');

    expect(home).toContain('<Hero />');
    expect(home).toContain('<ServiceExplainer />');
    expect(home).toContain('<InquiryForm />');
    expect(home).toContain('title="中小企業 AI 導入顧問・企業內訓"');
    expect(home).toContain('協助台灣中小企業整理 LINE、Excel、Email 與 SOP 工作流程');

    expect(inquiryForm).toContain('id="inquire"');
    expect(inquiryForm).toMatch(/<form[^>]+action="\/api\/inquiry"[^>]+method="POST"/s);
    expect(inquiryForm).toContain('告訴我你想用 AI');
    expect(inquiryForm).toContain("trackEvent('inquiry_submit', { placement: 'homepage_inquiry' })");
    expect(inquiryForm).toMatch(
      /if \(message === null\) \{[\s\S]+trackEvent\('inquiry_submit', \{ placement: 'homepage_inquiry' \}\);[\s\S]+form\.hidden = true;/
    );
  });

  test('appointment request form posts every field required by the API contract', () => {
    const inquiryForm = source('src/components/InquiryForm.astro');
    const requiredFields = [
      'name="name"',
      'name="email"',
      'name="company"',
      'name="goal"',
      'name="team_size"',
      'name="budget"',
      'name="timeline"',
      'name="hp_field"',
    ];

    for (const field of requiredFields) expect(inquiryForm).toContain(field);
    expect(inquiryForm).toMatch(/<input[^>]+type="email"[^>]+name="email"[^>]+required/s);
    expect(inquiryForm).toMatch(/<textarea[\s\S]+name="goal"[\s\S]+required[\s\S]+maxlength="300"/);
    expect(inquiryForm).toContain("{ v: 'solo', l: '個人' }");
    for (const size of ['1-5', '6-30', '31-100', '100+']) expect(inquiryForm).toContain(`{ v: '${size}', l: `);
    expect(inquiryForm).toMatch(/<input[^>]+name="company"[^>]*\/>/);
    expect(inquiryForm).not.toMatch(/<input[^>]+name="company"[^>]+required/);
    expect(inquiryForm).toContain("{ v: '300k-800k', l: '30–80 萬' }");
    expect(inquiryForm).toContain("{ v: 'this_quarter', l: '本季' }");
  });

  test('all articles page lists real content newest-first and links every post through PostCard', () => {
    const daysPage = source('src/pages/days.astro');

    expect(daysPage).toContain("getCollection('days')");
    expect(daysPage).toContain('b.data.dayNumber - a.data.dayNumber');
    expect(daysPage).toContain('sorted.map(day =>');
    expect(daysPage).toContain('<PostCard');
    expect(daysPage).toContain('dayNumber={day.data.dayNumber}');
    expect(daysPage).toContain('subtitle={day.data.subtitle}');
    expect(daysPage).toContain('共 {days.length} 篇，依日期倒序。');
  });

  test('every day page shows its calendar date below the title and before the body', () => {
    const dayPage = source('src/pages/day/[n].astro');
    const header = dayPage.slice(dayPage.indexOf('<header class="day-head">'), dayPage.indexOf('</header>'));

    expect(dayPage).toContain("import { calendarDateForDay } from '../../lib/day-date';");
    expect(dayPage).toContain('const dayDate = calendarDateForDay(day.data.dayNumber);');
    expect(header).toContain('<time class="day-date" datetime={dayDate}');
    expect(header).toContain(">{dayDate.replaceAll('-', '/')}</time>");
    expect(header.indexOf('<time')).toBeGreaterThan(header.indexOf('</h1>'));
    expect(dayPage.indexOf('</header>')).toBeLessThan(dayPage.indexOf('set:html={bodyHtml}'));
    expect(header.match(/<time\b/g)).toHaveLength(1);
    expect(header).not.toContain('publishDate');
    expect(header).not.toMatch(/&&\s*<time/);
    expect(dayPage).toMatch(/\.day-date\s*\{[^}]*color: var\(--muted\)/);
  });

  test('/days article browser supports both keyword and semantic search modes alongside taxonomy facets', () => {
    const daysPage = source('src/pages/days.astro');
    const articleBrowser = source('src/components/ArticleBrowser.astro');
    const articleBrowserClient = source('src/lib/article-browser.ts');

    expect(daysPage).not.toContain('href="/search"');
    expect(daysPage).toContain('target: `${SITE_URL}/days?q={search_term_string}`');
    expect(articleBrowser).toContain('id="search-form"');
    expect(articleBrowser).toContain('id="article-query"');
    expect(articleBrowser).toContain('type="search"');
    expect(articleBrowser).toContain('value="keyword" checked');
    expect(articleBrowser).toContain('value="semantic"');
    expect(articleBrowser).toContain('id="search-status"');
    expect(articleBrowserClient).toContain('loadPagefind');
    expect(articleBrowserClient).toContain("from './keyword-search-client'");
    expect(source('src/lib/keyword-search-client.ts')).toContain('/pagefind/pagefind.js');
    expect(articleBrowserClient).toContain('warmUpSemantic');
    expect(articleBrowserClient).toContain('const topK = semanticTopKForState(state);');
    expect(articleBrowserClient).toContain('semanticSearch(state.query, topK)');
    expect(articleBrowserClient).toContain('empty.hidden = true;');
    expect(articleBrowserClient).toContain('data-semantic-score');
  });

  test('keyword index uses the deployed client root so result URLs do not contain /client/', () => {
    const { scripts } = JSON.parse(source('package.json'));
    expect(scripts['search:keyword']).toBe('pagefind --site dist/client --output-path dist/pagefind');
    expect(scripts.build).toContain('yarn search:keyword');
  });

  test('/days article browser keeps facets + query + mode in a shareable URL with pushState for facets and replaceState for search', () => {
    const articleBrowser = source('src/components/ArticleBrowser.astro');
    const articleBrowserClient = source('src/lib/article-browser.ts');

    // Deep links (?q= / ?keywords= / ?mode= / facets) hydrate the form on load...
    expect(articleBrowserClient).toContain('parseArticleBrowserState(window.location.search)');
    expect(articleBrowserClient).toContain('parseSearchParams');
    expect(articleBrowserClient).toContain('setMode(state.mode)');
    // Facet checkboxes & clear push history entries; typing & mode switches replaceState.
    expect(articleBrowserClient).toContain("checkboxes.forEach(input => input.addEventListener('change', () => update(false)))");
    expect(articleBrowserClient).toContain("modeRadios.forEach(radio => radio.addEventListener('change', () => update(true)))");
    expect(articleBrowserClient).toContain("query.addEventListener('input', () => update(true))");
    expect(articleBrowserClient).toContain("window.history.replaceState(null, '', url)");
    expect(articleBrowserClient).toContain("window.history.pushState(null, '', url)");
    expect(articleBrowserClient).toContain("window.addEventListener('popstate'");
    expect(articleBrowser).toContain('id="share-link"');
    expect(articleBrowserClient).toContain('navigator.clipboard.writeText(window.location.href)');
  });

  test('/search route redirects to /days while preserving query params and hash under noindex', () => {
    const searchPage = source('src/pages/search.astro');

    expect(searchPage).toContain('noindex={true}');
    expect(searchPage).toContain('canonicalPathOverride="/days"');
    expect(searchPage).toContain('<noscript><meta http-equiv="refresh" content="0;url=/days" /></noscript>');
    expect(searchPage).toContain("window.location.replace('/days' + window.location.search + window.location.hash)");
    expect(searchPage).toContain('href="/days"');
  });

  test('navigation exposes core production journeys', () => {
    const nav = source('src/components/Nav.astro');
    const footer = source('src/components/Footer.astro');

    for (const href of ['href="/"', 'href="/days"', 'href="/topics"', 'href="/#inquire"']) {
      expect(`${nav}\n${footer}`).toContain(href);
    }
    expect(`${nav}\n${footer}`).not.toContain('href="/search"');
    expect(footer).toContain('社群與其他入口');
    expect(footer).toContain(
      'href="/links?utm_source=site&utm_medium=footer&utm_campaign=navigation&utm_content=links-hub"',
    );
  });
});
