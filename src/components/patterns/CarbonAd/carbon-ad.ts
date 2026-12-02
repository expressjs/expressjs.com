import { hasAdColors, isAdText, isAdUrl, renderAd, toAdUrl } from './helpers';

// OpenJS Top Bar schema, version 1.
const TEXT_FIELDS = { company: 100, description: 125, callToAction: 24 } as const;
const URL_FIELDS = ['image', 'statlink', 'statview', 'ad_via_link'] as const;
const COLOR_FIELDS = {
  backgroundColor: 'bg',
  textColor: 'text',
  ctaBackgroundColor: 'cta-bg',
  ctaTextColor: 'cta-text',
} as const;

type ColorField = keyof typeof COLOR_FIELDS;
type TopBarAd = Record<
  keyof typeof TEXT_FIELDS | (typeof URL_FIELDS)[number] | ColorField,
  string
> &
  Partial<Record<`${ColorField}Dark`, string>>;

function isTopBarAd(value: unknown): value is TopBarAd {
  if (!value || typeof value !== 'object') return false;
  const ad = value as Record<string, unknown>;
  return (
    Object.entries(TEXT_FIELDS).every(([field, maxLength]) => isAdText(ad[field], maxLength)) &&
    URL_FIELDS.every((field) => isAdUrl(ad[field])) &&
    Object.keys(COLOR_FIELDS).every((field) => hasAdColors(ad, field))
  );
}

export function renderTopBarAd(slot: HTMLElement): Promise<(() => void) | undefined> {
  return renderAd(slot, 'CWBI45QL', isTopBarAd, (ad) => {
    const unit = slot.querySelector<HTMLElement>('.ojs-top')!;
    const link = slot.querySelector<HTMLAnchorElement>('.ojs-link')!;
    const image = slot.querySelector<HTMLImageElement>('img')!;
    const label = slot.querySelector<HTMLAnchorElement>('.ojs-label')!;

    // Keep creative text out of HTML parsing and validate URLs/colors before use.
    image.alt = ad.company;
    image.src = toAdUrl(ad.image);
    link.href = toAdUrl(ad.statlink);
    label.href = toAdUrl(ad.ad_via_link);
    slot.querySelector<HTMLElement>('.ojs-copy')!.textContent = ad.description;
    slot.querySelector<HTMLElement>('.ojs-cta')!.textContent = ad.callToAction;

    for (const field of Object.keys(COLOR_FIELDS) as ColorField[]) {
      const property = COLOR_FIELDS[field];
      unit.style.setProperty(`--top-${property}-light`, ad[field]);
      unit.style.setProperty(`--top-${property}-dark`, ad[`${field}Dark`] ?? ad[field]);
    }

    return unit;
  });
}
