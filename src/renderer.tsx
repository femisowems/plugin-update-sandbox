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
  wrap: { fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', color: INK, background: 'transparent', padding: '24px 28px', minHeight: '100%', boxSizing: 'border-box', fontSize: 14, lineHeight: 1.45 },
  h: { color: INK, margin: '0 0 4px', fontSize: 22, fontWeight: 600, letterSpacing: -0.2 },
  sub: { color: MUTED, margin: '0 0 18px', fontSize: 13 },
  card: { background: CARD, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 16, marginBottom: 14, boxShadow: '0 1px 2px rgba(38,39,39,0.04)' },
  cardTitle: { color: INK, fontSize: 12, fontWeight: 700, margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: 0.8 },
  btn: { background: GREEN, color: '#ffffff', border: `1px solid ${GREEN}`, borderRadius: 999, padding: '7px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer', marginRight: 8 },
  btnGhost: { background: SURFACE, color: GREEN_DARK, border: `1px solid ${GREEN}`, borderRadius: 999, padding: '6px 14px', fontWeight: 600, fontSize: 13, cursor: 'pointer', marginRight: 8 },
  btnDanger: { background: '#c0392b', color: '#fff', border: '1px solid #c0392b', borderRadius: 999, padding: '7px 16px', fontWeight: 600, fontSize: 13, cursor: 'pointer', marginRight: 8 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', color: MUTED, fontWeight: 600, borderBottom: `1px solid ${BORDER}`, padding: '6px 8px' },
  td: { borderBottom: `1px solid ${BORDER}`, padding: '7px 8px', verticalAlign: 'top' },
  badge: { display: 'inline-block', borderRadius: 999, padding: '1px 8px', fontSize: 11, fontWeight: 600, marginRight: 4 },
  error: { background: '#fdf0ef', border: '1px solid #e6b0aa', color: '#922b21', borderRadius: 10, padding: 12, marginBottom: 14, whiteSpace: 'pre-wrap', fontSize: 13 },
  crash: { background: '#fdf0ef', border: '1px solid #c0392b', borderRadius: 10, padding: 16, marginBottom: 14 },
  log: { background: SOFT, border: `1px solid ${BORDER}`, color: INK, borderRadius: 8, padding: 10, fontSize: 11, maxHeight: 260, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
  label: { fontSize: 13, marginRight: 16, cursor: 'pointer', color: INK },
  select: { marginRight: 8, padding: '6px 8px', borderRadius: 8, border: `1px solid ${BORDER}`, background: SURFACE, color: INK, fontSize: 13 },
  muted: { fontSize: 13, color: MUTED, margin: 0 },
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
  const [error, setError] = React.useState('');
  const [busy, setBusy] = React.useState('');
  const [disableSlug, setDisableSlug] = React.useState('');

  const call = async (label: string, channel: string, ...args: AnyObj[]): Promise<AnyObj> => {
    setBusy(label); setError('');
    try {
      const result = await ipcAsync(channel, site.id, ...args);
      if (result && result.error) { setError(result.error); return null; }
      return result;
    } catch (err: AnyObj) {
      setError((err && err.message) || String(err));
      return null;
    } finally { setBusy(''); }
  };

  const refresh = React.useCallback(async () => {
    const inv = await call('inventory', IPC.INVENTORY);
    if (inv) { setPlugins(inv.plugins || []); setOrderedSlugs(inv.orderedSlugs || []); setSettings(inv.settings || settings); }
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

  return (
    <div style={styles.wrap}>
      <h2 style={styles.h}>Update Sandbox</h2>
      <p style={styles.sub}>
        Snapshot first, update one plugin at a time, health-check after each, auto-rollback the one that breaks.
        {busy ? ` Working: ${busy}…` : ''}
      </p>
      {error ? <div style={styles.error}>{error}</div> : null}

      {crashed ? (
        <div style={styles.crash}>
          <h3 style={{ ...styles.cardTitle, color: '#922b21' }}>Crash / recovery</h3>
          <p style={{ fontSize: 13 }}>Health check is failing: {(health.result.failures || []).join(' | ')}</p>
          <button style={styles.btnDanger} disabled={!!busy} onClick={async () => {
            const entries = (run && run.entries) || [];
            const last = entries.filter((e: AnyObj) => e.state === 'updated').pop();
            if (last) await call('revert', IPC.REVERT_PLUGIN, last.slug, last.fromVersion);
            refresh();
          }}>Revert last update</button>
          <select value={disableSlug} onChange={(e) => setDisableSlug(e.target.value)} style={styles.select}>
            <option value="">Disable plugin…</option>
            {plugins.map((p) => <option key={p.slug} value={p.slug}>{p.slug}</option>)}
          </select>
          <button style={styles.btnGhost} disabled={!disableSlug || !!busy} onClick={async () => {
            await call('disable', IPC.DISABLE_PLUGIN, disableSlug); refresh();
          }}>Disable</button>
          {snapshots[0] ? (
            <button style={styles.btnGhost} disabled={!!busy} onClick={async () => {
              if (window.confirm(`Restore whole site to snapshot ${snapshots[0].id}? A safety snapshot of the current state is taken first.`)) {
                await call('revert-site', IPC.REVERT_SITE, snapshots[0].id, true); refresh();
              }
            }}>Restore latest snapshot</button>
          ) : null}
        </div>
      ) : null}

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Run</h3>
        <button style={styles.btnGhost} disabled={!!busy} onClick={refresh}>Refresh inventory</button>
        <button style={styles.btnGhost} disabled={!!busy} onClick={async () => { await call('snapshot', IPC.SNAPSHOT); refresh(); }}>
          Take snapshot
        </button>
        <button style={styles.btn} disabled={!!busy || !snapshots.length || !updates.length}
          title={!snapshots.length ? 'Take a snapshot first — updates are refused without one' : ''}
          onClick={async () => {
            const result = await call('run-updates', IPC.RUN_UPDATES, { approveMajor: settings.approveMajor });
            if (result) setRun(result.run);
            refresh();
          }}>
          Run updates one-by-one ({updates.length} available)
        </button>
        <button style={styles.btnGhost} disabled={!!busy} onClick={async () => {
          const h = await call('health', IPC.HEALTH); if (h) setHealth(h);
        }}>Health check</button>
        <div style={{ marginTop: 12 }}>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.autoUpdateEnabled} onChange={async (e) => {
              const r = await call('auto-update', IPC.SET_AUTO_UPDATE, e.target.checked);
              if (r && r.settings) setSettings(r.settings);
            }} /> Auto-update patch/minor (sandbox policy)
          </label>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.approveMajor}
              onChange={(e) => setSettings({ ...settings, approveMajor: e.target.checked })} /> Approve major jumps
          </label>
          <label style={styles.label}>
            <input type="checkbox" checked={!!settings.safeMode} onChange={async (e) => {
              const r = await call('safe-mode', IPC.SAFE_MODE, e.target.checked);
              if (r) setSettings(r);
            }} /> Safe mode (boot with plugins disabled)
          </label>
        </div>
        {health && health.result ? (
          <p style={{ fontSize: 13, color: health.result.ok ? GREEN_DARK : '#c0392b' }}>
            Health: {health.result.ok ? 'OK' : `FAILING — ${(health.result.failures || []).join(' | ')}`}
          </p>
        ) : null}
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Plugin inventory{orderedSlugs.length ? ` — update order: ${orderedSlugs.join(' → ')}` : ''}</h3>
        {plugins.length ? (
          <table style={styles.table}>
            <thead><tr>
              <th style={styles.th}>Plugin</th><th style={styles.th}>Current</th><th style={styles.th}>Update</th>
              <th style={styles.th}>Status</th><th style={styles.th}>Flags</th><th style={styles.th}>Auto-update</th><th style={styles.th}>Action</th>
            </tr></thead>
            <tbody>
              {plugins.map((p) => (
                <tr key={p.slug}>
                  <td style={styles.td}>{p.slug}{p.category && p.category !== 'standard' ? <> {badge(p.category, '#2e86c1')}</> : null}</td>
                  <td style={styles.td}>{p.version}</td>
                  <td style={styles.td}>{p.updateAvailable ? p.updateVersion : '—'}</td>
                  <td style={styles.td}>{p.status}</td>
                  <td style={styles.td}>{(p.flags || []).map((f: AnyObj) => (
                    <span key={f.code} title={f.message}>{badge(f.code, f.severity === 'hold' ? '#b7950b' : f.severity === 'warn' ? '#ca6f1e' : '#7f8c8d')}</span>
                  ))}</td>
                  <td style={styles.td}>
                    <input type="checkbox" checked={!!p.autoUpdate} onChange={async (e) => {
                      await call('plugin-auto-update', IPC.SET_AUTO_UPDATE, e.target.checked, p.slug); refresh();
                    }} />
                  </td>
                  <td style={styles.td}>
                    {p.updateAvailable ? (() => {
                      const majorHeld = (p.flags || []).some((f: AnyObj) => f.code === 'major-jump') && !settings.approveMajor;
                      const licenceHeld = (p.flags || []).some((f: AnyObj) => f.severity === 'hold' && f.code !== 'major-jump');
                      const blocked = !snapshots.length || majorHeld || licenceHeld;
                      const title = !snapshots.length
                        ? 'Take a snapshot first — updates are refused without one'
                        : majorHeld ? 'Major jump held — tick “Approve major jumps” to allow'
                        : licenceHeld ? 'Held: licence/no update package'
                        : `Update ${p.slug} ${p.version} → ${p.updateVersion} with health check + auto-rollback`;
                      return (
                        <button style={{ ...styles.btnGhost, opacity: blocked ? 0.5 : 1 }} disabled={!!busy || blocked} title={title}
                          onClick={async () => {
                            const result = await call(`update-${p.slug}`, IPC.UPDATE_PLUGIN, p.slug, { approveMajor: settings.approveMajor });
                            if (result) setRun(result.run);
                            refresh();
                          }}>
                          {busy === `update-${p.slug}` ? 'Updating…' : `Update to ${p.updateVersion}`}
                        </button>
                      );
                    })() : <span style={styles.muted}>Up to date</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p style={styles.muted}>No inventory yet — is the site running? Hit “Refresh inventory”.</p>}
      </div>

      {run && run.entries ? (
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>Version table — last run {run.id} (snapshot {run.snapshotId})</h3>
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>Plugin</th><th style={styles.th}>From → To</th><th style={styles.th}>Result</th><th style={styles.th}>Reason</th><th style={styles.th} /></tr></thead>
            <tbody>
              {run.entries.map((e: AnyObj) => (
                <tr key={e.slug}>
                  <td style={styles.td}>{e.slug}</td>
                  <td style={styles.td}>{e.fromVersion} → {e.state === 'updated' ? e.toVersion : e.fromVersion}</td>
                  <td style={styles.td}>{stateBadge(e.state)}</td>
                  <td style={styles.td}>{e.reason || ''}</td>
                  <td style={styles.td}>
                    {e.state === 'updated' ? (
                      <button style={styles.btnGhost} disabled={!!busy} onClick={async () => {
                        await call('revert', IPC.REVERT_PLUGIN, e.slug, e.fromVersion); refresh();
                      }}>Revert to {e.fromVersion}</button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button style={{ ...styles.btnGhost, marginTop: 10 }} disabled={!!busy} onClick={async () => {
            const r = await call('runbook', IPC.EXPORT_RUNBOOK, run.id);
            if (r) setLog(`Runbook written to ${r.file}\n\n${r.markdown}`);
          }}>Export live-replication runbook</button>
        </div>
      ) : null}

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Snapshot history</h3>
        {snapshots.length ? (
          <table style={styles.table}>
            <thead><tr><th style={styles.th}>Snapshot</th><th style={styles.th}>Taken</th><th style={styles.th}>Files</th><th style={styles.th}>Label</th><th style={styles.th} /></tr></thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.id}>
                  <td style={styles.td}>{s.id}</td><td style={styles.td}>{s.createdAt}</td>
                  <td style={styles.td}>{s.fileCount}</td><td style={styles.td}>{s.label || ''}</td>
                  <td style={styles.td}>
                    <button style={styles.btnGhost} disabled={!!busy} onClick={async () => {
                      if (window.confirm(`Restore whole site to snapshot ${s.id}? A safety snapshot of the current state is taken first.`)) {
                        await call('revert-site', IPC.REVERT_SITE, s.id, true); refresh();
                      }
                    }}>Restore site</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p style={styles.muted}>No snapshots yet. Updates are refused until one exists.</p>}
      </div>

      <div style={styles.card}>
        <h3 style={styles.cardTitle}>Crash log (wp-content/debug.log tail)</h3>
        <button style={{ ...styles.btnGhost, marginBottom: 8 }} disabled={!!busy} onClick={async () => {
          const r = await call('log', IPC.CRASH_LOG, 200); if (r) setLog(r.log || '');
        }}>Refresh log</button>
        <div style={styles.log}>{log || '(empty — enable WP_DEBUG_LOG to capture fatals)'}</div>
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
