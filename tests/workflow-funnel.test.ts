import { describe, expect, test } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  CONTACT_CHANNELS,
  MAX_SCORE,
  PRICE_DECISIONS,
  PRICING,
  computeHiddenCost,
  contactSubmittedProperties,
  coverageLabel,
  formatNtd,
  isPriceDecision,
  isSelfDisqualified,
  needsContactGate,
  resolveRoute,
  resultCopy,
  scoreAnswers,
  validateContact,
  type WorkflowFitAnswers,
  type WorkflowFitRoute,
} from '../src/lib/workflow-fit';

const root = process.cwd();
const source = (relativePath: string) => readFileSync(path.join(root, relativePath), 'utf8');

const strong: WorkflowFitAnswers = { experience: '10plus', spend: 'pro', hours: '10plus', wall: 'copy', role: 'team_poc' };
const mid: WorkflowFitAnswers = { experience: '5to10', spend: 'plus', hours: '4to10', wall: 'productize', role: 'solo' };

describe('workflow-fit scoring', () => {
  test('strongest answers hit the max score', () => {
    expect(scoreAnswers(strong)).toBe(MAX_SCORE);
  });

  test('mid-fit answers score below the priority threshold', () => {
    expect(scoreAnswers(mid)).toBe(11);
  });

  test.each<[Partial<WorkflowFitAnswers>, boolean]>([
    [{ experience: 'lt5' }, true],
    [{ wall: 'explore' }, true],
    [{ spend: 'free', hours: 'lt4' }, true],
    [{ spend: 'free', hours: '10plus' }, false],
    [{}, false],
  ])('self-disqualification for %o is %s', (patch, expected) => {
    expect(isSelfDisqualified({ ...strong, ...patch })).toBe(expected);
  });
});

describe('workflow-fit routing', () => {
  test('barter always routes to DISQUALIFIED_BARTER, even for strong fits', () => {
    expect(resolveRoute(strong, 'decline_barter')).toBe('DISQUALIFIED_BARTER');
  });

  test.each(['decline_budget', 'decline_format'] as const)('%s drops at the price gate', decision => {
    expect(resolveRoute(strong, decision)).toBe('DROP_AT_PRICE_GATE');
  });

  test('accepting the price routes by fit', () => {
    expect(resolveRoute(strong, 'accept_4500')).toBe('QUALIFIED_PRIORITY');
    expect(resolveRoute(mid, 'accept_4500')).toBe('QUALIFIED_STANDARD');
    expect(resolveRoute({ ...strong, experience: 'lt5' }, 'accept_4500')).toBe('DISQUALIFIED_SELF');
  });

  test('only qualified routes reach the contact gate', () => {
    expect(needsContactGate('QUALIFIED_PRIORITY')).toBe(true);
    expect(needsContactGate('QUALIFIED_STANDARD')).toBe(true);
    for (const r of ['DISQUALIFIED_SELF', 'DROP_AT_PRICE_GATE', 'DISQUALIFIED_BARTER'] as const) {
      expect(needsContactGate(r)).toBe(false);
    }
  });

  test('price decisions are the four documented values', () => {
    expect([...PRICE_DECISIONS]).toEqual(['accept_4500', 'decline_budget', 'decline_format', 'decline_barter']);
    expect(isPriceDecision('accept_4500')).toBe(true);
    expect(isPriceDecision('accept_9999')).toBe(false);
  });

  test('prices: NT$7,500 anchor and NT$4,500 co-creation offer', () => {
    expect(formatNtd(PRICING.standard)).toBe('NT$7,500');
    expect(formatNtd(PRICING.coCreation)).toBe('NT$4,500');
  });
});

describe('workflow-fit result copy', () => {
  const routes: WorkflowFitRoute[] = ['QUALIFIED_PRIORITY', 'QUALIFIED_STANDARD', 'DISQUALIFIED_SELF', 'DROP_AT_PRICE_GATE', 'DISQUALIFIED_BARTER'];

  test.each(routes)('%s links only to live internal routes', route => {
    for (const link of resultCopy(route).links) {
      expect(['/workflow-checklist', '/cases']).toContain(link.href);
      expect(link.href).not.toMatch(/\.\.|track2|marketingskills|index\.html/);
    }
  });

  test('declines point to the free checklist; qualified points to /cases', () => {
    expect(resultCopy('DISQUALIFIED_BARTER').links[0].href).toBe('/workflow-checklist');
    expect(resultCopy('DISQUALIFIED_BARTER').showRetest).toBe(false);
    expect(resultCopy('DROP_AT_PRICE_GATE').links[0].href).toBe('/workflow-checklist');
    expect(resultCopy('DROP_AT_PRICE_GATE').showRetest).toBe(true);
    expect(resultCopy('DISQUALIFIED_SELF').links[0].href).toBe('/workflow-checklist');
    expect(resultCopy('DISQUALIFIED_SELF').showRetest).toBe(true);
    const qualified = resultCopy('QUALIFIED_PRIORITY');
    expect(qualified.links[0].href).toBe('/cases');
    expect(qualified.body).toContain('24 小時內依你留下的聯絡方式主動對接，或可直接私訊確認時段');
    expect(qualified.showRetest).toBe(true);
  });
});

describe('workflow-fit contact gate', () => {
  test('validates per channel', () => {
    expect(validateContact('email', 'name@example.com')).toBeNull();
    expect(validateContact('email', 'not-an-email')).not.toBeNull();
    expect(validateContact('email', '名字@example.com')).not.toBeNull();
    expect(validateContact('line', 'my_line_id')).toBeNull();
    expect(validateContact('threads', '@someone')).toBeNull();
    expect(validateContact('line', '   ')).not.toBeNull();
    expect(validateContact('threads', 'has space')).not.toBeNull();
    expect(validateContact('line', 'x'.repeat(121))).not.toBeNull();
    expect([...CONTACT_CHANNELS]).toEqual(['line', 'email', 'threads']);
  });

  test('analytics payload carries only channel, route and score (no PII)', () => {
    const props = contactSubmittedProperties('email', 'QUALIFIED_PRIORITY', 15);
    expect(props).toEqual({ channel: 'email', route: 'QUALIFIED_PRIORITY', score: 15 });
    for (const value of Object.values(props)) {
      expect(['string', 'number', 'boolean']).toContain(typeof value);
    }
  });
});

describe('workflow-checklist calculator', () => {
  test('computes monthly / yearly hidden cost from weekly hours', () => {
    const cost = computeHiddenCost(6, 1000);
    expect(cost.yearlyCost).toBe(312_000);
    expect(cost.monthlyCost).toBe(26_000);
    expect(cost.monthlyHours).toBe(26);
    expect(cost.comparisons.map(c => c.price)).toEqual([4500, 5200, 7500]);
    expect(cost.comparisons[0].monthsToCover).toBe(0.2);
  });

  test('coverage label uses days under a month and months otherwise', () => {
    expect(coverageLabel(4500, 26_000)).toBe('你的隱形成本約 6 天就超過這個金額');
    expect(coverageLabel(7500, 5_000)).toBe('你的隱形成本約 1.5 個月就超過這個金額');
    expect(coverageLabel(4500, 0)).toBe('先填入時數與時薪');
  });

  test('sanitizes bad input instead of producing NaN', () => {
    const cost = computeHiddenCost(Number.NaN, -50);
    expect(cost.monthlyCost).toBe(0);
    expect(cost.yearlyCost).toBe(0);
    expect(cost.comparisons.every(c => c.monthsToCover === null)).toBe(true);
  });
});

describe('/workflow-fit and /workflow-checklist pages', () => {
  const fit = source('src/pages/workflow-fit.astro');
  const checklist = source('src/pages/workflow-checklist.astro');

  test('both routes exist and are noindex BaseLayout pages', () => {
    expect(existsSync(path.join(root, 'src/pages/workflow-fit.astro'))).toBe(true);
    expect(existsSync(path.join(root, 'src/pages/workflow-checklist.astro'))).toBe(true);
    for (const page of [fit, checklist]) {
      expect(page).toContain("import BaseLayout from '../layouts/BaseLayout.astro'");
      expect(page).toMatch(/<BaseLayout[^>]*noindex=\{true\}/);
      expect(page).toMatch(/<BaseLayout[^>]*defaultTheme="stripe"/);
    }
  });

  test('stays out of navigation, footer, sitemap and llms.txt', () => {
    for (const file of ['src/components/Nav.astro', 'src/components/Footer.astro', 'src/pages/sitemap.xml.ts', 'src/pages/llms.txt.ts']) {
      expect(source(file)).not.toMatch(/workflow-(fit|checklist)/);
    }
  });

  test('carries the specified hero, tabs and gate content', () => {
    expect(fit).toContain('鎖定 5–10 年經驗實作者與主管');
    expect(fit).toContain('id="qual-section"');
    expect(fit).toContain('href="#qual-section"');
    expect(fit).toContain('案例 1｜資深行銷人員 3 小時改造');
    expect(fit).toContain('案例 2｜多案顧問的版本與黑盒風險修復');
    expect(fit).toContain('「我本來以為你要教我怎麼下更好的提示詞，沒想到直接顛覆我的工作流，讓我可以用同樣的時間服務更多客戶。」');
    for (const pill of ['${YEARS_OF_EXPERIENCE} 年全端與原生產品開發', 'AI 應用規劃認證與機構合作講師', '企業系統交付與資安沙盒實務', '1 個月內含金流產品上線能力']) {
      expect(fit).toContain(pill);
    }
    for (const value of ['accept_4500', 'decline_budget', 'decline_format', 'decline_barter', 'copy', 'drift', 'productize', 'explore', 'solo', 'pro_emp', 'team_poc']) {
      expect(fit).toContain(`value: '${value}'`);
    }
  });

  test('emits every funnel analytics event through window.dwAnalytics', () => {
    expect(fit).toContain('window.dwAnalytics?.event(');
    for (const event of [
      'workflow_fit_view',
      'workflow_fit_started',
      'workflow_fit_proof_tab',
      'workflow_fit_step_completed',
      'workflow_fit_price_revealed',
      'workflow_fit_price_decision',
      'workflow_fit_contact_submitted',
    ]) {
      expect(fit).toContain(`'${event}'`);
    }
    // Contact text and note must never be passed to analytics.
    expect(fit).not.toMatch(/track\([^)]*contactInput\.value/);
    expect(fit).not.toMatch(/track\([^)]*noteInput\.value/);
  });

  test('posts bookings to /api/workflow-fit and has no prototype artifacts or dead links', () => {
    for (const page of [fit, checklist]) {
      expect(page).not.toContain('telemetry-drawer');
      expect(page).not.toContain('./index.html');
      expect(page).not.toContain('track2-marketingskills');
      expect(page).not.toMatch(/href="\.\.?\//);
      expect(page).not.toContain('僅作本機原型測試');
      expect(page).not.toContain('innerHTML');
    }
    expect(fit).toMatch(/fetch\('\/api\/workflow-fit',\s*\{\s*method:\s*'POST'/);
    const submitStart = fit.indexOf("form.addEventListener('submit'");
    expect(submitStart).toBeGreaterThan(-1);
    const submitHandler = fit.slice(submitStart);
    const hiddenCheckIdx = submitHandler.indexOf('gate4.hidden');
    const fetchIdx = submitHandler.indexOf("fetch('/api/workflow-fit'");
    const nonNullMessageReturn = submitHandler.match(/if\s*\(message\s*!==\s*null\)\s*\{[\s\S]*?return;\s*\}/);
    expect(nonNullMessageReturn).not.toBeNull();
    const nonNullReturnIdx = nonNullMessageReturn!.index!;
    const submittedEventIdx = submitHandler.indexOf("'workflow_fit_contact_submitted'");
    const renderResultIdx = submitHandler.indexOf('renderResult(');
    expect(hiddenCheckIdx).toBeGreaterThan(-1);
    expect(fetchIdx).toBeGreaterThan(hiddenCheckIdx);
    expect(nonNullReturnIdx).toBeGreaterThan(fetchIdx);
    expect(submittedEventIdx).toBeGreaterThan(nonNullReturnIdx);
    expect(renderResultIdx).toBeGreaterThan(fetchIdx);
    expect(fit).not.toContain('@dawsonwang');
    expect(fit).toContain("import { LINK_GROUPS } from '../data/link-hub';");
    expect(fit).toContain("hubHref('threads')");
    expect(fit).toContain("hubHref('line')");
    expect(fit).toContain('href={threadsHref}');
    expect(fit).toContain('href={lineHref}');

    const pageExists = (href: string) => {
      const clean = href.split('#')[0].replace(/^\//, '');
      if (clean === '') return existsSync(path.join(root, 'src/pages/index.astro'));
      return existsSync(path.join(root, 'src/pages', `${clean}.astro`))
        || existsSync(path.join(root, 'src/pages', clean, 'index.astro'));
    };
    const hrefs = [...fit.matchAll(/href="(\/[^"]*)"/g), ...checklist.matchAll(/href="(\/[^"]*)"/g)].map(m => m[1]);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) expect(pageExists(href), href).toBe(true);
  });

  test('checklist renders user input via textContent and links back to the funnel', () => {
    expect(checklist).toContain('textContent');
    expect(checklist).toContain('href="/workflow-fit#qual-section"');
    expect(checklist).toContain('navigator.clipboard.writeText');
    expect(checklist).toContain('window.print()');
    for (const price of ['4500', '5200', '7500']) expect(source('src/lib/workflow-fit.ts')).toContain(price);
  });
});
