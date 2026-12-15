# Plugin Update Sandbox — Local Add-on Library listing

## Overview
![Annotated Plugin Update Sandbox panel with numbered steps](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot-annotated.svg)

![Animated walkthrough](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/walkthrough.gif)

Update WordPress plugins safely, one at a time. Plugin Update Sandbox snapshots your site first, updates plugins in a safe order (page builders, LMS and ecommerce last), health-checks home, login and admin after every update, and automatically rolls back the one plugin that breaks — keeping the rest updated.

### Features
- **Plugin inventory** — see current/available versions, status, and plain-English warnings for every plugin, with search and filters for updates, safe updates, holds, and active/inactive plugins.
- **Snapshot first** — a compressed database + `wp-content` snapshot is required before any update, with a human-readable name, optional label/description, and expandable details, so there is always a way back.
- **Safe update order** — plugins update one at a time, lower-risk updates first and ecommerce, LMS, and page-builder stacks last, so a failure is isolated to one plugin.
- **Flexible update choices** — update a single plugin, a ticked selection, **safe updates only**, or everything one-by-one; every route gets the same snapshot, health check, and rollback protection.
- **Health checks** — home, login, admin, and relevant shop/course pages are checked after each update for errors, white screens, redirects, response times, and new `debug.log` entries, compared against the pre-update baseline with per-route detail.
- **Auto-rollback** — a plugin that breaks the health check is restored to its exact previous version from a copy saved before the update (premium-safe), while successful updates stay in place.
- **Major-jump and licence holds** — large version jumps and plugins without a downloadable package wait for your decision; greyed-out buttons explain what to do first, with one-click fixes where possible.
- **Crash recovery** — revert one plugin, restore a whole-site snapshot, disable a problem plugin, boot in safe mode, or read the `debug.log` tail in the panel.
- **Auto-update controls** — Safe/Cautious/All-approved profiles, per-plugin pins and auto-update toggles, and daily/weekly scheduled dry runs while Local is open; a dry run reports what would happen without changing the site.
- **Version table and activity log** — a clear record of what updated, was held, failed, or rolled back, with versions and reasons.
- **Page fingerprint diff** — page titles, visible text, and structure are compared before/after each update to flag content or layout changes (text/structure, not pixels).
- **Staging export and live runbook** — export a staging bundle plus step-by-step instructions for repeating the verified updates on live, with rollback points.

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
![Annotated panel with numbered steps](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot-annotated.svg)

![Animated walkthrough](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/walkthrough.gif)

![Plugin Update Sandbox panel](https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot.svg)

*Generic demo screenshot — no real site data. Banner (1200×630): https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/assets/banner/banner-c-1200x630.png*

## Release notes
Latest release: https://github.com/femisowems/plugin-update-sandbox/releases/latest
Full history: [CHANGELOG.md](../CHANGELOG.md).

## Details
- **Version:** 0.2.5
- **Tested up to:** Local 9.x (`engines.local-by-flywheel >=9.1.1`); installed and run in a real Local install — panel, inventory, snapshots and health checks verified
- **Local requirement:** Local >= 9.1.1
- **Works offline:** Yes for inventory/snapshots/health checks against the local site; plugin updates themselves need network access to download packages, as with any WordPress update
- **Account required:** No — no account, no telemetry, no network calls except health probes to the local site and WordPress plugin downloads
- **License:** MIT
- **Repository:** https://github.com/femisowems/plugin-update-sandbox
- **Issues:** https://github.com/femisowems/plugin-update-sandbox/issues
- **Developed by:** StarterDev

## Submission pack (for https://localwp.com/submit-addon/)
- **Name:** Plugin Update Sandbox
- **Author:** StarterDev
- **Short description:** Snapshot-first, one-by-one WordPress plugin updates in Local, with health checks and auto-rollback.
- **Repository / download:** https://github.com/femisowems/plugin-update-sandbox/releases/latest (`.tgz`, install from disk)
- **Icon:** https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/icon.svg (animated rollback arrow; static fallback frame)
- **Banner:** https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/assets/banner/banner-c-1200x630.png
- **Screenshots:** https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot-annotated.svg · https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/screenshot.svg
- **Animated walkthrough:** https://raw.githubusercontent.com/femisowems/plugin-update-sandbox/main/docs/walkthrough.gif
- **Overview copy:** the Overview/Features/Getting-started sections above, pasted as-is (image URLs are absolute so they render outside the repo).

> Why this is needed: Local's install-from-disk detail page renders only
> `package.json` fields — `productName`, `author`, plain-text `description`,
> `icon` on `bgColor`, version/license, and homepage/repository/bugs links.
> There is no package.json field for screenshots, banners or README rendering
> (verified against getflywheel/local-addon-notes and
> local-addon-instant-reload, whose package.json files are equally sparse).
> The rich Overview / Release notes / Details tabs on Notes and Xdebug + VS Code
> come from their Local Add-on Library (marketplace) records, keyed by `slug`;
> they appear only once an add-on is accepted into the library via the
> submit-addon form above.
