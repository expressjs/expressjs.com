import { test, expect } from './fixtures';

const PAGE = '/en/5x/starter/installing/';

test.describe('Sidebar accessibility', () => {
  test('exposes the always-visible desktop sidebar to assistive technology', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(PAGE);

    // getByRole ignores elements hidden with aria-hidden, so these only
    // resolve if screen readers can reach the links.
    const docsNav = page.getByRole('navigation', { name: 'Docs navigation' });
    await expect(docsNav.getByRole('link', { name: 'Hello world' })).toBeVisible();

    // On desktop the sidebar is part of the page, not a modal dialog.
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('treats the mobile sidebar as a modal dialog only while it is open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(PAGE);

    const menuButton = page.getByRole('button', { name: 'Toggle menu' });
    const dialog = page.getByRole('dialog', { name: 'Main menu' });
    const sidebarLink = page.locator('[data-sidebar]').getByRole('link', { name: 'Hello world' });

    await expect(dialog).toHaveCount(0);
    await expect(sidebarLink).toBeHidden();

    await menuButton.click();
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(sidebarLink).toBeVisible();

    await menuButton.click();
    await expect(dialog).toHaveCount(0);
    await expect(sidebarLink).toBeHidden();
  });
});
