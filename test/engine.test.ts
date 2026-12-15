import { test } from 'node:test';
import * as http from 'http';
import { probe } from '../src/probe';
import * as assert from 'node:assert';
import {
  PluginInfo, assessPlugin, categorize, classifyJump, compareVersions,
  createManifest, diffDebugLog, evaluateHealth, generateRunbook,
  batchBlockReasons, displayName, filterPlugins, flagLabel, healthDetails, healthProbePaths, isSafeUpdate,
  pluginUpdateBlockReasons,
  orderForUpdate, parsePluginList, probeUrl,
  resolveSiteBaseUrl, transition,
  validateManifest, versionTable,
} from '../src/engine';

const p = (slug: string, version: string, updateVersion?: string, extra: Partial<PluginInfo> = {}): PluginInfo => ({
  slug, version, updateVersion, updateAvailable: !!updateVersion,
  status: 'active', autoUpdate: false, ...extra,
});

test('version compare + jump classification', () => {
  assert.strictEqual(compareVersions('4.4.1', '4.4.3'), -1);
  assert.strictEqual(compareVersions('7.0', '7.0.0'), 0);
  assert.strictEqual(compareVersions('2.10.1', '3.9.3'), -1);
  assert.strictEqual(classifyJump('4.4.1', '4.4.3'), 'patch');
  assert.strictEqual(classifyJump('6.8.11', '6.8.13.1'), 'patch');
  assert.strictEqual(classifyJump('4.1.1', '4.2.0'), 'minor');
  assert.strictEqual(classifyJump('2.10.1', '3.9.3'), 'major');
  assert.strictEqual(classifyJump('1.0', '1.0'), 'none');
});

test('ordering: patch/minor first, major later, builder/LMS/ecommerce last', () => {
  const ordered = orderForUpdate([
    p('elementor', '4.4.1', '4.4.3'),
    p('sfwd-lms', '3.4.1', '3.5.0'),
    p('woocommerce', '10.7.1', '10.8.0'),
    p('akismet', '5.3', '6.0'),
    p('redirection', '5.10.1', '5.10.2'),
    p('classic-editor', '1.7.0', '1.8.0'),
    p('inactive-thing', '1.0', '1.0.1', { status: 'inactive' }),
    p('up-to-date', '1.0'),
  ]).map((x) => x.slug);
  assert.deepStrictEqual(ordered, [
    'redirection', 'classic-editor', 'akismet', // standard: patch, minor, major
    'woocommerce', 'sfwd-lms', 'elementor',     // ecommerce, LMS, builder last
  ]);
  assert.strictEqual(categorize('jet-engine'), 'page-builder');
  assert.strictEqual(categorize('learndash-woocommerce'), 'lms');
});

test('flags: major jump, premium update URI, no package, php requirement', () => {
  const flags = assessPlugin(p('jet-engine', '2.10.1', '3.9.3', {
    updateUri: 'https://crocoblock.com', hasPackage: false, requiresPhp: '8.4',
  }), { phpVersion: '8.2' });
  const codes = flags.map((f) => f.code);
  assert.ok(codes.includes('major-jump'));
  assert.ok(codes.includes('non-wordpress-org-update-uri'));
  assert.ok(codes.includes('no-update-package'));
  assert.ok(codes.includes('php-requirement'));
  assert.ok(flags.some((f) => f.severity === 'hold'));
  const clean = assessPlugin(p('redirection', '5.10.1', '5.10.2', { updateUri: 'https://wordpress.org/plugins/redirection' }));
  assert.deepStrictEqual(clean, []);
});

test('health: 500 + fatal body + new debug fatal fail; baseline-broken is warning only', () => {
  const bad = evaluateHealth(
    [{ label: 'home', url: 'http://x.test/', status: 500, body: 'Fatal error: boom' }],
    { debugLogBefore: 'old line', debugLogAfter: 'old line\n[15-Dec] PHP Fatal error: Uncaught Error in widget.php' },
  );
  assert.strictEqual(bad.ok, false);
  assert.ok(bad.failures.length >= 2);
  const delta = evaluateHealth(
    [{ label: 'courses', url: 'http://x.test/courses/', status: 500 }],
    { baseline: [{ label: 'courses', url: 'http://x.test/courses/', status: 500 }] },
  );
  assert.strictEqual(delta.ok, true);
  assert.strictEqual(delta.warnings.length, 1);
  const good = evaluateHealth([{ label: 'home', url: 'http://x.test/', status: 200, body: '<html>ok</html>' }]);
  assert.strictEqual(good.ok, true);
  assert.deepStrictEqual(diffDebugLog('a\nb', 'a\nb\nc'), ['c']);
  assert.ok(healthProbePaths(['woocommerce', 'sfwd-lms']).map((x) => x.label).includes('checkout'));
  assert.ok(healthProbePaths(['sfwd-lms']).map((x) => x.label).includes('courses'));
});

test('state machine rejects illegal transitions', () => {
  const entry = {
    slug: 'x', fromVersion: '1.0', toVersion: '1.1', category: 'standard' as const,
    jump: 'minor' as const, flags: [], state: 'pending' as const,
  };
  assert.strictEqual(transition(entry, 'updating').state, 'updating');
  assert.throws(() => transition(entry, 'updated'), /Invalid plugin state transition/);
});

test('inventory parsing (WP-CLI JSON) + manifest + runbook', () => {
  const plugins = parsePluginList(JSON.stringify([
    { name: 'elementor', status: 'active', update: 'available', version: '4.4.1', update_version: '4.4.3', auto_update: 'off' },
    { name: 'classic-editor', status: 'active', update: 'none', version: '1.7.0', update_version: '', auto_update: 'on' },
  ]));
  assert.strictEqual(plugins[0].updateAvailable, true);
  assert.strictEqual(plugins[1].autoUpdate, true);

  const manifest = createManifest({
    siteId: 's1', dbFile: '/tmp/db.sql', wpContentDir: '/tmp/wp-content',
    fileCount: 3, totalBytes: 1024, plugins,
  });
  assert.strictEqual(validateManifest(manifest).ok, true);
  assert.strictEqual(validateManifest({}).ok, false);

  const run = {
    id: 'r1', siteId: 's1', siteName: 'Example Site', snapshotId: manifest.id,
    startedAt: '2026-12-15T00:00:00Z', finishedAt: '2026-12-15T00:10:00Z',
    entries: [
      { slug: 'redirection', fromVersion: '5.10.1', toVersion: '5.10.2', category: 'standard' as const, jump: 'patch' as const, flags: [], state: 'updated' as const },
      { slug: 'elementor', fromVersion: '4.4.1', toVersion: '4.4.3', category: 'page-builder' as const, jump: 'patch' as const, flags: [], state: 'rolled-back' as const, reason: 'Health check failed', healthFailures: ['home: HTTP 500'] },
    ],
  };
  const md = generateRunbook(run);
  assert.match(md, /Never restore a local snapshot\/export over the live site/);
  assert.match(md, /redirection.*5\.10\.1 -> 5\.10\.2/);
  assert.match(md, /Do NOT update on live yet[\s\S]*elementor/);
  assert.strictEqual(versionTable(run)[1].to, '4.4.1');
});

/**
 * Large-site fixture modelled on a realistic builder + LMS + ecommerce
 * inventory. hasPackage:false = licence-blocked premium plugin.
 */
test('large-site fixture: ordering + holds', () => {
  const site: PluginInfo[] = [
    p('advanced-custom-fields', '6.8.11', '6.8.13.1'),
    p('code-snippets', '4.1.1', '4.2.0'),
    p('elementor', '4.4.1', '4.4.3'), // builder updates can break dependents; must go last
    p('formidable', '7.0', '7.2'),
    p('formidable-pro', '7.0.1', '7.2'),
    p('post-types-order', '2.4', '2.6.2'),
    p('powerpack-lite-for-elementor', '3.2.3', '3.3.1'),
    p('jet-elements', '2.6.1', '2.9.3', { hasPackage: false }),
    p('jet-engine', '2.10.1', '3.9.3', { hasPackage: false }), // major + builder + licence
    p('design-upgrade-pro-learndash', '2.17', '2.30.3', { hasPackage: false }),
    p('wc-chitchats-shipping-pro', '1.10.30', '2.1.16', { hasPackage: false }),
    p('sfwd-lms', '3.4.1.1'), // no update: excluded
    p('woocommerce', '10.7.1', undefined, { status: 'inactive' }),
  ];
  const ordered = orderForUpdate(site).map((x) => x.slug);
  // Standard patch/minor first...
  assert.strictEqual(ordered[0], 'advanced-custom-fields');
  // ...page-builder stack last, Elementor after the other builder plugins it can break.
  assert.ok(ordered.indexOf('elementor') > ordered.indexOf('formidable'));
  assert.ok(ordered.indexOf('elementor') > ordered.indexOf('wc-chitchats-shipping-pro'));
  assert.strictEqual(ordered[ordered.length - 1], 'jet-engine'); // builder + major = very last
  assert.ok(!ordered.includes('sfwd-lms'));

  const jetFlags = assessPlugin(site.find((x) => x.slug === 'jet-engine')!);
  assert.ok(jetFlags.some((f) => f.code === 'major-jump' && f.severity === 'hold'));
  assert.ok(jetFlags.some((f) => f.code === 'no-update-package' && f.severity === 'hold'));
  // Elementor 4.4.1 -> 4.4.3 is only a patch jump, so no major hold — the
  // protection is ordering-last + health check + auto-rollback.
  const elFlags = assessPlugin(site.find((x) => x.slug === 'elementor')!);
  assert.ok(!elFlags.some((f) => f.severity === 'hold'));
  assert.ok(elFlags.some((f) => f.code === 'critical-category'));
});

test('health false positives: redirects, router-mode URLs, baseline empty body', async () => {
  // 302 with empty body (wp-admin -> wp-login) is not a white screen.
  assert.strictEqual(evaluateHealth([
    { label: 'wp-admin', url: 'http://x.local/wp-admin/', status: 302, body: '' },
  ]).ok, true);
  // A real 200 white screen still fails...
  assert.strictEqual(evaluateHealth([
    { label: 'home', url: 'http://x.local/', status: 200, body: '  ' },
  ]).ok, false);
  // ...unless it was already like that in the baseline (delta-only).
  const delta = evaluateHealth(
    [{ label: 'home', url: 'http://x.local/', status: 200, body: '' }],
    { baseline: [{ label: 'home', url: 'http://x.local/', status: 200, body: '' }] },
  );
  assert.strictEqual(delta.ok, true);
  assert.strictEqual(delta.warnings.length, 1);

  // site.url wins: localhost router mode port + https are preserved.
  assert.strictEqual(resolveSiteBaseUrl({ url: 'http://localhost:10003/', domain: 'x.local' }), 'http://localhost:10003');
  assert.strictEqual(resolveSiteBaseUrl({ url: 'https://x.local/' }), 'https://x.local');
  assert.strictEqual(resolveSiteBaseUrl({ domain: 'x.local' }), 'http://x.local');
  assert.strictEqual(resolveSiteBaseUrl({ domain: 'localhost', httpPort: 10004 }), 'http://localhost:10004');
  assert.strictEqual(resolveSiteBaseUrl({ host: 'localhost', ports: { http: [10005] } }), 'http://localhost:10005');
  assert.strictEqual(resolveSiteBaseUrl({ domain: 'x.local:8443', ssl: true }), 'https://x.local:8443');
  assert.strictEqual(probeUrl('http://localhost:10003/', '/wp-login.php'), 'http://localhost:10003/wp-login.php');

  // Probe follows the redirect chain to the real page.
  const server = http.createServer((req, res) => {
    if (req.url === '/wp-admin/') { res.writeHead(302, { Location: '/wp-login.php?redirect_to=%2Fwp-admin%2F' }); res.end(); }
    else if (req.url && req.url.startsWith('/wp-login.php')) { res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<html>login</html>'); }
    else { res.writeHead(404); res.end('nope'); }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const addr = server.address() as { port: number };
    const result = await probe(`http://127.0.0.1:${addr.port}/wp-admin/`, 'wp-admin');
    assert.strictEqual(result.status, 200);
    assert.match(result.body || '', /login/);
    assert.strictEqual(result.redirects?.length, 1);
    assert.strictEqual(result.redirects?.[0].status, 302);
    assert.match(result.finalUrl || '', /wp-login\.php/);
    assert.ok((result.durationMs ?? -1) >= 0);
    assert.ok((result.bodyBytes ?? 0) > 0);
    assert.strictEqual(evaluateHealth([result]).ok, true);
  } finally {
    server.close();
  }
});

test('display names, safe selection, search/filter, flag labels', () => {
  assert.strictEqual(displayName(p('all-in-one-wp-migration', '7.87')), 'All In One WP Migration');
  assert.strictEqual(displayName({ slug: 'elementor', title: 'Elementor Website Builder' }),
    'Elementor Website Builder');
  assert.strictEqual(displayName({ slug: 'x', title: 'Forms &amp; More' }), 'Forms & More');
  // Safe: active patch/minor, standard stack, no holds.
  assert.strictEqual(isSafeUpdate(p('classic-editor', '1.6.7', '1.7.0')), true);
  assert.strictEqual(isSafeUpdate(p('elementor', '3.26.3', '3.26.4')), false); // builder stack
  assert.strictEqual(isSafeUpdate(p('metform', '3.9.2', '4.3.9')), false); // major jump
  assert.strictEqual(isSafeUpdate(p('jet-engine', '2.10.1', '2.10.2', { hasPackage: false })), false);
  assert.strictEqual(isSafeUpdate(p('classic-editor', '1.6.7', '1.7.0', { status: 'inactive' })), false);
  const list = [
    { ...p('classic-editor', '1.6.7', '1.7.0', { title: 'Classic Editor' }), flags: assessPlugin(p('classic-editor', '1.6.7', '1.7.0')) },
    { ...p('elementor', '3.26.3', '4.4.3', { title: 'Elementor' }), flags: assessPlugin(p('elementor', '3.26.3', '4.4.3')) },
    { ...p('akismet', '5.3'), flags: [] },
  ];
  assert.deepStrictEqual(filterPlugins(list, 'classic').map((x) => x.slug), ['classic-editor']);
  assert.deepStrictEqual(filterPlugins(list, '', 'safe').map((x) => x.slug), ['classic-editor']);
  assert.deepStrictEqual(filterPlugins(list, '', 'held').map((x) => x.slug), ['elementor']);
  assert.deepStrictEqual(filterPlugins(list, '', 'updates').map((x) => x.slug),
    ['classic-editor', 'elementor']);
  assert.strictEqual(flagLabel('major-jump'), 'Major jump — needs approval');
  // Title round-trips through WP-CLI parsing.
  const parsed = parsePluginList(JSON.stringify([
    { name: 'classic-editor', title: 'Classic Editor', status: 'active', update: 'available', version: '1.6.7', update_version: '1.7.0', auto_update: 'off' },
  ]));
  assert.strictEqual(parsed[0].title, 'Classic Editor');
});

test('blocked-button reasons: snapshot + major + licence all explained', () => {
  const flags = assessPlugin(p('jet-engine', '2.10.1', '3.9.3', { hasPackage: false }));
  const reasons = pluginUpdateBlockReasons({ hasSnapshot: false, approveMajor: false, flags });
  assert.deepStrictEqual(reasons.map((r) => r.action), ['snapshot', 'approve-major', 'licence']);
  assert.match(reasons[0].detail, /snapshot/i);
  assert.match(reasons[1].detail, /Approve major jumps/);
  assert.match(reasons[2].detail, /licence/i);
  // Snapshot taken + major approved: only the licence hold remains.
  assert.deepStrictEqual(
    pluginUpdateBlockReasons({ hasSnapshot: true, approveMajor: true, flags }).map((r) => r.action),
    ['licence']);
  // Ready plugin: no reasons, button acts normally.
  assert.deepStrictEqual(pluginUpdateBlockReasons({
    hasSnapshot: true, approveMajor: false,
    flags: assessPlugin(p('classic-editor', '1.6.7', '1.7.0')),
  }), []);
  // Busy explains itself too.
  assert.strictEqual(pluginUpdateBlockReasons({
    hasSnapshot: true, approveMajor: true, flags: [], busy: 'snapshot',
  })[0].action, 'wait');
  // Batch: no snapshot + nothing selected = both steps listed.
  assert.deepStrictEqual(batchBlockReasons({
    hasSnapshot: false, count: 0, emptyTitle: 'Tick at least one plugin', emptyDetail: 'Tick…',
  }).map((r) => r.code), ['no-snapshot', 'nothing-to-update']);
  assert.deepStrictEqual(batchBlockReasons({
    hasSnapshot: true, count: 2, emptyTitle: 'x', emptyDetail: 'y',
  }), []);
});

test('health details: per-route status/ms/redirects/baseline comparison', () => {
  const baseline = [
    { label: 'home', url: 'http://x.local/', status: 200, body: '<html>ok</html>', durationMs: 40, redirects: [] },
    { label: 'wp-admin', url: 'http://x.local/wp-admin/', status: 500, body: 'err', durationMs: 90, redirects: [] },
  ];
  const current = [
    { label: 'home', url: 'http://x.local/', finalUrl: 'http://x.local/', status: 200, body: '<html>ok</html>', durationMs: 65, redirects: [] },
    {
      label: 'wp-admin', url: 'http://x.local/wp-admin/', finalUrl: 'http://x.local/wp-login.php',
      status: 500, body: 'err', durationMs: 120,
      redirects: [{ url: 'http://x.local/wp-admin/', status: 302, location: 'http://x.local/wp-login.php' }],
    },
    { label: 'shop', url: 'http://x.local/shop/', status: 503, body: '', durationMs: 10, redirects: [] },
  ];
  const details = healthDetails(current, baseline);
  assert.strictEqual(details[0].state, 'ok');
  assert.strictEqual(details[0].baseline?.deltaMs, 25);
  assert.strictEqual(details[0].baseline?.statusChanged, false);
  // Already broken in baseline -> warning, with redirect chain preserved.
  assert.strictEqual(details[1].state, 'warning');
  assert.strictEqual(details[1].redirectCount, 1);
  assert.strictEqual(details[1].baseline?.wasBroken, true);
  assert.strictEqual(details[1].baseline?.deltaMs, 30);
  // New failure, no baseline row.
  assert.strictEqual(details[2].state, 'failure');
  assert.strictEqual(details[2].baseline, undefined);
  assert.ok(details[2].problems.some((x) => x.includes('503')));
});
