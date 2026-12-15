/**
 * Plugin Update Sandbox — renderer panel ("Update Sandbox" site tab).
 * Plain React + inline styles matching Local's light system theme (white
 * Tools panel, hairline borders, Local green pill buttons) with CSS-variable
 * fallbacks, so it does not depend on @getflywheel/local-components being
 * present/compatible. Background is transparent/inherited so the panel sits
 * on Local's own surface instead of clashing with it.
 */
import * as React from 'react';
import { IPC } from './constants';
import { displayName, filterPlugins, flagLabel, isHeld } from './engine/selection';
import {
  batchBlockReasons, busyReason, pluginUpdateBlockReasons, type BlockReason,
} from './engine/blocked';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyObj = any;

const GREEN = '#51bb7b';
const GREEN_DARK = '#1f7a4d';
// Local light theme tokens (with host CSS-variable fallbacks where plausible).
const INK = 'var(--text, #262727)';
const MUTED = 'var(--text-muted, #6e7370)';
const SURFACE = 'var(--background, #ffffff)';
const CARD = 'var(--card-background, #ffffff)';
const BORDER = 'var(--border, #e3e0dc)';
const SOFT = '#f7f5f2';
const styles: Record<string, React.CSSProperties> = {
  wrap: { maxWidth: 1100, margin: '0 auto', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', color: INK, background: 'transparent', padding: '28px 32px 40px', minHeight: '100%', boxSizing: 'border-box', fontSize: 14, lineHeight: 1.45 },
  h: { color: INK, margin: '0 0 4px', fontSize: 22, fontWeight: 600, letterSpacing: -0.2 },
  sub: { color: MUTED, margin: '0 0 22px', fontSize: 13 },
  card: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 12, padding: '20px 22px', marginBottom: 18, boxShadow: '0 1px 2px rgba(38,39,39,0.04)' },
  cardTitle: { color: INK, fontSize: 12, fontWeight: 700, margin: '0 0 14px', textTransform: 'uppercase', letterSpacing: 0.8 },
  btn: { background: GREEN, color: '#ffffff', border: `1px solid ${GREEN}`, borderRadius: 999, padding: '7px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  btnGhost: { background: SURFACE, color: GREEN_DARK, border: `1px solid ${GREEN}`, borderRadius: 999, padding: '6px 14px', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  btnDanger: { background: '#c0392b', color: '#fff', border: '1px solid #c0392b', borderRadius: 999, padding: '7px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', color: MUTED, fontWeight: 600, borderBottom: `1px solid ${BORDER}`, padding: '6px 8px' },
  td: { borderBottom: `1px solid ${BORDER}`, padding: '10px 8px', verticalAlign: 'top' },
  row: { display: 'flex', flexWrap: 'wrap' as const, gap: 8, alignItems: 'center' },
  groupLabel: { fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: 0.7, color: MUTED, margin: '0 0 8px' },
  details: { borderTop: `1px solid ${BORDER}`, marginTop: 16, paddingTop: 12 },
  summary: { cursor: 'pointer', fontSize: 13, fontWeight: 600, color: GREEN_DARK },
  settingsGrid: { display: 'flex', flexWrap: 'wrap' as const, gap: '10px 22px', alignItems: 'center', marginTop: 12 },
  note: { display: 'block', fontSize: 12, color: MUTED, marginTop: 2 },
  toggle: { display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: MUTED, cursor: 'pointer', whiteSpace: 'nowrap' as const },
  badge: { display: 'inline-block', borderRadius: 999, padding: '1px 8px', fontSize: 11, fontWeight: 600, marginRight: 4 },
  error: { background: '#fdf0ef', border: '1px solid #e6b0aa', color: '#922b21', borderRadius: 10, padding: 12, marginBottom: 14, whiteSpace: 'pre-wrap', fontSize: 13 },
  crash: { background: '#fdf0ef', border: '1px solid #c0392b', borderRadius: 10, padding: 16, marginBottom: 14 },
  log: { background: SOFT, border: `1px solid ${BORDER}`, color: INK, borderRadius: 8, padding: 10, fontSize: 11, maxHeight: 260, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
  label: { fontSize: 13, cursor: 'pointer', color: INK, display: 'flex', alignItems: 'center', gap: 6 },
  select: { padding: '6px 8px', borderRadius: 8, border: `1px solid ${BORDER}`, background: SURFACE, color: INK, fontSize: 13 },
  muted: { fontSize: 13, color: MUTED, margin: 0 },
  input: { padding: '7px 12px', borderRadius: 999, border: `1px solid ${BORDER}`, background: SURFACE, color: INK, fontSize: 13, minWidth: 220 },
  slug: { color: MUTED, fontSize: 11 },
  chip: { display: 'inline-block', background: SOFT, border: `1px solid ${BORDER}`, borderRadius: 999, padding: '3px 10px', fontSize: 12, marginRight: 6, marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 999, background: SOFT, border: `1px solid ${BORDER}`, overflow: 'hidden', margin: '10px 0 2px' },
  progressBar: { height: '100%', width: '45%', borderRadius: 999, background: GREEN },
  activity: { fontSize: 12, color: INK, margin: 0, paddingLeft: 18 },
  empty: { textAlign: 'center' as const, padding: '22px 12px', color: MUTED, fontSize: 13 },
  overlay: { position: 'fixed' as const, inset: 0, background: 'rgba(38,39,39,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: 20, boxSizing: 'border-box' as const },
  modal: { background: SURFACE, color: INK, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 20, maxWidth: 480, width: '100%', boxShadow: '0 12px 40px rgba(0,0,0,0.25)', maxHeight: '85vh', overflow: 'auto' as const },
  modalTitle: { margin: '0 0 6px', fontSize: 17, fontWeight: 700 },
  reason: { border: `1px solid ${BORDER}`, borderRadius: 10, padding: '10px 12px', marginBottom: 10, background: SOFT },
  reasonTitle: { fontWeight: 700, fontSize: 13, margin: '0 0 4px' },
  reasonDetail: { fontSize: 13, color: MUTED, margin: 0 },
};
function badge(text: string, bg: string): React.ReactNode {
  return <span style={{ ...styles.badge, background: bg, color: '#ffffff' }}>{text}</span>;
}
function stateBadge(state: string): React.ReactNode {
  const colors: Record<string, string> = {
    updated: GREEN, held: '#b7950b', 'rolled-back': '#ca6f1e', failed: '#c0392b',
    pending: '#7f8c8d', updating: '#2e86c1', checking: '#2e86c1', skipped: '#7f8c8d',
  };
  return badge(state, colors[state] || '#95a5a6');
}

function Panel({ site, ipcAsync }: { site: AnyObj; ipcAsync: AnyObj }): React.ReactElement {
  const [plugins, setPlugins] = React.useState<AnyObj[]>([]);
  const [orderedSlugs, setOrderedSlugs] = React.useState<string[]>([]);
  const [snapshots, setSnapshots] = React.useState<AnyObj[]>([]);
  const [settings, setSettings] = React.useState<AnyObj>({ autoUpdateEnabled: false, approveMajor: false, safeMode: false });
  const [run, setRun] = React.useState<AnyObj>(null);
  const [log, setLog] = React.useState('');
  const [health, setHealth] = React.useState<AnyObj>(null);
  const [healthOpen, setHealthOpen] = React.useState(false);
  const [snapLabel, setSnapLabel] = React.useState('');
  const [snapDesc, setSnapDesc] = React.useState('');
  const [expandedRoute, setExpandedRoute] = React.useState('');
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState('');
  const [disableSlug, setDisableSlug] = React.useState('');
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState('all');
  const [selected, setSelected] = React.useState<string[]>([]);
  const [safeSlugs, setSafeSlugs] = React.useState<string[]>([]);
  const [activity, setActivity] = React.useState<string[]>([]);
  const logActivity = (msg: string) =>
    setActivity((a) => [`${new Date().toLocaleTimeString()} — ${msg}`, ...a].slice(0, 30));
  const nameOf = (p: AnyObj) => p.displayName || displayName(p);
  // Greyed-out buttons stay clickable: clicking one opens this popup
  // explaining exactly what is needed (snapshot / approval / licence / …).
  const [notice, setNotice] = React.useState<{ title: string; reasons: BlockReason[] } | null>(null);
  const showBlocked = (title: string, reasons: BlockReason[]) => setNotice({ title, reasons });

  const call = async (label: string, channel: string, ...args: AnyObj[]): Promise<AnyObj> => {
    const quiet = ['inventory', 'snapshots', 'last-run', 'log'].includes(label);
    setBusy(label); setError('');
    if (!quiet) logActivity(`Started: ${label}`);
    try {
      const result = await ipcAsync(channel, site.id, ...args);
      if (result && result.error) {
        setError(result.error);
        if (!quiet) logActivity(`Failed: ${label} — ${result.error}`);
        return null;
      }
      if (!quiet) logActivity(`Done: ${label}`);
      return result;
    } catch (err: AnyObj) {
      setError((err && err.message) || String(err));
      if (!quiet) logActivity(`Failed: ${label}`);
      return null;
    } finally { setBusy(''); }
  };

  const refresh = React.useCallback(async () => {
    const inv = await call('inventory', IPC.INVENTORY);
    if (inv) { setPlugins(inv.plugins || []); setOrderedSlugs(inv.orderedSlugs || []); setSafeSlugs(inv.safeSlugs || []); setSettings(inv.settings || settings); setSelected((sel) => sel.filter((slug) => (inv.plugins || []).some((p: AnyObj) => p.slug === slug && p.updateAvailable))); }
    const snaps = await call('snapshots', IPC.SNAPSHOTS);
    if (Array.isArray(snaps)) setSnapshots(snaps);
    const last = await call('last-run', IPC.LAST_RUN);
    if (last) setRun(last);
    const crash = await call('log', IPC.CRASH_LOG, 200);
    if (crash) setLog(crash.log || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site.id]);

  React.useEffect(() => { refresh(); }, [refresh]);

  const crashed = health && health.result && !health.result.ok;
  const updates = plugins.filter((p) => p.updateAvailable);
  const heldCount = updates.filter((p) => isHeld(p.flags || [], settings.approveMajor)).length;
  const visible = filterPlugins(plugins, query, filter as AnyObj, settings.approveMajor);
  const selectableVisible = visible.filter((p) => p.updateAvailable && !isHeld(p.flags || [], settings.approveMajor));
  const allVisibleSelected = selectableVisible.length > 0
    && selectableVisible.every((p) => selected.includes(p.slug));
  const toggleSelect = (slug: string, on: boolean) =>
    setSelected((sel) => (on ? [...new Set([...sel, slug])] : sel.filter((x) => x !== slug)));
  const runBatch = async (label: string, opts: AnyObj) => {
    const result = await call(label, IPC.RUN_UPDATES, { approveMajor: settings.approveMajor, ...opts });
    if (result) {
      setRun(result.run);
      const done = (result.run.entries || []).filter((e: AnyObj) => e.state === 'updated').length;
      logActivity(`${label}: ${done}/${result.run.entries.length} updated`);
      setSelected([]);
    }
    refresh();
  };

  /**
   * A button that is never truly `disabled`: when blocked it renders greyed
   * out (aria-disabled) but clicking it pops up what to do next instead of
   * silently doing nothing.
   */
  const guardedButton = (opts: {
    label: React.ReactNode;
    style?: React.CSSProperties;
    reasons?: BlockReason[];
    noticeTitle?: string;
    title?: string;
    onClick: () => void;
  }): React.ReactElement => {
    const reasons = opts.reasons || [];
    const blocked = reasons.length > 0;
    return (
      <button
        style={{ ...(opts.style || styles.btnGhost), opacity: blocked ? 0.5 : 1, cursor: blocked ? 'not-allowed' : 'pointer' }}
        aria-disabled={blocked}
        title={blocked ? `Why is this greyed out? ${reasons.map((r) => r.title).join(' · ')} — click for details` : opts.title}
        onClick={() => (blocked
          ? showBlocked(opts.noticeTitle || 'What you need to do first', reasons)
          : opts.onClick())}
      >
        {opts.label}
      </button>
    );
  };
  const busyReasons = busy ? [busyReason(busy)] : [];

  const noticeAction = (r: BlockReason): React.ReactNode => {
    if (r.action === 'snapshot') {
      return (
        <button style={{ ...styles.btn, marginTop: 8 }} onClick={async () => {
          setNotice(null); await call('snapshot', IPC.SNAPSHOT, snapLabel || undefined, { description: snapDesc || undefined, trigger: 'before-updates' }); setSnapLabel(''); setSnapDesc(''); refresh();
        }}>Take snapshot now</button>
      );
    }
    if (r.action === 'approve-major') {
      return (
        <button style={{ ...styles.btn, marginTop: 8 }} onClick={() => {
          setSettings({ ...settings, approveMajor: true }); setNotice(null);
          logActivity('Approved major jumps from blocked-button popup');
        }}>Approve major jumps</button>
      );
    }
    return null;
  };

  return (
    <div style={styles.wrap}>
      <h2 style={styles.h}>Update Sandbox</h2>
      <p style={styles.sub}>
        Snapshot first, update one plugin at a time, health-check after each, auto-rollback the one that breaks.
        {busy ? ` Working: ${busy}…` : ''}
      </p>
      {busy ? (
        <div>
          <div style={styles.progressTrack}><div style={styles.progressBar} /></div>
          <p style={styles.muted}>Working: {busy}… keep Local open until it finishes.</p>
        </div>
      ) : null}
      {error ? <div style={styles.error}>{error}</div> : null}

      {notice ? (
        <div style={styles.overlay} onClick={() => setNotice(null)}>
          <div style={styles.modal} role="dialog" aria-modal="true" aria-label={notice.title}
            onClick={(e) => e.stopPropagation()}>
            <h3 style={styles.modalTitle}>{notice.title}</h3>
            <p style={{ ...styles.muted, marginBottom: 12 }}>
              {notice.reasons.length === 1 ? 'One thing is needed first:' : `${notice.reasons.length} things are needed first:`}
            </p>
            {notice.reasons.map((r, i) => (
              <div key={`${r.code}-${i}`} style={styles.reason}>
                <p style={styles.reasonTitle}>{i + 1}. {r.title}</p>
                <p style={styles.reasonDetail}>{r.detail}</p>
                {noticeAction(r)}
              </div>
            ))}
            <button style={styles.btnGhost} onClick={() => setNotice(null)}>Got it</button>
          </div>
        </div>
      ) : null}

      {crashed ? (
        <div style={styles.crash}>
          <h3 style={{ ...styles.cardTitle, color: '#922b21' }}>Crash / recovery</h3>
          <p style={{ fontSize: 13 }}>Health check is failing: {(health.result.failures || []).join(' | ')}</p>
          {guardedButton({
            label: 'Revert last update', style: styles.btnDanger, reasons: busyReasons,
            noticeTitle: 'Revert last update is greyed out',
            onClick: async () => {
              const entries = (run && run.entries) || [];
              const last = entries.filter((e: AnyObj) => e.state === 'updated').pop();
              if (last) await call('revert', IPC.REVERT_PLUGIN, last.slug, last.fromVersion);
              refresh();
            },
          })}
          <select value={disableSlug} onChange={(e) => setDisableSlug(e.target.value)} style={styles.select}>
            <option value="">Disable plugin…</option>
            {plugins.map((p) => <option key={p.slug} value={p.slug}>{nameOf(p)}</option>)}
          </select>
          {guardedButton({
            label: 'Disable',
            reasons: [...busyReasons, ...(!disableSlug ? [{
              code: 'no-plugin-selected', title: 'Pick a plugin to disable',
              detail: 'Choose a plugin from the “Disable plugin…” dropdown first, then click Disable.',
              action: 'select' as const,
            }] : [])],
            noticeTitle: 'Disable is greyed out',
            onClick: async () => { await call('disable', IPC.DISABLE_PLUGIN, disableSlug); refresh(); },
          })}
          {snapshots[0] ? guardedButton({
              label: 'Restore latest snapshot', reasons: busyReasons,
              noticeTitle: 'Restore latest snapshot is greyed out',
              onClick: async () => {
                if (window.confirm(`Restore whole site to snapshot ${snapshots[0].id}? A safety snapshot of the current state is taken first.`)) {
                  await call('revert-site', IPC.REVERT_SITE, snapshots[0].id, true); refresh();
                }
              },
            }) : null}
        </div>
      ) : null}

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Run updates</h3>
        <p style={styles.groupLabel}>Update</p>
        <div style={styles.row}>
        {guardedButton({
          label: `Update safe only (${safeSlugs.length})`, style: styles.btn,
          title: 'Patch/minor only, no holds, no page-builder/LMS/ecommerce stack',
          noticeTitle: 'Update safe only is greyed out',
          reasons: batchBlockReasons({
            hasSnapshot: !!snapshots.length, count: safeSlugs.length, busy,
            emptyTitle: 'No safe updates right now',
            emptyDetail: 'Safe means active, patch/minor only, no holds, and not page-builder/LMS/ecommerce. Held or major updates can still be run individually below once their requirements are met.',
          }),
          onClick: () => runBatch('update-safe-only', { safeOnly: true }),
        })}
        {guardedButton({
          label: `Update selected (${selected.length})`,
          title: 'Update ticked plugins in safe order',
          noticeTitle: 'Update selected is greyed out',
          reasons: batchBlockReasons({
            hasSnapshot: !!snapshots.length, count: selected.length, busy,
            emptyTitle: 'Tick at least one plugin',
            emptyDetail: 'Tick the checkbox beside each plugin you want to update in the inventory below, then click Update selected.',
          }),
          onClick: () => runBatch('update-selected', { onlySlugs: selected }),
        })}
        {guardedButton({
          label: `Update all (${updates.length})`,
          title: 'All updates one-by-one, held ones skipped with reasons',
          noticeTitle: 'Update all is greyed out',
          reasons: batchBlockReasons({
            hasSnapshot: !!snapshots.length, count: updates.length, busy,
            emptyTitle: 'No updates available',
            emptyDetail: 'Every plugin is already up to date. Hit “Refresh inventory” if you expected updates to appear.',
          }),
          onClick: () => runBatch('run-updates', {}),
        })}
        </div>
        <p style={{ ...styles.groupLabel, marginTop: 18 }}>Before you update</p>
        <div style={styles.row}>
        {guardedButton({
          label: snapshots.length ? 'Take snapshot' : 'Take snapshot (required)', reasons: busyReasons, noticeTitle: 'Take snapshot is greyed out',
          onClick: async () => { await call('snapshot', IPC.SNAPSHOT, snapLabel || undefined, { description: snapDesc || undefined, trigger: 'before-updates' }); setSnapLabel(''); setSnapDesc(''); refresh(); },
        })}
        {guardedButton({
          label: 'Health check', reasons: busyReasons, noticeTitle: 'Health check is greyed out',
          onClick: async () => { const h = await call('health', IPC.HEALTH); if (h) { setHealth(h); setHealthOpen(!h.result.ok); } },
        })}
        {guardedButton({ label: 'Refresh inventory', reasons: busyReasons, noticeTitle: 'Refresh inventory is greyed out', onClick: refresh })}
        </div>
        <details style={styles.details}>
          <summary style={styles.summary}>More actions &amp; snapshot details</summary>
          <div style={{ ...styles.row, marginTop: 12 }}>
            <input style={styles.input} placeholder="Snapshot label (e.g. before updates)" value={snapLabel}
              onChange={(e) => setSnapLabel(e.target.value)} aria-label="Snapshot label" />
            <input style={{ ...styles.input, minWidth: 260 }} placeholder="Description (optional)" value={snapDesc}
              onChange={(e) => setSnapDesc(e.target.value)} aria-label="Snapshot description" />
          </div>
          <div style={{ ...styles.row, marginTop: 12 }}>
          {guardedButton({
            label: 'Dry run (check only)', reasons: busyReasons, noticeTitle: 'Dry run is greyed out',
            onClick: async () => { const r = await call('dry-run', IPC.DRY_RUN); if (r) logActivity(`Dry run: ${r.summary}`); },
          })}
          {guardedButton({
            label: 'Export staging bundle', reasons: busyReasons, noticeTitle: 'Export staging is greyed out',
            onClick: async () => { const r = await call('export-staging', IPC.EXPORT_STAGING); if (r) logActivity(`Staging bundle: ${r.file}`); },
          })}
          </div>
        </details>
        <details style={styles.details}>
          <summary style={styles.summary}>
            Settings — profile: {settings.profile || 'cautious'} · schedule: {settings.schedule || 'off'}
            {settings.approveMajor ? ' · major jumps approved' : ' · major jumps gated'}
            {settings.autoUpdateEnabled ? ' · auto-update on' : ''}
            {settings.safeMode ? ' · safe mode on' : ''}
          </summary>
          <div style={styles.settingsGrid}>
          <label style={styles.label}>Profile
            <select style={styles.select} value={settings.profile || 'cautious'} onChange={async (e) => {
              const r = await call('settings', IPC.SAVE_SETTINGS, { profile: e.target.value });
              if (r && r.settings) setSettings(r.settings);
            }}>
              <option value="safe">Safe only</option>
              <option value="cautious">Cautious (active, majors gated)</option>
              <option value="all-approved">All approved</option>
            </select>
          </label>
          <label style={styles.label}>Schedule
            <select style={styles.select} value={settings.schedule || 'off'} onChange={async (e) => {
              const r = await call('settings', IPC.SAVE_SETTINGS, { schedule: e.target.value });
              if (r && r.settings) setSettings(r.settings);
            }}>
              <option value="off">Off</option>
              <option value="daily">Daily dry run</option>
              <option value="weekly">Weekly dry run</option>
            </select>
          </label>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.autoUpdateEnabled} onChange={async (e) => {
              const r = await call('auto-update', IPC.SET_AUTO_UPDATE, e.target.checked);
              if (r && r.settings) setSettings(r.settings);
            }} /> Auto-update patch/minor
          </label>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.approveMajor}
              onChange={(e) => setSettings({ ...settings, approveMajor: e.target.checked })} /> Approve major jumps
          </label>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.safeMode} onChange={async (e) => {
              const r = await call('safe-mode', IPC.SAFE_MODE, e.target.checked);
              if (r) setSettings(r);
            }} /> Safe mode (plugins disabled)
          </label>
          </div>
        </details>
        {health && health.result ? (() => {
          const details: AnyObj[] = health.details || (health.probes || []).map((pr: AnyObj) => ({
            label: pr.label, url: pr.url, finalUrl: pr.finalUrl || pr.url, status: pr.status,
            state: pr.error || (pr.status >= 500) ? 'failure' : 'ok', problems: pr.error ? [pr.error] : [],
            durationMs: pr.durationMs, redirectCount: (pr.redirects || []).length,
            redirects: pr.redirects || [], bodyBytes: pr.bodyBytes, error: pr.error,
          }));
          const fmtMs = (ms: AnyObj) => (ms === undefined || ms === null ? '—' : `${Math.round(ms)} ms`);
          const stateColor = (st: string) => (st === 'ok' ? GREEN : st === 'warning' ? '#b7950b' : '#c0392b');
          return (
            <div style={{ marginTop: 10 }}>
              <p style={{ fontSize: 13, color: health.result.ok ? GREEN_DARK : '#c0392b', margin: '0 0 6px' }}>
                Health: {health.result.ok ? 'OK' : `FAILING — ${(health.result.failures || []).join(' | ')}`}
                {health.durationMs !== undefined ? ` (${details.length} routes, ${fmtMs(health.durationMs)} total)` : ''}
                {health.baseline ? ' · compared to previous check' : ' · no baseline yet (next check compares to this one)'}
              </p>
              {(health.result.warnings || []).map((w: string, i: number) => (
                <p key={i} style={{ fontSize: 12, color: '#7d6608', margin: '2px 0' }}>⚠ {w}</p>
              ))}
              <button style={styles.btnGhost} aria-expanded={healthOpen}
                onClick={() => setHealthOpen(!healthOpen)}>
                {healthOpen ? 'Hide route details' : 'Show route details'}
              </button>
              {healthOpen ? (
                <table style={{ ...styles.table, marginTop: 8 }}>
                  <thead><tr>
                    <th style={styles.th}>Route</th><th style={styles.th}>Status</th>
                    <th style={styles.th}>Time</th><th style={styles.th}>Redirects</th>
                    <th style={styles.th}>Baseline</th><th style={styles.th}>Result</th>
                  </tr></thead>
                  <tbody>
                    {details.map((d: AnyObj) => (
                      <React.Fragment key={d.label}>
                        <tr onClick={() => setExpandedRoute(expandedRoute === d.label ? '' : d.label)}
                          style={{ cursor: 'pointer' }} title="Click for full route detail">
                          <td style={styles.td}><strong>{expandedRoute === d.label ? '▾' : '▸'} {d.label}</strong>
                            <div style={styles.slug}>{d.url}</div></td>
                          <td style={styles.td}>{d.status !== undefined ? d.status : '—'}{d.error ? ` (${d.error})` : ''}</td>
                          <td style={styles.td}>{fmtMs(d.durationMs)}</td>
                          <td style={styles.td}>{d.redirectCount || 0}</td>
                          <td style={styles.td}>{d.baseline
                            ? `${d.baseline.status !== undefined ? d.baseline.status : '—'} · ${fmtMs(d.baseline.durationMs)}`
                              + (d.baseline.deltaMs !== undefined ? ` (${d.baseline.deltaMs >= 0 ? '+' : ''}${Math.round(d.baseline.deltaMs)} ms)` : '')
                              + (d.baseline.statusChanged ? ' · status changed' : '')
                              + (d.baseline.wasBroken ? ' · was broken' : '')
                            : '—'}</td>
                          <td style={styles.td}>{badge(d.state, stateColor(d.state))}</td>
                        </tr>
                        {expandedRoute === d.label ? (
                          <tr><td style={{ ...styles.td, background: SOFT }} colSpan={6}>
                            <div style={{ fontSize: 12 }}>
                              <div><strong>Requested:</strong> {d.url}</div>
                              <div><strong>Final URL:</strong> {d.finalUrl}</div>
                              <div><strong>Status code:</strong> {d.status !== undefined ? d.status : 'none'}{d.error ? ` — ${d.error}` : ''}</div>
                              <div><strong>Response time:</strong> {fmtMs(d.durationMs)}
                                {d.baseline && d.baseline.deltaMs !== undefined
                                  ? ` (baseline ${fmtMs(d.baseline.durationMs)}, ${d.baseline.deltaMs >= 0 ? '+' : ''}${Math.round(d.baseline.deltaMs)} ms)` : ''}</div>
                              <div><strong>Body size:</strong> {d.bodyBytes !== undefined ? `${d.bodyBytes.toLocaleString()} bytes` : '—'}</div>
                              <div><strong>Redirect chain:</strong>{' '}
                                {d.redirects && d.redirects.length
                                  ? d.redirects.map((r: AnyObj) => `${r.status} ${r.url} → ${r.location}`).join('  ·  ')
                                  : 'none (direct response)'}</div>
                              <div><strong>Baseline comparison:</strong>{' '}
                                {d.baseline
                                  ? `was ${d.baseline.status !== undefined ? d.baseline.status : '—'} in ${fmtMs(d.baseline.durationMs)}`
                                    + (d.baseline.statusChanged ? '; status changed' : '; status unchanged')
                                    + (d.baseline.wasBroken ? '; already broken before, so this is a warning not a new failure' : '')
                                  : 'no baseline for this route yet'}</div>
                              {d.problems && d.problems.length
                                ? <div style={{ color: '#c0392b' }}><strong>Problems:</strong> {d.problems.join('; ')}</div>
                                : <div style={{ color: GREEN_DARK }}><strong>Problems:</strong> none</div>}
                            </div>
                          </td></tr>
                        ) : null}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </div>
          );
        })() : null}
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Plugin inventory</h3>
        <p style={{ ...styles.muted, marginBottom: 6 }}>
          {plugins.length} plugins · {updates.length} updates · {safeSlugs.length} safe · {heldCount} held
          {' · '}{snapshots.length ? `snapshot ready (${snapshots.length})` : 'no snapshot yet'}
        </p>
        {orderedSlugs.length ? (
          <p style={styles.muted}>Update order: {orderedSlugs.map((slug) => {
            const p = plugins.find((x) => x.slug === slug); return p ? nameOf(p) : slug;
          }).join(' → ')}</p>
        ) : plugins.length ? <p style={styles.muted}>Everything is up to date. 🎉</p> : null}
        <div style={{ ...styles.row, margin: '14px 0' }}>
          <input style={styles.input} placeholder="Search plugins…" value={query}
            onChange={(e) => setQuery(e.target.value)} aria-label="Search plugins" />
          <select style={styles.select} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter plugins">
            <option value="all">All plugins</option>
            <option value="updates">Updates available</option>
            <option value="safe">Safe updates</option>
            <option value="held">Held</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {(query || filter !== 'all') ? (
            <button style={styles.btnGhost} onClick={() => { setQuery(''); setFilter('all'); }}>Clear</button>
          ) : null}
          <span style={styles.muted}>Showing {visible.length} of {plugins.length}</span>
        </div>
        {plugins.length && visible.length ? (
          <table style={styles.table}>
            <thead><tr>
              <th style={styles.th}>
                <input type="checkbox" checked={allVisibleSelected}
                  aria-disabled={!selectableVisible.length}
                  style={{ opacity: selectableVisible.length ? 1 : 0.5, cursor: selectableVisible.length ? 'pointer' : 'not-allowed' }}
                  title={selectableVisible.length ? 'Select all visible updatable plugins' : 'Nothing selectable — click to see why'}
                  onChange={(e) => {
                    if (!selectableVisible.length) {
                      showBlocked('Nothing to select', [{
                        code: 'nothing-selectable', title: 'No selectable updates in view',
                        detail: updates.length
                          ? 'Every visible update is held (major jump needs approval, or licence/package missing). Click a held plugin’s Update button to see exactly what it needs, or clear the search/filter.'
                          : 'No updates are available. Hit “Refresh inventory” if you expected some.',
                        action: 'select',
                      }]);
                      return;
                    }
                    setSelected(e.target.checked
                      ? [...new Set([...selected, ...selectableVisible.map((p) => p.slug)])]
                      : selected.filter((slug) => !selectableVisible.some((p) => p.slug === slug)));
                  }} />
              </th>
              <th style={styles.th}>Plugin</th><th style={styles.th}>Current</th><th style={styles.th}>Update</th>
              <th style={styles.th}>Status</th><th style={styles.th}>Notes</th><th style={styles.th}>Options</th><th style={styles.th}>Action</th>
            </tr></thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.slug}>
                  <td style={styles.td}>
                    {p.updateAvailable ? (
                      <input type="checkbox" checked={selected.includes(p.slug)}
                        aria-disabled={isHeld(p.flags || [], settings.approveMajor)}
                        style={{ opacity: isHeld(p.flags || [], settings.approveMajor) ? 0.5 : 1, cursor: isHeld(p.flags || [], settings.approveMajor) ? 'not-allowed' : 'pointer' }}
                        title={isHeld(p.flags || [], settings.approveMajor) ? 'Held — click to see what is needed' : `Select ${nameOf(p)}`}
                        onChange={(e) => {
                          if (isHeld(p.flags || [], settings.approveMajor)) {
                            showBlocked(`${nameOf(p)} is held`, pluginUpdateBlockReasons({
                              hasSnapshot: true, approveMajor: settings.approveMajor, flags: p.flags || [],
                            }));
                            return;
                          }
                          toggleSelect(p.slug, e.target.checked);
                        }} />
                    ) : null}
                  </td>
                  <td style={styles.td}>
                    <strong>{nameOf(p)}</strong>
                    <div style={styles.slug}>{p.slug}</div>
                  </td>
                  <td style={styles.td}>{p.version}</td>
                  <td style={styles.td}>{p.updateAvailable ? p.updateVersion : '—'}</td>
                  <td style={{ ...styles.td, color: p.status === 'active' ? MUTED : INK }}>{p.status}</td>
                  <td style={styles.td}>
                    {p.safe ? badge('Safe to update', GREEN) : null}
                    {(p.flags || []).filter((f: AnyObj) => f.severity === 'hold').map((f: AnyObj) => (
                      <span key={f.code} title={f.message}>{badge(
                        f.code === 'major-jump' ? 'Major jump' : f.code === 'no-update-package' ? 'No update package' : flagLabel(f.code),
                        '#b7950b')}</span>
                    ))}
                    {(p.flags || []).filter((f: AnyObj) => f.severity !== 'hold').map((f: AnyObj) => (
                      <span key={f.code} style={styles.note} title={f.message}>
                        {f.code === 'critical-category' ? 'Updates last (critical stack)'
                          : f.code === 'auto-update-on' ? 'WP auto-update on'
                          : flagLabel(f.code)}
                      </span>
                    ))}
                    {p.category && p.category !== 'standard' && !(p.flags || []).some((f: AnyObj) => f.code === 'critical-category')
                      ? <span style={styles.note}>{p.category}</span> : null}
                  </td>
                  <td style={styles.td}>
                    <label style={styles.toggle} title="WordPress auto-update for this plugin">
                      <input type="checkbox" checked={!!p.autoUpdate} onChange={async (e) => {
                        await call('plugin-auto-update', IPC.SET_AUTO_UPDATE, e.target.checked, p.slug); refresh();
                      }} /> Auto
                    </label>
                    <label style={{ ...styles.toggle, marginTop: 4 }} title="Pinned plugins are never updated by batch/auto runs">
                      <input type="checkbox" checked={(settings.pinnedSlugs || []).includes(p.slug)} onChange={async (e) => {
                        const pinned = e.target.checked
                          ? [...(settings.pinnedSlugs || []), p.slug]
                          : (settings.pinnedSlugs || []).filter((x: string) => x !== p.slug);
                        const r = await call('settings', IPC.SAVE_SETTINGS, { pinnedSlugs: pinned });
                        if (r && r.settings) setSettings(r.settings);
                      }} /> Pin
                    </label>
                  </td>
                  <td style={styles.td}>
                    {p.updateAvailable ? guardedButton({
                      label: busy === `update-${p.slug}` ? 'Updating…' : `Update to ${p.updateVersion}`,
                      title: `Update ${nameOf(p)} ${p.version} → ${p.updateVersion} with health check + auto-rollback`,
                      noticeTitle: `${nameOf(p)} update is greyed out`,
                      reasons: pluginUpdateBlockReasons({
                        hasSnapshot: !!snapshots.length, approveMajor: settings.approveMajor,
                        flags: p.flags || [], busy,
                      }),
                      onClick: async () => {
                        const result = await call(`update-${p.slug}`, IPC.UPDATE_PLUGIN, p.slug, { approveMajor: settings.approveMajor });
                        if (result) setRun(result.run);
                        refresh();
                      },
                    }) : <span style={styles.muted}>Up to date</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : plugins.length ? (
          <div style={styles.empty}>
            No plugins match “{query}”{filter !== 'all' ? ` in this filter` : ''}.{' '}
            <button style={styles.btnGhost} onClick={() => { setQuery(''); setFilter('all'); }}>Clear search/filter</button>
          </div>
        ) : (
          <div style={styles.empty}>
            No inventory yet — start the site in Local, then hit “Refresh inventory”.
          </div>
        )}
      </div>

      {run && run.entries ? (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Last run</h3>
          <p style={{ ...styles.muted, marginBottom: 10 }}>{run.id} · snapshot {run.snapshotId}</p>
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>Plugin</th><th style={styles.th}>From → To</th><th style={styles.th}>Result</th><th style={styles.th}>Reason</th><th style={styles.th} /></tr></thead>
            <tbody>
              {run.entries.map((e: AnyObj) => (
                <tr key={e.slug}>
                  <td style={styles.td}><strong>{e.title || e.slug}</strong><div style={styles.slug}>{e.slug}</div></td>
                  <td style={styles.td}>{e.fromVersion} → {e.state === 'updated' ? e.toVersion : e.fromVersion}</td>
                  <td style={styles.td}>{stateBadge(e.state)}</td>
                  <td style={styles.td}>{e.reason || ''}</td>
                  <td style={styles.td}>
                    {e.state === 'updated' ? guardedButton({
                        label: `Revert to ${e.fromVersion}`, reasons: busyReasons,
                        noticeTitle: 'Revert is greyed out',
                        onClick: async () => { await call('revert', IPC.REVERT_PLUGIN, e.slug, e.fromVersion); refresh(); },
                      }) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ marginTop: 10 }}>{guardedButton({
            label: 'Export live-replication runbook', reasons: busyReasons,
            noticeTitle: 'Export runbook is greyed out',
            onClick: async () => {
              const r = await call('runbook', IPC.EXPORT_RUNBOOK, run.id);
              if (r) setLog(`Runbook written to ${r.file}\n\n${r.markdown}`);
            },
          })}</div>
        </div>
      ) : null}

      <div style={styles.card}>
        <details>
          <summary style={styles.summary}>Activity{activity.length ? ` (${activity.length})` : ''}</summary>
          <div style={{ marginTop: 12 }}>
        {activity.length ? (
          <ul style={styles.activity}>{activity.map((a, i) => <li key={i}>{a}</li>)}</ul>
        ) : <div style={styles.empty}>Nothing yet this session — actions and results will appear here.</div>}
          </div>
        </details>
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Snapshot history</h3>
        {snapshots.length ? (
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>Snapshot</th><th style={styles.th}>Details</th><th style={styles.th} /></tr></thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.id}>
                  <td style={styles.td}>
                    <strong title={`${s.id} · ${s.createdAt}`}>{s.displayName || s.id}</strong>
                    {s.description ? <div style={styles.slug}>{s.description}</div> : null}
                    <div style={styles.slug}>{s.id}</div>
                  </td>
                  <td style={styles.td}>
                    <details>
                      <summary style={{ cursor: 'pointer' }}>{(s.plugins || []).length} plugins · {s.fileCount} files</summary>
                      <div style={{ fontSize: 12, marginTop: 6 }}>
                        Taken: {new Date(s.createdAt).toLocaleString()}<br />
                        Trigger: {s.trigger || 'manual'}{s.label ? ` · Label: ${s.label}` : ''}<br />
                        WordPress: {s.wpVersion || 'unknown'}<br />
                        Size: {s.archiveBytes ? `${(s.archiveBytes / 1048576).toFixed(1)} MB compressed (${(s.totalBytes / 1048576).toFixed(1)} MB raw)` : `${(s.totalBytes / 1048576).toFixed(1)} MB`}<br />
                        Plugins: {(s.plugins || []).map((pl: AnyObj) => `${pl.slug} ${pl.version}`).join(', ')}
                      </div>
                    </details>
                  </td>
                  <td style={styles.td}>
                    {guardedButton({
                      label: 'Restore site', reasons: busyReasons,
                      noticeTitle: 'Restore site is greyed out',
                      onClick: async () => {
                        if (window.confirm(`Restore whole site to snapshot ${s.displayName || s.id}? A safety snapshot of the current state is taken first.`)) {
                          await call('revert-site', IPC.REVERT_SITE, s.id, true); refresh();
                        }
                      },
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p style={styles.muted}>No snapshots yet. Updates are refused until one exists.</p>}
      </div>

      <div style={styles.card}>
        <details>
          <summary style={styles.summary}>Crash log (debug.log)</summary>
          <div style={{ marginTop: 12 }}>
        <div style={{ marginBottom: 8 }}>{guardedButton({
          label: 'Refresh log', reasons: busyReasons, noticeTitle: 'Refresh log is greyed out',
          onClick: async () => { const r = await call('log', IPC.CRASH_LOG, 200); if (r) setLog(r.log || ''); },
        })}</div>
        <div style={styles.log}>{log || '(empty — enable WP_DEBUG_LOG to capture fatals)'}</div>
          </div>
        </details>
      </div>
    </div>
  );
}

export default function renderer(context: AnyObj): void {
  const hooks = context && context.hooks;
  if (!hooks || typeof hooks.addFilter !== 'function') {
    console.error('[plugin-update-sandbox] renderer hooks unavailable; panel not registered.');
    return;
  }
  let ipcAsync: AnyObj = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    ipcAsync = require('@getflywheel/local/renderer').ipcAsync;
  } catch (err) {
    console.error('[plugin-update-sandbox] ipcAsync unavailable:', err);
  }
  hooks.addFilter('siteInfoToolsItem', (menu: AnyObj[]) => {
    menu.push({
      path: '/plugin-update-sandbox',
      menuItem: 'Update Sandbox',
      render: ({ site }: AnyObj) => <Panel site={site} ipcAsync={ipcAsync} />,
    });
    return menu;
  });
}
