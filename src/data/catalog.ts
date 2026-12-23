export type ShirtSize = 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL';

export const ALL_SHIRT_SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];

export type SheetLayout = 'stacked-179' | 'stacked-200' | 'stacked-178' | 'single';

export interface ColorVariant {
  /** Display name of the color, e.g. "Black" or "Brown" */
  color: string;
  /** Hex swatch shown in the color picker */
  swatchHex: string;
  /** Canonical mockup image (WebP data URL, /assets/ path, or HTTPS URL) */
  image: string;
  /** Optional per-color price overrides (falls back to parent design price) */
  regularPrice?: number;
  promoPrice?: number;
  /** Optional per-size stock counts for this specific color */
  stock?: Partial<Record<ShirtSize, number>>;
  /** Explicit admin toggle to mark this color variant out of stock */
  outOfStock?: boolean;
  /** Responsive srcSet for phones (480w), tablets (736w/800w), and desktop (900w) */
  srcSet?: string;
  /** Optional higher-resolution srcSet used only for the Hero showcase (up to 1200w) */
  heroSrcSet?: string;
  /** Intrinsic image dimensions to prevent layout shift */
  width?: number;
  height?: number;
  /** Background tone behind the mockup frame so the image integrates seamlessly */
  frameBg: string;
  /** Vertical sheet structure of the uploaded mockup (front top, back bottom) */
  sheetLayout: SheetLayout;
  /** Whether this specific mockup includes a back-of-shirt graphic */
  hasBackMockup: boolean;
}

export interface Product {
  id: string;
  name: string;
  scripture?: string;
  regularPrice: number;
  promoPrice: number;
  category: 'Typography' | 'Illustration' | 'Scripture';
  fit: string;
  description: string;
  sizes: ShirtSize[];
  variants: ColorVariant[];
  featured: boolean;
  /** Default view shown on cards before hovering / flipping */
  defaultSide: 'back' | 'front';
  isCustom?: boolean;
}

export interface SizeGuideRow {
  size: string;
  chest: string;
  length: string;
}

export interface BrandSpec {
  value: string;
  label: string;
}

/**
 * SINGLE EDITABLE CONFIGURATION FILE FOR YAHWEH MERCH
 * Edit brand details, promo price/date, phone numbers, size guide measurements,
 * and products right here. No need to touch any component files.
 */
export const BRAND_CONFIG = {
  name: 'YAHWEH MERCH',
  tagline: 'Faith-inspired graphic tees crafted to wear the Word boldly.',
  /** Exact uploaded brand logo converted to crisp WebP (5KB–11KB) */
  logoUrl: '/assets/optimized/brand-logo-280.webp',
  logoSrcSet: '/assets/optimized/brand-logo-280.webp 280w, /assets/optimized/brand-logo-560.webp 560w',
  /** Exact uploaded 3D gold logo mark converted to WebP (14KB–30KB) */
  goldLogoUrl: '/assets/optimized/brand-gold-logo-900.webp',
  goldLogoSrcSet: '/assets/optimized/brand-gold-logo-480.webp 480w, /assets/optimized/brand-gold-logo-900.webp 900w',
  /** Compressed uploaded logo reveal animation MP4 (79KB, down from 5.42MB) */
  logoAnimationUrl: '/assets/optimized/yahweh-logo-anim.mp4',
  /** Primary & secondary WhatsApp / Call lines */
  whatsappPrimary: '233507273254',
  whatsappSecondary: '233597365182',
  phoneDisplayPrimary: '+233 507 273 254',
  phoneDisplaySecondary: '+233 597 365 182',
  email: 'dogbatseyfredrick@gmail.com',
  location: 'Ghana · Nationwide Delivery',
  deliveryDays: 'Tuesdays, Fridays & Saturdays',
  currencySymbol: 'GH₵',
  /** Christmas Promo configuration */
  promo: {
    active: true,
    label: 'Christmas Promo',
    regularPrice: 150,
    promoPrice: 100,
    /** Ends 31st January, 2027 (end of day GMT/Ghana time) */
    endsAt: '2027-01-31T23:59:59Z',
    endLabel: '31st January, 2027',
  },
  payment: {
    method: 'Mobile Money (MTN / Telecel / AT)',
    accountNumber: '+233 597 365 182',
    accountName: 'FREDRICK DOGBATSEY',
    instruction:
      'Use your full name as the payment reference when transferring via Mobile Money.',
  },
  social: {
    instagram: 'https://instagram.com/',
    tiktok: 'https://tiktok.com/',
    x: 'https://x.com/',
  },
  lookbook: [
    {
      id: 'look-black',
      title: 'Jesus — Prince of Peace',
      caption: 'Black · Back graphic · M – 4XL',
      image: '/assets/optimized/lookbook-jesus-black-720.webp',
      srcSet:
        '/assets/optimized/lookbook-jesus-black-480.webp 480w, /assets/optimized/lookbook-jesus-black-720.webp 720w, /assets/optimized/lookbook-jesus-black-896.webp 896w',
      width: 896,
      height: 1200,
      alt: 'Black male model wearing the black YAHWEH MERCH Jesus — Prince of Peace T-shirt showing the back graphic in studio lighting',
      productId: 'jesus-prince-of-peace',
      variantIndex: 0,
    },
    {
      id: 'look-brown',
      title: 'Go Move Mountains',
      caption: 'Brown · Matthew 17:20 · M – 4XL',
      image: '/assets/optimized/lookbook-mountains-brown-720.webp',
      srcSet:
        '/assets/optimized/lookbook-mountains-brown-480.webp 480w, /assets/optimized/lookbook-mountains-brown-720.webp 720w, /assets/optimized/lookbook-mountains-brown-896.webp 896w',
      width: 896,
      height: 1200,
      alt: 'Black female model wearing the brown YAHWEH MERCH Go Move Mountains Matthew 17:20 T-shirt in studio lighting',
      productId: 'go-move-mountains',
      variantIndex: 0,
    },
    {
      id: 'look-white',
      title: 'Preach The Gospel',
      caption: 'White · Mark 16:15 · M – 4XL',
      image: '/assets/optimized/lookbook-preach-white-720.webp',
      srcSet:
        '/assets/optimized/lookbook-preach-white-480.webp 480w, /assets/optimized/lookbook-preach-white-720.webp 720w, /assets/optimized/lookbook-preach-white-896.webp 896w',
      width: 896,
      height: 1200,
      alt: 'Black male model wearing the white YAHWEH MERCH Preach The Gospel Mark 16:15 T-shirt in studio lighting',
      productId: 'preach-the-gospel',
      variantIndex: 1,
    },
    {
      id: 'look-red',
      title: 'Love Like Jesus',
      caption: 'Red · John 15:12–13 · M – 4XL',
      image: '/assets/optimized/lookbook-love-red-720.webp',
      srcSet:
        '/assets/optimized/lookbook-love-red-480.webp 480w, /assets/optimized/lookbook-love-red-720.webp 720w, /assets/optimized/lookbook-love-red-896.webp 896w',
      width: 896,
      height: 1200,
      alt: 'Black female model wearing the red YAHWEH MERCH Love Like Jesus John 15:12–13 T-shirt in studio lighting',
      productId: 'love-like-jesus',
      variantIndex: 2,
    },
  ],
  hero: {
    eyebrow: 'Christmas Promo · Now GH₵100',
    headline: 'Wear the Word. Walk in Grace.',
    subline:
      'Original graphic tees bearing bold scripture and purpose. Sizes M to 4XL available across classic colorways.',
    ctaLabel: 'Shop the Collection',
    productId: 'jesus-prince-of-peace',
  },
  story: {
    eyebrow: 'About YAHWEH MERCH',
    title: 'Designed for conviction, built for everyday wear.',
    paragraphs: [
      'Every YAHWEH MERCH tee carries a message rooted in scripture—minimal YHWH chest branding paired with bold back artwork that sparks conversation everywhere you walk.',
      'Available in generous sizes from M to 4XL across multiple shirt colors. During our Christmas Promo running through 31st January, 2027, every design drops from GH₵150 to GH₵100.',
    ],
    specs: [
      { value: 'GH₵100', label: 'Christmas Promo (was GH₵150)' },
      { value: 'M – 4XL', label: 'Inclusive unisex sizing' },
      { value: '22 Designs', label: 'Original YHWH artwork' },
    ] satisfies BrandSpec[],
  },
} as const;

/**
 * AVAILABLE SIZES (Medium through 4XL)
 */
export const AVAILABLE_SIZES: ShirtSize[] = ['M', 'L', 'XL', '2XL', '3XL', '4XL'];

/**
 * EXTRA TEE COLOR OPTIONS
 * Customers can request any of these garment colors on single-color designs via WhatsApp.
 */
export const CUSTOM_TEE_COLORS = [
  { name: 'Black', hex: '#141413' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Brown', hex: '#4E3324' },
  { name: 'Red', hex: '#9E2424' },
  { name: 'Green', hex: '#5D8A41' },
  { name: 'Burgundy', hex: '#4A2024' },
] as const;

/**
 * SIZE GUIDE TABLE (PLACEHOLDER MEASUREMENTS — REPLACE WITH YOUR EXACT SPECS)
 * Measurements in inches (chest width & body length).
 */
export const SIZE_GUIDE_NOTE =
  'Placeholder measurements shown below — replace these numbers in src/data/catalog.ts with your exact garment measurements before launch.';

export const SIZE_GUIDE_ROWS: SizeGuideRow[] = [
  { size: 'S', chest: '38"', length: '27"' },
  { size: 'M', chest: '40"', length: '28"' },
  { size: 'L', chest: '42"', length: '29"' },
  { size: 'XL', chest: '44"', length: '30"' },
  { size: 'XXL (2XL)', chest: '46"', length: '31"' },
  { size: '3XL', chest: '48"', length: '32"' },
  { size: '4XL', chest: '50"', length: '33"' },
];

/**
 * PRODUCT CATALOG — ALL UPLOADED YAHWEH MERCH DESIGNS
 * All multi-color mockups are grouped cleanly under one product card with color swatches.
 * Duplicate file WALK_BY_FAITH_MOCKUP_BLACK_-_Copy was skipped.
 */
export const PRODUCTS: Product[] = [
  {
    id: 'jesus-prince-of-peace',
    name: 'Jesus — Prince of Peace',
    scripture: 'Isaiah 9:6',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Radiant orange, red, and green halo print framing the crown of thorns and dove on the back, paired with a clean orange YHWH chest mark.',
    sizes: AVAILABLE_SIZES,
    featured: true,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/jesus-900.webp',
        srcSet:
          '/assets/optimized/jesus-480.webp 480w, /assets/optimized/jesus-800.webp 800w, /assets/optimized/jesus-900.webp 900w',
        heroSrcSet:
          '/assets/optimized/jesus-480.webp 480w, /assets/optimized/jesus-800.webp 800w, /assets/optimized/jesus-1200.webp 1200w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'ezekiel-36-26',
    name: 'Ezekiel 36:26',
    scripture: 'Ezekiel 36:26',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'High-contrast etched stone-to-flesh heart artwork with full scripture verse on the back and a minimalist white YHWH mark on the front.',
    sizes: AVAILABLE_SIZES,
    featured: true,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/ezekiel-36-26-736.webp',
        srcSet:
          '/assets/optimized/ezekiel-36-26-480.webp 480w, /assets/optimized/ezekiel-36-26-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'go-move-mountains',
    name: 'Go Move Mountains',
    scripture: 'Matthew 17:20',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Bold warped distressed typography across the back referencing Matthew 17:20, balanced with a subtle chest YHWH logo on the front.',
    sizes: AVAILABLE_SIZES,
    featured: true,
    defaultSide: 'back',
    variants: [
      {
        color: 'Brown',
        swatchHex: '#4E3324',
        image: '/assets/optimized/go-move-mountains-brown-900.webp',
        srcSet:
          '/assets/optimized/go-move-mountains-brown-480.webp 480w, /assets/optimized/go-move-mountains-brown-800.webp 800w, /assets/optimized/go-move-mountains-brown-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Red',
        swatchHex: '#9E2424',
        image: '/assets/optimized/go-move-mountains-red-900.webp',
        srcSet:
          '/assets/optimized/go-move-mountains-red-480.webp 480w, /assets/optimized/go-move-mountains-red-800.webp 800w, /assets/optimized/go-move-mountains-red-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'love-like-jesus',
    name: 'Love Like Jesus',
    scripture: 'John 15:12–13',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Statement wavy display lettering across the back quoting John 15:12–13. Available in Black, Brown, and Red mockups.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/love-like-jesus-black-900.webp',
        srcSet:
          '/assets/optimized/love-like-jesus-black-480.webp 480w, /assets/optimized/love-like-jesus-black-800.webp 800w, /assets/optimized/love-like-jesus-black-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Brown',
        swatchHex: '#4E3324',
        image: '/assets/optimized/love-like-jesus-brown-900.webp',
        srcSet:
          '/assets/optimized/love-like-jesus-brown-480.webp 480w, /assets/optimized/love-like-jesus-brown-800.webp 800w, /assets/optimized/love-like-jesus-brown-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Red',
        swatchHex: '#9E2424',
        image: '/assets/optimized/love-like-jesus-red-900.webp',
        srcSet:
          '/assets/optimized/love-like-jesus-red-480.webp 480w, /assets/optimized/love-like-jesus-red-800.webp 800w, /assets/optimized/love-like-jesus-red-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'he-first-loved-us',
    name: 'He First Loved Us',
    scripture: '1 John 4:19',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Playful bold stacked lettering on the back celebrating 1 John 4:19. Choose between Black (orange/yellow print), White (blue print), or Green (yellow/forest print).',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/he-first-loved-us-black-736.webp',
        srcSet:
          '/assets/optimized/he-first-loved-us-black-480.webp 480w, /assets/optimized/he-first-loved-us-black-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/he-first-loved-us-white-736.webp',
        srcSet:
          '/assets/optimized/he-first-loved-us-white-480.webp 480w, /assets/optimized/he-first-loved-us-white-736.webp 736w',
        width: 736,
        height: 1308,
        frameBg: '#1D1B18',
        sheetLayout: 'stacked-178',
        hasBackMockup: true,
      },
      {
        color: 'Green',
        swatchHex: '#5D8A41',
        image: '/assets/aistudio/IMG_1188_4893a7f6.png',
        width: 1536,
        height: 2752,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'he-left-the-99',
    name: 'He Left The 99',
    scripture: 'Luke 15:1–7',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Red 99 shepherd and lamb graphic telling the parable of Luke 15:1–7. Available in Black and White editions.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/he-left-99-black-736.webp',
        srcSet:
          '/assets/optimized/he-left-99-black-480.webp 480w, /assets/optimized/he-left-99-black-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/he-left-99-white-736.webp',
        srcSet:
          '/assets/optimized/he-left-99-white-480.webp 480w, /assets/optimized/he-left-99-white-736.webp 736w',
        width: 736,
        height: 1308,
        frameBg: '#1D1B18',
        sheetLayout: 'stacked-178',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'preach-the-gospel',
    name: 'Preach The Gospel',
    scripture: 'Mark 16:15',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Oversized globe and condensed PREACH headline from Mark 16:15. Available in Black (yellow print) or White (red/navy print).',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/preach-gospel-black-736.webp',
        srcSet:
          '/assets/optimized/preach-gospel-black-480.webp 480w, /assets/optimized/preach-gospel-black-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/preach-gospel-white-736.webp',
        srcSet:
          '/assets/optimized/preach-gospel-white-480.webp 480w, /assets/optimized/preach-gospel-white-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#000000',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'serve-planted',
    name: 'Serve Where Planted',
    scripture: 'Colossians 3:23',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Botanical floral print reading "Serve Where The Lord Has Planted You." Choose Purple or Pink accent lettering on black.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black / Purple',
        swatchHex: '#7B2CBF',
        image: '/assets/optimized/serve-planted-alt-736.webp',
        srcSet:
          '/assets/optimized/serve-planted-alt-480.webp 480w, /assets/optimized/serve-planted-alt-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'Black / Pink',
        swatchHex: '#EC6A9F',
        image: '/assets/optimized/serve-planted-736.webp',
        srcSet:
          '/assets/optimized/serve-planted-480.webp 480w, /assets/optimized/serve-planted-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'go-make-disciples',
    name: 'Go Make Disciples',
    scripture: 'Matthew 28:19',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Wireframe earth and blackletter typography reading "Go Make Disciples Of All Nations" on a heavyweight black tee.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/go-make-disciples-900.webp',
        srcSet:
          '/assets/optimized/go-make-disciples-480.webp 480w, /assets/optimized/go-make-disciples-800.webp 800w, /assets/optimized/go-make-disciples-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'jesus-is-my-hope',
    name: 'Jesus Is My Hope',
    scripture: 'Psalm 42:11',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Vibrant orange display type with globe wireframe and Psalm 42:11 excerpt on the back, finished with an orange YHWH front mark.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/jesus-is-my-hope-900.webp',
        srcSet:
          '/assets/optimized/jesus-is-my-hope-480.webp 480w, /assets/optimized/jesus-is-my-hope-800.webp 800w, /assets/optimized/jesus-is-my-hope-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'grace-looks-good',
    name: 'Grace Looks Good On You',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Earth-brown tee with vintage cream display type, distressed rose accents, and crown-of-thorns motif on the back.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Brown',
        swatchHex: '#4E3324',
        image: '/assets/optimized/grace-looks-good-900.webp',
        srcSet:
          '/assets/optimized/grace-looks-good-480.webp 480w, /assets/optimized/grace-looks-good-800.webp 800w, /assets/optimized/grace-looks-good-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'jesus-new-wine',
    name: 'Bring New Wine',
    scripture: 'Mark 2:22',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Rich leaf-green tee printed with detailed botanical grapevine artwork and yellow script reading "Jesus Bring New Wine Out Of Me."',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Green',
        swatchHex: '#5D8A41',
        image: '/assets/optimized/jesus-new-wine-900.webp',
        srcSet:
          '/assets/optimized/jesus-new-wine-480.webp 480w, /assets/optimized/jesus-new-wine-800.webp 800w, /assets/optimized/jesus-new-wine-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'cristo-yo-te-amo',
    name: 'Cristo Yo Te Amo',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Deep burgundy tee featuring airbrushed pink script over a soft botanical flower reading "Cristo Yo Te Amo — No hay nadie como Tú Jesús."',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Burgundy',
        swatchHex: '#4A2024',
        image: '/assets/optimized/christo-yo-te-amo-900.webp',
        srcSet:
          '/assets/optimized/christo-yo-te-amo-480.webp 480w, /assets/optimized/christo-yo-te-amo-800.webp 800w, /assets/optimized/christo-yo-te-amo-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'jeremiah-29-11',
    name: 'Jeremiah 29:11',
    scripture: 'Jeremiah 29:11',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Clean white tee with bold black display lettering and olive-green flower emerging from rock on the back.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/jeremiah-29-11-736.webp',
        srcSet:
          '/assets/optimized/jeremiah-29-11-480.webp 480w, /assets/optimized/jeremiah-29-11-736.webp 736w',
        width: 736,
        height: 1308,
        frameBg: '#1D1B18',
        sheetLayout: 'stacked-178',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'labourers-11th-hour',
    name: 'Labourers Of The 11th Hour',
    scripture: 'Matthew 20:1–16',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Gold-yellow distressed lettering across the back paired with a small illustrated clock emblem on the front chest.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/labourers-11th-hour-736.webp',
        srcSet:
          '/assets/optimized/labourers-11th-hour-480.webp 480w, /assets/optimized/labourers-11th-hour-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'love-is-patience',
    name: 'Love Is Patience',
    scripture: '1 Corinthians 13:4',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Illustration',
    fit: 'Relaxed unisex fit',
    description:
      'Vibrant botanical mosaic artwork across the back with subtle orange YHWH chest branding on the front.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/love-is-patience-736.webp',
        srcSet:
          '/assets/optimized/love-is-patience-480.webp 480w, /assets/optimized/love-is-patience-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'trust-in-the-lord',
    name: 'Trust In The Lord',
    scripture: 'Isaiah 26:4',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Lavender graphic block and cross photography referencing Isaiah 26:4 on jet black cotton with matching chest mark.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/trust-in-the-lord-736.webp',
        srcSet:
          '/assets/optimized/trust-in-the-lord-480.webp 480w, /assets/optimized/trust-in-the-lord-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'walk-by-faith',
    name: 'Walk By Faith',
    scripture: '2 Corinthians 5:7',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Soft pink sculpted footprint typography on the back with matching miniature YHWH emblem on the front.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/walk-by-faith-736.webp',
        srcSet:
          '/assets/optimized/walk-by-faith-480.webp 480w, /assets/optimized/walk-by-faith-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'whatever-you-do',
    name: 'Whatever You Do',
    scripture: '1 Corinthians 10:31',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Framed cream retro lettering quoting 1 Corinthians 10:31 on the back with a crisp white YHWH mark on the chest.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/optimized/whatever-you-do-736.webp',
        srcSet:
          '/assets/optimized/whatever-you-do-480.webp 480w, /assets/optimized/whatever-you-do-736.webp 736w',
        width: 736,
        height: 1472,
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'lord-i-cant',
    name: "Lord, I Can't But You Can",
    scripture: 'Philippians 4:13',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Clean white tee featuring bold black statement text accented with bright scripture callouts across the back.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/lord-i-cant-900.webp',
        srcSet:
          '/assets/optimized/lord-i-cant-480.webp 480w, /assets/optimized/lord-i-cant-800.webp 800w, /assets/optimized/lord-i-cant-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#000000',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'prayer-changes-things',
    name: 'Prayer Changes Things',
    scripture: 'James 5:16',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Scripture',
    fit: 'Relaxed unisex fit',
    description:
      'Crisp white tee with distressed crimson block typography overlaid in brush script quoting James 5:16.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/prayer-changes-things-900.webp',
        srcSet:
          '/assets/optimized/prayer-changes-things-480.webp 480w, /assets/optimized/prayer-changes-things-800.webp 800w, /assets/optimized/prayer-changes-things-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#000000',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
  {
    id: 'more-pray-worry-less',
    name: 'Pray More, Worry Less',
    regularPrice: 150,
    promoPrice: 100,
    category: 'Typography',
    fit: 'Relaxed unisex fit',
    description:
      'Stacked monochrome typography pierced by vibrant 3D green "PRAY" lettering on a crisp white tee.',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/optimized/prayer-more-green-900.webp',
        srcSet:
          '/assets/optimized/prayer-more-green-480.webp 480w, /assets/optimized/prayer-more-green-800.webp 800w, /assets/optimized/prayer-more-green-900.webp 900w',
        width: 900,
        height: 1613,
        frameBg: '#000000',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
    ],
  },
];

export function getDisplayPrice(product: Product): number {
  return BRAND_CONFIG.promo.active ? product.promoPrice : product.regularPrice;
}

export function getVariantRegularPrice(product: Product, variant?: ColorVariant): number {
  if (variant && typeof variant.regularPrice === 'number' && variant.regularPrice > 0) {
    return variant.regularPrice;
  }
  return product.regularPrice;
}

export function getVariantDisplayPrice(product: Product, variant?: ColorVariant): number {
  if (BRAND_CONFIG.promo.active) {
    if (variant && typeof variant.promoPrice === 'number' && variant.promoPrice > 0) {
      return variant.promoPrice;
    }
    return product.promoPrice;
  }
  return getVariantRegularPrice(product, variant);
}

export function getVariantSizeStock(
  variant: ColorVariant | undefined,
  size: ShirtSize
): number | null {
  if (!variant?.stock) return null;
  const val = variant.stock[size];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export function isVariantSizeInStock(
  variant: ColorVariant | undefined,
  size: ShirtSize
): boolean {
  if (variant?.outOfStock === true) return false;
  const count = getVariantSizeStock(variant, size);
  if (count === null) return true; // Untracked stock = available
  return count > 0;
}

export function getVariantTotalStock(variant: ColorVariant | undefined): number | null {
  if (!variant?.stock) return null;
  const entries = Object.values(variant.stock).filter(
    (v): v is number => typeof v === 'number' && Number.isFinite(v)
  );
  if (entries.length === 0) return null;
  return entries.reduce((sum, n) => sum + Math.max(0, n), 0);
}

export function isVariantInStock(
  product: Product,
  variant: ColorVariant | undefined
): boolean {
  if (variant?.outOfStock === true) return false;
  if (!variant?.stock) return true;
  const sizes = product.sizes.length > 0 ? product.sizes : ALL_SHIRT_SIZES;
  return sizes.some((s) => isVariantSizeInStock(variant, s));
}

export function getFirstInStockVariantIndex(product: Product): number {
  const idx = product.variants.findIndex((v) => isVariantInStock(product, v));
  return idx >= 0 ? idx : 0;
}

export function getFirstInStockSize(
  product: Product,
  variant: ColorVariant | undefined,
  preferred?: ShirtSize
): ShirtSize {
  if (preferred && product.sizes.includes(preferred) && isVariantSizeInStock(variant, preferred)) {
    return preferred;
  }
  if (product.sizes.includes('L') && isVariantSizeInStock(variant, 'L')) {
    return 'L';
  }
  const available = product.sizes.find((s) => isVariantSizeInStock(variant, s));
  return available ?? product.sizes[0] ?? 'L';
}

export function resolveVariantImage(
  product: Product,
  color: string
): string {
  const match = product.variants.find(
    (v) => v.color.toLowerCase() === color.toLowerCase()
  );
  const raw = match?.image || product.variants[0]?.image || '';
  if (raw.toLowerCase().startsWith('blob:')) return '';
  return raw;
}

export function normalizeClientProduct(raw: Product): Product {
  const variants = (raw.variants || []).map((v) => {
    const legacy = v as unknown as Record<string, unknown>;
    const candidate = [v.image, legacy.imageUrl, legacy.mockupUrl, legacy.photo].find(
      (x): x is string => typeof x === 'string' && x.trim().length > 0 && !x.trim().toLowerCase().startsWith('blob:')
    );
    return {
      ...v,
      image: candidate ? candidate.trim() : '',
    };
  });
  return { ...raw, variants };
}

export function formatPrice(amount: number): string {
  return `${BRAND_CONFIG.currencySymbol}${amount}`;
}

export function buildWhatsAppOrderUrl(
  product: Product,
  size: ShirtSize,
  color: string,
  line: 'primary' | 'secondary' = 'primary',
  quantity = 1
): string {
  const number =
    line === 'secondary'
      ? BRAND_CONFIG.whatsappSecondary
      : BRAND_CONFIG.whatsappPrimary;
  const variant = product.variants.find(
    (v) => v.color.toLowerCase() === color.toLowerCase()
  );
  const unitPrice = getVariantDisplayPrice(product, variant);
  const regPrice = getVariantRegularPrice(product, variant);
  const total = unitPrice * quantity;
  const promoNote = BRAND_CONFIG.promo.active
    ? ` (${BRAND_CONFIG.promo.label} — was ${formatPrice(regPrice)})`
    : '';
  const summaryLine = `${product.name} - ${color} - ${size} x${quantity} - ${formatPrice(total)}`;
  const message = `Hi ${BRAND_CONFIG.name}, I would like to order:\n\n${summaryLine}${promoNote}\n\nPlease confirm availability and delivery details.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function buildGeneralWhatsAppUrl(
  line: 'primary' | 'secondary' = 'primary'
): string {
  const number =
    line === 'secondary'
      ? BRAND_CONFIG.whatsappSecondary
      : BRAND_CONFIG.whatsappPrimary;
  const message = `Hi ${BRAND_CONFIG.name}, I would like to inquire about the Christmas Promo tees.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
