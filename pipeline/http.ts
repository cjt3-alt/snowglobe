export class QuotaError extends Error {}
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** `before` runs ahead of every attempt and may throw to stop, which is how retries are counted against a budget. */
/** GET JSON, 4 attempts with backoff on 429, 5xx and network errors. Daily/hourly quota errors are final. */
export async function getJson(url: string, { attempts = 4, baseMs = 2000, before }: { attempts?: number; baseMs?: number; before?: () => void } = {}): Promise<unknown> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    if (i > 0) await sleep(baseMs * 2 ** (i - 1));
    before?.();
    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (res.ok) return await res.json();
    } catch (e) { last = e; continue; }
    const body = (await res.text()).slice(0, 300);
    if (/(daily|hourly|monthly) api request limit/i.test(body)) throw new QuotaError(body);
    last = new Error(`HTTP ${res.status}: ${body}`);
    if (res.status !== 429 && res.status < 500) throw last;
    if (/minutely/i.test(body)) await sleep(60_000);
  }
  throw last;
}
