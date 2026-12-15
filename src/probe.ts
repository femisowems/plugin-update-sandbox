/**
 * HTTP health probe: follows redirects (wp-admin -> wp-login is a 302
 * with an empty body; not following it caused false "empty body"
 * failures on working sites), accepts Local's self-signed https, and
 * records timing + the redirect chain for the health detail panel.
 */
import * as http from 'http';
import * as https from 'https';
import type { HealthProbe, HealthRedirect } from './engine/types';

export function probe(
  url: string,
  label: string,
  redirectsLeft = 5,
  startedAt: number = Date.now(),
  redirects: HealthRedirect[] = [],
  originalUrl: string = url,
): Promise<HealthProbe> {
  const done = (partial: Partial<HealthProbe>): HealthProbe => ({
    label,
    url: originalUrl,
    finalUrl: url,
    durationMs: Math.max(0, Date.now() - startedAt),
    redirects,
    checkedAt: new Date(startedAt).toISOString(),
    ...partial,
  });
  return new Promise((resolve) => {
    let parsed: URL;
    try { parsed = new URL(url); } catch { resolve(done({ error: 'invalid URL' })); return; }
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.get(
      {
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        path: parsed.pathname + parsed.search,
        rejectUnauthorized: false, // Local self-signed certs
        timeout: 15000,
        headers: { 'User-Agent': 'plugin-update-sandbox-health-check', Accept: 'text/html,*/*' },
      },
      (res) => {
        const status = res.statusCode || 0;
        const location = res.headers.location;
        if (status >= 300 && status < 400 && location && redirectsLeft > 0) {
          res.resume(); // drain
          let next: string;
          try { next = new URL(location, parsed).toString(); }
          catch { resolve(done({ status, body: '', bodyBytes: 0 })); return; }
          probe(next, label, redirectsLeft - 1, startedAt,
            [...redirects, { url, status, location: next }], originalUrl).then(resolve);
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => { if (body.length < 200000) body += chunk; });
        res.on('end', () => resolve(done({
          status: res.statusCode, body, bodyBytes: Buffer.byteLength(body, 'utf8'),
        })));
        res.on('error', (err: Error) => resolve(done({ status: res.statusCode, error: err.message })));
      },
    );
    req.on('timeout', () => { req.destroy(); resolve(done({ error: 'timeout after 15s' })); });
    req.on('error', (err: Error) => resolve(done({ error: err.message })));
  });
}
