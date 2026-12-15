# Plugin Update Sandbox — Local Add-on Library listing

## Overview
![Annotated Plugin Update Sandbox panel with numbered steps](screenshot-annotated.svg)

![Animated walkthrough](walkthrough-animated.svg)

Update WordPress plugins safely, one at a time. Plugin Update Sandbox snapshots your site first, updates plugins in a safe order (page builders, LMS and ecommerce last), health-checks home, login and admin after every update, and automatically rolls back the one plugin that breaks — keeping the rest updated.

### Features
- Per-plugin, selected, safe-only and all-at-once (one-by-one) updates
- Snapshot-first: updates are refused until a compressed snapshot exists
- Health checks after every update, with per-route detail and baseline comparison
- Auto-rollback to the exact previous version (saved premium zip first)
- Major-jump and licence holds, explained in plain English
- Crash recovery, safe mode, debug-log viewer, one-click snapshot restore
- Auto-update policy, profiles (Safe/Cautious/All-approved) and per-plugin pins
- Scheduled dry runs while Local is open
- Staging export with a live-replication runbook

### Getting started
1. **Install** — Add-ons → Installed → Install from disk, select the release `.tgz` (do not unzip), toggle **Plugin Update Sandbox** on.
2. **Open the panel** — start a site, open **Tools → Update Sandbox**, then **Refresh inventory**.
3. **① Take a snapshot** — updates stay blocked until a compressed snapshot exists.
4. **② Update** — **Update safe only**, **Update selected**, **all one-by-one**, or one plugin from its row; tick **Approve major jumps** for major versions.
5. **③ Review holds** — notes explain major-jump/licence/critical-stack holds; greyed-out buttons explain what to do when clicked.
6. **④ Verify** — check health and the version table; revert a plugin or restore the snapshot if needed.
7. **Ship it** — export the staging bundle/runbook and repeat on live after a fresh live backup. Never restore the local snapshot over live.

Plugins only.

## Screenshots
![Annotated panel with numbered steps](screenshot-annotated.svg)

![Animated walkthrough](walkthrough-animated.svg)

![Plugin Update Sandbox panel](screenshot.svg)

*Generic demo screenshot — no real site data. Banner: `assets/banner/banner-c-1200x630.png` in the repository.*

## Release notes
Latest release: https://github.com/femisowems/plugin-update-sandbox/releases/latest
Full history: [CHANGELOG.md](../CHANGELOG.md).

## Details
- **Version:** 0.2.2
- **Tested up to:** Local 9.x (`engines.local-by-flywheel >=9.1.1`); installed and run in a real Local install — panel, inventory, snapshots and health checks verified
- **Local requirement:** Local >= 9.1.1
- **Works offline:** Yes for inventory/snapshots/health checks against the local site; plugin updates themselves need network access to download packages, as with any WordPress update
- **Account required:** No — no account, no telemetry, no network calls except health probes to the local site and WordPress plugin downloads
- **License:** MIT
- **Repository:** https://github.com/femisowems/plugin-update-sandbox
- **Issues:** https://github.com/femisowems/plugin-update-sandbox/issues
- **Developed by:** StarterDev
