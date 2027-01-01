import { test, expect } from './fixtures';

/**
 * API Sidebar E2E Tests
 *
 * Verify same-page and cross-page navigation,
 * including URL fragments and destination headings.
 * Regression coverage related to issue #2359.
 */

const testCases = [
  {
    name: 'should navigate to Request Properties',
    startUrl: '/en/5x/api/request',
    destinationUrl: '/en/5x/api/request#properties',
    headingId: 'properties',
  },
  {
    name: 'should navigate from Application to Request Properties',
    startUrl: '/en/5x/api/application',
    destinationUrl: '/en/5x/api/request#properties',
    headingId: 'properties',
  },

  {
    name: 'should navigate from API Overview to Request Methods',
    startUrl: '/en/5x/api/',
    destinationUrl: '/en/5x/api/request#methods',
    headingId: 'methods',
  },
  {
    name: 'should navigate from Application to Request Overview',
    startUrl: '/en/5x/api/application',
    destinationUrl: '/en/5x/api/request',
    headingId: 'overview',
  },
  {
    name: 'should navigate to Request Properties in Express 4.x',
    startUrl: '/en/4x/api/request',
    destinationUrl: '/en/4x/api/request#properties',
    headingId: 'properties',
  },
  {
    name: 'should navigate from Application to Request Methods in Express 4.x',
    startUrl: '/en/4x/api/application',
    destinationUrl: '/en/4x/api/request#methods',
    headingId: 'methods',
  },
];
test.describe('API Sidebar Navigation', () => {
  test.use({
    viewport: { width: 1440, height: 900 },
  });
  for (const { name, startUrl, destinationUrl, headingId } of testCases) {
    test(name, async ({ page }) => {
      await page.goto(startUrl);
      const expectedUrl = new URL(destinationUrl, page.url());
      // The nested API navigation may be marked aria-hidden
      // even when its links are visible in the desktop sidebar.
      const sidebar = page.locator('#sidebar');
      const link = sidebar.locator(`a[href="${destinationUrl}"]`);
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL((url) => {
        return (
          url.origin === expectedUrl.origin &&
          url.pathname.replace(/\/$/, '') === expectedUrl.pathname.replace(/\/$/, '') &&
          url.search === expectedUrl.search &&
          url.hash === expectedUrl.hash
        );
      });
      const heading = page.locator('main').locator(`#${headingId}`);
      await expect(heading).toHaveRole('heading');
      await expect(heading).toBeVisible();
    });
  }
});
