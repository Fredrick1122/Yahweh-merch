export interface ServerProductRecord {
  id: string;
  name: string;
  scripture?: string;
  regularPrice: number;
  promoPrice: number;
  category: 'Typography' | 'Illustration' | 'Scripture';
  fit: string;
  description: string;
  sizes: Array<'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL'>;
  variants: Array<{
    color: string;
    swatchHex: string;
    image: string;
    frameBg: string;
    sheetLayout: 'stacked-179' | 'stacked-200' | 'stacked-178' | 'single';
    hasBackMockup: boolean;
  }>;
  featured: boolean;
  defaultSide: 'back' | 'front';
  isCustom?: boolean;
  createdAt?: string;
}

export const SERVER_PROMO_CONFIG = {
  active: true,
  label: 'Christmas Promo',
  endsAt: '2027-01-31T23:59:59Z',
  currency: 'GHS',
  currencySymbol: 'GH₵',
};

const DEFAULT_SIZES: Array<'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL'> = [
  'M',
  'L',
  'XL',
  '2XL',
  '3XL',
  '4XL',
];

/**
 * Authoritative base catalog used strictly on the server for order price recalculation.
 * Never trust prices or totals sent from the browser.
 */
export const BASE_CATALOG_MAP: Record<string, { name: string; regularPrice: number; promoPrice: number }> = {
  'jesus-prince-of-peace': { name: 'Jesus — Prince of Peace', regularPrice: 150, promoPrice: 100 },
  'ezekiel-36-26': { name: 'Ezekiel 36:26', regularPrice: 150, promoPrice: 100 },
  'go-move-mountains': { name: 'Go Move Mountains', regularPrice: 150, promoPrice: 100 },
  'love-like-jesus': { name: 'Love Like Jesus', regularPrice: 150, promoPrice: 100 },
  'he-first-loved-us': { name: 'He First Loved Us', regularPrice: 150, promoPrice: 100 },
  'he-left-the-99': { name: 'He Left The 99', regularPrice: 150, promoPrice: 100 },
  'preach-the-gospel': { name: 'Preach The Gospel', regularPrice: 150, promoPrice: 100 },
  'serve-planted': { name: 'Serve Where Planted', regularPrice: 150, promoPrice: 100 },
  'go-make-disciples': { name: 'Go Make Disciples', regularPrice: 150, promoPrice: 100 },
  'jesus-is-my-hope': { name: 'Jesus Is My Hope', regularPrice: 150, promoPrice: 100 },
  'grace-looks-good': { name: 'Grace Looks Good On You', regularPrice: 150, promoPrice: 100 },
  'jesus-new-wine': { name: 'Bring New Wine', regularPrice: 150, promoPrice: 100 },
  'cristo-yo-te-amo': { name: 'Cristo Yo Te Amo', regularPrice: 150, promoPrice: 100 },
  'jeremiah-29-11': { name: 'Jeremiah 29:11', regularPrice: 150, promoPrice: 100 },
  'labourers-11th-hour': { name: 'Labourers Of The 11th Hour', regularPrice: 150, promoPrice: 100 },
  'love-is-patience': { name: 'Love Is Patience', regularPrice: 150, promoPrice: 100 },
  'trust-in-the-lord': { name: 'Trust In The Lord', regularPrice: 150, promoPrice: 100 },
  'walk-by-faith': { name: 'Walk By Faith', regularPrice: 150, promoPrice: 100 },
  'whatever-you-do': { name: 'Whatever You Do', regularPrice: 150, promoPrice: 100 },
  'lord-i-cant': { name: "Lord, I Can't But You Can", regularPrice: 150, promoPrice: 100 },
  'prayer-changes-things': { name: 'Prayer Changes Things', regularPrice: 150, promoPrice: 100 },
  'more-pray-worry-less': { name: 'Pray More, Worry Less', regularPrice: 150, promoPrice: 100 },
};

export function isPromoActiveNow(): boolean {
  if (!SERVER_PROMO_CONFIG.active) return false;
  return Date.now() <= new Date(SERVER_PROMO_CONFIG.endsAt).getTime();
}

export function getDefaultSizes() {
  return [...DEFAULT_SIZES];
}
