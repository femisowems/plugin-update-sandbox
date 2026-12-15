/**
 * HTTP health probe: follows redirects (wp-admin -> wp-login is a 302
 * with an empty body; not following it caused false "empty body"
 * failures on working sites) and accepts Local's self-signed https.
 */
import * as http from 'http';
import * as https from 'https';
import type { HealthProbe } from './engine/types';

export function probe(url: string, label: string, redirectsLeft = 5): Promise<HealthProbe> {
  return new Promise((resolve) => {
    let parsed: URL;
    try { parsed = new URL(url); } catch { resolve({ label, url, error: 'invalid URL' }); return; }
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
          catch { resolve({ label, url, status, body: '' }); return; }
          // Keep the original URL in the report; status/body are final.
          probe(next, label, redirectsLeft - 1).then((r) => resolve({ ...r, url }));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => { if (body.length < 200000) body += chunk; });
        res.on('end', () => resolve({ label, url, status: res.statusCode, body }));
        res.on('error', (err: Error) => resolve({ label, url, status: res.statusCode, error: err.message }));
      },
    );
    req.on('timeout', () => { req.destroy(); resolve({ label, url, error: 'timeout after 15s' }); });
    req.on('error', (err: Error) => resolve({ label, url, error: err.message }));
  });
}
