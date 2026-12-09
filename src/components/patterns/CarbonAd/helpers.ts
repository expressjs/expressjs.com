const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i;

export function isAdUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !/^(?:https?:\/\/|\/\/|\/(?!\/))/.test(value)) return false;
  try {
    const url = new URL(value, window.location.href);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

// Match the provider's helper without changing paths, query strings or relative URLs.
export function toAdUrl(value: string): string {
  return value.replace(/^http:\/\//, 'https://');
}

export function isAdText(value: unknown, maxLength: number, allowEmpty = false): value is string {
  return (
    typeof value === 'string' &&
    (allowEmpty || value.trim().length > 0) &&
    [...value].length <= maxLength
  );
}

export function hasAdColors(ad: Record<string, unknown>, field: string): boolean {
  const light = ad[field];
  const dark = ad[`${field}Dark`];
  return (
    typeof light === 'string' &&
    HEX_COLOR.test(light) &&
    (dark === undefined || (typeof dark === 'string' && HEX_COLOR.test(dark)))
  );
}

// Count a view once, after at least 50% is visible for one continuous second.
// Background tabs and time spent outside the viewport do not count.
function onViewable(element: HTMLElement, callback: () => void): (() => void) | undefined {
  if (!('IntersectionObserver' in window)) return;

  let inView = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function clearTimer() {
    clearTimeout(timer);
    timer = undefined;
  }

  function update() {
    if (!inView || document.visibilityState !== 'visible') {
      clearTimer();
    } else if (timer === undefined) {
      timer = setTimeout(() => {
        cleanup();
        if (element.isConnected && document.visibilityState === 'visible') callback();
      }, 1000);
    }
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        inView = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        update();
      }
    },
    { threshold: 0.5 }
  );

  function cleanup() {
    clearTimer();
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
  }

  document.addEventListener('visibilitychange', update);
  observer.observe(element);
  return cleanup;
}

export async function renderAd<T extends { statview: string }>(
  slot: HTMLElement,
  zoneKey: string,
  validate: (value: unknown) => value is T,
  render: (ad: T) => HTMLElement
): Promise<(() => void) | undefined> {
  let ad: unknown;
  try {
    const url = new URL(`https://srv.carbonads.net/ads/${zoneKey}.json`);
    // Local development and previews do not count impressions by default.
    if (import.meta.env.PUBLIC_CARBON_ADS_PRODUCTION !== 'true') {
      url.searchParams.set('ignore', 'yes');
    }
    const response = await fetch(url, {
      // The request is the impression; a cached response belongs to an earlier view.
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) ad = (await response.json())?.ads?.[0];
  } catch {
    // Network failures and ad blockers should leave no empty space.
  }

  if (!validate(ad)) {
    slot.remove();
    return;
  }

  const unit = render(ad);
  slot.removeAttribute('data-pending');
  slot.inert = false;
  const viewUrl = toAdUrl(ad.statview);
  return onViewable(unit, () => {
    new Image().src = viewUrl;
  });
}
