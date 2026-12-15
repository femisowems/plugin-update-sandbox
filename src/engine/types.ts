/** Pure engine types — no Local/Electron imports anywhere under src/engine. */

export type PluginStatus = 'active' | 'inactive' | 'must-use' | 'dropin' | string;

export interface PluginInfo {
  /** Directory slug, e.g. "elementor" (WP-CLI `name`). */
  slug: string;
  title?: string;
  status: PluginStatus;
  version: string;
  /** Available update version, if any (WP-CLI `update_version`). */
  updateVersion?: string;
  updateAvailable: boolean;
  autoUpdate: boolean;
  /** Update URI header if known; non-wordpress.org implies premium/licence. */
  updateUri?: string;
  /** Whether an update package is actually downloadable (false = licence-blocked). */
  hasPackage?: boolean;
  testedUpTo?: string;
  requiresPhp?: string;
  requiresWp?: string;
}

export type JumpKind = 'none' | 'patch' | 'minor' | 'major' | 'downgrade' | 'unknown';
export type PluginCategory = 'standard' | 'page-builder' | 'lms' | 'ecommerce';

export type FlagCode =
  | 'major-jump' | 'non-wordpress-org-update-uri' | 'no-update-package'
  | 'inactive' | 'auto-update-on' | 'untested-with-wp' | 'php-requirement'
  | 'critical-category';

export interface PluginFlag { code: FlagCode; severity: 'info' | 'warn' | 'hold'; message: string; }

export type PluginRunState =
  | 'pending' | 'updating' | 'checking' | 'updated'
  | 'held' | 'rolled-back' | 'failed' | 'skipped';

export interface PluginRunEntry {
  slug: string;
  title?: string;
  fromVersion: string;
  toVersion?: string;
  category: PluginCategory;
  jump: JumpKind;
  flags: PluginFlag[];
  state: PluginRunState;
  reason?: string;
  healthFailures?: string[];
  startedAt?: string;
  finishedAt?: string;
}

export interface UpdateRun {
  id: string;
  siteId: string;
  siteName?: string;
  snapshotId: string;
  startedAt: string;
  finishedAt?: string;
  entries: PluginRunEntry[];
}

export interface HealthProbe {
  label: string;
  url: string;
  status?: number;
  body?: string;
  error?: string;
}

export interface HealthResult {
  ok: boolean;
  failures: string[];
  warnings: string[];
  fatalLines: string[];
  newDebugLines: string[];
}

export interface SnapshotManifest {
  id: string;
  siteId: string;
  siteName?: string;
  createdAt: string;
  label?: string;
  dbFile: string;
  wpContentDir: string;
  fileCount: number;
  totalBytes: number;
  plugins: Array<Pick<PluginInfo, 'slug' | 'version' | 'status'>>;
  wpVersion?: string;
  phpVersion?: string;
}

export interface SiteSettings {
  /** Sandbox policy: allow patch/minor updates to run without per-plugin approval. */
  autoUpdateEnabled: boolean;
  approveMajor: boolean;
  excludedSlugs: string[];
  safeMode: boolean;
  updatedAt?: string;
}

export const DEFAULT_SETTINGS: SiteSettings = {
  autoUpdateEnabled: false, approveMajor: false, excludedSlugs: [], safeMode: false,
};
