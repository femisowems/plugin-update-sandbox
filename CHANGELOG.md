# Release notes

## 0.2.5
- Reverted Notes-mirror metadata test: restored rich description and expanded keywords (v0.2.3 detail-page setup). Overview/Release-notes tabs confirmed Library-side; submission answers prepared in `docs/submit-addon-answers.md`.

## 0.2.4
- Package metadata restructured to exactly mirror the Notes add-on setup (field order, `keywords: ["local-addon"]`, one-line description, slug/repository/bugs/license/engines, bundledDependencies) adapted for Plugin Update Sandbox, to test whether Local's Overview/Release-notes tabs key off that structure. Rich overview copy remains in README/library listing.

## 0.2.3
- Animated rollback-arrow icon (SMIL; static logo fallback where animation is stripped) — the one graphic Local's install-from-disk detail page can show, since that page renders only `icon`/`bgColor`/`description`/links from `package.json`, not README graphics.
- Screenshots, animated walkthrough GIF and banner now bundled in the package; library-listing copy made submission-ready with absolute image URLs for the Local Add-on Library (Notes/Xdebug-style Overview tabs are marketplace-side and appear only after library acceptance).

## 0.2.2
- Richer add-on detail page: fuller description, keywords, homepage/repository/issues links, larger icon.
- Library listing copy added (`docs/library-listing.md`).

## 0.2.1
- Panel cleanup: primary update actions first, secondary actions/settings in collapsible sections, simpler inventory notes/badges, compact Auto/Pin toggles. No features removed.

## 0.2.0
- Saved premium-zip capture before update + zip-first rollback.
- Compressed snapshots, human snapshot names/labels/details.
- Profiles + pins, scheduled/manual dry runs, page-fingerprint diff notes, staging-bundle export.

## 0.1.5
- Blocked buttons explain themselves in a popup with one-click fixes.
- Health check per-route details with baseline comparison.

## 0.1.4
- Display names, search/filter, update selected, update safe only, activity log, bolder icon.

## 0.1.3
- Per-plugin Update button.

## 0.1.2
- Health-check redirect/router fix; logo finalised.

## 0.1.1
- Local light system theme.

## 0.1.0
- Initial MVP: snapshot, one-by-one updates, health checks, auto-rollback, revert/crash recovery, runbook.
