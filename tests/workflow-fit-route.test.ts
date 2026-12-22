import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';

const { emailsSendMock } = vi.hoisted(() => ({
  emailsSendMock: vi.fn(),
}));

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: emailsSendMock };
  },
}));

import { createRateLimiter } from '../src/lib/rate-limit';
import { POST } from '../src/pages/api/workflow-fit';

let ipCounter = 1;
function nextIp(): string {
  const n = ipCounter++;
  return `10.0.${Math.floor(n / 250)}.${(n % 250) + 1}`;
}

function buildRequest(
  overrides: Record<string, string> = {},
  options: { ip?: string; origin?: string; headers?: Record<string, string> } = {},
): Request {
  const body = new URLSearchParams({
    experience: '10plus',
    spend: 'pro',
    hours: '10plus',
    wall: 'copy',
    role: 'team_poc',
    price_decision: 'accept_4500',
    channel: 'line',
    contact: 'my_line_id',
    note: '每週要把五份簡報整理成客戶提案',
    hp_field: '',
    ...overrides,
  });
  return new Request('https://www.dawsonwang.com/api/workflow-fit', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'x-forwarded-for': options.ip ?? nextIp(),
      origin: options.origin ?? 'https://www.dawsonwang.com',
      ...options.headers,
    },
    body: body.toString(),
  });
}

describe('POST /api/workflow-fit', () => {
  beforeEach(() => {
    emailsSendMock.mockReset().mockResolvedValue({ data: { id: 'x' }, error: null });
    vi.stubEnv('RESEND_API_KEY', 'test_key');
    vi.stubEnv('RESEND_FROM_EMAIL', 'from@test.com');
    vi.stubEnv('RESEND_TO_EMAIL', 'to@test.com');
    vi.stubEnv('INQUIRY_RATE_LIMIT_PER_HOUR', '1000');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  test('delivers a LINE request with 204, readable answers, route score and no replyTo', async () => {
    const res = await POST({ request: buildRequest() } as any);

    expect(res.status).toBe(204);
    expect(await res.text()).toBe('');
    expect(emailsSendMock).toHaveBeenCalledTimes(1);

    const payload = emailsSendMock.mock.calls[0][0];
    expect(payload.from).toBe('from@test.com');
    expect(payload.to).toBe('to@test.com');
    expect(payload.subject).toBe('[工作流改造預約] LINE my_line_id');
    expect(payload).not.toHaveProperty('replyTo');
    expect(payload.text).toBe([
      '新的工作流改造預約（/workflow-fit）',
      '',
      '聯絡管道：LINE',
      '聯絡方式：my_line_id',
      '適配結果：優先（15/15 分）',
      '已接受價格：NT$4,500',
      '',
      '想改造的流程：',
      '每週要把五份簡報整理成客戶提案',
      '',
      '測驗回答：',
      '- 本業資歷：10 年以上',
      '- AI 付費狀態：Pro 級訂閱（約 US$100–200+/月）',
      '- 每週複製貼上、搬資料：10 小時以上',
      '- 最常撞到的牆：跨視窗複製貼上',
      '- 工作型態：1–10 人小團隊負責人',
    ].join('\n'));
  });

  test('computes QUALIFIED_STANDARD and empty-note placeholder on the server, ignoring client route/score', async () => {
    const res = await POST({
      request: buildRequest({
        experience: '5to10',
        spend: 'plus',
        hours: '4to10',
        wall: 'productize',
        role: 'solo',
        note: '   ',
        route: 'QUALIFIED_PRIORITY',
        score: '15',
      }),
    } as any);

    expect(res.status).toBe(204);
    const payload = emailsSendMock.mock.calls[0][0];
    expect(payload.text).toContain('適配結果：一般（11/15 分）');
    expect(payload.text).toContain('想改造的流程：\n（未填）');
    expect(payload.text).toContain('- AI 付費狀態：Plus 級訂閱（約 US$20/月）');
  });

  test('sets replyTo to the trimmed address when channel is email', async () => {
    const res = await POST({
      request: buildRequest({
        channel: 'email',
        contact: '  visitor@example.com  ',
      }),
    } as any);

    expect(res.status).toBe(204);
    expect(emailsSendMock).toHaveBeenCalledTimes(1);
    const payload = emailsSendMock.mock.calls[0][0];
    expect(payload.subject).toBe('[工作流改造預約] Email visitor@example.com');
    expect(payload.replyTo).toBe('visitor@example.com');
  });

  test('answers 502 when Resend resolves an error echoing contact and note, logging error name without either', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    emailsSendMock.mockResolvedValueOnce({
      data: null,
      error: {
        name: 'validation_error',
        message: 'Invalid reply_to private_line_handle_42 (note: private_workflow_detail_42)',
        statusCode: 422,
      },
    });

    const res = await POST({
      request: buildRequest({
        contact: 'private_line_handle_42',
        note: 'private_workflow_detail_42',
      }),
    } as any);

    expect(res.status).toBe(502);
    expect(errorSpy).toHaveBeenCalled();
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).toContain('validation_error');
    expect(logged).not.toContain('private_line_handle_42');
    expect(logged).not.toContain('private_workflow_detail_42');
  });

  test('answers 502 when Resend rejects with an Error echoing contact, logging error name without contact', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    emailsSendMock.mockRejectedValueOnce(new TypeError('socket failed for rejected_contact_handle_99'));

    const res = await POST({
      request: buildRequest({
        contact: 'rejected_contact_handle_99',
        note: 'rejected_workflow_detail_99',
      }),
    } as any);

    expect(res.status).toBe(502);
    expect(errorSpy).toHaveBeenCalled();
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).toContain('TypeError');
    expect(logged).not.toContain('rejected_contact_handle_99');
    expect(logged).not.toContain('rejected_workflow_detail_99');
  });

  test('strips invisible control and format characters from contact and rejects invisible-only contact', async () => {
    const okRes = await POST({
      request: buildRequest({
        channel: 'threads',
        contact: '\u2068@some\u200bone\u2069\u0085',
      }),
    } as any);

    expect(okRes.status).toBe(204);
    expect(emailsSendMock).toHaveBeenCalledTimes(1);
    expect(emailsSendMock.mock.calls[0][0].subject).toBe('[工作流改造預約] Threads @someone');

    emailsSendMock.mockClear();
    const badRes = await POST({
      request: buildRequest({
        channel: 'threads',
        contact: '\u2068\u200b\u2069\u0085',
      }),
    } as any);

    expect(badRes.status).toBe(400);
    expect(await badRes.text()).toBe('Invalid payload');
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test.each(['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'RESEND_TO_EMAIL'])(
    'answers 500 without sending email when %s is missing',
    async missingKey => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv(missingKey, '');

      const res = await POST({ request: buildRequest() } as any);

      expect(res.status).toBe(500);
      expect(emailsSendMock).not.toHaveBeenCalled();
    },
  );

  test.each<[string, Record<string, string>]>([
    ['honeypot filled', { hp_field: 'spam-bot' }],
    ['invalid email contact', { channel: 'email', contact: 'not-an-email' }],
    ['non-ASCII email contact', { channel: 'email', contact: '名字@example.com' }],
    ['whitespace inside LINE ID', { channel: 'line', contact: 'bad id' }],
    ['empty contact', { channel: 'threads', contact: '   ' }],
    ['contact with LF line break', { channel: 'line', contact: 'line1\nline2' }],
    ['contact with trailing CRLF', { channel: 'email', contact: 'a@example.com\r\n' }],
    ['unknown enum value', { experience: 'unknown_tier' }],
    ['decline_budget price decision', { price_decision: 'decline_budget' }],
    ['decline_format price decision', { price_decision: 'decline_format' }],
    ['decline_barter price decision', { price_decision: 'decline_barter' }],
    ['self-disqualified experience lt5', { experience: 'lt5' }],
    ['self-disqualified wall explore', { wall: 'explore' }],
    ['self-disqualified free + lt4 hours', { spend: 'free', hours: 'lt4' }],
  ])('rejects %s with 400 and sends no email', async (_label, overrides) => {
    const res = await POST({ request: buildRequest(overrides) } as any);

    expect(res.status).toBe(400);
    expect(await res.text()).toBe('Invalid payload');
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test('returns 400 when formData parsing fails', async () => {
    const req = new Request('https://www.dawsonwang.com/api/workflow-fit', {
      method: 'POST',
      headers: {
        'content-type': 'multipart/form-data; boundary=broken',
        'x-forwarded-for': nextIp(),
        origin: 'https://www.dawsonwang.com',
      },
      body: 'malformed-multipart-body',
    });

    const res = await POST({ request: req } as any);
    expect(res.status).toBe(400);
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test('accepts a 500-character note sent with CRLF newlines and rejects 501 characters', async () => {
    // 249 + 1 (\n) + 250 = 500 chars logically, 501 bytes over the wire with \r\n.
    const crlf500 = `${'甲'.repeat(249)}\r\n${'乙'.repeat(250)}`;
    const okRes = await POST({ request: buildRequest({ note: crlf500 }) } as any);
    expect(okRes.status).toBe(204);
    expect(emailsSendMock).toHaveBeenCalledTimes(1);
    expect(emailsSendMock.mock.calls[0][0].text).toContain(`${'甲'.repeat(249)}\n${'乙'.repeat(250)}`);

    emailsSendMock.mockClear();
    const crlf501 = `${'甲'.repeat(250)}\r\n${'乙'.repeat(250)}`;
    const badRes = await POST({ request: buildRequest({ note: crlf501 }) } as any);
    expect(badRes.status).toBe(400);
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test('blocks foreign origins with 403', async () => {
    const res = await POST({
      request: buildRequest({}, { origin: 'https://evil.example.com' }),
    } as any);

    expect(res.status).toBe(403);
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test('rejects bodies declaring content-length above 8 KiB with 413', async () => {
    const res = await POST({
      request: buildRequest({}, { headers: { 'content-length': '9000' } }),
    } as any);

    expect(res.status).toBe(413);
    expect(emailsSendMock).not.toHaveBeenCalled();
  });

  test('rate-limits requests above the hourly cap per IP with 429', async () => {
    vi.stubEnv('INQUIRY_RATE_LIMIT_PER_HOUR', '1');
    const ip = '203.0.113.77';

    const first = await POST({ request: buildRequest({}, { ip }) } as any);
    expect(first.status).toBe(204);

    const second = await POST({ request: buildRequest({}, { ip }) } as any);
    expect(second.status).toBe(429);
    expect(emailsSendMock).toHaveBeenCalledTimes(1);
  });

  test('createRateLimiter gives each form its own independent hit Map', () => {
    const firstFormLimiter = createRateLimiter();
    const secondFormLimiter = createRateLimiter();

    expect(firstFormLimiter('198.51.100.1', 1)).toBe(false);
    expect(firstFormLimiter('198.51.100.1', 1)).toBe(true);
    expect(secondFormLimiter('198.51.100.1', 1)).toBe(false);
  });
});
