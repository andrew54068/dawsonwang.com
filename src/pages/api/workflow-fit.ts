import type { APIRoute } from 'astro';
import { Resend } from 'resend';
import { isAllowedOrigin, trustedClientIp } from '../../lib/origin-guard';
import { createRateLimiter } from '../../lib/rate-limit';
import { readEnv } from '../../lib/runtime-env';
import {
  MAX_SCORE,
  PRICING,
  formatNtd,
  resolveRoute,
  scoreAnswers,
  type ContactChannel,
  type Experience,
  type Hours,
  type Role,
  type Spend,
  type Wall,
} from '../../lib/workflow-fit';
import { WorkflowFitSchema } from '../../lib/workflow-fit-schema';

export const prerender = false;

const MAX_BODY_BYTES = 8 * 1024;
const rateLimited = createRateLimiter();

const CHANNEL_LABELS: Record<ContactChannel, string> = {
  line: 'LINE',
  email: 'Email',
  threads: 'Threads',
};

const ROUTE_LABELS: Record<'QUALIFIED_PRIORITY' | 'QUALIFIED_STANDARD', string> = {
  QUALIFIED_PRIORITY: '優先',
  QUALIFIED_STANDARD: '一般',
};

const EXPERIENCE_LABELS: Record<Experience, string> = {
  '10plus': '10 年以上',
  '5to10': '5–10 年',
  lt5: '未滿 5 年',
};

const SPEND_LABELS: Record<Spend, string> = {
  pro: 'Pro 級訂閱（約 US$100–200+/月）',
  plus: 'Plus 級訂閱（約 US$20/月）',
  free: '目前只用免費版',
};

const HOURS_LABELS: Record<Hours, string> = {
  '10plus': '10 小時以上',
  '4to10': '4–10 小時',
  lt4: '4 小時以內',
};

const WALL_LABELS: Record<Wall, string> = {
  copy: '跨視窗複製貼上',
  drift: '長任務做到一半走偏',
  productize: '想把流程做成可交付的工具',
  explore: '還沒有具體流程',
};

const ROLE_LABELS: Record<Role, string> = {
  solo: '獨立顧問／接案者',
  pro_emp: '企業主管／資深人員',
  team_poc: '1–10 人小團隊負責人',
};

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!isAllowedOrigin(request)) {
    return new Response('Forbidden', { status: 403 });
  }

  const contentLength = parseInt(request.headers.get('content-length') ?? '0', 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return new Response('Payload too large', { status: 413 });
  }

  const ip = trustedClientIp(clientAddress, request);
  const limit = parseInt(readEnv('INQUIRY_RATE_LIMIT_PER_HOUR') ?? '10', 10);
  if (rateLimited(ip, limit)) {
    return new Response('Too many requests', { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const raw = Object.fromEntries(formData.entries());

  let submission;
  try {
    submission = WorkflowFitSchema.parse(raw);
  } catch {
    return new Response('Invalid payload', { status: 400 });
  }

  const route = resolveRoute(submission, submission.price_decision);
  if (route !== 'QUALIFIED_PRIORITY' && route !== 'QUALIFIED_STANDARD') {
    return new Response('Invalid payload', { status: 400 });
  }

  // Runtime lookup, not import.meta.env — see src/lib/runtime-env.ts.
  const apiKey = readEnv('RESEND_API_KEY');
  const fromEmail = readEnv('RESEND_FROM_EMAIL');
  const toEmail = readEnv('RESEND_TO_EMAIL');

  if (!apiKey || !fromEmail || !toEmail) {
    console.error('[workflow-fit] Missing required env vars', {
      RESEND_API_KEY: !!apiKey,
      RESEND_FROM_EMAIL: !!fromEmail,
      RESEND_TO_EMAIL: !!toEmail,
    });
    return new Response('Server misconfiguration', { status: 500 });
  }

  const score = scoreAnswers(submission);
  const subject = `[工作流改造預約] ${CHANNEL_LABELS[submission.channel]} ${submission.contact}`;
  const emailBody = [
    '新的工作流改造預約（/workflow-fit）',
    '',
    `聯絡管道：${CHANNEL_LABELS[submission.channel]}`,
    `聯絡方式：${submission.contact}`,
    `適配結果：${ROUTE_LABELS[route]}（${score}/${MAX_SCORE} 分）`,
    `已接受價格：${formatNtd(PRICING.coCreation)}`,
    '',
    '想改造的流程：',
    submission.note || '（未填）',
    '',
    '測驗回答：',
    `- 本業資歷：${EXPERIENCE_LABELS[submission.experience]}`,
    `- AI 付費狀態：${SPEND_LABELS[submission.spend]}`,
    `- 每週複製貼上、搬資料：${HOURS_LABELS[submission.hours]}`,
    `- 最常撞到的牆：${WALL_LABELS[submission.wall]}`,
    `- 工作型態：${ROLE_LABELS[submission.role]}`,
  ].join('\n');

  const resend = new Resend(apiKey);
  let error: unknown;
  try {
    ({ error } = await resend.emails.send({
      from: fromEmail,
      to: toEmail,
      subject,
      text: emailBody,
      ...(submission.channel === 'email' ? { replyTo: submission.contact } : {}),
    }));
  } catch (err) {
    error = err;
  }

  if (error) {
    const record = typeof error === 'object' && error !== null
      ? (error as { name?: unknown; statusCode?: unknown })
      : null;
    console.error('[workflow-fit] Resend failed', {
      name: typeof record?.name === 'string' && record.name ? record.name : 'unknown_error',
      statusCode: typeof record?.statusCode === 'number' ? record.statusCode : null,
    });
    return new Response('Upstream error', { status: 502 });
  }

  return new Response(null, { status: 204 });
};
