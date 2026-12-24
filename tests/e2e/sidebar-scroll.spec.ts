import { test, expect } from './fixtures';

test('sidebar shows the current page link on load', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  // This page's link is near the bottom of the sidebar, below the fold at 900px.
  await page.goto('/en/advanced/healthcheck-graceful-shutdown/');

  const sidebar = page.locator('[data-sidebar]');
  const link = sidebar.locator('a[aria-current="page"]');
  await expect(link).toHaveText('Health checks & graceful shutdown');

  await expect(link).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
