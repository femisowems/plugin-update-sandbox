import { test } from 'node:test';
import * as assert from 'node:assert';
import * as zlib from 'zlib';
import {
  PluginInfo, createTar, createZip, crc32, diffFingerprints, dryRunReport,
  evaluateHealth, fingerprintPage, isSafeArchivePath, parseTar, profileAllows,
  rollbackSource, savedZipName, scheduleDue, snapshotDisplayName, transition,
} from '../src/engine';

const p = (slug: string, version: string, updateVersion?: string, extra: Partial<PluginInfo> = {}): PluginInfo => ({
  slug, version, updateVersion, updateAvailable: !!updateVersion, status: 'active', autoUpdate: false, ...extra,
});
const enc = new TextEncoder();

test('zip writer: stored entries, crc, central directory', () => {
  const zip = createZip([{ name: 'premium/premium.php', data: enc.encode('<?php // v1') }]);
  assert.strictEqual(new DataView(zip.buffer).getUint32(0, true), 0x04034b50);
  assert.ok(Buffer.from(zip).includes('premium/premium.php'));
  assert.strictEqual(crc32(enc.encode('123456789')), 0xcbf43926);
});

test('tar roundtrip + gzip compression + slip guard', () => {
  const entries = [
    { name: 'plugins/a/a.php', data: enc.encode('x'.repeat(5000)) },
    { name: 'themes/t/style.css', data: enc.encode('body{}') },
  ];
  const tar = createTar(entries);
  const back = parseTar(new Uint8Array(zlib.gunzipSync(zlib.gzipSync(Buffer.from(tar)))));
  assert.deepStrictEqual(back.map((e) => e.name), entries.map((e) => e.name));
  assert.strictEqual(back[0].data.length, 5000);
  assert.ok(zlib.gzipSync(Buffer.from(tar)).length < tar.length / 2);
  assert.strictEqual(isSafeArchivePath('../evil.php'), false);
  assert.strictEqual(isSafeArchivePath('/etc/passwd'), false);
  assert.strictEqual(isSafeArchivePath('plugins/a/a.php'), true);
});

test('rollback source prefers saved premium zip', () => {
  assert.deepStrictEqual(rollbackSource('/tmp/x.zip', 'premium', '1.0'), { kind: 'saved-zip', path: '/tmp/x.zip' });
  assert.deepStrictEqual(rollbackSource(undefined, 'akismet', '5.0'),
    { kind: 'wordpress-org', slug: 'akismet', version: '5.0' });
  assert.strictEqual(savedZipName('my plugin!', '1.0 beta'), 'my-plugin--1.0-beta.zip');
});

test('simulated update loop: healthy stays, broken rolls back, held skipped', () => {
  // Mirrors main.runUpdates decision logic with fake health outcomes.
  const plugins = [p('safe-one', '1.0', '1.0.1'), p('breaker', '2.0', '2.0.1'), p('major-one', '1.0', '2.0')];
  const healthAfter: Record<string, boolean> = { 'safe-one': true, breaker: false };
  const outcomes: Record<string, string> = {};
  for (const plugin of plugins) {
    let entry: any = {
      slug: plugin.slug, fromVersion: plugin.version, toVersion: plugin.updateVersion,
      category: 'standard', jump: 'patch', flags: [], state: 'pending',
    };
    if (plugin.slug === 'major-one') { outcomes[plugin.slug] = transition(entry, 'held', 'major').state; continue; }
    entry = transition(entry, 'updating'); entry = transition(entry, 'checking');
    const result = evaluateHealth([{
      label: 'home', url: 'http://x/', status: healthAfter[plugin.slug] ? 200 : 500,
      body: healthAfter[plugin.slug] ? '<html>ok</html>' : 'Fatal error',
    }]);
    outcomes[plugin.slug] = transition(entry, result.ok ? 'updated' : 'rolled-back').state;
  }
  assert.deepStrictEqual(outcomes, { 'safe-one': 'updated', breaker: 'rolled-back', 'major-one': 'held' });
});

test('profiles, pins, schedule, dry run', () => {
  const safe = p('classic-editor', '1.6.7', '1.7.0');
  const builder = p('elementor', '3.26.3', '4.4.3');
  assert.strictEqual(profileAllows('safe', safe, []), true);
  assert.strictEqual(profileAllows('safe', builder, []), false);
  assert.strictEqual(profileAllows('cautious', builder, []), true);
  assert.strictEqual(profileAllows('all-approved', safe, ['classic-editor']), false);
  assert.strictEqual(scheduleDue('off', undefined), false);
  assert.strictEqual(scheduleDue('daily', undefined), true);
  assert.strictEqual(scheduleDue('daily', new Date(Date.now() - 25 * 3600e3).toISOString()), true);
  assert.strictEqual(scheduleDue('weekly', new Date(Date.now() - 25 * 3600e3).toISOString()), false);
  const report = dryRunReport([safe, builder], ['elementor'], []);
  assert.strictEqual(report.updatesAvailable, 2);
  assert.deepStrictEqual(report.safe, ['classic-editor']);
  assert.deepStrictEqual(report.pinned, ['elementor']);
});

test('page fingerprint diff catches emptied page, ignores noise', () => {
  const before = fingerprintPage('<html><head><title>Shop</title></head><body><header>H</header><main>Buy great widgets today now</main><footer>F</footer></body></html>');
  const same = fingerprintPage('<html><head><title>Shop</title></head><body><header>H</header><main>Buy great widgets today now</main><footer>F</footer><script>var x=1</script></body></html>');
  const broken = fingerprintPage('<html><head><title>Error</title></head><body>Something went wrong</body></html>');
  assert.strictEqual(diffFingerprints(before, same).changed, false);
  const d = diffFingerprints(before, broken);
  assert.strictEqual(d.changed, true);
  assert.ok(d.notes.some((n) => n.includes('disappeared')));
});

test('snapshot display name is human friendly', () => {
  const name = snapshotDisplayName(new Date('2026-12-15T15:01:00'), undefined, 'before-updates');
  assert.ok(name.includes('Dec 15'));
  assert.ok(name.includes('before updates'));
  assert.strictEqual(snapshotDisplayName(new Date('2026-12-15T15:01:00'), 'pre-Elementor').endsWith('— pre-Elementor'), true);
});
