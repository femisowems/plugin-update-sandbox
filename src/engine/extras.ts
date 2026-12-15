/** Phase-2 engine: page fingerprint diff, scheduling, profiles/pins, rollback source. */
import type { PluginInfo } from './types';
import { isSafeUpdate } from './selection';

export type UpdateProfile = 'safe' | 'cautious' | 'all-approved';
export type ScheduleKind = 'off' | 'daily' | 'weekly';

/** Which plugins a profile allows in a batch run (pins always excluded). */
export function profileAllows(profile: UpdateProfile, p: PluginInfo, pinned: string[]): boolean {
  if (pinned.includes(p.slug) || !p.updateAvailable) return false;
  if (profile === 'safe') return isSafeUpdate(p);
  if (profile === 'cautious') return p.status === 'active'; // majors still gated by approveMajor holds
  return true;
}

export function scheduleDue(kind: ScheduleKind, lastRunAt: string | undefined, now = new Date()): boolean {
  if (kind === 'off') return false;
  if (!lastRunAt) return true;
  const elapsed = now.getTime() - new Date(lastRunAt).getTime();
  const period = kind === 'daily' ? 24 * 3600e3 : 7 * 24 * 3600e3;
  return elapsed >= period;
}

export interface DryRunReport {
  checkedAt: string; total: number; updatesAvailable: number;
  safe: string[]; held: string[]; pinned: string[]; summary: string;
}
export function dryRunReport(plugins: PluginInfo[], pinned: string[], heldSlugs: string[], now = new Date()): DryRunReport {
  const updates = plugins.filter((p) => p.updateAvailable);
  const safe = updates.filter((p) => isSafeUpdate(p) && !pinned.includes(p.slug)).map((p) => p.slug);
  const held = updates.filter((p) => heldSlugs.includes(p.slug)).map((p) => p.slug);
  const pinnedUpdates = updates.filter((p) => pinned.includes(p.slug)).map((p) => p.slug);
  return {
    checkedAt: now.toISOString(), total: plugins.length, updatesAvailable: updates.length,
    safe, held, pinned: pinnedUpdates,
    summary: `${updates.length} update(s) available, ${safe.length} safe, ${held.length} held, ${pinnedUpdates.length} pinned.`,
  };
}

/** Rollback source: a saved pre-update zip always beats wordpress.org reinstall
 * (premium plugins may not exist there at the previous version). */
export function rollbackSource(savedZip: string | undefined, slug: string, version: string):
  { kind: 'saved-zip'; path: string } | { kind: 'wordpress-org'; slug: string; version: string } {
  return savedZip ? { kind: 'saved-zip', path: savedZip } : { kind: 'wordpress-org', slug, version };
}
export function savedZipName(slug: string, version: string): string {
  return `${slug.replace(/[^a-z0-9-]/gi, '-')}-${version.replace(/[^a-z0-9.-]/gi, '-')}.zip`;
}

/* ---- Page fingerprint ("visual" diff without a browser) ----
 * Normalised visible text + title + structural tag counts. Catches layout/
 * content breakage (missing header, emptied page, error text) that status
 * checks miss. It is NOT a pixel screenshot diff — README says so. */
export interface PageFingerprint { title: string; text: string; words: number; tags: Record<string, number>; hash: string; }
export function fingerprintPage(html: string): PageFingerprint {
  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] || '').trim();
  const tags: Record<string, number> = {};
  for (const m of html.matchAll(/<(header|nav|main|footer|h1|h2|form|img|a|button)\b/gi)) {
    const t = m[1].toLowerCase(); tags[t] = (tags[t] || 0) + 1;
  }
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  let h = 5381; for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return { title, text, words: text ? text.split(' ').length : 0, tags, hash: h.toString(16) };
}
export interface FingerprintDiff { changed: boolean; similarity: number; notes: string[]; }
export function diffFingerprints(before: PageFingerprint, after: PageFingerprint): FingerprintDiff {
  const notes: string[] = [];
  if (before.title !== after.title) notes.push(`title changed: "${before.title}" -> "${after.title}"`);
  const a = new Set(before.text.split(' ')); const b = new Set(after.text.split(' '));
  const inter = [...a].filter((w) => b.has(w)).length;
  const similarity = a.size + b.size === 0 ? 1 : (2 * inter) / (a.size + b.size);
  if (similarity < 0.7) notes.push(`visible text changed a lot (${Math.round(similarity * 100)}% similar, ${before.words} -> ${after.words} words)`);
  for (const t of ['header', 'nav', 'main', 'footer', 'form']) {
    if ((before.tags[t] || 0) > 0 && !(after.tags[t] || 0)) notes.push(`<${t}> disappeared`);
  }
  return { changed: notes.length > 0, similarity, notes };
}
