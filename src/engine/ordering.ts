import type { PluginCategory, PluginInfo } from './types';
import { classifyJump } from './version';

const PAGE_BUILDER = [
  'elementor', 'elementor-pro', 'beaver-builder', 'bb-plugin', 'divi-builder',
  'oxygen', 'bricks', 'visual-composer', 'js_composer', 'siteorigin-panels',
  'powerpack-elements', 'powerpack-lite-for-elementor', 'jet-elements',
  'jet-engine', 'jet-menu', 'jet-blocks', 'ultimate-addons-for-elementor',
  'essential-addons-for-elementor-lite', 'happy-elementor-addons',
  'learndash-elementor', 'design-upgrade-pro-learndash',
];
const LMS = [
  'sfwd-lms', 'learndash-course-grid', 'learndash-woocommerce',
  'learndash-restrict-content-pro', 'tutor', 'tutor-pro', 'lifterlms',
  'sensei-lms', 'learnpress', 'masterstudy-lms-learning-management-system',
];
const ECOMMERCE = [
  'woocommerce', 'woocommerce-payments', 'woocommerce-square',
  'woocommerce-services', 'woocommerce-analytics', 'easy-digital-downloads',
  'restrict-content-pro', 'memberpress', 'paid-memberships-pro',
  'formidable-woocommerce', 'mailchimp-for-woocommerce', 'wc-chitchats-shipping-pro',
];

export function categorize(slug: string): PluginCategory {
  const s = slug.toLowerCase();
  if (PAGE_BUILDER.includes(s) || s.startsWith('jet-') || s.includes('elementor')) return 'page-builder';
  if (LMS.includes(s) || s.startsWith('learndash') || s.startsWith('sfwd-')) return 'lms';
  if (ECOMMERCE.includes(s) || s.startsWith('woocommerce')) return 'ecommerce';
  return 'standard';
}

/** Critical stacks update last: ecommerce, then LMS, then page-builder very last. */
const CATEGORY_RANK: Record<PluginCategory, number> = {
  standard: 0, ecommerce: 1, lms: 2, 'page-builder': 3,
};
const JUMP_RANK = { patch: 0, minor: 1, none: 2, unknown: 3, downgrade: 4, major: 5 } as const;

export interface OrderOptions { includeInactive?: boolean; excludedSlugs?: string[]; }

/**
 * Update order: patch/minor first, major later, and within that
 * page-builder/LMS/ecommerce stacks last (builder very last — the
 * Elementor 4.4.3 lesson: it breaks dependents, so it goes after them
 * and its failure is isolated). Deterministic slug tie-break.
 */
export function orderForUpdate(plugins: PluginInfo[], opts: OrderOptions = {}): PluginInfo[] {
  const excluded = new Set(opts.excludedSlugs || []);
  return plugins
    .filter((p) => p.updateAvailable && p.updateVersion && !excluded.has(p.slug))
    .filter((p) => opts.includeInactive || p.status === 'active')
    .slice()
    .sort((a, b) => {
      const ca = CATEGORY_RANK[categorize(a.slug)]; const cb = CATEGORY_RANK[categorize(b.slug)];
      if (ca !== cb) return ca - cb;
      const ja = JUMP_RANK[classifyJump(a.version, a.updateVersion)];
      const jb = JUMP_RANK[classifyJump(b.version, b.updateVersion)];
      if (ja !== jb) return ja - jb;
      return a.slug.localeCompare(b.slug);
    });
}
