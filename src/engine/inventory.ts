import type { PluginInfo } from './types';

/**
 * Parse `wp plugin list --format=json` output (string or already-parsed).
 * WP-CLI rows: {name,title,status,update,version,update_version,auto_update}.
 * Extra fields (update_uri, has_package, tested_up_to...) are honoured if a
 * caller enriches the rows first.
 */
export function parsePluginList(input: unknown): PluginInfo[] {
  let rows: unknown = input;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return [];
    rows = JSON.parse(trimmed);
  }
  if (!Array.isArray(rows)) throw new Error('plugin list is not a JSON array');
  return rows.map((raw) => {
    const r = (raw || {}) as Record<string, unknown>;
    const updateVersion = typeof r.update_version === 'string' && r.update_version ? r.update_version : undefined;
    return {
      slug: String(r.name || r.slug || ''),
      title: typeof r.title === 'string' ? r.title : undefined,
      status: String(r.status || 'inactive'),
      version: String(r.version || ''),
      updateVersion,
      updateAvailable: r.update === 'available' || Boolean(updateVersion),
      autoUpdate: r.auto_update === 'on' || r.auto_update === true,
      updateUri: typeof r.update_uri === 'string' ? r.update_uri : undefined,
      hasPackage: typeof r.has_package === 'boolean' ? r.has_package : undefined,
      testedUpTo: typeof r.tested_up_to === 'string' ? r.tested_up_to : undefined,
      requiresPhp: typeof r.requires_php === 'string' ? r.requires_php : undefined,
      requiresWp: typeof r.requires_wp === 'string' ? r.requires_wp : undefined,
    };
  }).filter((p) => p.slug);
}
