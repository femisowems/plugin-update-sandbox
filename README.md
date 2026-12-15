# Plugin Update Sandbox (for Local)

Snapshot-first, one-by-one WordPress **plugin** updates inside [Local](https://localwp.com),
with health checks, auto-rollback, revert/crash recovery, and a live-replication
runbook. By StarterDev. Plugins only — no AI layer, by design.

**Current version: v0.2.2**

![Plugin Update Sandbox panel in Local (generic demo)](docs/screenshot.svg)

*Generic demo screenshot — no real site data.*

**Download:** [latest release](https://github.com/femisowems/plugin-update-sandbox/releases/latest) — install the `.tgz` via Local → Add-ons → Installed → Install from disk (do not unzip).

Plugin updates can break a site in ways that only show up after the fact — a
page-builder update that fatals an LMS widget, premium plugins that can't
update without a licence, a white screen with no obvious culprit. This add-on
makes the careful manual process automatic: snapshot first, update one plugin
at a time, health-check after each, and roll back the one that breaks.

## Features at a glance

- **Plugin inventory** — lists every plugin with its current and available
  versions, status, and plain-English warnings, so you can see what needs
  updating and what is risky before touching anything. Search and filters
  help you focus on updates, safe updates, holds, or active/inactive plugins.
- **Snapshot first** — saves a compressed copy of the database and
  `wp-content` before updates, with a human-readable name, optional label and
  description, and expandable details. Updates are blocked until a snapshot
  exists, so there is always a way back.
- **Safe update order** — updates plugins one at a time, with lower-risk
  patch/minor updates first and ecommerce, LMS, and page-builder stacks last,
  so a failure is isolated to one plugin instead of a whole batch.
- **Flexible update choices** — update one plugin from its row, tick several
  and update the selection, run **Update safe only** for low-risk updates, or
  update everything one-by-one. Each route uses the same snapshot, health
  check, and rollback protection.
- **Health checks** — after each update, checks the home page, login, admin,
  and relevant shop/course pages for errors, white screens, slow responses,
  redirects, and new `debug.log` entries. Results are compared with the
  pre-update baseline, and route details show exactly what changed.
- **Auto-rollback** — if an update breaks the health check, that plugin is
  restored to its exact previous version (using a saved copy captured before
  the update, which also covers premium plugins) while successful updates
  stay in place.
- **Major-jump and licence holds** — large version jumps and plugins without
  a downloadable update package are held for your decision instead of being
  updated silently. Greyed-out buttons stay clickable and explain what you
  need to do first, with one-click fixes where possible.
- **Crash recovery** — revert a single plugin, restore a whole-site snapshot,
  disable a problem plugin, boot in safe mode with regular plugins disabled,
  or read the `debug.log` tail in the panel to find the culprit.
- **Auto-update controls** — choose Safe, Cautious, or All-approved profiles,
  pin plugins that should never batch/auto-update, set per-plugin auto-update,
  and schedule daily/weekly dry runs while Local is open. A dry run reports
  what would happen without changing the site.
- **Version table and activity log** — records what updated, was held, failed,
  or rolled back, with from/to versions and reasons, so the run is easy to
  review afterwards.
- **Page fingerprint diff** — compares page titles, visible text, and
  structure before and after each update and notes content/layout changes the
  health check alone might miss (text/structure, not pixel comparison).
- **Staging export and live runbook** — exports a Local-shaped staging bundle
  plus step-by-step instructions for repeating the verified updates on the
  live site, including rollback points and a warning never to restore the
  local snapshot over live.

## Getting started

![Annotated Plugin Update Sandbox panel with numbered steps](docs/screenshot-annotated.svg)

![Animated walkthrough](docs/walkthrough-animated.svg)

1. **Install** — download the `.tgz` from the [latest release](https://github.com/femisowems/plugin-update-sandbox/releases/latest) (do not unzip); in Local go to **Add-ons → Installed → Install from disk**, select it, and toggle **Plugin Update Sandbox** on.
2. **Open the panel** — start a site in Local and open **Tools → Update Sandbox**, then **Refresh inventory**.
3. **① Take a snapshot** — updates stay blocked until a compressed snapshot exists. Give it a label like “before updates” if you like.
4. **② Update** — run **Update safe only**, tick plugins and **Update selected**, update **all one-by-one**, or update a single plugin from its row. Major jumps need **Approve major jumps** ticked first.
5. **③ Review holds** — major-jump, licence and critical-stack notes explain what is held and why; click a greyed-out button and it tells you what to do.
6. **④ Verify** — check **Health: OK**, open route details if anything fails, and review the version table. Revert a plugin or restore the snapshot if anything looks wrong.
7. **Ship it** — export the staging bundle / live-replication runbook and repeat the verified updates on live, after a fresh live backup. Never restore the local snapshot over a live site.

## What it does

1. **Inventory** — `wp plugin list --format=json`: current/update versions, status,
   auto-update flags, licence/compatibility flags (major jump, non-wordpress.org
   update URI, no downloadable package, PHP/WP requirements).
2. **Snapshot** — `wp db export` + compressed `wp-content.tar.gz`
   (cache/upgrade excluded) + `manifest.json`, stored outside the site root in
   `<site>/plugin-update-sandbox/<siteId>/snapshots/<timestamp>/`.
   Snapshots get human names ("Dec 15, 3:01 PM — before updates"), optional
   label/description, and expandable details (plugin count/list, WP version,
   compressed/raw size, trigger). **Updates are refused without a snapshot.**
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
5. **Auto-rollback** — before each update the plugin's current files are captured
   as a saved zip, so rollback reinstalls that exact copy (premium-safe) and
   only falls back to wordpress.org `--version=<prev>` when no zip exists.
   Re-checks health and marks the plugin held/rolled-back with the reason.
   Page fingerprints (title, visible text, structural tags) are compared
   before/after and noted on the run — a content/layout diff, not pixels.
6. **Version table + runbook** — old → new, updated/held/rolled-back/failed, and a
   markdown live-replication runbook with rollback points and a
   never-restore-over-live warning.
7. **Profiles, pins, scheduling** — Safe / Cautious / All-approved batch
   profiles, per-plugin pins (never batch/auto-updated), daily/weekly scheduled
   dry runs while Local is open (auto-update only if that toggle is on and a
   snapshot exists), a manual Dry run button, and a staging-bundle export
   (Local-shaped `app/public` + `app/sql/local.sql` zip + runbook).
8. **Revert / crash mode** — per-plugin revert, whole-site restore to any snapshot
   (a safety snapshot of the current state is taken first), disable-plugin,
   safe-mode boot (mu-plugin guard that boots with no regular plugins active),
   and a `debug.log` tail viewer in the panel.

## Status

- ✅ Engine (ordering, version compare, health evaluation, state machine, flags,
  manifest, runbook, archive, fingerprint, scheduling, profiles) is pure
  TypeScript and unit-tested (18 tests), including a simulated
  update/rollback/held loop and archive round-trips.
- ✅ TypeScript compiles clean; webpack builds `lib/main.js` + `lib/renderer.js`.
- ✅ Installed and run inside a real Local install: panel renders in Tools,
  WP-CLI plugin inventory returns, snapshots are taken successfully, and
  **health checks now report OK on a working site** (v0.1.2 redirect/router
  fix confirmed in Local, with per-route detail in the panel).
- ✅ v0.2.0: saved premium-zip capture before update + zip-first rollback,
  compressed `wp-content.tar.gz` snapshots (old copy snapshots still restore),
  human snapshot names/labels/details, profiles + pins, scheduled/manual dry
  runs, page-fingerprint diff notes, staging-bundle export.
- ✅ v0.2.1: panel cleanup — primary update actions first, secondary
  actions/settings tucked into collapsible sections, simpler inventory
  notes/badges, compact Auto/Pin toggles. No features removed.
- ✅ v0.2.2: richer add-on detail page — fuller description, keywords,
  homepage/repository/issues links, larger icon glyph on the tile.
- ⚠️ A full update + auto-rollback cycle on a healthy site is still not proven
  end-to-end in Local (logic is unit-tested; the live run is the remaining
  proof). Test on a throwaway site first.
- ⚠️ Fingerprint diff is text/structure, not a pixel screenshot diff (no
  browser in the add-on). Staging-bundle Local import is modelled on Local
  exports, not yet proven by an actual import. Scheduled runs only fire while
  Local is open.
- ⚠️ DB schema migrations from a bad update may not be undone by file/version
  rollback — whole-snapshot restore is the escalation path (the UI says so).
- ❌ No pixel visual diff or incremental snapshots yet. No telemetry, no
  network calls except health probes to the local site.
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
