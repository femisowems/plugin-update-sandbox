import type { PluginInfo, SnapshotManifest } from './types';

/** Filesystem-safe snapshot id from a date, e.g. 2026-12-15T14-31-05. */
export function snapshotId(date = new Date()): string {
  return date.toISOString().replace(/:/g, '-').replace(/\..*$/, '');
}

export function snapshotDisplayName(date: Date, label?: string, trigger?: string): string {
  const when = date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const why = label || (trigger === 'before-updates' ? 'before updates'
    : trigger === 'pre-revert-safety' ? 'safety copy before restore'
    : trigger === 'scheduled' ? 'scheduled' : 'manual snapshot');
  return `${when} — ${why}`;
}

export function createManifest(input: {
  siteId: string; siteName?: string; label?: string; description?: string; trigger?: string; createdAt?: Date;
  dbFile: string; wpContentDir: string; fileCount: number; totalBytes: number;
  plugins: PluginInfo[]; wpVersion?: string; phpVersion?: string; archiveFile?: string; archiveBytes?: number;
}): SnapshotManifest {
  const createdAt = input.createdAt || new Date();
  return {
    id: snapshotId(createdAt),
    siteId: input.siteId, siteName: input.siteName, label: input.label,
    description: input.description, trigger: input.trigger || 'manual',
    displayName: snapshotDisplayName(createdAt, input.label, input.trigger),
    createdAt: createdAt.toISOString(),
    dbFile: input.dbFile, wpContentDir: input.wpContentDir,
    fileCount: input.fileCount, totalBytes: input.totalBytes,
    plugins: input.plugins.map((p) => ({ slug: p.slug, version: p.version, status: p.status })),
    wpVersion: input.wpVersion, phpVersion: input.phpVersion,
    archiveFile: input.archiveFile, archiveBytes: input.archiveBytes,
  };
}

export function validateManifest(m: unknown): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (!m || typeof m !== 'object') return { ok: false, errors: ['manifest is not an object'] };
  const v = m as Record<string, unknown>;
  for (const key of ['id', 'siteId', 'createdAt', 'dbFile', 'wpContentDir']) {
    if (typeof v[key] !== 'string' || !(v[key] as string)) errors.push(`missing ${key}`);
  }
  if (!Array.isArray(v.plugins)) errors.push('plugins is not an array');
  if (typeof v.fileCount !== 'number') errors.push('fileCount is not a number');
  return { ok: errors.length === 0, errors };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let n = bytes / 1024; let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(1)} ${units[i]}`;
}
