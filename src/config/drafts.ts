/**
 * Draft content is visible in `astro dev` and in Netlify previews (detected by
 * `DEPLOY_PRIME_URL`, as in `Layout.astro`), and excluded from production builds.
 *
 * Mark a page as a draft with `draft: true` in its frontmatter, and its menu
 * entry with `draft: true`. Drafts can then be merged to `main` (so they sync
 * with Crowdin) without being published on the site.
 */
export const SHOW_DRAFTS = import.meta.env.DEV || Boolean(import.meta.env.DEPLOY_PRIME_URL);
