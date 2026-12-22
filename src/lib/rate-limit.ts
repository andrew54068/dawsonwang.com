// Best-effort per-instance rate limit. Vercel functions are stateless across
// cold starts and concurrent instances, so a determined attacker can bypass
// this. The real defenses are the Origin allowlist and the honeypot field.
// Upgrade to Vercel KV / Upstash if real abuse appears.
const WINDOW_MS = 60 * 60 * 1000; // 1 hour

export function createRateLimiter(): (ip: string, limit: number) => boolean {
  const HITS = new Map<string, number[]>();

  return function rateLimited(ip: string, limit: number): boolean {
    const now = Date.now();
    const arr = HITS.get(ip) ?? [];
    const recent = arr.filter(t => now - t < WINDOW_MS);
    if (recent.length >= limit) return true;
    recent.push(now);
    HITS.set(ip, recent);
    return false;
  };
}
