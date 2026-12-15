import type { UpdateRun } from './types';
import { summarizeRun, versionTable } from './state';

/** Markdown live-replication runbook for a finished (or partial) run. */
export function generateRunbook(run: UpdateRun): string {
  const counts = summarizeRun(run);
  const rows = versionTable(run);
  const lines: string[] = [
    `# Plugin update runbook — ${run.siteName || run.siteId}`,
    '',
    `- Run: ${run.id} (started ${run.startedAt}${run.finishedAt ? `, finished ${run.finishedAt}` : ''})`,
    `- Snapshot taken before the run: \`${run.snapshotId}\``,
    `- Result: ${counts.updated} updated, ${counts.held} held, ${counts['rolled-back']} rolled back, ${counts.failed} failed, ${counts.skipped} skipped`,
    '',
    '> **Never restore a local snapshot/export over the live site.** Replicate the verified steps below on live, one plugin at a time, health-checking after each. Take a fresh live backup first.',
    '',
    '## Version table',
    '',
    '| Plugin | From | To | Result | Reason |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.slug} | ${r.from} | ${r.to} | ${r.state} | ${r.reason.replace(/\|/g, '/')} |`),
    '',
    '## Live replication steps (in this order)',
    '',
  ];
  const updated = run.entries.filter((e) => e.state === 'updated');
  if (!updated.length) lines.push('No plugin was verified as updated in this run; nothing to replicate.');
  updated.forEach((e, i) => {
    lines.push(
      `${i + 1}. Update **${e.slug}** ${e.fromVersion} -> ${e.toVersion}.`,
      `   - WP-CLI: \`wp plugin install ${e.slug} --version=${e.toVersion} --force\` (or update in wp-admin).`,
      '   - Health-check home, wp-login, wp-admin' + (e.category !== 'standard' ? ` and the ${e.category} key pages` : '') + '; check debug.log for new fatals.',
      `   - Rollback point: \`wp plugin install ${e.slug} --version=${e.fromVersion} --force --skip-plugins --skip-themes\`, then re-check.`,
    );
  });
  const held = run.entries.filter((e) => ['held', 'rolled-back', 'failed'].includes(e.state));
  if (held.length) {
    lines.push('', '## Do NOT update on live yet', '');
    for (const e of held) {
      lines.push(`- **${e.slug}** stays on ${e.fromVersion} (${e.state}${e.toVersion ? `, attempted ${e.toVersion}` : ''})${e.reason ? `: ${e.reason}` : ''}`);
      for (const f of e.healthFailures || []) lines.push(`  - health failure: ${f}`);
    }
  }
  lines.push('', '## If live breaks', '',
    '1. Roll back the last plugin updated (command above).',
    '2. If wp-admin is unreachable, use WP-CLI with `--skip-plugins --skip-themes` or disable the plugin folder via SFTP.',
    '3. Only restore the full live backup taken before step 1 if per-plugin rollback does not recover the site.',
    '');
  return lines.join('\n');
}
