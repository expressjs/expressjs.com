import { test as base } from '@playwright/test';

// Keep the expected test environment independent of the site's build configuration.
export function carbonAdUrl(zoneKey: string): string {
  const query = process.env.PLAYWRIGHT_CARBON_ADS_PRODUCTION === 'true' ? '' : '?ignore=yes';
  return `https://srv.carbonads.net/ads/${zoneKey}.json${query}`;
}

// Never request live ads or record real impressions during browser tests.
export const test = base.extend<{ carbonAds: void }>({
  carbonAds: [
    async ({ page }, use) => {
      await page.route('https://srv.carbonads.net/**', (route) =>
        route.fulfill({ json: { ads: [{}] } })
      );
      await use();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
