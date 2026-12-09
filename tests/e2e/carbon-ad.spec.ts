import { test, expect, carbonAdUrl } from './fixtures';

const DOC_PATH = '/en/5x/starter/basic-routing';
const creative = {
  image: 'https://example.test/logo.png',
  largeImage: 'https://example.test/sidebar.png',
  company: 'Example Company',
  title: 'Build with Express',
  description: 'Build something great with Express.',
  callToAction: 'Try it now',
  backgroundColor: '#ffffff',
  backgroundColorDark: '#112233',
  textColor: '#223344',
  textColorDark: '#eeeeee',
  ctaBackgroundColor: '#334455',
  ctaBackgroundColorDark: '#ddeeff',
  ctaTextColor: '#ffffff',
  ctaTextColorDark: '#112233',
  ad_via_link: 'https://example.test/about',
  statimp: 'https://example.test/unused-impression',
  statconv: 'https://example.test/unused-conversion',
  pixel: 'https://example.test/unused-pixel',
};
const formats = [
  { zone: 'CWBI45QL', id: 'carbon-ad-slot', image: creative.image },
  { zone: 'CWBI45QJ', id: 'carbon-sidebar-ad-slot', image: creative.largeImage },
].map((format) => ({
  ...format,
  url: carbonAdUrl(format.zone),
  ad: {
    ...creative,
    statlink: `https://example.test/click?zone=${format.zone}&destination=%2Fdocs`,
    statview: `https://example.test/view?zone=${format.zone}`,
  },
}));
const [top, sidebar] = formats;
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a19sAAAAASUVORK5CYII=',
  'base64'
);

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.route('**://example.test/**', (route) =>
    route.fulfill({ contentType: 'image/png', body: png })
  );
  for (const format of formats) {
    // Carbon's helper upgrades absolute HTTP URLs while preserving tracking parameters.
    const ad = Object.fromEntries(
      Object.entries(format.ad).map(([key, value]) => [key, value.replace(/^https:/, 'http:')])
    );
    await page.route(format.url, (route) => route.fulfill({ json: { ads: [ad] } }));
  }
});

test('renders both formats with fresh tracked links once per page view', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('https://srv.carbonads.net/ads/')) requests.push(request.url());
  });
  for (const format of formats) {
    let views = 0;
    await page.route(format.url, (route) => {
      const statlink = `${format.ad.statlink.replace('https:', 'http:')}&page=${++views}`;
      return route.fulfill({ json: { ads: [{ ...format.ad, statlink }] } });
    });
  }
  for (const [index, path] of [DOC_PATH, '/en/blog/2024-07-16-welcome-post'].entries()) {
    await page.goto(path);
    for (const format of formats) {
      const slot = page.getByTestId(format.id);
      await expect(slot.getByRole('img', { name: creative.company })).toHaveAttribute(
        'src',
        format.image
      );
      await expect(slot.getByText(creative.description, { exact: true })).toBeVisible();
      const link = slot.getByRole('link', { name: new RegExp(creative.callToAction) });
      await expect(link).toHaveAttribute('href', `${format.ad.statlink}&page=${index + 1}`);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'sponsored noopener');
      await expect(slot.getByRole('link', { name: 'Ad', exact: true })).toHaveAttribute(
        'href',
        creative.ad_via_link
      );
    }
    await expect.poll(() => requests.length).toBe((index + 1) * 2);
  }
  expect(requests.sort()).toEqual(formats.flatMap(({ url }) => [url, url]).sort());
});

test('only requests the top bar on the homepage', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().startsWith('https://srv.carbonads.net/ads/')) requests.push(request.url());
  });
  await page.goto('/');
  await expect(page.getByTestId(top.id)).toBeVisible();
  await expect(page.getByTestId(sidebar.id)).toHaveCount(0);
  expect(requests).toEqual([top.url]);
});

test('switches theme colors and supports missing dark colors and sidebar title', async ({
  page,
}) => {
  const fallback = Object.fromEntries(
    Object.entries(sidebar.ad).filter(([key]) => key !== 'title' && !key.endsWith('Dark'))
  );
  await page.route(sidebar.url, (route) => route.fulfill({ json: { ads: [fallback] } }));
  await page.goto(DOC_PATH);
  const bar = page.getByTestId(top.id);
  const card = page.getByTestId(sidebar.id);
  await expect(card.getByText(creative.title, { exact: true })).toHaveCount(0);
  await expect(bar.locator(':scope > div')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(bar.locator(':scope > div')).toHaveCSS('background-color', 'rgb(17, 34, 51)');
  await expect(bar.getByText(creative.callToAction, { exact: true })).toHaveCSS(
    'background-color',
    'rgb(221, 238, 255)'
  );
  await expect(card.locator(':scope > div')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(card.getByRole('link', { name: new RegExp(creative.callToAction) })).toHaveCSS(
    'color',
    'rgb(34, 51, 68)'
  );
});

for (const missing of ['statlink', 'description']) {
  test(`collapses both slots without ${missing} and sends no view`, async ({ page }) => {
    const views: string[] = [];
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (request.url().includes('example.test/view')) views.push(request.url());
    });
    for (const format of formats) {
      await page.route(format.url, (route) =>
        route.fulfill({ json: { ads: [{ ...format.ad, [missing]: undefined }] } })
      );
    }
    await page.goto(DOC_PATH);
    for (const format of formats) await expect(page.getByTestId(format.id)).toHaveCount(0);
    await expect(page.getByTestId('content-sidebar')).toBeHidden();
    expect(views).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('keeps the top bar and table of contents when sidebar delivery fails', async ({ page }) => {
  await page.route(sidebar.url, (route) => route.abort());
  await page.goto('/en/5x/starter/installing');
  await expect(page.getByTestId(top.id)).toBeVisible();
  await expect(page.getByTestId(sidebar.id)).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'On this page' })).toBeVisible();
});

test('renders advertiser text literally and rejects unsafe links', async ({ page }) => {
  const description = '<img src=x onerror=alert(1)> & "quoted"';
  await page.route(top.url, (route) =>
    route.fulfill({ json: { ads: [{ ...top.ad, description }] } })
  );
  await page.route(sidebar.url, (route) =>
    route.fulfill({ json: { ads: [{ ...sidebar.ad, statlink: 'javascript:alert(1)' }] } })
  );
  await page.goto(DOC_PATH);
  await expect(page.getByTestId(top.id).getByText(description, { exact: true })).toBeVisible();
  await expect(page.getByTestId(top.id).getByRole('img')).toHaveCount(1);
  await expect(page.getByTestId(sidebar.id)).toHaveCount(0);
});

for (const width of [320, 1440]) {
  test(`keeps ads compact and reserves sidebar and image space at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const description =
      width === 320
        ? 'Build and deploy your next Express application with tools that help your team ship reliable software every day.'
        : creative.description;
    const delivery = Promise.withResolvers<void>();
    const images = Promise.withResolvers<void>();
    await page.route('https://srv.carbonads.net/**', async (route) => {
      await delivery.promise;
      const format = formats.find(({ url }) => url === route.request().url())!;
      await route.fulfill({
        json: {
          ads: [{ ...format.ad, description: format === top ? description : creative.description }],
        },
      });
    });
    await page.route('https://example.test/*.png', async (route) => {
      await images.promise;
      await route.fulfill({ contentType: 'image/png', body: png });
    });
    try {
      await page.goto(DOC_PATH, { waitUntil: 'domcontentloaded' });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const bar = page.getByTestId(top.id);
      const card = page.getByTestId(sidebar.id);
      const article = page.locator('article');
      await expect(bar).toBeHidden();
      await expect(bar).toHaveAttribute('inert', '');
      expect((await bar.boundingBox())!.height).toBe(56);
      expect((await card.boundingBox())!.height).toBeGreaterThanOrEqual(320);
      const pending = (await article.boundingBox())!;
      delivery.resolve();
      await expect(bar).toBeVisible();
      await expect(card).toBeVisible();
      const filled = (await article.boundingBox())!;
      const barBounds = (await bar.boundingBox())!;
      const cardBounds = (await card.boundingBox())!;
      expect(barBounds.height).toBeLessThanOrEqual(width === 320 ? 160 : 56);
      expect(filled.width).toBe(pending.width);
      expect(filled.y - pending.y).toBeCloseTo(barBounds.height - 56);
      if (width === 320) expect(cardBounds.y).toBeGreaterThanOrEqual(filled.y + filled.height);
      else expect(cardBounds.x).toBeGreaterThanOrEqual(filled.x + filled.width);
      for (const format of formats) {
        const slot = page.getByTestId(format.id);
        const bounds = (await slot.boundingBox())!;
        for (const part of [
          slot.getByRole('img'),
          slot.getByText(format === top ? description : creative.description, { exact: true }),
          slot.getByText(creative.callToAction, { exact: true }),
        ]) {
          const content = (await part.boundingBox())!;
          expect(content.x).toBeGreaterThanOrEqual(bounds.x);
          expect(content.x + content.width).toBeLessThanOrEqual(bounds.x + bounds.width);
          expect(content.y + content.height).toBeLessThanOrEqual(bounds.y + bounds.height);
        }
      }
      images.resolve();
      for (const slot of [bar, card]) {
        await expect
          .poll(() =>
            slot
              .getByRole('img')
              .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)
          )
          .toBe(true);
      }
      expect(await bar.boundingBox()).toEqual(barBounds);
      expect(await card.boundingBox()).toEqual(cardBounds);
      expect(await article.boundingBox()).toEqual(filled);
    } finally {
      delivery.resolve();
      images.resolve();
    }
  });
}

test('tracks each zone once after half is visible for one continuous second', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto(DOC_PATH);
  const card = page.getByTestId(sidebar.id);
  await expect(card).not.toBeInViewport();
  await expect.poll(() => requests.filter((url) => url === top.ad.statview).length).toBe(1);
  const sideViews = () => requests.filter((url) => url === sidebar.ad.statview).length;
  const show = (ratio: number) =>
    card.evaluate((el, ratio) => {
      const box = el.getBoundingClientRect();
      window.scrollTo({
        top: window.scrollY + box.y - window.innerHeight + box.height * ratio,
        behavior: 'instant',
      });
    }, ratio);
  await show(0.25);
  await page.waitForTimeout(1100);
  expect(sideViews()).toBe(0);
  await show(0.6);
  await page.waitForTimeout(400);
  await show(0.25);
  await page.waitForTimeout(800);
  expect(sideViews()).toBe(0);
  await show(0.6);
  await expect.poll(sideViews).toBe(1);
  await show(0);
  await show(0.6);
  await page.waitForTimeout(1100);
  expect(sideViews()).toBe(1);
  expect(requests.filter((url) => url.includes('/unused-'))).toEqual([]);
});

test('does not count time in a background tab as a view', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
  });
  let views = 0;
  page.on('request', (request) => {
    if (request.url() === top.ad.statview) views++;
  });
  await page.goto('/');
  await expect(page.getByTestId(top.id)).toBeInViewport();
  await page.waitForTimeout(1100);
  expect(views).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect.poll(() => views).toBe(1);
});
