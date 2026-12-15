import type { FlagCode, PluginFlag, PluginInfo } from './types';
import { assessPlugin } from './flags';
import { categorize } from './ordering';
import { classifyJump } from './version';

const ACRONYMS: Record<string, string> = {
  wp: 'WP', seo: 'SEO', lms: 'LMS', acf: 'ACF', api: 'API', ai: 'AI',
  css: 'CSS', html: 'HTML', pdf: 'PDF', smtp: 'SMTP', ssl: 'SSL',
};

/** Human display name: WP-CLI title when present, else a prettified slug. */
export function displayName(p: Pick<PluginInfo, 'slug' | 'title'>): string {
  const title = (p.title || '')
    .replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'")
    .replace(/&quot;/g, '"').replace(/<[^>]*>/g, '').trim();
  if (title) return title;
  return p.slug.split(/[-_]+/).filter(Boolean)
    .map((w) => ACRONYMS[w.toLowerCase()] || w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ') || p.slug;
}

const FLAG_LABELS: Record<FlagCode, string> = {
  'major-jump': 'Major jump — needs approval',
  'non-wordpress-org-update-uri': 'Premium / licence update source',
  'no-update-package': 'No update package (licence?)',
  inactive: 'Inactive',
  'auto-update-on': 'WP auto-update on',
  'untested-with-wp': 'WP version warning',
  'php-requirement': 'PHP requirement not met',
  'critical-category': 'Critical stack — updates last',
};
export function flagLabel(code: FlagCode): string { return FLAG_LABELS[code] || code; }

/** Held = a hold-severity flag that major approval does not clear. */
export function isHeld(flags: PluginFlag[], approveMajor = false): boolean {
  return flags.some((f) => f.severity === 'hold' && !(f.code === 'major-jump' && approveMajor));
}

/**
 * "Safe" update: active, patch/minor only, no hold flags, and not part of a
 * critical stack (page-builder/LMS/ecommerce). Conservative by design —
 * this is the one-click batch, everything else is a deliberate choice.
 */
export function isSafeUpdate(p: PluginInfo, flags: PluginFlag[] = assessPlugin(p)): boolean {
  if (!p.updateAvailable || !p.updateVersion || p.status !== 'active') return false;
  const jump = classifyJump(p.version, p.updateVersion);
  if (jump !== 'patch' && jump !== 'minor') return false;
  if (categorize(p.slug) !== 'standard') return false;
  return !flags.some((f) => f.severity === 'hold');
}

export type InventoryFilter = 'all' | 'updates' | 'safe' | 'held' | 'active' | 'inactive';

export interface EnrichedPlugin extends PluginInfo {
  category?: string;
  flags?: PluginFlag[];
}

/** Search (name + slug) and status filter for the inventory table. Pure. */
export function filterPlugins<T extends EnrichedPlugin>(
  plugins: T[], query = '', filter: InventoryFilter = 'all', approveMajor = false,
): T[] {
  const q = query.trim().toLowerCase();
  return plugins.filter((p) => {
    if (q && !displayName(p).toLowerCase().includes(q) && !p.slug.toLowerCase().includes(q)) return false;
    const flags = p.flags || assessPlugin(p);
    switch (filter) {
      case 'updates': return p.updateAvailable;
      case 'safe': return isSafeUpdate(p, flags);
      case 'held': return p.updateAvailable && isHeld(flags, approveMajor);
      case 'active': return p.status === 'active';
      case 'inactive': return p.status !== 'active';
      default: return true;
    }
  });
}
