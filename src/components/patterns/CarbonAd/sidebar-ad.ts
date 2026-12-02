import { hasAdColors, isAdText, isAdUrl, renderAd, toAdUrl } from './helpers';

// OpenJS Sidebar schema, version 1. The title and dark colors are optional.
const TEXT_FIELDS = { company: 300, description: 100, callToAction: 15 } as const;
const URL_FIELDS = ['largeImage', 'statlink', 'statview', 'ad_via_link'] as const;
const COLOR_FIELDS = { backgroundColor: 'bg', textColor: 'text' } as const;

type ColorField = keyof typeof COLOR_FIELDS;
type SidebarAd = Record<
  keyof typeof TEXT_FIELDS | (typeof URL_FIELDS)[number] | ColorField,
  string
> &
  Partial<Record<`${ColorField}Dark` | 'title', string>>;

function isSidebarAd(value: unknown): value is SidebarAd {
  if (!value || typeof value !== 'object') return false;
  const ad = value as Record<string, unknown>;
  return (
    Object.entries(TEXT_FIELDS).every(([field, maxLength]) => isAdText(ad[field], maxLength)) &&
    (ad.title === undefined || isAdText(ad.title, 45, true)) &&
    URL_FIELDS.every((field) => isAdUrl(ad[field])) &&
    Object.keys(COLOR_FIELDS).every((field) => hasAdColors(ad, field))
  );
}

export function renderSidebarAd(slot: HTMLElement): Promise<(() => void) | undefined> {
  return renderAd(slot, 'CWBI45QJ', isSidebarAd, (ad) => {
    const unit = slot.querySelector<HTMLElement>('.ojs-side')!;
    const image = slot.querySelector<HTMLImageElement>('img')!;
    image.alt = ad.company;
    image.src = toAdUrl(ad.largeImage);
    slot.querySelector<HTMLAnchorElement>('.ojs-link')!.href = toAdUrl(ad.statlink);
    slot.querySelector<HTMLAnchorElement>('.ojs-label')!.href = toAdUrl(ad.ad_via_link);
    slot.querySelector<HTMLElement>('.ojs-copy')!.textContent = ad.description;
    slot.querySelector<HTMLElement>('.ojs-cta')!.textContent = ad.callToAction;

    const title = slot.querySelector<HTMLElement>('.ojs-title')!;
    if (ad.title?.trim()) title.textContent = ad.title;
    else title.remove();

    for (const field of Object.keys(COLOR_FIELDS) as ColorField[]) {
      const property = COLOR_FIELDS[field];
      unit.style.setProperty(`--side-${property}-light`, ad[field]);
      unit.style.setProperty(`--side-${property}-dark`, ad[`${field}Dark`] ?? ad[field]);
    }

    return unit;
  });
}
