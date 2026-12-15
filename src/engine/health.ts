import type { HealthProbe, HealthResult } from './types';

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
    const problems: string[] = [];
    if (probe.error) problems.push(`request failed: ${probe.error}`);
    else if (probe.status === undefined) problems.push('no HTTP status returned');
    else if (probe.status >= 500) problems.push(`HTTP ${probe.status}`);
    else if (probe.status === 404 && probe.label === 'home') problems.push('HTTP 404 on home page');
    const fatal = bodyHasFatal(probe.body);
    if (fatal) problems.push(`fatal string in body: "${fatal}"`);
    if (probe.status !== undefined && probe.status >= 200 && probe.status < 400
      && probe.body !== undefined && probe.body.trim().length === 0) {
      problems.push('empty body (possible white screen)');
    }
    if (!problems.length) continue;
    const base = baselineByLabel.get(probe.label);
    const baseBroken = base && (base.error || (base.status !== undefined && base.status >= 500) || bodyHasFatal(base.body));
    const msg = `${probe.label} (${probe.url}): ${problems.join('; ')}`;
    if (baseBroken) warnings.push(`${msg} — already broken before the update, not counted as new.`);
    else failures.push(msg);
  }

  const newDebugLines = diffDebugLog(opts.debugLogBefore || '', opts.debugLogAfter || '');
  const fatalLines = findFatalLines(newDebugLines);
  for (const line of fatalLines) failures.push(`debug.log: ${line.trim().slice(0, 300)}`);

  return { ok: failures.length === 0, failures, warnings, fatalLines, newDebugLines };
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
