import { test, expect } from './fixtures';

test.describe('Sidebar', () => {
  test('scrolls the active page link into view on load without scrolling the page', async ({
    page,
  }) => {
    // A short desktop viewport puts the active link below the visible
    // area of the sidebar menu on this page.
    await page.setViewportSize({ width: 1280, height: 480 });
    await page.goto('/en/guide/migrating-5');

    const activeLink = page.locator('[data-sidebar] a[aria-current="page"]');
    await expect(activeLink).toHaveCount(1);

    const metrics = await activeLink.evaluate((link) => {
      const container = link.closest('.sidebar-nav-content, .sidebar-nav');
      if (!container) {
        throw new Error('Active sidebar link has no scrollable container');
      }

      const linkRect = link.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();

      return {
        linkTop: linkRect.top,
        linkBottom: linkRect.bottom,
        containerTop: containerRect.top,
        containerBottom: containerRect.bottom,
        containerScrollTop: container.scrollTop,
        pageScrollY: window.scrollY,
        activeElementIsLink: document.activeElement === link,
      };
    });

    expect(metrics.containerScrollTop).toBeGreaterThan(0);
    expect(metrics.linkTop).toBeGreaterThanOrEqual(metrics.containerTop);
    expect(metrics.linkBottom).toBeLessThanOrEqual(metrics.containerBottom);
    expect(metrics.pageScrollY).toBe(0);
    expect(metrics.activeElementIsLink).toBe(false);
  });
});
