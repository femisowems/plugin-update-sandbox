import type { JumpKind } from './types';

/** Split "4.4.1.1" / "7.0.05" / "1.0-beta2" into numeric segments (suffix ignored). */
export function parseVersion(v: string): number[] {
  if (!v) return [];
  return v.trim().split(/[.\-_+]/).map((p) => {
    const n = parseInt(p.replace(/[^0-9].*$/, ''), 10);
    return Number.isNaN(n) ? 0 : n;
  });
}

/** -1 / 0 / 1 like strcmp for versions; missing segments count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a); const pb = parseVersion(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

export function classifyJump(from: string, to?: string): JumpKind {
  if (!to) return 'none';
  const cmp = compareVersions(to, from);
  if (cmp === 0) return 'none';
  if (cmp < 0) return 'downgrade';
  const a = parseVersion(from); const b = parseVersion(to);
  if ((b[0] || 0) !== (a[0] || 0)) return 'major';
  if ((b[1] || 0) !== (a[1] || 0)) return 'minor';
  return 'patch';
}

/** True when the jump crosses a major boundary OR a big minor span (>=3 minors). */
export function isRiskyJump(from: string, to?: string): boolean {
  if (!to) return false;
  if (classifyJump(from, to) === 'major') return true;
  const a = parseVersion(from); const b = parseVersion(to);
  return (a[0] || 0) === (b[0] || 0) && (b[1] || 0) - (a[1] || 0) >= 3;
}
