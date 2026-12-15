/**
 * Plugin Update Sandbox — renderer panel ("Update Sandbox" site tab).
 * Plain React + inline styles (Local green / dark sidebar feel) so it does
 * not depend on @getflywheel/local-components being present/compatible.
 */
import * as React from 'react';
import { IPC } from './constants';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyObj = any;

const GREEN = '#51bb7b';
const DARK = '#262727';
const styles: Record<string, React.CSSProperties> = {
  wrap: { fontFamily: '-apple-system, "Segoe UI", sans-serif', color: '#e8e8e8', background: DARK, padding: 20, minHeight: '100%', boxSizing: 'border-box' },
  h: { color: '#fff', margin: '0 0 4px', fontSize: 20 },
  sub: { color: '#a7a7a7', margin: '0 0 16px', fontSize: 13 },
  card: { background: '#303131', border: '1px solid #3d3e3e', borderRadius: 8, padding: 14, marginBottom: 14 },
  cardTitle: { color: '#fff', fontSize: 14, margin: '0 0 10px', textTransform: 'uppercase', letterSpacing: 0.5 },
  btn: { background: GREEN, color: '#10251a', border: 'none', borderRadius: 6, padding: '7px 14px', fontWeight: 600, cursor: 'pointer', marginRight: 8 },
  btnGhost: { background: 'transparent', color: '#e8e8e8', border: '1px solid #555', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', marginRight: 8 },
  btnDanger: { background: '#c0392b', color: '#fff', border: 'none', borderRadius: 6, padding: '7px 14px', fontWeight: 600, cursor: 'pointer', marginRight: 8 },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
  th: { textAlign: 'left', color: '#a7a7a7', borderBottom: '1px solid #444', padding: '6px 8px' },
  td: { borderBottom: '1px solid #3a3b3b', padding: '6px 8px', verticalAlign: 'top' },
  badge: { display: 'inline-block', borderRadius: 10, padding: '1px 8px', fontSize: 11, marginRight: 4 },
  error: { background: '#4a2323', border: '1px solid #c0392b', color: '#ffd7d7', borderRadius: 8, padding: 12, marginBottom: 14, whiteSpace: 'pre-wrap' },
  crash: { background: '#4a2323', border: '2px solid #c0392b', borderRadius: 8, padding: 14, marginBottom: 14 },
  log: { background: '#1c1d1d', borderRadius: 6, padding: 10, fontSize: 11, maxHeight: 260, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' },
  label: { fontSize: 13, marginRight: 16, cursor: 'pointer' },
};

function badge(text: string, bg: string): React.ReactNode {
  return <span style={{ ...styles.badge, background: bg, color: '#111' }}>{text}</span>;
}
function stateBadge(state: string): React.ReactNode {
  const colors: Record<string, string> = {
    updated: GREEN, held: '#e6c34a', 'rolled-back': '#e67e22', failed: '#e74c3c',
    pending: '#95a5a6', updating: '#5dade2', checking: '#5dade2', skipped: '#7f8c8d',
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
          <h3 style={{ ...styles.cardTitle, color: '#ffd7d7' }}>Crash / recovery</h3>
          <p style={{ fontSize: 13 }}>Health check is failing: {(health.result.failures || []).join(' | ')}</p>
          <button style={styles.btnDanger} disabled={!!busy} onClick={async () => {
            const entries = (run && run.entries) || [];
            const last = entries.filter((e: AnyObj) => e.state === 'updated').pop();
            if (last) await call('revert', IPC.REVERT_PLUGIN, last.slug, last.fromVersion);
            refresh();
          }}>Revert last update</button>
          <select value={disableSlug} onChange={(e) => setDisableSlug(e.target.value)} style={{ marginRight: 8, padding: 6 }}>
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
          <p style={{ fontSize: 13, color: health.result.ok ? GREEN : '#e74c3c' }}>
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
              <th style={styles.th}>Status</th><th style={styles.th}>Flags</th><th style={styles.th}>Auto-update</th>
            </tr></thead>
            <tbody>
              {plugins.map((p) => (
                <tr key={p.slug}>
                  <td style={styles.td}>{p.slug}{p.category && p.category !== 'standard' ? <> {badge(p.category, '#5dade2')}</> : null}</td>
                  <td style={styles.td}>{p.version}</td>
                  <td style={styles.td}>{p.updateAvailable ? p.updateVersion : '—'}</td>
                  <td style={styles.td}>{p.status}</td>
                  <td style={styles.td}>{(p.flags || []).map((f: AnyObj) => (
                    <span key={f.code} title={f.message}>{badge(f.code, f.severity === 'hold' ? '#e6c34a' : f.severity === 'warn' ? '#e67e22' : '#95a5a6')}</span>
                  ))}</td>
                  <td style={styles.td}>
                    <input type="checkbox" checked={!!p.autoUpdate} onChange={async (e) => {
                      await call('plugin-auto-update', IPC.SET_AUTO_UPDATE, e.target.checked, p.slug); refresh();
                    }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p style={{ fontSize: 13 }}>No inventory yet — is the site running? Hit “Refresh inventory”.</p>}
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
        ) : <p style={{ fontSize: 13 }}>No snapshots yet. Updates are refused until one exists.</p>}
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
