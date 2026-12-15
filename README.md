# Plugin Update Sandbox (for Local)

Snapshot-first, one-by-one WordPress **plugin** updates inside [Local](https://localwp.com),
with health checks, auto-rollback, revert/crash recovery, and a live-replication
runbook. By StarterDev. Plugins only — no AI layer, by design.

Plugin updates can break a site in ways that only show up after the fact — a
page-builder update that fatals an LMS widget, premium plugins that can't
update without a licence, a white screen with no obvious culprit. This add-on
makes the careful manual process automatic: snapshot first, update one plugin
at a time, health-check after each, and roll back the one that breaks.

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
   Or update a **single plugin** from its inventory row — same snapshot
   requirement, health check, auto-rollback, and major-jump approval.
   Inventory shows human plugin names (slug underneath), search + filters
   (updates/safe/held/active/inactive), tick-box **bulk-selected** updates,
   and **Update safe only** (active patch/minor, no holds, non-critical
   stack) as the one-click batch. Flags carry plain-English labels with
   explanations on hover; an activity log records the session. Greyed-out
   buttons and held checkboxes stay clickable — clicking one pops up exactly
   what is needed first (take a snapshot, approve major jumps, fix a
   licence/package hold, tick a plugin, or wait for the running task), with
   one-click actions for the snapshot and major-approval steps.
4. **Health check after each** — home, wp-login, wp-admin, plus shop/cart/checkout
   (WooCommerce) and courses (LearnDash): HTTP status, fatal-string scan, empty-body
   (white screen) detection, and a `debug.log` diff. Compared against a pre-run
   baseline, so already-broken pages don't false-positive. The panel's expandable
   route-details table shows per-route status code, response time (ms), redirect
   chain, final URL, body size, problems, and baseline comparison (previous
   status, ms delta, status-changed / already-broken) — manual checks compare
   against the previous check.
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

## Status (MVP)

- ✅ Engine (ordering, version compare, health evaluation, state machine, flags,
  manifest, runbook) is pure TypeScript and unit-tested, including against a
  fixture built from a realistic large-site plugin inventory.
- ✅ TypeScript compiles clean; webpack builds `lib/main.js` + `lib/renderer.js`.
- ✅ Installed and run inside a real Local install: panel renders in Tools,
  WP-CLI plugin inventory returns, and snapshots are taken successfully.
- ⚠️ Health checks false-positived on working sites (empty-body reports);
  a fix is in v0.1.2, pending retest in Local.
- ⚠️ A full update + auto-rollback cycle on a healthy site is not yet proven
  end-to-end. Test on a throwaway site first.
- ⚠️ Premium-plugin rollback currently uses wordpress.org reinstall; capturing a
  saved premium zip before updating is Phase 2. Licence-blocked plugins are
  detected and held, never bypassed.
- ⚠️ Snapshot `wp-content` is a file copy, not a compressed archive; large sites
  (hundreds of MB) will be slow. Incremental/compressed snapshots are Phase 2/3.
- ⚠️ DB schema migrations from a bad update may not be undone by file/version
  rollback — whole-snapshot restore is the escalation path (the UI says so).
- ❌ No visual diff, scheduled dry runs/auto-update scheduling, profiles/pins UI,
  or staging-zip export yet (later phases). No telemetry, no network calls
  except health probes to the local site.
- ⚠️ Local's add-on API docs are stale and the platform is deprioritised, so all
  Local touch points sit behind a defensive adapter (`cradle.wpCli.run(site, [...])`,
  `addIpcAsyncListener`, panel tab modelled on `getflywheel/local-addon-instant-reload`).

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
