/**
 * Plugin Update Sandbox — Local main process.
 *
 * Local's add-on API is stale/undocumented in places, so every Local touch
 * point goes through a small defensive adapter: if the service container
 * shape drifts, failures surface as readable errors in the panel instead
 * of crashing Local. Engine logic lives in src/engine (pure, unit-tested).
 */
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { IPC } from './constants';
import { probe } from './probe';
import {
  DEFAULT_SETTINGS, HealthProbe, PluginInfo, PluginRunEntry, SiteSettings,
  SnapshotManifest, UpdateRun, assessPlugin, categorize, classifyJump,
  createManifest, evaluateHealth, generateRunbook, hasHoldFlag,
  displayName, healthDetails, healthProbePaths, isSafeUpdate, orderForUpdate, parsePluginList, probeUrl,
  stripProbeBody,
  resolveSiteBaseUrl, snapshotId,
  transition, validateManifest, versionTable,
} from './engine';

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnySite = any;

interface WpCliRunner { run(site: AnySite, args: string[]): Promise<string>; }

/** Adapter over Local's service container: cradle.wpCli.run(site, [...]). */
class LocalWpCliAdapter implements WpCliRunner {
  constructor(private cradle: any) {}
  async run(site: AnySite, args: string[]): Promise<string> {
    const wpCli = this.cradle && this.cradle.wpCli;
    if (!wpCli || typeof wpCli.run !== 'function') {
      throw new Error('Local wpCli service is unavailable (cradle.wpCli.run missing). This Local version may have changed the add-on API.');
    }
    let result: any;
    try {
      result = await wpCli.run(site, args);
    } catch (err: any) {
      const detail = (err && (err.stderr || err.stdout || err.message)) || String(err);
      throw new Error(`wp ${args.join(' ')} failed: ${String(detail).trim().slice(0, 500)}`);
    }
    if (typeof result === 'string') return result;
    if (result && typeof result.stdout === 'string') return result.stdout;
    return result == null ? '' : String(result);
  }
}

const locks = new Set<string>();
function withSiteLock<T>(siteId: string, fn: () => Promise<T>): Promise<T> {
  if (locks.has(siteId)) return Promise.reject(new Error('Another sandbox operation is already running for this site.'));
  locks.add(siteId);
  return fn().finally(() => locks.delete(siteId));
}

function siteWebRoot(site: AnySite): string {
  const root = site && site.paths && (site.paths.webRoot || site.paths.app);
  if (!root) throw new Error('Could not determine the site web root from Local site data (site.paths.webRoot missing).');
  return root;
}
/** Storage outside the site root: <site>/plugin-update-sandbox/<siteId>/ */
function storageDir(site: AnySite): string {
  try {
    const webRoot = siteWebRoot(site); // .../app/public
    return path.join(path.dirname(path.dirname(webRoot)), 'plugin-update-sandbox', String(site.id));
  } catch {
    return path.join(os.homedir(), '.plugin-update-sandbox', String(site && site.id));
  }
}

function readJson<T>(file: string, fallback: T): T {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')) as T; } catch { return fallback; }
}
function writeJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2));
}

function loadSettings(site: AnySite): SiteSettings {
  return { ...DEFAULT_SETTINGS, ...readJson<Partial<SiteSettings>>(path.join(storageDir(site), 'settings.json'), {}) };
}
function saveSettings(site: AnySite, settings: SiteSettings): SiteSettings {
  const next = { ...settings, updatedAt: new Date().toISOString() };
  writeJson(path.join(storageDir(site), 'settings.json'), next);
  return next;
}

const COPY_EXCLUDES = new Set(['cache', 'upgrade', 'debug.log']);
function copyTree(src: string, dest: string): { fileCount: number; totalBytes: number } {
  let fileCount = 0; let totalBytes = 0;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (COPY_EXCLUDES.has(entry.name)) continue;
    const from = path.join(src, entry.name); const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      const sub = copyTree(from, to); fileCount += sub.fileCount; totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      fs.copyFileSync(from, to); fileCount++; totalBytes += fs.statSync(to).size;
    }
    // Symlinks are skipped deliberately: copying through them can escape the site.
  }
  return { fileCount, totalBytes };
}

function debugLogTail(site: AnySite, lines = 200): string {
  try {
    const file = path.join(siteWebRoot(site), 'wp-content', 'debug.log');
    const all = fs.readFileSync(file, 'utf8').split('\n');
    return all.slice(-lines).join('\n');
  } catch { return ''; }
}

// Last probes per site, so a manual Health check can compare against the
// previous check as its baseline (status change, ms delta, already-broken).
const lastHealthProbes = new Map<string, HealthProbe[]>();

async function healthCheck(site: AnySite, activeSlugs: string[], baseline?: HealthProbe[], logBefore?: string) {
  // site.url carries the real scheme/host/port for Local's router mode;
  // never guess http://domain (localhost-mode + https sites false-fail).
  const startedAt = Date.now();
  const baseUrl = resolveSiteBaseUrl(site || {});
  const probes: HealthProbe[] = [];
  for (const p of healthProbePaths(activeSlugs)) {
    probes.push(await probe(probeUrl(baseUrl, p.path), p.label));
  }
  const siteKey = String((site && (site.id || site.domain || site.name)) || baseUrl);
  const effectiveBaseline = baseline || lastHealthProbes.get(siteKey);
  const result = evaluateHealth(probes, {
    baseline: effectiveBaseline, debugLogBefore: logBefore, debugLogAfter: debugLogTail(site),
  });
  lastHealthProbes.set(siteKey, probes);
  return {
    // Raw probes for internal baseline comparisons; the IPC handler strips
    // bodies before anything reaches the renderer.
    probes,
    baseline: effectiveBaseline,
    details: healthDetails(probes, effectiveBaseline || []),
    baseUrl,
    checkedAt: new Date(startedAt).toISOString(),
    durationMs: Math.max(0, Date.now() - startedAt),
    result,
  };
}

export default function main(context?: any): void {
  // Defensive Local imports: a missing/renamed export must not crash Local.
  let cradle: any = {};
  let addIpcAsyncListener: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const localMain = require('@getflywheel/local/main');
    cradle = localMain.getServiceContainer().cradle;
    addIpcAsyncListener = localMain.addIpcAsyncListener;
  } catch (err) {
    console.error('[plugin-update-sandbox] Local main API unavailable:', err);
    return;
  }
  if (typeof addIpcAsyncListener !== 'function') {
    console.error('[plugin-update-sandbox] addIpcAsyncListener unavailable; panel disabled.');
    return;
  }

  const wpCli: WpCliRunner = new LocalWpCliAdapter(cradle);

  const getSite = (siteId: string): AnySite => {
    const site = cradle.siteData && cradle.siteData.getSite(siteId);
    if (!site) throw new Error(`Site ${siteId} not found in Local site data. Is it still in Local?`);
    return site;
  };

  const inventory = async (site: AnySite): Promise<PluginInfo[]> => {
    try {
      // --fields adds the human title; default WP-CLI output is slug-only.
      const out = await wpCli.run(site, ['plugin', 'list', '--format=json',
        '--fields=name,title,status,update,version,update_version,auto_update']);
      return parsePluginList(out);
    } catch {
      return parsePluginList(await wpCli.run(site, ['plugin', 'list', '--format=json']));
    }
  };

  const listSnapshots = (site: AnySite): SnapshotManifest[] => {
    const dir = path.join(storageDir(site), 'snapshots');
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).sort().reverse()
      .map((id) => readJson<SnapshotManifest | null>(path.join(dir, id, 'manifest.json'), null))
      .filter((m): m is SnapshotManifest => !!m && validateManifest(m).ok);
  };

  const takeSnapshot = async (site: AnySite, label?: string): Promise<SnapshotManifest> => {
    const plugins = await inventory(site);
    const id = snapshotId();
    const dir = path.join(storageDir(site), 'snapshots', id);
    fs.mkdirSync(dir, { recursive: true });
    const dbFile = path.join(dir, 'db.sql');
    await wpCli.run(site, ['db', 'export', dbFile]);
    const wpContent = path.join(siteWebRoot(site), 'wp-content');
    const wpContentDir = path.join(dir, 'wp-content');
    const { fileCount, totalBytes } = fs.existsSync(wpContent)
      ? copyTree(wpContent, wpContentDir) : { fileCount: 0, totalBytes: 0 };
    let wpVersion: string | undefined;
    try { wpVersion = (await wpCli.run(site, ['core', 'version'])).trim() || undefined; } catch { /* optional */ }
    const manifest = { ...createManifest({
      siteId: String(site.id), siteName: site.name, label, dbFile, wpContentDir,
      fileCount, totalBytes, plugins, wpVersion,
    }), id };
    writeJson(path.join(dir, 'manifest.json'), manifest);
    return manifest;
  };

  const revertPlugin = async (site: AnySite, slug: string, version: string): Promise<string> => {
    if (!slug || !version) throw new Error('revert-plugin needs a slug and an exact previous version.');
    return wpCli.run(site, ['plugin', 'install', slug, `--version=${version}`, '--force', '--skip-plugins', '--skip-themes']);
  };

  const runUpdates = async (site: AnySite, opts: any = {}): Promise<any> => {
    const settings = loadSettings(site);
    const snapshots = listSnapshots(site);
    const snapshot = opts.snapshotId
      ? snapshots.find((s) => s.id === opts.snapshotId) : snapshots[0];
    if (!snapshot) {
      throw new Error('Refusing to run updates without a snapshot. Take a snapshot first.');
    }
    const plugins = await inventory(site);
    const activeSlugs = plugins.filter((p) => p.status === 'active').map((p) => p.slug);
    // Individual update: explicit per-plugin request bypasses ordering and
    // exclusion lists, but NOT snapshot, health, rollback, or hold flags
    // (major-jump still needs approval; licence holds still hold).
    let ordered: PluginInfo[];
    if (Array.isArray(opts.onlySlugs) && opts.onlySlugs.length) {
      // Bulk-selected: explicit choice, still ordered safely (builder last),
      // holds/snapshot/health/rollback all still apply.
      const wanted = new Set(opts.onlySlugs);
      ordered = orderForUpdate(plugins.filter((p) => wanted.has(p.slug)), { includeInactive: true });
      if (!ordered.length) throw new Error('None of the selected plugins has an update available. Refresh inventory.');
    } else if (opts.safeOnly) {
      ordered = orderForUpdate(plugins, { excludedSlugs: settings.excludedSlugs })
        .filter((p) => isSafeUpdate(p));
      if (!ordered.length) throw new Error('No safe updates right now (patch/minor, no holds, non-critical stack).');
    } else if (opts.onlySlug) {
      const target = plugins.find((p) => p.slug === opts.onlySlug);
      if (!target) throw new Error(`Plugin ${opts.onlySlug} not found on this site. Refresh inventory.`);
      if (!target.updateAvailable) throw new Error(`${opts.onlySlug} has no update available (current ${target.version}).`);
      ordered = [target];
    } else {
      ordered = orderForUpdate(plugins, {
        includeInactive: !!opts.includeInactive,
        excludedSlugs: [...settings.excludedSlugs, ...(opts.excludeSlugs || [])],
      });
    }
    const approveMajor = opts.approveMajor !== undefined ? !!opts.approveMajor : settings.approveMajor;

    const run: UpdateRun = {
      id: snapshotId(), siteId: String(site.id), siteName: site.name,
      snapshotId: snapshot.id, startedAt: new Date().toISOString(),
      entries: ordered.map((p): PluginRunEntry => ({
        slug: p.slug, title: displayName(p), fromVersion: p.version, toVersion: p.updateVersion,
        category: categorize(p.slug), jump: classifyJump(p.version, p.updateVersion),
        flags: assessPlugin(p), state: 'pending',
      })),
    };

    const baseline = (await healthCheck(site, activeSlugs)).probes;

    for (let i = 0; i < run.entries.length; i++) {
      let entry = run.entries[i];
      const plugin = ordered[i];
      const hold = entry.flags.find((f) => f.severity === 'hold'
        && !(f.code === 'major-jump' && approveMajor));
      if (hold) {
        run.entries[i] = transition(entry, 'held', hold.message);
        continue;
      }
      entry = transition(entry, 'updating');
      run.entries[i] = entry;
      const logBefore = debugLogTail(site);
      try {
        await wpCli.run(site, ['plugin', 'update', entry.slug]);
      } catch (err: any) {
        // Licence-blocked / no package etc: hold this one, keep going.
        run.entries[i] = transition(entry, 'held', `Update failed before applying: ${err.message}`);
        continue;
      }
      entry = transition(entry, 'checking');
      run.entries[i] = entry;
      const { result } = await healthCheck(site, activeSlugs, baseline, logBefore);
      if (result.ok) {
        run.entries[i] = { ...transition(entry, 'updated'), healthFailures: [] };
      } else {
        // Auto-rollback the one that broke, then re-check.
        let rollbackNote = '';
        try {
          await revertPlugin(site, entry.slug, entry.fromVersion);
          const recheck = await healthCheck(site, activeSlugs, baseline);
          rollbackNote = recheck.result.ok
            ? 'Rolled back; site healthy again.'
            : `Rolled back but site still unhealthy: ${recheck.result.failures.join(' | ')}. Restore snapshot ${snapshot.id} or use crash recovery.`;
        } catch (err: any) {
          rollbackNote = `Rollback FAILED: ${err.message}. Restore snapshot ${snapshot.id} or disable the plugin from crash recovery.`;
        }
        run.entries[i] = {
          ...transition(entry, 'rolled-back', `Health check failed after update. ${rollbackNote}`),
          healthFailures: result.failures,
        };
        void plugin;
      }
    }

    run.finishedAt = new Date().toISOString();
    writeJson(path.join(storageDir(site), 'runs', `${run.id}.json`), run);
    return { run, versionTable: versionTable(run), runbook: generateRunbook(run) };
  };

  const lastRun = (site: AnySite): UpdateRun | null => {
    const dir = path.join(storageDir(site), 'runs');
    if (!fs.existsSync(dir)) return null;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().reverse();
    return files.length ? readJson<UpdateRun | null>(path.join(dir, files[0]), null) : null;
  };

  const SAFE_MODE_FILE = 'plugin-update-sandbox-safe-mode.php';
  const setSafeMode = (site: AnySite, enabled: boolean): SiteSettings => {
    const muDir = path.join(siteWebRoot(site), 'wp-content', 'mu-plugins');
    const file = path.join(muDir, SAFE_MODE_FILE);
    if (enabled) {
      fs.mkdirSync(muDir, { recursive: true });
      fs.writeFileSync(file, [
        '<?php',
        '/* Plugin Update Sandbox safe mode: boot with no regular plugins active.',
        '   Remove this file (or toggle safe mode off in the add-on) to restore. */',
        "add_filter('option_active_plugins', '__return_empty_array');",
        '',
      ].join('\n'));
    } else if (fs.existsSync(file)) {
      fs.unlinkSync(file);
    }
    return saveSettings(site, { ...loadSettings(site), safeMode: enabled });
  };

  const revertSite = async (site: AnySite, snapshotIdArg: string, confirm: boolean) => {
    if (!confirm) throw new Error('Whole-site revert needs explicit confirmation (confirm: true).');
    const snapshot = listSnapshots(site).find((s) => s.id === snapshotIdArg);
    if (!snapshot) throw new Error(`Snapshot ${snapshotIdArg} not found for this site.`);
    // Preserve the current state first so revert itself is reversible.
    const safety = await takeSnapshot(site, `pre-revert safety copy before restoring ${snapshot.id}`);
    await wpCli.run(site, ['db', 'import', snapshot.dbFile]);
    const wpContent = path.join(siteWebRoot(site), 'wp-content');
    if (fs.existsSync(snapshot.wpContentDir)) {
      const aside = `${wpContent}.pre-revert-${snapshotId()}`;
      if (fs.existsSync(wpContent)) fs.renameSync(wpContent, aside);
      copyTree(snapshot.wpContentDir, wpContent);
    }
    const plugins = await inventory(site).catch(() => [] as PluginInfo[]);
    const { result } = await healthCheck(site, plugins.filter((p) => p.status === 'active').map((p) => p.slug));
    return { restored: snapshot.id, safetySnapshotId: safety.id, health: result };
  };

  const handlers: Record<string, (...args: any[]) => Promise<any>> = {
    [IPC.INVENTORY]: async (siteId: string) => {
      const site = getSite(siteId);
      const plugins = await inventory(site);
      return {
        plugins: plugins.map((p) => ({
          ...p, displayName: displayName(p), category: categorize(p.slug),
          flags: assessPlugin(p), safe: isSafeUpdate(p),
        })),
        orderedSlugs: orderForUpdate(plugins).map((p) => p.slug),
        safeSlugs: orderForUpdate(plugins).filter((p) => isSafeUpdate(p)).map((p) => p.slug),
        settings: loadSettings(site),
      };
    },
    [IPC.SNAPSHOT]: async (siteId: string, label?: string) => {
      const site = getSite(siteId);
      return withSiteLock(siteId, () => takeSnapshot(site, label));
    },
    [IPC.SNAPSHOTS]: async (siteId: string) => listSnapshots(getSite(siteId)),
    [IPC.RUN_UPDATES]: async (siteId: string, opts?: any) => {
      const site = getSite(siteId);
      return withSiteLock(siteId, () => runUpdates(site, opts || {}));
    },
    [IPC.UPDATE_PLUGIN]: async (siteId: string, slug: string, opts?: any) => {
      const site = getSite(siteId);
      if (!slug) throw new Error('update-plugin needs a slug.');
      return withSiteLock(siteId, () => runUpdates(site, { ...(opts || {}), onlySlug: slug }));
    },
    [IPC.REVERT_PLUGIN]: async (siteId: string, slug: string, version: string) => {
      const site = getSite(siteId);
      return withSiteLock(siteId, async () => ({ output: await revertPlugin(site, slug, version) }));
    },
    [IPC.REVERT_SITE]: async (siteId: string, snapId: string, confirm: boolean) => {
      const site = getSite(siteId);
      return withSiteLock(siteId, () => revertSite(site, snapId, confirm));
    },
    [IPC.DISABLE_PLUGIN]: async (siteId: string, slug: string) => {
      const site = getSite(siteId);
      if (!slug) throw new Error('disable-plugin needs a slug.');
      return withSiteLock(siteId, async () => ({
        output: await wpCli.run(site, ['plugin', 'deactivate', slug, '--skip-plugins', '--skip-themes']),
      }));
    },
    [IPC.SAFE_MODE]: async (siteId: string, enabled: boolean) => setSafeMode(getSite(siteId), !!enabled),
    [IPC.CRASH_LOG]: async (siteId: string, lines?: number) => ({ log: debugLogTail(getSite(siteId), lines || 200) }),
    [IPC.HEALTH]: async (siteId: string) => {
      const site = getSite(siteId);
      const plugins = await inventory(site).catch(() => [] as PluginInfo[]);
      const check = await healthCheck(site, plugins.filter((p) => p.status === 'active').map((p) => p.slug));
      return {
        ...check,
        probes: check.probes.map(stripProbeBody),
        baseline: check.baseline ? check.baseline.map(stripProbeBody) : undefined,
      };
    },
    [IPC.SETTINGS]: async (siteId: string) => loadSettings(getSite(siteId)),
    [IPC.SET_AUTO_UPDATE]: async (siteId: string, enabled: boolean, slug?: string) => {
      const site = getSite(siteId);
      if (slug) {
        // Per-plugin WordPress auto-update flag via WP-CLI.
        const output = await wpCli.run(site, ['plugin', 'auto-updates', enabled ? 'enable' : 'disable', slug]);
        return { output, settings: loadSettings(site) };
      }
      // Sandbox policy toggle, persisted per site.
      return { settings: saveSettings(site, { ...loadSettings(site), autoUpdateEnabled: !!enabled }) };
    },
    [IPC.EXPORT_RUNBOOK]: async (siteId: string, runId?: string) => {
      const site = getSite(siteId);
      const run = runId
        ? readJson<UpdateRun | null>(path.join(storageDir(site), 'runs', `${runId}.json`), null)
        : lastRun(site);
      if (!run) throw new Error('No update run found to export a runbook for. Run updates first.');
      const markdown = generateRunbook(run);
      const file = path.join(storageDir(site), 'runs', `${run.id}-runbook.md`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, markdown);
      return { file, markdown };
    },
    [IPC.LAST_RUN]: async (siteId: string) => lastRun(getSite(siteId)),
  };

  for (const [channel, handler] of Object.entries(handlers)) {
    addIpcAsyncListener(channel, async (...args: any[]) => {
      try {
        return await handler(...args);
      } catch (err: any) {
        // Surface as a readable panel error, never an unhandled rejection.
        return { error: (err && err.message) || String(err) };
      }
    });
  }
  void context;
  void hasHoldFlag;
}
