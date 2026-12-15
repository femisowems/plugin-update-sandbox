# Plugin Update Sandbox (for Local)

Snapshot-first, one-by-one WordPress **plugin** updates inside [Local](https://localwp.com),
with health checks, auto-rollback, revert/crash recovery, and a live-replication
runbook. By StarterDev. Plugins only — no AI layer, by design.

Born from a real update run (OMI Medical, 14 Dec 2026): Elementor 4.4.3 fatally
broke a LearnDash widget and had to be rolled back to 4.4.1, five premium
plugins were licence-blocked, and the run only became trustworthy because every
step was health-checked. This add-on automates that manual process.

## What it does

1. **Inventory** — `wp plugin list --format=json`: current/update versions, status,
   auto-update flags, licence/compatibility flags (major jump, non-wordpress.org
   update URI, no downloadable package, PHP/WP requirements).
2. **Snapshot** — `wp db export` + a copy of `wp-content` (cache/upgrade excluded)
   + `manifest.json`, stored outside the site root in
   `<site>/plugin-update-sandbox/<siteId>/snapshots/<timestamp>/`.
   **Updates are refused without a snapshot.**
3. **Ordered updates** — patch/minor first, major later (held unless approved);
   ecommerce, then LMS, then page-builder stacks last. One at a time, per-site lock.
4. **Health check after each** — home, wp-login, wp-admin, plus shop/cart/checkout
   (WooCommerce) and courses (LearnDash): HTTP status, fatal-string scan, empty-body
   (white screen) detection, and a `debug.log` diff. Compared against a pre-run
   baseline, so already-broken pages don't false-positive.
5. **Auto-rollback** — on health failure, reinstall the exact previous version
   (`wp plugin install <slug> --version=<prev> --force --skip-plugins --skip-themes`),
   re-check, and mark the plugin held/rolled-back with the reason.
6. **Version table + runbook** — old → new, updated/held/rolled-back/failed, and a
   markdown live-replication runbook with rollback points and a
   never-restore-over-live warning.
7. **Revert / crash mode** — per-plugin revert, whole-site restore to any snapshot
   (a safety snapshot of the current state is taken first), disable-plugin,
   safe-mode boot (mu-plugin guard that boots with no regular plugins active),
   and a `debug.log` tail viewer in the panel.

## Honest status (v0.1.0 MVP)

- ✅ Engine (ordering, version compare, health evaluation, state machine, flags,
  manifest, runbook) is pure TypeScript and unit-tested, including against a
  fixture built from the real OMI Dec 14 plugin inventory.
- ✅ TypeScript compiles clean; webpack builds `lib/main.js` + `lib/renderer.js`.
- ⚠️ **Not yet run inside a real Local install.** Local's add-on API docs are stale
  and the platform is deprioritised, so all Local touch points sit behind a
  defensive adapter (`cradle.wpCli.run(site, [...])`, `addIpcAsyncListener`,
  `siteInfoToolsItem` panel tab, modelled on `getflywheel/local-addon-instant-reload`).
  First real-Local run is the Phase 0 spike: verify the panel tab appears, WP-CLI
  inventory returns, and a snapshot/update/rollback cycle works on a throwaway site.
- ⚠️ Premium-plugin rollback currently uses wordpress.org reinstall; capturing a
  saved premium zip before updating is Phase 2. Licence-blocked plugins are
  detected and held, never bypassed.
- ⚠️ Snapshot `wp-content` is a file copy, not a compressed archive; large sites
  (OMI's export was 654 MB) will be slow. Incremental/compressed snapshots are Phase 2/3.
- ⚠️ DB schema migrations from a bad update may not be undone by file/version
  rollback — whole-snapshot restore is the escalation path (the UI says so).
- ❌ No visual diff, scheduled dry runs, profiles/pins UI, or staging-zip export yet
  (later phases). No telemetry, no network calls except health probes to the local site.

## Develop

Requires Node 18+ (developed on Node 24; note `create-local-addon` is broken on
Node 24, so this add-on was scaffolded manually from `local-addon-instant-reload`).

```bash
npm install
npm test          # engine unit tests (node:test)
npm run typecheck # tsc --noEmit
npm run build     # webpack -> lib/main.js + lib/renderer.js
npm run watch     # rebuild on change while developing in Local
```

## Install into Local (manual, until library submission)

1. `npm install && npm run build`
2. Symlink or copy this folder into Local's add-ons directory:
   - macOS: `~/Library/Application Support/Local/addons/plugin-update-sandbox`
   - Windows: `%AppData%\Local\addons\plugin-update-sandbox`
   - Linux: `~/.config/Local/addons/plugin-update-sandbox`
3. Restart Local, enable **Plugin Update Sandbox** under Add-ons, open a site,
   and use the **Update Sandbox** tab. Start the site first — inventory and
   health checks need it running.

For a distributable tarball: `npm pack` (ships `lib/`, `package.json`,
`README.md`, `icon.svg`).

## Safety rules baked in

- No snapshot → no update run. Per-site lock → no overlapping operations.
- Major jumps and licence-blocked plugins are held unless explicitly approved.
- Whole-site revert requires confirmation and snapshots the current state first.
- Safe mode is a single mu-plugin file you can delete by hand if anything wedges.

## Licence

MIT. Not affiliated with or endorsed by WP Engine / Local.
