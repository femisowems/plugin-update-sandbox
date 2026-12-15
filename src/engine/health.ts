import type { HealthProbe, HealthResult, HealthRouteDetail } from './types';

export const FATAL_STRINGS = [
  'Fatal error', 'Parse error', 'Uncaught Error', 'Uncaught TypeError',
  'There has been a critical error', 'error establishing a database connection',
  'Allowed memory size', 'Call to undefined function', 'Call to undefined method',
  'Class "', 'not found in', 'white screen',
];

/** Lines present in `after` beyond the `before` tail (multiset diff, order kept). */
export function diffDebugLog(before: string, after: string): string[] {
  const counts = new Map<string, number>();
  for (const line of (before || '').split('\n')) counts.set(line, (counts.get(line) || 0) + 1);
  const added: string[] = [];
  for (const line of (after || '').split('\n')) {
    const c = counts.get(line) || 0;
    if (c > 0) counts.set(line, c - 1);
    else if (line.trim()) added.push(line);
  }
  return added;
}

export function findFatalLines(lines: string[]): string[] {
  return lines.filter((l) => /PHP (Fatal|Parse) error|Uncaught|critical error/i.test(l));
}

export function bodyHasFatal(body?: string): string | undefined {
  if (!body) return undefined;
  return FATAL_STRINGS.find((s) => body.toLowerCase().includes(s.toLowerCase()));
}

/** Problems with a single probe, ignoring baseline. Pure. */
export function probeProblems(probe: HealthProbe): string[] {
  const problems: string[] = [];
  if (probe.error) problems.push(`request failed: ${probe.error}`);
  else if (probe.status === undefined) problems.push('no HTTP status returned');
  else if (probe.status >= 500) problems.push(`HTTP ${probe.status}`);
  else if (probe.status === 404 && probe.label === 'home') problems.push('HTTP 404 on home page');
  const fatal = bodyHasFatal(probe.body);
  if (fatal) problems.push(`fatal string in body: "${fatal}"`);
  // Only a 200 with no body is a white-screen signal. Redirects (3xx)
  // legitimately have empty bodies — wp-admin -> wp-login is a 302 —
  // and the probe follows them, so a final 3xx is not a failure.
  // bodyBytes covers stripped probes (body not sent over IPC).
  const emptyBody = probe.body !== undefined
    ? probe.body.trim().length === 0
    : probe.bodyBytes !== undefined && probe.bodyBytes === 0;
  if (probe.status === 200 && emptyBody) {
    problems.push('empty body (possible white screen)');
  }
  return problems;
}

export function probeBroken(probe?: HealthProbe): boolean {
  return !!probe && probeProblems(probe).length > 0;
}

/**
 * Evaluate post-update probes against an optional pre-update baseline.
 * A probe that was already broken in the baseline is a warning, not a
 * new failure (delta-only, per the report's false-positive risk).
 */
export function evaluateHealth(
  probes: HealthProbe[],
  opts: { baseline?: HealthProbe[]; debugLogBefore?: string; debugLogAfter?: string } = {},
): HealthResult {
  const failures: string[] = []; const warnings: string[] = [];
  const baselineByLabel = new Map((opts.baseline || []).map((p) => [p.label, p]));

  for (const probe of probes) {
    const problems = probeProblems(probe);
    if (!problems.length) continue;
    const msg = `${probe.label} (${probe.url}): ${problems.join('; ')}`;
    if (probeBroken(baselineByLabel.get(probe.label))) {
      warnings.push(`${msg} — already broken before the update, not counted as new.`);
    } else failures.push(msg);
  }

  const newDebugLines = diffDebugLog(opts.debugLogBefore || '', opts.debugLogAfter || '');
  const fatalLines = findFatalLines(newDebugLines);
  for (const line of fatalLines) failures.push(`debug.log: ${line.trim().slice(0, 300)}`);

  return { ok: failures.length === 0, failures, warnings, fatalLines, newDebugLines };
}

/**
 * Per-route detail rows for the expandable health panel: status code,
 * timing, redirect chain, and baseline comparison (status change, ms
 * delta, already-broken-before). No body payload. Pure.
 */
export function healthDetails(probes: HealthProbe[], baseline: HealthProbe[] = []): HealthRouteDetail[] {
  const baselineByLabel = new Map(baseline.map((p) => [p.label, p]));
  return probes.map((probe) => {
    const problems = probeProblems(probe);
    const base = baselineByLabel.get(probe.label);
    const wasBroken = probeBroken(base);
    const state = !problems.length ? 'ok' : wasBroken ? 'warning' : 'failure';
    return {
      label: probe.label,
      url: probe.url,
      finalUrl: probe.finalUrl || probe.url,
      status: probe.status,
      ok: state !== 'failure',
      state,
      problems,
      durationMs: probe.durationMs,
      redirectCount: (probe.redirects || []).length,
      redirects: probe.redirects || [],
      bodyBytes: probe.bodyBytes !== undefined
        ? probe.bodyBytes
        : probe.body !== undefined ? Buffer.byteLength(probe.body, 'utf8') : undefined,
      error: probe.error,
      baseline: base ? {
        status: base.status,
        durationMs: base.durationMs,
        deltaMs: probe.durationMs !== undefined && base.durationMs !== undefined
          ? probe.durationMs - base.durationMs : undefined,
        statusChanged: probe.status !== base.status,
        wasBroken,
      } : undefined,
    };
  });
}

/** Strip bodies before IPC/storage; keep size + timing + redirects. */
export function stripProbeBody(probe: HealthProbe): HealthProbe {
  const { body, ...rest } = probe;
  return {
    ...rest,
    bodyBytes: probe.bodyBytes !== undefined
      ? probe.bodyBytes
      : body !== undefined ? Buffer.byteLength(body, 'utf8') : undefined,
  };
}

/** Key pages to probe, given which stacks are active. */
export function healthProbePaths(activeSlugs: string[]): Array<{ label: string; path: string }> {
  const probes = [
    { label: 'home', path: '/' },
    { label: 'wp-login', path: '/wp-login.php' },
    { label: 'wp-admin', path: '/wp-admin/' },
  ];
  const has = (s: string) => activeSlugs.includes(s);
  if (has('woocommerce')) {
    probes.push({ label: 'shop', path: '/shop/' }, { label: 'cart', path: '/cart/' }, { label: 'checkout', path: '/checkout/' });
  }
  if (has('sfwd-lms') || activeSlugs.some((s) => s.startsWith('learndash'))) {
    probes.push({ label: 'courses', path: '/courses/' });
  }
  return probes;
}

/** Loose shape of a Local site object (fields vary by Local version/router mode). */
export interface SiteUrlFields {
  url?: string; domain?: string; host?: string; name?: string;
  httpPort?: number; port?: number;
  ports?: { [name: string]: number | number[] };
  ssl?: boolean; https?: boolean;
}

/**
 * Resolve the base URL Local actually serves this site on.
 * Prefer site.url — Local computes it for the active router mode
 * (site domains: http://name.local, localhost mode: http://localhost:10003,
 * https when SSL is trusted). Guessing http://domain breaks localhost-mode
 * and https sites, which is how working sites reported "empty body".
 */
export function resolveSiteBaseUrl(site: SiteUrlFields): string {
  if (site && site.url) {
    try {
      const u = new URL(site.url);
      if (u.protocol === 'http:' || u.protocol === 'https:') {
        return u.origin + u.pathname.replace(/\/+$/, '');
      }
    } catch { /* fall through to domain construction */ }
  }
  let host = String((site && (site.domain || site.host || site.name)) || 'localhost')
    .replace(/^https?:\/\//, '').split('/')[0];
  let embeddedPort: string | undefined;
  const m = host.match(/^(.+):(\d+)$/);
  if (m) { host = m[1]; embeddedPort = m[2]; }
  const portField = site && (site.httpPort || site.port
    || (site.ports && (Array.isArray(site.ports.http) ? site.ports.http[0] : site.ports.http)));
  const port = embeddedPort || (portField ? String(portField) : undefined);
  const scheme = site && (site.ssl || site.https || port === '443') ? 'https' : 'http';
  const defaultPort = scheme === 'https' ? '443' : '80';
  const portPart = port && port !== defaultPort ? `:${port}` : '';
  return `${scheme}://${host}${portPart}`;
}

export function probeUrl(baseUrl: string, path: string): string {
  return baseUrl.replace(/\/+$/, '') + (path.startsWith('/') ? path : `/${path}`);
}
