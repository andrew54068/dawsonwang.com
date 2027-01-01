import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { TOPICS, DAY_TOPICS } from '../src/data/topics';
import { PROJECTS } from '../src/data/projects';
import { SERVICES } from '../src/data/services';
import { PERSON_SAME_AS_URLS, PERSON_X_URL } from '../src/data/profiles';
import { TEACHING_TOTALS, YEARS_OF_EXPERIENCE } from '../src/data/credentials';
import { ENGAGEMENTS, ENGAGEMENT_KINDS, LECTURE_SESSIONS, COMMUNITY_TALKS } from '../src/data/speaking';
import { findOgImage } from '../src/lib/content-loader';

const root = process.cwd();
const configuredSiteDir = process.env.SEO_SITE_DIR;
const candidateSiteDirs = configuredSiteDir
  ? [configuredSiteDir]
  : ['dist', 'dist/client', '.vercel/output/static'];
const outDir = candidateSiteDirs
  .map(dir => path.resolve(root, dir))
  .find(dir => existsSync(path.join(dir, 'index.html')))
  ?? path.resolve(root, configuredSiteDir ?? 'dist');
const siteUrl = 'https://dawsonwang.com';
const siteLanguage = 'zh-Hant-TW';
const siteLocale = 'zh_TW';
const defaultOgImageUrl = `${siteUrl}/og-default.png`;
const defaultOgImageAlt = 'Dawson Wang — AI 工具落地實踐者';
const socialXHandle = '@dawson54068';
const expectedPersonSameAsUrls = Array.from(new Set([...PERSON_SAME_AS_URLS, PERSON_X_URL]));

const failures: string[] = [];
const notes: string[] = [];

function fail(message: string) {
  failures.push(message);
}

function note(message: string) {
  notes.push(message);
}

function readGenerated(relativePath: string) {
  const filePath = path.join(outDir, relativePath);
  if (!existsSync(filePath)) {
    fail(`Missing generated file: ${path.relative(root, filePath)}`);
    return '';
  }
  return readFileSync(filePath, 'utf8');
}

function assertIncludes(haystack: string, needle: string, label: string) {
  if (!haystack.includes(needle)) fail(`${label} missing ${needle}`);
}

function assertMatch(haystack: string, pattern: RegExp, label: string) {
  if (!pattern.test(haystack)) fail(`${label} missing pattern ${pattern}`);
}

function countMatches(haystack: string, pattern: RegExp) {
  return Array.from(haystack.matchAll(pattern)).length;
}

function assertCountEquals(actual: number, expected: number, label: string) {
  if (actual !== expected) fail(`${label} count ${actual} !== expected ${expected}`);
}

function extractRequired(haystack: string, pattern: RegExp, label: string) {
  const match = haystack.match(pattern);
  if (!match?.[1]) {
    fail(`${label} missing pattern ${pattern}`);
    return '';
  }

  return match[1];
}

function decodeJsonStringLiteral(value: string, label?: string) {
  try {
    return JSON.parse(`"${value}"`) as string;
  } catch {
    if (label) fail(`${label} is not a valid JSON string literal`);
    return value;
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeJsonString(value: string) {
  return JSON.stringify(value).slice(1, -1).replace(/</g, '\\u003c');
}

function assertTitleStack(haystack: string, expectedTitle: string, label: string) {
  const escapedTitle = escapeHtml(expectedTitle);
  assertIncludes(haystack, `<title>${escapedTitle}</title>`, `${label} title`);
  assertIncludes(haystack, `<meta property="og:title" content="${escapedTitle}"`, `${label} og:title`);
  assertIncludes(haystack, `<meta name="twitter:title" content="${escapedTitle}"`, `${label} twitter:title`);
}

function assertDescriptionStack(haystack: string, label: string) {
  const renderedDescription = extractRequired(
    haystack,
    /<meta name="description" content="([^"]*)"\s*\/?\s*>/,
    `${label} meta description`
  );
  if (!renderedDescription) return;

  assertIncludes(haystack, `<meta property="og:description" content="${renderedDescription}"`, `${label} og:description`);
  assertIncludes(haystack, `<meta name="twitter:description" content="${renderedDescription}"`, `${label} twitter:description`);
}

// Issue #166: descriptions are budgeted by cleanDescription against their
// HTML-encoded length, but the silent-regression class is a future change that
// reverts to a decoded-only budget. Lock the SERP ~160-char ceiling against the
// *rendered* HTML content-attribute length (not the decoded value), and assert
// it across all three description surfaces — description / og:description /
// twitter:description — so a future drift can't slip past the parity probe.
function assertDescriptionStackHtmlLength(haystack: string, label: string, maxHtmlLength = 160) {
  const surfaces: Array<[string, RegExp]> = [
    ['description', /<meta name="description" content="([^"]*)"\s*\/?\s*>/],
    ['og:description', /<meta property="og:description" content="([^"]*)"\s*\/?\s*>/],
    ['twitter:description', /<meta name="twitter:description" content="([^"]*)"\s*\/?\s*>/],
  ];
  for (const [name, pattern] of surfaces) {
    const match = haystack.match(pattern);
    if (!match) {
      fail(`${label} ${name} not found for length check`);
      continue;
    }
    const htmlLength = match[1].length;
    if (htmlLength > maxHtmlLength) {
      fail(`${label} ${name} HTML-encoded length ${htmlLength} exceeds ${maxHtmlLength}`);
    }
  }
}

function assertCanonicalOgUrlParity(haystack: string, label: string) {
  const canonicalUrl = extractRequired(
    haystack,
    /<link rel="canonical" href="([^"]+)"\s*\/?\s*>/,
    `${label} canonical href`
  );
  if (!canonicalUrl) return;

  assertIncludes(haystack, `<meta property="og:url" content="${canonicalUrl}"`, `${label} og:url matches canonical`);
}

function assertDiscoveryAlternates(haystack: string, label: string) {
  assertIncludes(haystack, '<link rel="alternate" type="text/plain" title="Dawson Wang AI-readable site summary" href="/llms.txt"', `${label} llms alternate link`);
  assertIncludes(haystack, '<link rel="alternate" type="application/rss+xml" title="Dawson Wang RSS" href="/rss.xml"', `${label} rss alternate link`);
}

function assertLocaleStack(haystack: string, label: string) {
  // Match the opening <html> tag on its lang attribute only. BaseLayout also carries the
  // default palette there (`<html lang="zh-Hant-TW" data-theme="stripe">`), so an exact-literal
  // `<html lang="…">` check goes red the moment any other attribute is added to the tag.
  assertMatch(
    haystack,
    new RegExp(`<html lang="${escapeRegExp(siteLanguage)}"[\\s>]`),
    `${label} html lang`
  );
  assertIncludes(haystack, `<meta property="og:locale" content="${siteLocale}"`, `${label} og:locale`);
}

function assertSelfHreflangAlternates(haystack: string, routePath: string, label: string) {
  const href = routePath === '/' ? `${siteUrl}/` : `${siteUrl}${routePath}`;
  assertIncludes(haystack, `<link rel="alternate" hreflang="${siteLanguage}" href="${href}"`, `${label} hreflang ${siteLanguage}`);
  assertIncludes(haystack, `<link rel="alternate" hreflang="x-default" href="${href}"`, `${label} hreflang x-default`);
}

function assertNonArticleSharedLayoutContract(haystack: string, routePath: string, label: string) {
  assertIncludes(haystack, '<meta property="og:type" content="website"', `${label} og:type website`);
  assertSelfHreflangAlternates(haystack, routePath, label);
  assertCountEquals(countMatches(haystack, /<link rel="alternate" hreflang="[^"]+"/g), 2, `${label} hreflang alternate link`);
  assertDiscoveryAlternates(haystack, label);
  assertCountEquals(countMatches(haystack, /<link rel="alternate" type="[^"]+"/g), 2, `${label} discovery alternate link`);

  const leakedArticleMetaProperties = Array.from(haystack.matchAll(/<meta property="(article:[^"]+)"/g))
    .map((match) => match[1])
    .filter((value): value is string => Boolean(value));
  if (leakedArticleMetaProperties.length > 0) {
    const leakedPropertyList = Array.from(new Set(leakedArticleMetaProperties)).join(', ');
    fail(`${label} leaks article:* meta (${leakedPropertyList}) (should be type=website)`);
  }
}

function assertDefaultSocialCardStack(haystack: string, label: string) {
  assertIncludes(haystack, `<meta property="og:image" content="${defaultOgImageUrl}"`, `${label} og:image default absolute URL`);
  assertIncludes(haystack, '<meta property="og:image:width" content="1200"', `${label} og:image:width`);
  assertIncludes(haystack, '<meta property="og:image:height" content="630"', `${label} og:image:height`);
  assertIncludes(haystack, `<meta property="og:image:alt" content="${defaultOgImageAlt}"`, `${label} og:image:alt`);
  assertIncludes(haystack, '<meta name="twitter:card" content="summary_large_image"', `${label} twitter:card`);
  assertIncludes(haystack, `<meta name="twitter:site" content="${socialXHandle}"`, `${label} twitter:site`);
  assertIncludes(haystack, `<meta name="twitter:creator" content="${socialXHandle}"`, `${label} twitter:creator`);
  assertIncludes(haystack, `<meta name="twitter:image" content="${defaultOgImageUrl}"`, `${label} twitter:image default absolute URL`);
  assertIncludes(haystack, `<meta name="twitter:image:alt" content="${defaultOgImageAlt}"`, `${label} twitter:image:alt`);
}

function assertJsonLdInLanguage(haystack: string, nodeType: string, label: string) {
  assertMatch(
    haystack,
    new RegExp(`"@type":"${escapeRegExp(nodeType)}"[\\s\\S]*?"inLanguage":"zh-Hant-TW"`),
    `${label} ${nodeType} inLanguage`
  );
}

function extractJsonLdScript(haystack: string, label: string) {
  return extractRequired(
    haystack,
    /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/,
    `${label} JSON-LD script`
  );
}

function extractArticleHeadline(haystack: string, label: string) {
  const encodedHeadline = extractRequired(
    haystack,
    /"@type":"Article"[\s\S]*?"headline":"((?:\\.|[^"])*)"/,
    `${label} Article headline`
  );
  return encodedHeadline ? decodeJsonStringLiteral(encodedHeadline, `${label} Article headline`) : '';
}

function assertDayArticleOwnershipTrustCluster(dayHtml: string, dayNumber: number, label: string) {
  const dayJsonLd = extractJsonLdScript(dayHtml, `${label} JSON-LD`);
  assertJsonLdInLanguage(dayJsonLd, 'Article', label);
  assertIncludes(dayJsonLd, `"author":{"@id":"${siteUrl}/#person"}`, `${label} Article author → #person graph link`);
  assertIncludes(dayJsonLd, `"publisher":{"@id":"${siteUrl}/#person"}`, `${label} Article publisher → #person graph link`);
  assertIncludes(dayJsonLd, `"isPartOf":{"@id":"${siteUrl}/#website"}`, `${label} Article isPartOf`);
  assertIncludes(dayJsonLd, '"isAccessibleForFree":true', `${label} Article isAccessibleForFree`);
  assertIncludes(dayJsonLd, `"copyrightHolder":{"@id":"${siteUrl}/#person"}`, `${label} Article copyrightHolder → #person graph link`);
  assertIncludes(dayJsonLd, `"creator":{"@id":"${siteUrl}/#person"}`, `${label} Article creator → #person graph link`);
  assertIncludes(dayJsonLd, `"accountablePerson":{"@id":"${siteUrl}/#person"}`, `${label} Article accountablePerson → #person graph link`);
  assertIncludes(dayJsonLd, `"editor":{"@id":"${siteUrl}/#person"}`, `${label} Article editor → #person graph link`);
  assertIncludes(dayJsonLd, `"mainEntityOfPage":{"@type":"WebPage","@id":"${siteUrl}/day/${dayNumber}"}`, `${label} Article mainEntityOfPage WebPage`);
  if (/"mainEntityOfPage":"https:/.test(dayJsonLd)) fail(`${label} Article mainEntityOfPage regressed to bare URL string`);
  assertIncludes(dayHtml, `<meta property="article:author" content="${siteUrl}/#person"`, `${label} article:author`);
}

function assertRootEntityGraph(jsonLd: string, label: string) {
  assertMatch(jsonLd, new RegExp(`"@type":"Person"[\\s\\S]*?"@id":"${siteUrl}/#person"`), `${label} Person root node @id`);
  assertMatch(jsonLd, new RegExp(`"@type":"Person"[\\s\\S]*?"mainEntityOfPage":\\{"@id":"${siteUrl}/#website"\\}`), `${label} Person mainEntityOfPage → #website graph link`);
  assertMatch(jsonLd, new RegExp(`"@type":"WebSite"[\\s\\S]*?"@id":"${siteUrl}/#website"`), `${label} WebSite root node @id`);
  assertMatch(jsonLd, new RegExp(`"@type":"WebSite"[\\s\\S]*?"publisher":\\{"@id":"${siteUrl}/#person"\\}`), `${label} WebSite publisher → #person graph link`);
  assertMatch(jsonLd, new RegExp(`"@type":"WebSite"[\\s\\S]*?"mainEntity":\\{"@id":"${siteUrl}/#person"\\}`), `${label} WebSite mainEntity → #person graph link`);
  assertMatch(jsonLd, new RegExp(`"@type":"WebSite"[\\s\\S]*?"copyrightHolder":\\{"@id":"${siteUrl}/#person"\\}`), `${label} WebSite copyrightHolder → #person graph link`);
  assertMatch(jsonLd, /"@type":"WebSite"[\s\S]*?"potentialAction":\{"@type":"SearchAction","target":"https:\/\/dawsonwang\.com\/days\?q=\{search_term_string\}","query-input":"required name=search_term_string"\}/, `${label} WebSite SearchAction`);
}

function assertOmitsRootEntityGraph(haystack: string, label: string) {
  if (/"@type":"Person"/.test(haystack)) fail(`${label} should omit root Person JSON-LD on noindex utility pages`);
  if (/"@type":"WebSite"/.test(haystack)) fail(`${label} should omit root WebSite JSON-LD on noindex utility pages`);
}

function readPngDimensionsFromAssetUrl(assetUrl: string) {
  try {
    const { pathname } = new URL(assetUrl);
    const imagePath = path.join(root, 'public', pathname.replace(/^\/+/, ''));
    const imageBytes = readFileSync(imagePath);
    if (imageBytes.length >= 24 && imageBytes.toString('ascii', 1, 4) === 'PNG') {
      return { width: imageBytes.readUInt32BE(16), height: imageBytes.readUInt32BE(20) };
    }
    // JPEG: walk marker segments to the frame header (SOF0–SOF15, excluding the
    // non-frame C4/C8/CC markers) and read its 16-bit height/width.
    if (imageBytes.length >= 4 && imageBytes[0] === 0xff && imageBytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < imageBytes.length) {
        if (imageBytes[offset] !== 0xff) { offset++; continue; }
        const marker = imageBytes[offset + 1]!;
        if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          offset += 2;
          continue;
        }
        const segmentLength = imageBytes.readUInt16BE(offset + 2);
        const isFrameHeader = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
        if (isFrameHeader) {
          return { height: imageBytes.readUInt16BE(offset + 5), width: imageBytes.readUInt16BE(offset + 7) };
        }
        offset += 2 + segmentLength;
      }
    }
    return undefined;
  } catch {
    return undefined;
  }
}

function listSourceDays() {
  const contentDir = path.join(root, '100days/content');
  return readdirSync(contentDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^day\d+$/.test(entry.name))
    .map(entry => {
      const number = Number(entry.name.replace('day', ''));
      const sourcePath = path.join(contentDir, entry.name, 'source.md');
      const publishManifestPath = path.join(contentDir, entry.name, 'publish-manifest.json');
      return { dir: entry.name, number, sourcePath, publishManifestPath };
    })
    .filter(day => Number.isFinite(day.number) && existsSync(day.sourcePath))
    .sort((a, b) => a.number - b.number);
}

function readDayPublishedAt(publishManifestPath: string) {
  if (!existsSync(publishManifestPath)) return undefined;

  try {
    const manifest = JSON.parse(readFileSync(publishManifestPath, 'utf8')) as {
      threads?: { published_at?: string };
      facebook?: { published_at?: string };
      linkedin?: { published_at?: string };
    };
    for (const candidate of [manifest.threads?.published_at, manifest.facebook?.published_at, manifest.linkedin?.published_at]) {
      const normalized = candidate?.trim();
      if (normalized) return normalized;
    }
    return undefined;
  } catch {
    fail(`Unreadable publish manifest: ${path.relative(root, publishManifestPath)}`);
    return undefined;
  }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function assertSitemapEntry(xml: string, routePath: string, priority: string, changefreq: string, lastmod?: string) {
  const loc = escapeRegExp(`${siteUrl}${routePath}`);
  const lastmodPattern = lastmod
    ? `<lastmod>${escapeRegExp(lastmod)}<\\/lastmod>\\s*`
    : `(?!<lastmod>)`;
  const pattern = new RegExp(
    `<url>\\s*<loc>${loc}<\\/loc>\\s*${lastmodPattern}<changefreq>${escapeRegExp(changefreq)}<\\/changefreq>\\s*<priority>${escapeRegExp(priority)}<\\/priority>\\s*<\\/url>`
  );
  assertMatch(xml, pattern, `sitemap ${routePath}`);
}

if (!existsSync(outDir)) {
  fail(`Generated output directory does not exist: ${path.relative(root, outDir)}`);
} else {
  const days = listSourceDays();
  const latestDay = days.at(-1)?.number;
  const sourceDayNumberSet = new Set(days.map(day => day.number));
  const dayPublishedAtByNumber = new Map(days.map(day => [day.number, readDayPublishedAt(day.publishManifestPath)]));
  const latestPublishedAt = Array.from(dayPublishedAtByNumber.values())
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
  const topicTitleBySlug = new Map(TOPICS.map(topic => [topic.slug, topic.title]));
  const activeTopicSlugSet = new Set(
    Object.entries(DAY_TOPICS)
      .filter(([dayNumber]) => sourceDayNumberSet.has(Number(dayNumber)))
      .flatMap(([, slugs]) => slugs)
  );
  const activeTopics = TOPICS.filter(topic => activeTopicSlugSet.has(topic.slug));
  const zeroPostTopics = TOPICS.filter(topic => !activeTopicSlugSet.has(topic.slug));
  const topicDayCountBySlug = new Map(activeTopics.map(topic => {
    const topicDayCount = Object.entries(DAY_TOPICS)
      .filter(([dayNumber, slugs]) => sourceDayNumberSet.has(Number(dayNumber)) && slugs.includes(topic.slug))
      .length;
    return [topic.slug, topicDayCount];
  }));
  const topicPublishedAtBySlug = new Map(activeTopics.map(topic => {
    const slug = topic.slug;
    const publishedAt = Object.entries(DAY_TOPICS)
      .filter(([dayNumber, slugs]) => sourceDayNumberSet.has(Number(dayNumber)) && slugs.includes(slug))
      .map(([dayNumber]) => dayPublishedAtByNumber.get(Number(dayNumber)))
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1);
    return [slug, publishedAt];
  }));
  const generatedDayPages = days.filter(day => existsSync(path.join(outDir, `day/${day.number}/index.html`)));
  const latestGeneratedDayWithPublishedAt = generatedDayPages
    .slice()
    .reverse()
    .find(day => Boolean(dayPublishedAtByNumber.get(day.number)))
    ?.number;
  note(`source day count: ${days.length}${latestDay ? `, latest day: ${latestDay}` : ''}`);
  if (latestGeneratedDayWithPublishedAt && latestGeneratedDayWithPublishedAt !== latestDay) {
    note(`latest published day for positive article-date probes: ${latestGeneratedDayWithPublishedAt} (latest generated day ${latestDay} has no publish timestamp)`);
  }

  const home = readGenerated('index.html');
  const expectedHomeTitle = '中小企業 AI 導入顧問・企業內訓 | Dawson Wang';
  const expectedHomeDescription = '協助台灣中小企業整理 LINE、Excel、Email 與 SOP 工作流程，從 AI 導入評估、工具落地到團隊內訓。預約 30 分鐘諮詢，先釐清最值得改善的工作。';
  assertIncludes(home, `<link rel="canonical" href="${siteUrl}/"`, 'home');
  assertCanonicalOgUrlParity(home, 'home');
  assertLocaleStack(home, 'home');
  assertNonArticleSharedLayoutContract(home, '/', 'home');
  assertTitleStack(home, expectedHomeTitle, 'home');
  assertDescriptionStack(home, 'home');
  assertIncludes(home, `<meta name="description" content="${escapeHtml(expectedHomeDescription)}"`, 'home expected description');
  assertMatch(home, /<meta name="description" content="[^"]{40,200}"\s*\/?\s*>/, 'home');
  assertDefaultSocialCardStack(home, 'home');
  assertMatch(home, /<script type="application\/ld\+json"[^>]*>.*"@type":"Person".*"@type":"WebSite".*<\/script>/s, 'home JSON-LD');
  const homeJsonLd = extractJsonLdScript(home, 'home');
  assertMatch(
    homeJsonLd,
    new RegExp(`"@type":"ProfessionalService"[\\s\\S]*?"description":"${escapeRegExp(escapeJsonString(expectedHomeDescription))}"`),
    'home ProfessionalService description matches meta description'
  );
  assertRootEntityGraph(homeJsonLd, 'home');
  assertJsonLdInLanguage(home, 'WebSite', 'home');
  assertMatch(home, /"@type":"Person"[^}]*"description":"/, 'home Person description');
  assertMatch(home, /"@type":"Person"[\s\S]*?"knowsLanguage":\["zh-Hant-TW","en"\]/, 'home Person knowsLanguage');
  // Root-graph link: Person → ProfessionalService (joins the commercial-intent subtree into the Person node).
  assertMatch(home, new RegExp(`"@type":"Person"[\\s\\S]*?"worksFor":\\{"@id":"${siteUrl}/#ai-workflow-service"\\}`), 'home Person worksFor → #ai-workflow-service graph link');
  // Knowledge Graph entity-linking: Person.sameAs array of canonical off-site profiles
  // (sourced from src/data/profiles.ts). At minimum the GitHub URL must be present.
  assertMatch(home, /"@type":"Person"[\s\S]*?"sameAs":\[[^\]]*"https:\/\/github\.com\/andrew54068"/, 'home Person sameAs contains GitHub URL');
  assertMatch(home, /"@type":"Person"[\s\S]*?"sameAs":\[[^\]]*"https:\/\/x\.com\/dawson54068"/, 'home Person sameAs contains X URL');
  for (const profileUrl of expectedPersonSameAsUrls) {
    const escaped = profileUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    assertMatch(home, new RegExp(`"@type":"Person"[\\s\\S]*?"sameAs":\\[[^\\]]*"${escaped}"`), `home Person sameAs contains ${profileUrl}`);
  }
  assertMatch(home, /"@type":"WebSite"[^}]*"description":"/, 'home WebSite description');
  assertMatch(home, /"@type":"WebSite"[\s\S]*?"potentialAction":\{"@type":"SearchAction","target":"https:\/\/dawsonwang\.com\/days\?q=\{search_term_string\}","query-input":"required name=search_term_string"\}/, 'home WebSite SearchAction');
  // Bidirectional Person ↔ WebSite root-graph links (PR/issue #55 — root-graph enrichment).
  assertMatch(home, /"@type":"Person"[\s\S]*?"mainEntityOfPage":\{"@id":"https:\/\/dawsonwang\.com\/#website"\}/, 'home Person mainEntityOfPage → #website graph link');
  assertMatch(home, /"@type":"WebSite"[\s\S]*?"mainEntity":\{"@id":"https:\/\/dawsonwang\.com\/#person"\}/, 'home WebSite mainEntity → #person graph link');
  assertMatch(home, /"@type":"WebSite"[\s\S]*?"copyrightHolder":\{"@id":"https:\/\/dawsonwang\.com\/#person"\}/, 'home WebSite copyrightHolder → #person graph link');
  // ProfessionalService OfferCatalog enrichment: mirrors src/data/services.ts (3 tier services).
  assertMatch(home, /"@type":"ProfessionalService"[\s\S]*?"hasOfferCatalog":\{[\s\S]*?"@type":"OfferCatalog"/, 'home ProfessionalService hasOfferCatalog');
  // Graph links back to the root WebSite node so the ProfessionalService + its OfferCatalog are not orphan nodes.
  assertMatch(home, new RegExp(`"@type":"ProfessionalService"[\\s\\S]*?"isPartOf":\\{"@id":"${siteUrl}/#website"\\}`), 'home ProfessionalService isPartOf → #website graph link');
  assertMatch(homeJsonLd, new RegExp(`"@type":"ProfessionalService"[\\s\\S]*?"founder":\\{"@id":"${siteUrl}/#person"\\}`), 'home ProfessionalService founder → #person graph link');
  assertMatch(homeJsonLd, /"@type":"ProfessionalService"[\s\S]*?"areaServed":"Taiwan"/, 'home ProfessionalService areaServed Taiwan');
  assertMatch(homeJsonLd, /"@type":"ProfessionalService"[\s\S]*?"inLanguage":"zh-Hant-TW"/, 'home ProfessionalService inLanguage zh-Hant-TW');
  assertMatch(homeJsonLd, new RegExp(`"@type":"ProfessionalService"[\\s\\S]*?"contactPoint":\\{"@type":"ContactPoint","url":"${siteUrl}/#inquire","contactType":"consulting inquiries","areaServed":"Taiwan","availableLanguage":\\["zh-Hant-TW","en"\\]\\}`), 'home ProfessionalService contactPoint → #inquire');
  assertMatch(home, new RegExp(`"@type":"OfferCatalog"[\\s\\S]*?"isPartOf":\\{"@id":"${siteUrl}/#website"\\}`), 'home OfferCatalog isPartOf → #website graph link');
  assertIncludes(home, `"@id":"${siteUrl}/#ai-workflow-service-catalog"`, 'home OfferCatalog @id');
  const homeOfferCount = countMatches(homeJsonLd, /"@type":"Offer","position":\d+/g);
  assertCountEquals(homeOfferCount, SERVICES.length, 'home OfferCatalog Offer count matches SERVICES.length');
  assertMatch(home, /"@type":"Offer"[\s\S]*?"itemOffered":\{"@type":"Service"[\s\S]*?"provider":\{"@id":"https:\/\/dawsonwang\.com\/#person"\}/, 'home Offer.itemOffered Service.provider -> #person graph link');
  assertMatch(home, /"@type":"Offer"[^}]*"url":"https:\/\/dawsonwang\.com\/#inquire"/, 'home Offer.url absolute -> #inquire');
  for (const service of SERVICES) {
    const escapedTitle = escapeJsonString(service.title);
    const escapedDescription = escapeJsonString(service.blurb);
    const escapedServiceTypeList = service.examples.map(example => `"${escapeJsonString(example)}"`).join(',');
    assertIncludes(
      homeJsonLd,
      `"itemOffered":{"@type":"Service","name":"${escapedTitle}","description":"${escapedDescription}","serviceType":[${escapedServiceTypeList}]`,
      `home OfferCatalog serviceType list for ${service.title}`
    );
    assertMatch(
      homeJsonLd,
      new RegExp(`"itemOffered":\\{"@type":"Service","name":"${escapeRegExp(escapedTitle)}"[\\s\\S]*?"provider":\\{"@id":"${siteUrl}/#person"\\},"areaServed":"Taiwan"`),
      `home OfferCatalog itemOffered areaServed Taiwan for ${service.title}`
    );
  }
  const teacherWorkshop = ENGAGEMENTS.find(engagement => engagement.slug === 'ccvs');
  const workshopResults = teacherWorkshop?.decks.find(deck => deck.segment === '學員作品');
  if (teacherWorkshop && workshopResults) {
    assertIncludes(home, escapeHtml(teacherWorkshop.venue), 'home training example venue');
    assertIncludes(home, escapeHtml(teacherWorkshop.title), 'home training example title');
    assertIncludes(home, 'Word 補救教材', 'home training example deliverable');
    assertIncludes(home, `href="${escapeHtml(workshopResults.url)}"`, 'home training example public results');
  } else {
    fail('home training example source or public results link is missing');
  }
  assertIncludes(home, 'Dawson Wang', 'home');
  assertIncludes(home, 'AI 工具落地', 'home');
  assertIncludes(home, 'action="/api/inquiry"', 'home inquiry form');
  assertIncludes(home, 'method="POST"', 'home inquiry form');
  for (const field of ['name', 'email', 'company', 'goal', 'team_size', 'budget', 'timeline', 'hp_field']) {
    assertIncludes(home, `name="${field}"`, `home inquiry form field ${field}`);
  }
  assertIncludes(home, 'href="/#inquire"', 'home appointment CTA');
  // rel=me identity profile links — BaseLayout emits site-wide; asserted on home (issue #144).
  for (const profileUrl of expectedPersonSameAsUrls) {
    assertIncludes(home, `<link rel="me" href="${profileUrl}"`, `home rel=me ${profileUrl}`);
  }
  // Analytics client wiring (PR #119). The SiteAnalytics script must be a bundled/processed
  // module, never a `define:vars` inline script — the latter ships the bare specifier
  // `../lib/analytics-client` to the browser unresolved, silently disabling all analytics.
  // Guard both directions: the inert JSON config island must exist, and no unbundled
  // analytics-client import may survive in the shipped HTML.
  assertIncludes(home, 'id="dw-analytics-config"', 'home analytics config island');
  if (/from\s*["'][./]*lib\/analytics-client/.test(home)) {
    fail('home ships an unbundled analytics-client import (define:vars inline-script regression)');
  }

  const allPosts = readGenerated('days/index.html');
  assertTitleStack(allPosts, 'AI 工具落地文章索引 | Dawson Wang', 'all posts');
  assertIncludes(allPosts, `<link rel="canonical" href="${siteUrl}/days"`, 'all posts');
  assertCanonicalOgUrlParity(allPosts, 'all posts');
  assertLocaleStack(allPosts, 'all posts');
  assertNonArticleSharedLayoutContract(allPosts, '/days', 'all posts');
  assertDescriptionStack(allPosts, 'all posts');
  assertMatch(allPosts, /<meta name="description" content="瀏覽 Dawson Wang 連續 \d+ 天公開的 AI 工具落地文章：[^"]+"\s*\/?\s*>/, 'all posts meta description');
  assertIncludes(allPosts, '所有', 'all posts');
  assertIncludes(allPosts, '文章', 'all posts');
  assertDefaultSocialCardStack(allPosts, '/days');
  assertJsonLdInLanguage(allPosts, 'CollectionPage', '/days');
  assertIncludes(allPosts, '共 ', 'all posts');
  const allPostsJsonLd = extractJsonLdScript(allPosts, '/days');
  assertRootEntityGraph(allPostsJsonLd, '/days');
  assertMatch(allPostsJsonLd, new RegExp(`"mainEntity":\\{[^}]*"numberOfItems":${days.length}\\b`), '/days ItemList numberOfItems matches source day count');
  const allPostsDayLinks = countMatches(allPosts, /href="\/day\/\d+"/g);
  if (allPostsDayLinks < days.length) fail(`All posts page links only ${allPostsDayLinks}/${days.length} day pages`);
  // Count absolute ItemList day URLs inside the extracted JSON-LD instead of the full HTML:
  // the rendered card list also links every day page, so a broken ItemList payload could hide behind visible copy.
  const allPostsJsonLdDayUrlCount = countMatches(allPostsJsonLd, /"url":"https:\/\/dawsonwang\.com\/day\/\d+"/g);
  assertCountEquals(allPostsJsonLdDayUrlCount, generatedDayPages.length, '/days ItemList absolute day URL');
  assertMatch(allPosts, /<script type="application\/ld\+json"[^>]*>.*"@type":"CollectionPage".*"@type":"ItemList".*<\/script>/s, '/days CollectionPage+ItemList JSON-LD');
  assertMatch(allPosts, /<script type="application\/ld\+json"[^>]*>.*"@type":"BreadcrumbList".*<\/script>/s, '/days BreadcrumbList JSON-LD');
  assertMatch(allPostsJsonLd, /"url":"https:\/\/dawsonwang\.com\/day\/\d+"/, '/days ItemList contains absolute day URLs');
  // BreadcrumbList @id + CollectionPage → BreadcrumbList graph link (issue #68).
  assertIncludes(allPostsJsonLd, `"@id":"${siteUrl}/days#breadcrumb"`, '/days BreadcrumbList @id');
  assertMatch(allPostsJsonLd, new RegExp(`"@type":"CollectionPage"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/days#breadcrumb"\\}`), '/days CollectionPage breadcrumb → #breadcrumb graph link');
  assertMatch(allPostsJsonLd, /"@type":"CollectionPage"[\s\S]*?"potentialAction":\{"@type":"SearchAction","target":"https:\/\/dawsonwang\.com\/days\?q=\{search_term_string\}","query-input":"required name=search_term_string"\}/, '/days CollectionPage SearchAction');
  assertIncludes(allPosts, 'id="search-form"', '/days unified search form');
  assertIncludes(allPosts, 'id="article-query"', '/days search query input');
  assertIncludes(allPosts, 'type="search"', '/days search input type');
  assertIncludes(allPosts, 'value="keyword"', '/days keyword search mode');
  assertIncludes(allPosts, 'value="semantic"', '/days semantic search mode');
  assertIncludes(allPosts, 'id="share-link"', '/days share link button');
  assertIncludes(allPosts, 'id="search-status"', '/days search status live region');
  if (allPosts.includes('href="/search"')) fail('/days still links to retired /search UI instead of unified search');
  // Spot-check BaseLayout rel=me propagation on a non-home stable public page (issue #144).
  for (const profileUrl of expectedPersonSameAsUrls) {
    assertIncludes(allPosts, `<link rel="me" href="${profileUrl}"`, `/days rel=me ${profileUrl}`);
  }

  // /search is now a noindex query-preserving redirect utility route to /days, while
  // keeping /search/semantic-meta.json and /search/semantic-vectors.bin intact.
  const search = readGenerated('search/index.html');
  assertTitleStack(search, 'AI 工作流文章搜尋 | Dawson Wang', '/search');
  assertIncludes(search, `<link rel="canonical" href="${siteUrl}/days"`, '/search canonical → /days');
  assertCanonicalOgUrlParity(search, '/search');
  assertLocaleStack(search, '/search');
  assertNonArticleSharedLayoutContract(search, '/days', '/search');
  assertDescriptionStack(search, '/search');
  assertDefaultSocialCardStack(search, '/search');
  assertIncludes(search, '<meta name="robots" content="noindex, nofollow"', '/search noindex meta robots');
  if (search.includes('content="index, follow')) fail('/search leaks index,follow robots directive (should be noindex,nofollow)');
  assertOmitsRootEntityGraph(search, '/search');
  if (/"@type":"SearchResultsPage"/.test(search)) fail('/search should omit SearchResultsPage JSON-LD on noindex redirect route');
  assertIncludes(search, '<meta http-equiv="refresh" content="0;url=/days"', '/search meta refresh fallback');
  assertIncludes(search, "window.location.replace('/days' + window.location.search", '/search query-preserving redirect');
  assertIncludes(search, 'href="/days"', '/search fallback link to /days');

  const expectSemanticAssets =
    process.env.SEMANTIC_SEARCH_REQUIRED === 'true' ||
    Boolean(process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN) ||
    existsSync(path.join(root, 'public/search/semantic-meta.json')) ||
    existsSync(path.join(root, 'public/search/semantic-vectors.bin')) ||
    existsSync(path.join(outDir, 'search/semantic-meta.json')) ||
    existsSync(path.join(outDir, 'search/semantic-vectors.bin'));
  if (expectSemanticAssets) {
    for (const assetName of ['semantic-meta.json', 'semantic-vectors.bin']) {
      const generatedAsset = path.join(outDir, 'search', assetName);
      if (!existsSync(generatedAsset)) {
        fail(`Missing generated semantic search asset: ${path.relative(root, generatedAsset)}`);
      }
    }
    note('semantic search assets verified under search/ (semantic-meta.json, semantic-vectors.bin)');
  } else {
    note('public/search semantic index not present in unauthenticated build; search/ asset copy check skipped');
  }

  const speaking = readGenerated('speaking/index.html');
  assertTitleStack(speaking, 'AI 授課與分享 · 企業內訓、教師研習、專題分享 | Dawson Wang', '/speaking');
  assertIncludes(speaking, `<link rel="canonical" href="${siteUrl}/speaking"`, '/speaking canonical');
  assertCanonicalOgUrlParity(speaking, '/speaking');
  assertLocaleStack(speaking, '/speaking');
  assertNonArticleSharedLayoutContract(speaking, '/speaking', '/speaking');
  assertDescriptionStack(speaking, '/speaking');
  assertIncludes(speaking, `<meta property="og:image" content="${siteUrl}/speaking/ccvs-2026-helping.webp"`, '/speaking og:image WebP');
  assertIncludes(speaking, '<meta property="og:image:width" content="1600"', '/speaking og:image:width');
  assertIncludes(speaking, '<meta property="og:image:height" content="1200"', '/speaking og:image:height');
  assertIncludes(speaking, 'id="lecture-sessions"', '/speaking per-lecture photo records');
  if (speaking.includes('data-speaking-proof-carousel')) fail('/speaking still renders the mixed-event proof carousel');
  const lectureSessionCards = speaking.match(/data-lecture-session/g) ?? [];
  if (lectureSessionCards.length !== LECTURE_SESSIONS.length) fail(`/speaking renders ${lectureSessionCards.length} dated lecture cards instead of ${LECTURE_SESSIONS.length}`);
  assertIncludes(speaking, '/speaking/qimei-jiali-2026.webp', '/speaking 2026-09-17 佳里奇美 proof photo');
  assertIncludes(speaking, '/speaking/qimei-liuying-2026.webp', '/speaking 2026-09-21 柳營奇美 proof photo');
  assertIncludes(speaking, 'id="recent-hospital-survey"', '/speaking recent hospital survey proof');
  assertIncludes(speaking, '4.82 / 5', '/speaking recent hospital survey average score');
  assertIncludes(speaking, '29 / 33', '/speaking recent hospital survey hands-on completion');
  assertIncludes(speaking, '31 / 33', '/speaking recent hospital survey work intent');
  assertIncludes(speaking, `>${TEACHING_TOTALS.sessions}</dd>`, '/speaking verified session count');
  assertIncludes(speaking, `>${TEACHING_TOTALS.attendees}</dd>`, '/speaking conservative attendee total');
  for (const session of ['06/27 奇美醫院總院', '07/04 奇美醫院總院', '07/16 柳營奇美醫院', '07/31 部立臺南醫院', '09/07 臺南新樓醫院', '09/17 佳里奇美醫院', '09/21 柳營奇美醫院']) {
    assertIncludes(speaking, session, `/speaking hospital session ${session}`);
  }
  // Dawson's own meetup may appear only in the community list, never as a host unit or teaching session.
  if (/trAIgon|踹共/i.test(speaking.replace(/<ul class="sp-community"[^>]*>.*?<\/ul>/s, ''))) fail('/speaking mentions trAIgon outside the community talks list');
  if (/\/speaking\/[^"]+\.jpg/.test(speaking)) fail('/speaking still references JPG public speaking images');
  const speakingWebpImages = Array.from(speaking.matchAll(/<img[^>]+src="(\/speaking\/[^"]+\.webp)"[^>]*>/g));
  const lecturePhotoFigures = speaking.match(/<figure class="sp-shot"[^>]*>/g) ?? [];
  if (lecturePhotoFigures.length !== 18) fail(`/speaking renders ${lecturePhotoFigures.length} lecture photo figures instead of 18`);
  assertIncludes(speaking, '<img src="/speaking/ccvs-2026-helping.webp"', '/speaking hero photo');
  for (const match of speakingWebpImages) {
    const imageTag = match[0];
    const imageSrc = match[1] ?? 'unknown';
    if (!/\bwidth="\d+"/.test(imageTag) || !/\bheight="\d+"/.test(imageTag)) {
      fail(`/speaking image ${imageSrc} is missing width/height attributes`);
    }
  }
  const speakingJsonLd = extractJsonLdScript(speaking, '/speaking');
  assertRootEntityGraph(speakingJsonLd, '/speaking');
  assertJsonLdInLanguage(speakingJsonLd, 'ProfilePage', '/speaking');
  assertMatch(speakingJsonLd, /"@type":"ProfilePage"[\s\S]*?"primaryImageOfPage":"https:\/\/dawsonwang\.com\/speaking\/ccvs-2026-helping\.webp"/, '/speaking ProfilePage primary image WebP');
  assertMatch(speakingJsonLd, /"@type":"Event"[\s\S]*?"startDate":"2026-08-04"/, '/speaking Event startDate preserved');
  assertIncludes(speakingJsonLd, `"@id":"${siteUrl}/speaking#breadcrumb"`, '/speaking BreadcrumbList @id');
  assertMatch(speakingJsonLd, new RegExp(`"@type":"ProfilePage"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/speaking#breadcrumb"\\}`), '/speaking ProfilePage breadcrumb → #breadcrumb graph link');

  if (generatedDayPages.length !== days.length) {
    const missing = days
      .filter(day => !existsSync(path.join(outDir, `day/${day.number}/index.html`)))
      .map(day => `${day.dir}->/day/${day.number}`)
      .slice(0, 20)
      .join(', ');
    fail(`Generated day page count mismatch: ${generatedDayPages.length}/${days.length}. Missing: ${missing}`);
  } else {
    note(`generated day pages: ${generatedDayPages.length}/${days.length}`);
  }

  for (const day of generatedDayPages) {
    const label = `day ${day.number}`;
    const dayHtml = readGenerated(`day/${day.number}/index.html`);
    const dayJsonLd = extractJsonLdScript(dayHtml, `${label} JSON-LD`);
    const headline = extractArticleHeadline(dayHtml, label);
    const expectedTitle = headline ? `${headline} | Dawson Wang` : '';
    assertIncludes(dayHtml, `<link rel="canonical" href="${siteUrl}/day/${day.number}"`, `${label} canonical`);
    assertCanonicalOgUrlParity(dayHtml, label);
    assertLocaleStack(dayHtml, label);
    assertSelfHreflangAlternates(dayHtml, `/day/${day.number}`, label);
    assertTitleStack(dayHtml, expectedTitle, label);
    assertDescriptionStack(dayHtml, label);
    // Issue #166: lock the SERP ~160-char ceiling on the rendered HTML length
    // across the full generated /day/<n> collection — not just the latest page —
    // so a future cleanDescription regression that reverts to a decoded-only
    // budget gets caught on every page that has HTML-escapeable characters
    // (`&quot;`, `&amp;`, `&lt;`, `&gt;`, `&#39;`) in its description source.
    assertDescriptionStackHtmlLength(dayHtml, label);
    assertDiscoveryAlternates(dayHtml, label);
    assertIncludes(dayHtml, '<meta property="og:type" content="article"', `${label} og:type article`);
    if (/"datePublished":""/.test(dayHtml)) fail(`${label} Article datePublished is an empty string`);
    if (/"dateModified":""/.test(dayHtml)) fail(`${label} Article dateModified is an empty string`);
    if (/<meta property="article:published_time" content=""\s*\/?>/.test(dayHtml)) fail(`${label} article:published_time is an empty string`);
    if (/<meta property="article:modified_time" content=""\s*\/?>/.test(dayHtml)) fail(`${label} article:modified_time is an empty string`);
    assertRootEntityGraph(dayJsonLd, label);
    assertDayArticleOwnershipTrustCluster(dayHtml, day.number, label);
    const ogImage = await findOgImage(path.dirname(day.sourcePath));
    const overrideUrl = ogImage
      ? `${siteUrl}/content/day${String(day.number).padStart(2, '0')}/${path.basename(ogImage)}`
      : undefined;
    const overrideDimensions = overrideUrl ? readPngDimensionsFromAssetUrl(overrideUrl) : undefined;
    if (overrideUrl) {
      assertIncludes(dayHtml, `<meta property="og:image" content="${escapeHtml(overrideUrl)}"`, `${label} OG override`);
      if (!overrideDimensions) fail(`${label} OG override dimensions unreadable for ${overrideUrl}`);
    }
    const imageUrl = overrideUrl && overrideDimensions ? overrideUrl : defaultOgImageUrl;
    assertMatch(
      dayJsonLd,
      new RegExp(`"image":(?:\\[)?\\{"@type":"ImageObject","url":"${escapeRegExp(imageUrl)}","width":${overrideDimensions?.width ?? 1200},"height":${overrideDimensions?.height ?? 630}`),
      `${label} Article primary ImageObject`
    );
  }
  note(`day Article ownership/trust cluster asserted across ${generatedDayPages.length} generated pages`);
  note(`day description HTML-encoded length <=160 asserted across ${generatedDayPages.length} generated pages (issue #166)`);

  if (latestDay) {
    const dayHtml = readGenerated(`day/${latestDay}/index.html`);
    const latestDayPublishedAt = dayPublishedAtByNumber.get(latestDay);
    const latestDayHeadline = extractArticleHeadline(dayHtml, `day ${latestDay}`);
    const expectedLatestDayTitle = latestDayHeadline ? `${latestDayHeadline} | Dawson Wang` : '';
    assertTitleStack(dayHtml, expectedLatestDayTitle, `day ${latestDay}`);
    assertIncludes(dayHtml, '<meta name="twitter:site" content="@dawson54068"', `day ${latestDay} twitter:site`);
    assertIncludes(dayHtml, '<meta name="twitter:creator" content="@dawson54068"', `day ${latestDay} twitter:creator`);
    assertMatch(dayHtml, /<meta name="description" content="[^"]{40,160}"\s*\/?\s*>/, `day ${latestDay}`);
    assertMatch(dayHtml, /<script type="application\/ld\+json"[^>]*>.*"@type":"Article".*<\/script>/s, `day ${latestDay} Article JSON-LD`);
    assertMatch(dayHtml, /<script type="application\/ld\+json"[^>]*>.*"@type":"BreadcrumbList".*<\/script>/s, `day ${latestDay} BreadcrumbList JSON-LD`);
    // BreadcrumbList @id + Article → BreadcrumbList graph link (issue #68).
    assertIncludes(dayHtml, `"@id":"${siteUrl}/day/${latestDay}#breadcrumb"`, `day ${latestDay} BreadcrumbList @id`);
    assertMatch(dayHtml, new RegExp(`"@type":"Article"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/day/${latestDay}#breadcrumb"\\}`), `day ${latestDay} Article breadcrumb → #breadcrumb graph link`);
    // Keep richer latest-day assertions for representative-page details that are not part of the full-collection ownership/trust ratchet.
    assertMatch(dayHtml, /"wordCount":\d+/, `day ${latestDay} Article wordCount`);
    // Latest-day pages may legitimately omit article dates when the source day has no publish timestamp.
    if (latestDayPublishedAt) {
      assertMatch(dayHtml, /<meta property="article:published_time" content="[^"]+"/, `day ${latestDay} article:published_time`);
      assertMatch(dayHtml, /<meta property="article:modified_time" content="[^"]+"/, `day ${latestDay} article:modified_time`);
    } else {
      if (/"datePublished":/.test(dayHtml)) fail(`day ${latestDay} should omit Article datePublished without a publish timestamp`);
      if (/"dateModified":/.test(dayHtml)) fail(`day ${latestDay} should omit Article dateModified without a publish timestamp`);
      if (/<meta property="article:published_time"/.test(dayHtml)) fail(`day ${latestDay} should omit article:published_time without a publish timestamp`);
      if (/<meta property="article:modified_time"/.test(dayHtml)) fail(`day ${latestDay} should omit article:modified_time without a publish timestamp`);
    }
    assertMatch(dayHtml, /<meta property="og:image:alt" content="[^"]+"/, `day ${latestDay} og:image:alt`);
    assertMatch(dayHtml, /<meta name="twitter:image:alt" content="[^"]+"/, `day ${latestDay} twitter:image:alt`);
    const latestDayOgImage = dayHtml.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    if (!latestDayOgImage) {
      fail(`day ${latestDay} missing og:image meta`);
    } else {
      const latestDayOgImageDimensions = readPngDimensionsFromAssetUrl(latestDayOgImage);
      if (!latestDayOgImageDimensions) {
        fail(`day ${latestDay} og:image dimensions unreadable for ${latestDayOgImage}`);
      } else {
        assertIncludes(dayHtml, `<meta property="og:image:width" content="${latestDayOgImageDimensions.width}"`, `day ${latestDay} og:image:width`);
        assertIncludes(dayHtml, `<meta property="og:image:height" content="${latestDayOgImageDimensions.height}"`, `day ${latestDay} og:image:height`);
      }
    }
    let latestSlides: string[] = [];
    try {
      latestSlides = readdirSync(path.join(path.dirname(days.at(-1)!.sourcePath), 'slides'));
    } catch {
      // A valid photo/text article may have no slide deck.
    }
    if (latestSlides.some(name => /\.(png|jpe?g|webp)$/i.test(name))) {
      if (dayHtml.includes(`alt="Day ${latestDay} slide 1"`)) fail(`day ${latestDay} slide alt regressed to generic Day N slide M pattern`);
      assertIncludes(dayHtml, `alt="${latestDayHeadline} — 投影片 1"`, `day ${latestDay} first slide alt`);
    }
  }

  if (latestGeneratedDayWithPublishedAt) {
    const dayHtml = readGenerated(`day/${latestGeneratedDayWithPublishedAt}/index.html`);
    assertMatch(dayHtml, /<meta property="article:published_time" content="[^"]+"/, `day ${latestGeneratedDayWithPublishedAt} article:published_time`);
    assertMatch(dayHtml, /<meta property="article:modified_time" content="[^"]+"/, `day ${latestGeneratedDayWithPublishedAt} article:modified_time`);
    note(`article publish/modified date probes asserted on day ${latestGeneratedDayWithPublishedAt}`);
  } else {
    note('no generated day with a publish timestamp found; article publish/modified date probes skipped');
  }

  // article:tag is only emitted when the day has topic chips; assert on the latest day that has topics
  // (stable-subset gate per the skill — avoids hiding a baseline gap for older days without topic mappings).
  const latestDayWithTopics = Object.keys(DAY_TOPICS)
    .map(n => Number(n))
    .filter(n => Number.isFinite(n) && (DAY_TOPICS[n] ?? []).length > 0 && existsSync(path.join(outDir, `day/${n}/index.html`)))
    .sort((a, b) => b - a)[0];
  if (latestDayWithTopics) {
    const dayHtml = readGenerated(`day/${latestDayWithTopics}/index.html`);
    const expectedArticleSection = topicTitleBySlug.get(DAY_TOPICS[latestDayWithTopics]?.[0] ?? '');
    if (!expectedArticleSection) {
      fail(`day ${latestDayWithTopics} missing primary topic title for articleSection probe`);
    } else {
      assertMatch(
        dayHtml,
        new RegExp(`"@type":"Article"[\\s\\S]*?"articleSection":"${escapeRegExp(expectedArticleSection)}"`),
        `day ${latestDayWithTopics} Article articleSection`
      );
    }
    assertMatch(dayHtml, /<meta property="article:tag" content="[^"]+"/, `day ${latestDayWithTopics} article:tag`);
    assertMatch(dayHtml, /"about":\[\{"@id":"https:\/\/dawsonwang\.com\/topics\/[^"]+#term"\}/, `day ${latestDayWithTopics} Article about → DefinedTerm graph link`);
    note(`articleSection, article:tag, and Article about asserted on day ${latestDayWithTopics}`);
  } else {
    note('no day with topics found; articleSection, article:tag, and Article about probes skipped');
  }

  const topicsIndex = readGenerated('topics/index.html');
  assertTitleStack(topicsIndex, 'AI 工具落地主題索引 | Dawson Wang', 'topics index');
  assertIncludes(topicsIndex, `<link rel="canonical" href="${siteUrl}/topics"`, 'topics index');
  assertCanonicalOgUrlParity(topicsIndex, 'topics index');
  assertLocaleStack(topicsIndex, 'topics index');
  assertNonArticleSharedLayoutContract(topicsIndex, '/topics', 'topics index');
  assertDescriptionStack(topicsIndex, 'topics index');
  assertDefaultSocialCardStack(topicsIndex, '/topics');
  assertMatch(topicsIndex, new RegExp(`<meta name="description" content="依文章類型、主題與時效性瀏覽 Dawson Wang 的 ${sourceDayNumberSet.size} 篇文章，涵蓋 ${activeTopics.length} 個主題。[^\"]+。"\\s*\\/?\\s*>`), 'topics index meta description');
  assertMatch(topicsIndex, /<script type="application\/ld\+json"[^>]*>.*"@type":"CollectionPage".*"@type":"ItemList".*<\/script>/s, 'topics index JSON-LD');
  assertMatch(topicsIndex, /<script type="application\/ld\+json"[^>]*>.*"@type":"BreadcrumbList".*<\/script>/s, '/topics BreadcrumbList JSON-LD');
  assertJsonLdInLanguage(topicsIndex, 'DefinedTermSet', '/topics');
  assertJsonLdInLanguage(topicsIndex, 'CollectionPage', '/topics');
  const topicsIndexJsonLd = extractJsonLdScript(topicsIndex, '/topics');
  assertRootEntityGraph(topicsIndexJsonLd, '/topics');
  assertMatch(topicsIndexJsonLd, new RegExp(`"mainEntity":\\{[^}]*"numberOfItems":${activeTopics.length}\\b`), '/topics ItemList numberOfItems matches active topic source of truth');
  // Count absolute topic URLs inside the extracted JSON-LD rather than the full HTML: topic cards render
  // the same links visibly, so whole-document matches can go false-green if the ItemList drifts.
  const topicsIndexItemListUrlCount = countMatches(topicsIndexJsonLd, /"url":"https:\/\/dawsonwang\.com\/topics\/[^"]+"/g);
  assertCountEquals(topicsIndexItemListUrlCount, activeTopics.length, '/topics ItemList absolute topic URL');
  // BreadcrumbList @id + CollectionPage → BreadcrumbList graph link (issue #68).
  assertIncludes(topicsIndexJsonLd, `"@id":"${siteUrl}/topics#breadcrumb"`, '/topics BreadcrumbList @id');
  assertMatch(topicsIndexJsonLd, new RegExp(`"@type":"CollectionPage"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/topics#breadcrumb"\\}`), '/topics CollectionPage breadcrumb → #breadcrumb graph link');
  // DefinedTermSet hub: models topics as a controlled vocabulary, with isPartOf graph link up to #website
  // and one hasDefinedTerm reference per active-topic entry (generated from src/data/topics.ts — no literal slugs in JSON-LD source).
  assertMatch(topicsIndexJsonLd, /"@type":"DefinedTermSet"[\s\S]*?"@id":"https:\/\/dawsonwang\.com\/topics#topic-taxonomy"/, '/topics DefinedTermSet @id');
  assertMatch(topicsIndexJsonLd, /"@type":"DefinedTermSet"[\s\S]*?"isPartOf":\{"@id":"https:\/\/dawsonwang\.com\/#website"\}/, '/topics DefinedTermSet isPartOf → #website graph link');
  for (const topic of activeTopics) {
    assertIncludes(topicsIndexJsonLd, `{"@id":"${siteUrl}/topics/${topic.slug}#term"}`, `/topics DefinedTermSet hasDefinedTerm → ${topic.slug}#term graph link`);
  }
  // Count guard: future active-topic growth ships green automatically without a literal-number edit.
  const taxonomyTermRefCount = countMatches(topicsIndexJsonLd, /"@id":"https:\/\/dawsonwang\.com\/topics\/[^"]+#term"/g);
  if (taxonomyTermRefCount !== activeTopics.length) fail(`/topics DefinedTermSet term-ref count ${taxonomyTermRefCount} !== active topic count ${activeTopics.length}`);
  for (const topic of activeTopics) {
    const label = `topic ${topic.slug}`;
    const topicHtml = readGenerated(`topics/${topic.slug}/index.html`);
    const expectedTopicDayCount = topicDayCountBySlug.get(topic.slug) ?? 0;
    assertTitleStack(topicHtml, `${topic.title} AI 實作文章 | Dawson Wang`, label);
    assertIncludes(topicHtml, `<link rel="canonical" href="${siteUrl}/topics/${topic.slug}"`, label);
    assertCanonicalOgUrlParity(topicHtml, label);
    assertLocaleStack(topicHtml, label);
    assertNonArticleSharedLayoutContract(topicHtml, `/topics/${topic.slug}`, label);
    assertDescriptionStack(topicHtml, label);
    assertDefaultSocialCardStack(topicHtml, label);
    assertMatch(topicHtml, /<meta name="description" content="[^"]+ 收錄 \d+ 篇 Dawson Wang 的 AI 工具落地文章與案例。"\s*\/?\s*>/, `${label} meta description`);
    assertMatch(topicHtml, /<script type="application\/ld\+json"[^>]*>.*"@type":"CollectionPage".*"@type":"DefinedTerm".*"@type":"ItemList".*<\/script>/s, `${label} JSON-LD`);
    assertMatch(topicHtml, /<script type="application\/ld\+json"[^>]*>.*"@type":"BreadcrumbList".*<\/script>/s, `${label} BreadcrumbList JSON-LD`);
    assertJsonLdInLanguage(topicHtml, 'CollectionPage', label);
    const topicPageJsonLd = extractJsonLdScript(topicHtml, label);
    assertRootEntityGraph(topicPageJsonLd, label);
    assertMatch(topicPageJsonLd, new RegExp(`"mainEntity":\\{[^}]*"numberOfItems":${expectedTopicDayCount}\\b`), `${label} ItemList numberOfItems matches tagged day count`);
    const topicItemListDayUrlCount = countMatches(topicPageJsonLd, /"url":"https:\/\/dawsonwang\.com\/day\/\d+"/g);
    assertCountEquals(topicItemListDayUrlCount, expectedTopicDayCount, `${label} ItemList absolute day URL`);
    // Back-link from per-topic DefinedTerm → taxonomy hub on /topics (closes the topic-graph subgraph-orphan).
    assertMatch(topicPageJsonLd, /"@type":"DefinedTerm"[\s\S]*?"inDefinedTermSet":\{"@id":"https:\/\/dawsonwang\.com\/topics#topic-taxonomy"\}/, `${label} DefinedTerm inDefinedTermSet → #topic-taxonomy back-link`);
    // BreadcrumbList @id + CollectionPage → BreadcrumbList graph link (issue #68) — wrapped in the TOPICS loop so future
    // topic growth ships green automatically (same pattern as the DefinedTermSet ref-count guard).
    assertIncludes(topicPageJsonLd, `"@id":"${siteUrl}/topics/${topic.slug}#breadcrumb"`, `${label} BreadcrumbList @id`);
    assertMatch(topicPageJsonLd, new RegExp(`"@type":"CollectionPage"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/topics/${topic.slug}#breadcrumb"\\}`), `${label} CollectionPage breadcrumb → #breadcrumb graph link`);
  }
  for (const topic of zeroPostTopics) {
    const zeroPostTopicPath = path.join(outDir, `topics/${topic.slug}/index.html`);
    if (existsSync(zeroPostTopicPath)) fail(`zero-post topic page should not be generated: ${path.relative(root, zeroPostTopicPath)}`);
    if (topicsIndex.includes(`href="/topics/${topic.slug}"`)) fail(`/topics page leaks zero-post topic link /topics/${topic.slug}`);
    if (topicsIndex.includes(`"@id":"${siteUrl}/topics/${topic.slug}#term"`)) fail(`/topics DefinedTermSet leaks zero-post topic ${topic.slug}#term`);
  }
  note(`generated topic pages: ${activeTopics.length}/${activeTopics.length}`);

  const sitemap = readGenerated('sitemap.xml');
  assertIncludes(sitemap, `<loc>${siteUrl}/</loc>`, 'sitemap');
  assertIncludes(sitemap, `<loc>${siteUrl}/days</loc>`, 'sitemap');
  assertIncludes(sitemap, `<loc>${siteUrl}/topics</loc>`, 'sitemap');
  assertIncludes(sitemap, `<loc>${siteUrl}/business-registration</loc>`, 'sitemap');
  for (const topic of activeTopics) {
    assertIncludes(sitemap, `<loc>${siteUrl}/topics/${topic.slug}</loc>`, 'sitemap');
  }
  const sitemapTopicCount = Array.from(sitemap.matchAll(/<loc>https:\/\/dawsonwang\.com\/topics\/[^<]+<\/loc>/g)).length;
  if (sitemapTopicCount !== activeTopics.length) fail(`Sitemap topic URL count mismatch: ${sitemapTopicCount}/${activeTopics.length}`);
  if (sitemap.includes(`${siteUrl}/search`)) fail('sitemap.xml leaks /search redirect route (should be excluded)');
  assertSitemapEntry(sitemap, '/', '1.0', 'weekly');
  assertSitemapEntry(sitemap, '/cases', '0.9', 'weekly');
  assertSitemapEntry(sitemap, '/projects', '0.9', 'weekly');
  assertSitemapEntry(sitemap, '/speaking', '0.9', 'weekly');
  assertSitemapEntry(sitemap, '/tech-profile', '0.9', 'monthly');
  assertSitemapEntry(sitemap, '/business-registration', '0.7', 'yearly');
  assertSitemapEntry(sitemap, '/days', '0.9', 'daily', latestPublishedAt);
  assertSitemapEntry(sitemap, '/topics', '0.7', 'weekly', latestPublishedAt);
  assertSitemapEntry(sitemap, '/rss.xml', '0.6', 'daily', latestPublishedAt);
  for (const [slug, publishedAt] of topicPublishedAtBySlug.entries()) {
    assertSitemapEntry(sitemap, `/topics/${slug}`, '0.7', 'weekly', publishedAt);
  }
  for (const topic of zeroPostTopics) {
    if (sitemap.includes(`<loc>${siteUrl}/topics/${topic.slug}</loc>`)) fail(`sitemap.xml leaks zero-post topic /topics/${topic.slug}`);
  }
  if (latestDay) {
    assertIncludes(sitemap, `<loc>${siteUrl}/day/${latestDay}</loc>`, 'sitemap');
    const latestDayPublishedAt = dayPublishedAtByNumber.get(latestDay);
    if (latestDayPublishedAt) assertSitemapEntry(sitemap, `/day/${latestDay}`, '0.8', 'monthly', latestDayPublishedAt);
  }
  for (const day of days) {
    assertSitemapEntry(sitemap, `/day/${day.number}`, '0.8', 'monthly', dayPublishedAtByNumber.get(day.number));
  }
  const sitemapDayCount = Array.from(sitemap.matchAll(/<loc>https:\/\/dawsonwang\.com\/day\/\d+<\/loc>/g)).length;
  if (sitemapDayCount !== days.length) fail(`Sitemap day URL count mismatch: ${sitemapDayCount}/${days.length}`);

  const robots = readGenerated('robots.txt');
  assertIncludes(robots, `Sitemap: ${siteUrl}/sitemap.xml`, 'robots.txt');
  assertIncludes(robots, 'Disallow: /api/', 'robots.txt');

  const llms = readGenerated('llms.txt');
  assertIncludes(llms, '# Dawson Wang', 'llms.txt');
  for (const llmsCorePath of ['/', '/projects', '/tech-profile', '/business-registration', '/days', '/topics']) {
    const expectedUrl = llmsCorePath === '/' ? `${siteUrl}/` : `${siteUrl}${llmsCorePath}`;
    assertIncludes(llms, expectedUrl, `llms.txt core page ${llmsCorePath}`);
  }
  if (llms.includes(`${siteUrl}/search`)) fail('llms.txt leaks /search redirect route (should be excluded)');
  assertIncludes(llms, `${siteUrl}/rss.xml`, 'llms.txt rss link');
  if (latestDay) assertIncludes(llms, `${siteUrl}/day/${latestDay}`, 'llms.txt');
  for (const topic of activeTopics) {
    assertIncludes(llms, `${siteUrl}/topics/${topic.slug}`, `llms.txt topic ${topic.slug}`);
  }
  for (const topic of zeroPostTopics) {
    if (llms.includes(`${siteUrl}/topics/${topic.slug}`)) fail(`llms.txt leaks zero-post topic /topics/${topic.slug}`);
  }

  // /projects portfolio — absorbed the retired /proof page (its public-record charts moved here).
  const projectsPage = readGenerated('projects/index.html');
  assertTitleStack(projectsPage, '側專案作品｜Dawson Wang 做過的工具 | Dawson Wang', '/projects');
  assertIncludes(projectsPage, `<link rel="canonical" href="${siteUrl}/projects"`, '/projects canonical');
  assertCanonicalOgUrlParity(projectsPage, '/projects');
  assertLocaleStack(projectsPage, '/projects');
  assertNonArticleSharedLayoutContract(projectsPage, '/projects', '/projects');
  assertDescriptionStack(projectsPage, '/projects');
  assertJsonLdInLanguage(projectsPage, 'CollectionPage', '/projects');
  const projectsJsonLd = extractJsonLdScript(projectsPage, '/projects');
  assertRootEntityGraph(projectsJsonLd, '/projects');
  assertIncludes(projectsJsonLd, `"@id":"${siteUrl}/projects#breadcrumb"`, '/projects BreadcrumbList @id');
  assertMatch(projectsJsonLd, new RegExp(`"mainEntity":\\{[^}]*"numberOfItems":${PROJECTS.length}\\b`), '/projects ItemList numberOfItems matches PROJECTS.length');
  for (const project of PROJECTS) {
    assertIncludes(projectsJsonLd, escapeJsonString(project.name), `/projects ItemList contains project name ${project.name}`);
  }
  assertIncludes(projectsPage, 'class="stats-charts"', '/projects public-record charts (moved from /proof)');

  // /proof is retired: a 301 to /projects (astro.config.mjs redirects), never an indexable page.
  if (sitemap.includes(`<loc>${siteUrl}/proof</loc>`)) fail('sitemap.xml still lists retired /proof');
  if (llms.includes(`${siteUrl}/proof`)) fail('llms.txt still lists retired /proof');
  const vercelConfigPath = path.join(process.cwd(), '.vercel/output/config.json');
  if (existsSync(vercelConfigPath)) {
    const routes: Array<{ src?: string; status?: number; headers?: Record<string, string> }> =
      JSON.parse(readFileSync(vercelConfigPath, 'utf8')).routes ?? [];
    const proofRedirect = routes.some(r => r.src === '^/proof$' && r.status === 301 && r.headers?.Location === '/projects');
    if (!proofRedirect) fail('.vercel/output/config.json is missing the 301 /proof → /projects redirect');
    else note('/proof 301 → /projects redirect present in Vercel routes');
  }

  // /tech-profile public engineering & consulting track record
  const techProfile = readGenerated('tech-profile/index.html');
  assertTitleStack(techProfile, '技術實力與顧問實績簡介 | Dawson Wang', '/tech-profile');
  assertIncludes(techProfile, `<link rel="canonical" href="${siteUrl}/tech-profile"`, '/tech-profile canonical');
  assertCanonicalOgUrlParity(techProfile, '/tech-profile');
  assertLocaleStack(techProfile, '/tech-profile');
  assertNonArticleSharedLayoutContract(techProfile, '/tech-profile', '/tech-profile');
  assertDescriptionStack(techProfile, '/tech-profile');
  assertIncludes(techProfile, `<meta property="og:image" content="${siteUrl}/dawson-portrait.webp"`, '/tech-profile og:image');
  assertJsonLdInLanguage(techProfile, 'ProfilePage', '/tech-profile');
  const techProfileJsonLd = extractJsonLdScript(techProfile, '/tech-profile');
  assertRootEntityGraph(techProfileJsonLd, '/tech-profile');
  assertIncludes(techProfileJsonLd, `"@id":"${siteUrl}/tech-profile#breadcrumb"`, '/tech-profile BreadcrumbList @id');

  // Headline credentials: every current-facing page shows the shared numbers, never the retired ones.
  const { sessions, venues, attendees } = TEACHING_TOTALS;
  const credentialPages: Array<[string, string, string[]]> = [
    ['/', home, [`${YEARS_OF_EXPERIENCE} 年軟體開發經驗`, `${sessions}場`, `${attendees}人次`, `${sessions} 場授課與分享`, `${venues} 個單位`, `${attendees} 人次`]],
    ['/speaking', speaking, [`合作單位${venues}`, `授課與分享${sessions}`, `累積人次${attendees}`, ...ENGAGEMENT_KINDS, ...COMMUNITY_TALKS.flatMap(t => [t.venue, t.title]), ...ENGAGEMENTS.flatMap(e => e.sessions ?? [])]],
    ['/tech-profile', techProfile, [`${YEARS_OF_EXPERIENCE} 年工程資歷`, `${YEARS_OF_EXPERIENCE}年`, `${sessions} 場授課與分享`, `${attendees} 累積學員人次`]],
    ['/workflow-fit', readGenerated('workflow-fit/index.html'), [`${YEARS_OF_EXPERIENCE} 年全端與原生產品開發`]],
  ];
  if (latestDay) credentialPages.push([`/day/${latestDay}`, readGenerated(`day/${latestDay}/index.html`), [`${YEARS_OF_EXPERIENCE} 年軟體開發經驗`]]);
  for (const [route, html, expected] of credentialPages) {
    const text = html.replace(/<[^>]+>/g, '');
    for (const value of expected) assertIncludes(text, value, `${route} credentials`);
    if (/(?<!\d)9\+? ?年(?:新創|軟體|全端|跨國|工程)|九年完整/.test(html)) fail(`${route} still shows the retired 9-year figure`);
  }
  assertIncludes(readGenerated('rss.xml'), `${YEARS_OF_EXPERIENCE} 年軟體開發經驗`, 'rss.xml credentials');
  note(`credentials on ${credentialPages.map(([route]) => route).join(', ')}, rss.xml: ${YEARS_OF_EXPERIENCE} 年, ${sessions} 場, ${venues} 個單位, ${attendees} 人次`);

  // /business-registration public guide — sanitized Article + BreadcrumbList JSON-LD.
  const businessRegistration = readGenerated('business-registration/index.html');
  assertTitleStack(businessRegistration, '行號設立時間順序指引｜8 個工作天 vs 33 天實測 | Dawson Wang', '/business-registration');
  assertIncludes(businessRegistration, `<link rel="canonical" href="${siteUrl}/business-registration"`, '/business-registration canonical');
  assertCanonicalOgUrlParity(businessRegistration, '/business-registration');
  assertLocaleStack(businessRegistration, '/business-registration');
  assertSelfHreflangAlternates(businessRegistration, '/business-registration', '/business-registration');
  assertDescriptionStack(businessRegistration, '/business-registration');
  assertDefaultSocialCardStack(businessRegistration, '/business-registration');
  assertIncludes(businessRegistration, 'data-pagefind-body', '/business-registration Pagefind body marker');
  assertIncludes(businessRegistration, '8 個工作天', '/business-registration visible field note');
  assertIncludes(businessRegistration, '33 天', '/business-registration visible field note');
  assertIncludes(businessRegistration, '10 天什麼都沒發生', '/business-registration gantt gap copy');
  assertIncludes(businessRegistration, '行號設立', '/business-registration nav/footer label');
  assertMatch(businessRegistration, /<script type="application\/ld\+json"[^>]*>.*"@type":"Article".*<\/script>/s, '/business-registration Article JSON-LD');
  assertMatch(businessRegistration, /<script type="application\/ld\+json"[^>]*>.*"@type":"BreadcrumbList".*<\/script>/s, '/business-registration BreadcrumbList JSON-LD');
  assertJsonLdInLanguage(businessRegistration, 'Article', '/business-registration');
  const businessRegistrationJsonLd = extractJsonLdScript(businessRegistration, '/business-registration');
  assertRootEntityGraph(businessRegistrationJsonLd, '/business-registration');
  assertIncludes(businessRegistrationJsonLd, `"author":{"@id":"${siteUrl}/#person"}`, '/business-registration Article author → #person graph link');
  assertIncludes(businessRegistrationJsonLd, `"publisher":{"@id":"${siteUrl}/#person"}`, '/business-registration Article publisher → #person graph link');
  assertIncludes(businessRegistrationJsonLd, `"isPartOf":{"@id":"${siteUrl}/#website"}`, '/business-registration Article isPartOf #website graph link');
  assertIncludes(businessRegistrationJsonLd, `"@id":"${siteUrl}/business-registration#breadcrumb"`, '/business-registration BreadcrumbList @id');
  assertMatch(businessRegistrationJsonLd, new RegExp(`"@type":"Article"[\\s\\S]*?"breadcrumb":\\{"@id":"${siteUrl}/business-registration#breadcrumb"\\}`), '/business-registration Article breadcrumb → #breadcrumb graph link');

  // RSS feed
  assertIncludes(sitemap, `<loc>${siteUrl}/rss.xml</loc>`, 'sitemap rss entry');
  const rss = readGenerated('rss.xml');
  assertIncludes(rss, '<rss version="2.0"', 'rss.xml');
  assertIncludes(rss, 'xmlns:atom="http://www.w3.org/2005/Atom"', 'rss.xml atom namespace');
  assertMatch(rss, /<atom:link[^>]+href="https:\/\/dawsonwang\.com\/rss\.xml"[^>]+rel="self"/, 'rss.xml atom:link self');
  assertIncludes(rss, '<channel>', 'rss.xml channel');
  assertIncludes(rss, `<link>${siteUrl}/</link>`, 'rss.xml channel link');
  assertIncludes(rss, '<language>zh-Hant-TW</language>', 'rss.xml language');
  assertMatch(rss, /<item>[\s\S]*?<link>https:\/\/dawsonwang\.com\/day\/\d+<\/link>/, 'rss.xml item with absolute day link');
  if (latestDay) assertIncludes(rss, `<link>${siteUrl}/day/${latestDay}</link>`, 'rss.xml latest day');

  // /inquiry-received thank-you page is noindexed via BaseLayout `noindex` prop.
  const inquiry = readGenerated('inquiry-received/index.html');
  assertTitleStack(inquiry, '收到了 | Dawson Wang', '/inquiry-received');
  assertIncludes(inquiry, `<link rel="canonical" href="${siteUrl}/inquiry-received"`, '/inquiry-received canonical');
  assertCanonicalOgUrlParity(inquiry, '/inquiry-received');
  assertLocaleStack(inquiry, '/inquiry-received');
  assertNonArticleSharedLayoutContract(inquiry, '/inquiry-received', '/inquiry-received');
  assertDescriptionStack(inquiry, '/inquiry-received');
  assertDefaultSocialCardStack(inquiry, '/inquiry-received');
  assertIncludes(inquiry, '<meta name="robots" content="noindex, nofollow"', '/inquiry-received noindex meta robots');
  assertOmitsRootEntityGraph(inquiry, '/inquiry-received');
  if (inquiry.includes('content="index, follow')) fail('/inquiry-received leaks index,follow robots directive (should be noindex,nofollow)');
  // Negative-sitemap probe: /inquiry-received must NOT appear in sitemap.xml or llms.txt.
  if (sitemap.includes(`${siteUrl}/inquiry-received`)) fail('sitemap.xml leaks /inquiry-received (should be excluded)');
  if (llms.includes(`${siteUrl}/inquiry-received`)) fail('llms.txt leaks /inquiry-received (should be excluded)');
  // /404 custom error page is noindexed via BaseLayout `noindex` prop and must navigate back into the content graph.
  const notFound = readGenerated('404.html');
  assertTitleStack(notFound, '找不到頁面 | Dawson Wang', '/404');
  assertIncludes(notFound, `<link rel="canonical" href="${siteUrl}/404"`, '/404 canonical');
  assertCanonicalOgUrlParity(notFound, '/404');
  assertLocaleStack(notFound, '/404');
  assertNonArticleSharedLayoutContract(notFound, '/404', '/404');
  assertDescriptionStack(notFound, '/404');
  assertDefaultSocialCardStack(notFound, '/404');
  assertIncludes(notFound, '<meta name="robots" content="noindex, nofollow"', '/404 noindex meta robots');
  assertOmitsRootEntityGraph(notFound, '/404');
  if (notFound.includes('content="index, follow')) fail('/404 leaks index,follow robots directive (should be noindex,nofollow)');
  // Negative-sitemap/llms probe: /404 must NOT appear in sitemap.xml or llms.txt.
  if (sitemap.includes(`${siteUrl}/404`)) fail('sitemap.xml leaks /404 (should be excluded)');
  if (llms.includes(`${siteUrl}/404`)) fail('llms.txt leaks /404 (should be excluded)');
  // Internal-link assertions: 404 page must navigate back into the content graph (no dead end).
  for (const href of ['href="/"', 'href="/days"', 'href="/topics"', 'href="/days#article-query"']) {
    assertIncludes(notFound, href, `/404 navigation link ${href}`);
  }
  if (notFound.includes('href="/search"')) fail('/404 still links to retired /search instead of /days#article-query');
  // Guard against an accidental global flip: indexable pages must still emit index,follow.
  assertIncludes(home, 'content="index, follow', 'home robots index,follow (regression guard)');
  assertIncludes(allPosts, 'content="index, follow', '/days robots index,follow (regression guard)');
}

for (const line of notes) console.log(`✓ ${line}`);
if (failures.length) {
  console.error('\nSEO generated-output check failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('✓ generated SEO and production-flow output contains required metadata, inquiry form, article browsing, search page, crawler files, sitemap coverage, llms.txt, and content routes');
