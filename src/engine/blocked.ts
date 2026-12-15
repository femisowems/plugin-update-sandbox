import type { PluginFlag } from './types';

/**
 * Why an action is greyed out, in plain English. Pure logic so the popup
 * copy is testable; the renderer turns these into a clickable explanation
 * (disabled buttons stay clickable and show what to do next).
 */
export type BlockAction = 'snapshot' | 'approve-major' | 'licence' | 'wait' | 'select' | 'none';

export interface BlockReason {
  code: string;
  title: string;
  detail: string;
  action: BlockAction;
}

export const snapshotReason = (): BlockReason => ({
  code: 'no-snapshot',
  title: 'Take a snapshot first',
  detail: 'Updates are refused without a snapshot — it is the restore point if an update breaks the site. Use “Take snapshot” above, then try again.',
  action: 'snapshot',
});

export const busyReason = (busy: string): BlockReason => ({
  code: 'busy',
  title: 'Wait for the current task to finish',
  detail: `“${busy}” is still running. Keep Local open and wait for it to complete before starting another action.`,
  action: 'wait',
});

export const majorReason = (detail?: string): BlockReason => ({
  code: 'major-jump',
  title: 'Approve major jumps',
  detail: `${detail ? `${detail} ` : ''}Tick “Approve major jumps” above to allow it — the snapshot, health check and auto-rollback still apply.`,
  action: 'approve-major',
});

export const licenceReason = (detail?: string): BlockReason => ({
  code: 'licence-held',
  title: 'Licence / update package needed',
  detail: `${detail ? `${detail} ` : ''}Activate or renew the plugin licence in wp-admin (or install the update zip from the vendor), then hit “Refresh inventory”. This hold cannot be approved away here.`,
  action: 'licence',
});

/** All reasons one plugin's Update button is blocked (empty = ready). */
export function pluginUpdateBlockReasons(opts: {
  hasSnapshot: boolean;
  approveMajor: boolean;
  flags?: PluginFlag[];
  busy?: string;
}): BlockReason[] {
  const reasons: BlockReason[] = [];
  if (opts.busy) reasons.push(busyReason(opts.busy));
  if (!opts.hasSnapshot) reasons.push(snapshotReason());
  for (const f of opts.flags || []) {
    if (f.severity !== 'hold') continue;
    if (f.code === 'major-jump') {
      if (!opts.approveMajor) reasons.push(majorReason(f.message));
    } else if (f.code === 'no-update-package') {
      reasons.push(licenceReason(f.message));
    } else {
      reasons.push({
        code: f.code,
        title: 'Held — resolve this first',
        detail: f.message,
        action: 'none',
      });
    }
  }
  return reasons;
}

/** Reasons a batch update button (safe only / selected / all) is blocked. */
export function batchBlockReasons(opts: {
  hasSnapshot: boolean;
  count: number;
  emptyTitle: string;
  emptyDetail: string;
  busy?: string;
}): BlockReason[] {
  const reasons: BlockReason[] = [];
  if (opts.busy) reasons.push(busyReason(opts.busy));
  if (!opts.hasSnapshot) reasons.push(snapshotReason());
  if (!opts.count) {
    reasons.push({ code: 'nothing-to-update', title: opts.emptyTitle, detail: opts.emptyDetail, action: 'select' });
  }
  return reasons;
}
