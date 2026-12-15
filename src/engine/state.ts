import type { PluginRunEntry, PluginRunState, UpdateRun } from './types';

const TRANSITIONS: Record<PluginRunState, PluginRunState[]> = {
  pending: ['updating', 'held', 'skipped'],
  updating: ['checking', 'failed', 'held'],
  checking: ['updated', 'rolled-back', 'failed'],
  updated: [], held: [], 'rolled-back': [], failed: [], skipped: [],
};

export function canTransition(from: PluginRunState, to: PluginRunState): boolean {
  return TRANSITIONS[from].includes(to);
}

export function transition(entry: PluginRunEntry, to: PluginRunState, reason?: string, now = new Date()): PluginRunEntry {
  if (!canTransition(entry.state, to)) {
    throw new Error(`Invalid plugin state transition ${entry.state} -> ${to} for ${entry.slug}`);
  }
  const next: PluginRunEntry = { ...entry, state: to };
  if (reason) next.reason = reason;
  if (to === 'updating') next.startedAt = now.toISOString();
  if (['updated', 'held', 'rolled-back', 'failed', 'skipped'].includes(to)) next.finishedAt = now.toISOString();
  return next;
}

export function summarizeRun(run: UpdateRun): Record<PluginRunState, number> {
  const counts = { pending: 0, updating: 0, checking: 0, updated: 0, held: 0, 'rolled-back': 0, failed: 0, skipped: 0 } as Record<PluginRunState, number>;
  for (const e of run.entries) counts[e.state]++;
  return counts;
}

export interface VersionTableRow {
  slug: string; from: string; to: string; state: PluginRunState; reason: string;
}

export function versionTable(run: UpdateRun): VersionTableRow[] {
  return run.entries.map((e) => ({
    slug: e.slug,
    from: e.fromVersion,
    to: e.state === 'updated' ? (e.toVersion || '') : e.fromVersion,
    state: e.state,
    reason: e.reason || (e.flags.find((f) => f.severity === 'hold')?.message) || '',
  }));
}
