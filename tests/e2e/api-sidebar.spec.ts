import { test, expect } from './fixtures';

test('should navigate to the Request Properties section from the API sidebar', async ({ page }) => {
  const url = '/en/5x/api/request';
  await page.setViewportSize({
    width: 1440,
    height: 900,
  });

  await page.goto(url);
  console.log(page.viewportSize())
  const sidebar = page
    .locator('#sidebar');
    console.log('Sidebar count:', await sidebar.count())
    const link = sidebar.locator('a[href= "/en/5x/api/request#properties"]');


await expect(link).toBeVisible();
  await link.click();
   await expect(page).toHaveURL(url + '#properties');

  const heading = page.locator('#properties');
  await expect(heading).toBeVisible();
});
