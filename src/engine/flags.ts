import type { PluginFlag, PluginInfo } from './types';
import { categorize } from './ordering';
import { classifyJump, compareVersions, isRiskyJump } from './version';

export interface FlagContext { wpVersion?: string; phpVersion?: string; }

/** Licence / compatibility / risk flags for one plugin. Pure; no network. */
export function assessPlugin(p: PluginInfo, ctx: FlagContext = {}): PluginFlag[] {
  const flags: PluginFlag[] = [];
  if (p.updateVersion && isRiskyJump(p.version, p.updateVersion)) {
    flags.push({
      code: 'major-jump', severity: 'hold',
      message: classifyJump(p.version, p.updateVersion) === 'major'
        ? `Major version jump ${p.version} -> ${p.updateVersion}; needs explicit approval.`
        : `Large minor span ${p.version} -> ${p.updateVersion}; treat like a major.`,
    });
  }
  if (p.updateUri && !/(^|\.)wordpress\.org(\/|$)/i.test(p.updateUri.replace(/^https?:\/\//, ''))) {
    flags.push({
      code: 'non-wordpress-org-update-uri', severity: 'warn',
      message: `Update URI is not wordpress.org (${p.updateUri}); likely premium/licence-gated. Rollback needs a saved zip, not wordpress.org reinstall.`,
    });
  }
  if (p.updateAvailable && p.hasPackage === false) {
    flags.push({
      code: 'no-update-package', severity: 'hold',
      message: 'Update advertised but no downloadable package (licence likely inactive/expired). Held before the run starts.',
    });
  }
  if (p.status !== 'active') {
    flags.push({ code: 'inactive', severity: 'info', message: `Plugin is ${p.status}; skipped unless inactive updates are included.` });
  }
  if (p.autoUpdate) {
    flags.push({ code: 'auto-update-on', severity: 'warn', message: 'WordPress auto-updates are ON for this plugin; it may change outside the sandbox.' });
  }
  const cat = categorize(p.slug);
  if (cat !== 'standard') {
    flags.push({ code: 'critical-category', severity: 'info', message: `${cat} stack plugin; ordered last and health-checked on its key pages.` });
  }
  if (ctx.wpVersion && p.testedUpTo && compareVersions(p.testedUpTo, ctx.wpVersion) < 0) {
    flags.push({ code: 'untested-with-wp', severity: 'warn', message: `Tested up to WP ${p.testedUpTo}, site runs WP ${ctx.wpVersion}.` });
  }
  if (ctx.phpVersion && p.requiresPhp && compareVersions(p.requiresPhp, ctx.phpVersion) > 0) {
    flags.push({ code: 'php-requirement', severity: 'hold', message: `Requires PHP ${p.requiresPhp}, site runs PHP ${ctx.phpVersion}.` });
  }
  if (ctx.wpVersion && p.requiresWp && compareVersions(p.requiresWp, ctx.wpVersion) > 0) {
    flags.push({ code: 'untested-with-wp', severity: 'hold', message: `Requires WP ${p.requiresWp}, site runs WP ${ctx.wpVersion}.` });
  }
  return flags;
}

export function hasHoldFlag(flags: PluginFlag[]): boolean {
  return flags.some((f) => f.severity === 'hold');
}
