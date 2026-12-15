# Plugin Update Sandbox v0.2.2

Snapshot-first, one-by-one WordPress plugin updates inside Local, with health checks, auto-rollback, revert/crash recovery, and a live-replication runbook. By StarterDev. Plugins only.

![Annotated panel with numbered steps](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot-annotated.svg)

![Animated walkthrough](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/walkthrough-animated.svg)

*Generic demo screenshot — no real site data.*

## Install

Download `plugin-update-sandbox-0.2.2.tgz` from this release (do not unzip), then in Local: **Add-ons → Installed → Install from disk**, select the `.tgz`, toggle **Plugin Update Sandbox** on, open a site and go to **Tools → Update Sandbox**.

SHA-256: `7f9a8cb1d974f25230856ca458e90d135e1a214e7c426a8cb070d293711533ef`

## Highlights

- Snapshot-first: updates refused until a compressed snapshot exists; human snapshot names, labels and details
- Per-plugin, selected, safe-only and all-at-once (one-by-one) updates, safe ordering (page builders/LMS/ecommerce last)
- Health checks after every update with per-route detail and baseline comparison
- Auto-rollback to the exact previous version (saved premium zip first)
- Major-jump and licence holds, blocked buttons explain themselves with one-click fixes
- Crash recovery, safe mode, debug-log viewer, one-click snapshot restore
- Auto-update policy, profiles (Safe/Cautious/All-approved), per-plugin pins, scheduled dry runs
- Staging export with a live-replication runbook
- Cleaned-up panel (v0.2.1) and richer add-on detail page / library listing (v0.2.2)

## Honest status

MVP tested in a real Local install: panel, inventory, snapshots and health checks verified. Full update + auto-rollback on a healthy site is unit/simulated-tested; test on a throwaway site first. Fingerprint diff is text/structure, not pixel diff. Scheduled runs only while Local is open.

Full history: [CHANGELOG.md](https://github.com/femisowems/plugin-update-sandbox/blob/main/CHANGELOG.md)
