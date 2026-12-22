// Pure qualification + routing logic for the /workflow-fit 4-gate funnel and the
// /workflow-checklist cost calculator. No DOM access here, so it is unit-tested
// directly (tests/workflow-funnel.test.ts); the .astro pages are only DOM glue.

import { EMAIL_PATTERN } from './email-pattern';

export const EXPERIENCE_OPTIONS = ['10plus', '5to10', 'lt5'] as const;
export const SPEND_OPTIONS = ['pro', 'plus', 'free'] as const;
export const HOURS_OPTIONS = ['10plus', '4to10', 'lt4'] as const;
export const WALL_OPTIONS = ['copy', 'drift', 'productize', 'explore'] as const;
export const ROLE_OPTIONS = ['solo', 'pro_emp', 'team_poc'] as const;
export const PRICE_DECISIONS = ['accept_4500', 'decline_budget', 'decline_format', 'decline_barter'] as const;
export const CONTACT_CHANNELS = ['line', 'email', 'threads'] as const;

export type Experience = (typeof EXPERIENCE_OPTIONS)[number];
export type Spend = (typeof SPEND_OPTIONS)[number];
export type Hours = (typeof HOURS_OPTIONS)[number];
export type Wall = (typeof WALL_OPTIONS)[number];
export type Role = (typeof ROLE_OPTIONS)[number];
export type PriceDecision = (typeof PRICE_DECISIONS)[number];
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

export type WorkflowFitRoute =
  | 'QUALIFIED_PRIORITY'
  | 'QUALIFIED_STANDARD'
  | 'DISQUALIFIED_SELF'
  | 'DROP_AT_PRICE_GATE'
  | 'DISQUALIFIED_BARTER';

export interface WorkflowFitAnswers {
  experience: Experience;
  spend: Spend;
  hours: Hours;
  wall: Wall;
  role: Role;
}

/** Pricing shown at Gate 3 (before any contact details are asked for). */
export const PRICING = {
  standard: 7500,
  coCreation: 4500,
  sessionHours: 3,
} as const;

/** Reference price points the checklist calculator compares hidden cost against. */
export const CHECKLIST_PRICE_POINTS = [4500, 5200, 7500] as const;

const POINTS = {
  experience: { '10plus': 3, '5to10': 3, lt5: 0 },
  spend: { pro: 3, plus: 2, free: 0 },
  hours: { '10plus': 3, '4to10': 2, lt4: 0 },
  wall: { copy: 3, drift: 3, productize: 2, explore: 0 },
  role: { solo: 2, pro_emp: 2, team_poc: 3 },
} as const satisfies { [K in keyof WorkflowFitAnswers]: Record<WorkflowFitAnswers[K], number> };

export const MAX_SCORE = 15;
export const PRIORITY_THRESHOLD = 12;

function isOneOf<T extends string>(options: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && (options as readonly string[]).includes(value);
}

export const isExperience = (v: unknown): v is Experience => isOneOf(EXPERIENCE_OPTIONS, v);
export const isSpend = (v: unknown): v is Spend => isOneOf(SPEND_OPTIONS, v);
export const isHours = (v: unknown): v is Hours => isOneOf(HOURS_OPTIONS, v);
export const isWall = (v: unknown): v is Wall => isOneOf(WALL_OPTIONS, v);
export const isRole = (v: unknown): v is Role => isOneOf(ROLE_OPTIONS, v);
export const isPriceDecision = (v: unknown): v is PriceDecision => isOneOf(PRICE_DECISIONS, v);
export const isContactChannel = (v: unknown): v is ContactChannel => isOneOf(CONTACT_CHANNELS, v);

export function scoreAnswers(answers: WorkflowFitAnswers): number {
  return (
    POINTS.experience[answers.experience] +
    POINTS.spend[answers.spend] +
    POINTS.hours[answers.hours] +
    POINTS.wall[answers.wall] +
    POINTS.role[answers.role]
  );
}

/**
 * Honest self-filter from Gates 1–2: the 3-hour session only pays off for people
 * with real domain judgment and an existing repetitive flow to transform.
 */
export function isSelfDisqualified(answers: WorkflowFitAnswers): boolean {
  if (answers.experience === 'lt5') return true;
  if (answers.wall === 'explore') return true;
  if (answers.spend === 'free' && answers.hours === 'lt4') return true;
  return false;
}

export function resolveRoute(answers: WorkflowFitAnswers, decision: PriceDecision): WorkflowFitRoute {
  if (decision === 'decline_barter') return 'DISQUALIFIED_BARTER';
  if (decision !== 'accept_4500') return 'DROP_AT_PRICE_GATE';
  if (isSelfDisqualified(answers)) return 'DISQUALIFIED_SELF';
  return scoreAnswers(answers) >= PRIORITY_THRESHOLD ? 'QUALIFIED_PRIORITY' : 'QUALIFIED_STANDARD';
}

export function isQualifiedRoute(route: WorkflowFitRoute): boolean {
  return route === 'QUALIFIED_PRIORITY' || route === 'QUALIFIED_STANDARD';
}

/** Only qualified visitors are asked for contact details (Gate 4). */
export function needsContactGate(route: WorkflowFitRoute): boolean {
  return isQualifiedRoute(route);
}

export interface ResultLink {
  href: string;
  label: string;
}

export interface ResultCopy {
  title: string;
  body: string;
  links: ResultLink[];
  showRetest: boolean;
}

export const CHECKLIST_PATH = '/workflow-checklist';
export const CASES_PATH = '/cases';

export function resultCopy(route: WorkflowFitRoute): ResultCopy {
  switch (route) {
    case 'DISQUALIFIED_BARTER':
      return {
        title: '謝謝你直說，這次我們先不合作',
        body: '目前案例累積期只接受以 NT$4,500 實際付費的共創，不接受技能交換或口頭分潤。這不是對你的能力有意見，而是為了讓每一場都有明確的交付與責任。你可以先用免費自學檢查表把流程拆清楚。',
        links: [{ href: CHECKLIST_PATH, label: '拿免費自學檢查表' }],
        showRetest: false,
      };
    case 'DROP_AT_PRICE_GATE':
      return {
        title: '謝謝你誠實回饋價格與形式',
        body: '價格和形式先講清楚，就是為了不浪費你的時間。先用免費自學檢查表算出你每月被複製貼上吃掉的隱形成本，之後若條件改變，隨時可以重新測一次。',
        links: [{ href: CHECKLIST_PATH, label: '拿免費自學檢查表' }],
        showRetest: true,
      };
    case 'DISQUALIFIED_SELF':
      return {
        title: '謝謝你誠實作答，現在先自學會更划算',
        body: '依你的回答，目前還沒有一條夠穩定、夠重複的流程值得花 3 小時 1v1 改造。先用免費自學檢查表把流程與成本拆清楚，等流程成形後再回來測一次。',
        links: [{ href: CHECKLIST_PATH, label: '拿免費自學檢查表' }],
        showRetest: true,
      };
    case 'QUALIFIED_PRIORITY':
    case 'QUALIFIED_STANDARD':
      return {
        title: '收到了，你很適合這場 3 小時工作流改造',
        body: '我會在 24 小時內依你留下的聯絡方式主動對接，或可直接私訊確認時段。對接前可以先看看其他人改造後的樣子。',
        links: [{ href: CASES_PATH, label: '先看案例錦集' }],
        showRetest: true,
      };
  }
}

export const CONTACT_MAX_LENGTH = 120;
export const NOTE_MAX_LENGTH = 500;

/** Returns an error message, or null when the contact value is acceptable for the channel. */
export function validateContact(channel: ContactChannel, raw: string): string | null {
  const value = raw.trim();
  if (!value) return '請留下聯絡方式，我才能主動對接。';
  if (value.length > CONTACT_MAX_LENGTH) return `聯絡方式請在 ${CONTACT_MAX_LENGTH} 字以內。`;
  if (channel === 'email' && !EMAIL_PATTERN.test(value)) return '請輸入有效的 Email 地址，例如 name@example.com';
  if (channel !== 'email' && /\s/.test(value)) return '帳號 / ID 中請不要包含空白。';
  return null;
}

export function contactPlaceholder(channel: ContactChannel): string {
  switch (channel) {
    case 'line': return '你的 LINE ID';
    case 'email': return 'name@example.com';
    case 'threads': return '@你的 Threads 帳號';
  }
}

/**
 * Analytics payload for the contact submission. Deliberately takes no contact
 * value or note: those go to `/api/workflow-fit` only, never to analytics.
 */
export function contactSubmittedProperties(
  channel: ContactChannel,
  route: WorkflowFitRoute,
  score: number,
): { channel: ContactChannel; route: WorkflowFitRoute; score: number } {
  return { channel, route, score };
}

// ---------- /workflow-checklist calculator ----------

export const WEEKS_PER_YEAR = 52;

export interface HiddenCost {
  weeklyHours: number;
  hourlyValue: number;
  monthlyHours: number;
  monthlyCost: number;
  yearlyCost: number;
  comparisons: { price: number; monthsToCover: number | null }[];
}

function sanitizeNonNegative(value: number, max: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, max);
}

export function computeHiddenCost(weeklyHoursRaw: number, hourlyValueRaw: number): HiddenCost {
  const weeklyHours = sanitizeNonNegative(weeklyHoursRaw, 168);
  const hourlyValue = sanitizeNonNegative(hourlyValueRaw, 1_000_000);
  const yearlyHours = weeklyHours * WEEKS_PER_YEAR;
  const monthlyHours = yearlyHours / 12;
  const monthlyCost = Math.round(monthlyHours * hourlyValue);
  const yearlyCost = Math.round(yearlyHours * hourlyValue);
  const comparisons = CHECKLIST_PRICE_POINTS.map(price => ({
    price,
    monthsToCover: monthlyCost > 0 ? Math.round((price / monthlyCost) * 10) / 10 : null,
  }));
  return {
    weeklyHours,
    hourlyValue,
    monthlyHours: Math.round(monthlyHours * 10) / 10,
    monthlyCost,
    yearlyCost,
    comparisons,
  };
}

/** Human copy for "how long until hidden cost exceeds this price". */
export function coverageLabel(price: number, monthlyCost: number): string {
  if (!(monthlyCost > 0)) return '先填入時數與時薪';
  const months = price / monthlyCost;
  if (months < 1) {
    const days = Math.max(1, Math.ceil(months * 30));
    return `你的隱形成本約 ${days} 天就超過這個金額`;
  }
  return `你的隱形成本約 ${Math.round(months * 10) / 10} 個月就超過這個金額`;
}

export function formatNtd(value: number): string {
  return `NT$${Math.round(value).toLocaleString('en-US')}`;
}
