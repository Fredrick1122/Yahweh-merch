export type ShirtSize = 'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL';

export type SheetLayout = 'stacked-179' | 'stacked-200' | 'stacked-178' | 'single';

export interface ColorVariant {
  /** Display name of the color, e.g. "Black" or "Brown" */
  color: string;
  /** Hex swatch shown in the color picker */
  swatchHex: string;
  /** Uploaded mockup image path */
  image: string;
  /** Background tone behind the mockup frame so the image integrates seamlessly */
  frameBg: string;
  /** Vertical sheet structure of the uploaded PNG (front top, back bottom) */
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
  /** Exact uploaded brand logo (white YHWH / YAHWEH MERCH on black) */
  logoUrl: '/assets/aistudio/YHWH_MERCH_BRAND_LOGO_21e371ba.png',
  /** Exact uploaded 3D gold logo mark */
  goldLogoUrl: '/assets/aistudio/3DLogoLab__1__534e0c1a.png',
  /** Exact uploaded logo reveal animation MP4 */
  logoAnimationUrl: '/assets/aistudio/YAHWEH_LOGO_ANIMATION_4e242b7d.mp4',
  /** Primary & secondary WhatsApp / Call lines */
  whatsappPrimary: '233507273254',
  whatsappSecondary: '233597365182',
  phoneDisplayPrimary: '+233 507 273 254',
  phoneDisplaySecondary: '+233 597 365 182',
  email: 'dogbatseyfredrick@gmail.com',
  location: 'Ghana · Nationwide Delivery',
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
      image: '/src/assets/images/lookbook_jesus_black_1797936177937.jpg',
      alt: 'Black male model wearing the black YAHWEH MERCH Jesus — Prince of Peace T-shirt showing the back graphic in studio lighting',
      productId: 'jesus-prince-of-peace',
      variantIndex: 0,
    },
    {
      id: 'look-brown',
      title: 'Go Move Mountains',
      caption: 'Brown · Matthew 17:20 · M – 4XL',
      image: '/src/assets/images/lookbook_mountains_brown_1797936179009.jpg',
      alt: 'Black female model wearing the brown YAHWEH MERCH Go Move Mountains Matthew 17:20 T-shirt in studio lighting',
      productId: 'go-move-mountains',
      variantIndex: 0,
    },
    {
      id: 'look-white',
      title: 'Preach The Gospel',
      caption: 'White · Mark 16:15 · M – 4XL',
      image: '/src/assets/images/lookbook_preach_white_1797936178808.jpg',
      alt: 'Black male model wearing the white YAHWEH MERCH Preach The Gospel Mark 16:15 T-shirt in studio lighting',
      productId: 'preach-the-gospel',
      variantIndex: 1,
    },
    {
      id: 'look-red',
      title: 'Love Like Jesus',
      caption: 'Red · John 15:12–13 · M – 4XL',
      image: '/src/assets/images/lookbook_love_red_1797936180288.jpg',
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
        image: '/assets/aistudio/JESUS_a83f9446.png',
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
        image: '/assets/aistudio/EZEKIEL_36_26_MOCKUP_f160b734.png',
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
        image: '/assets/aistudio/GO_MOVE_MOUNTAINS_BROWN_849183ec.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Red',
        swatchHex: '#9E2424',
        image: '/assets/aistudio/GO_MOVE_MOUNTAINS_RED_88e02b02.png',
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
        image: '/assets/aistudio/LOVE_LIKE_JESUS_77eb0f8d.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Brown',
        swatchHex: '#4E3324',
        image: '/assets/aistudio/LOVE_LIKE_JESUS_BROWN_bce50f70.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-179',
        hasBackMockup: true,
      },
      {
        color: 'Red',
        swatchHex: '#9E2424',
        image: '/assets/aistudio/LOVE_LIKE_JESUS_RED_dbfc7aa7.png',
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
      'Playful bold stacked lettering on the back celebrating 1 John 4:19. Choose between Black (orange/yellow print) or White (blue print).',
    sizes: AVAILABLE_SIZES,
    featured: false,
    defaultSide: 'back',
    variants: [
      {
        color: 'Black',
        swatchHex: '#141413',
        image: '/assets/aistudio/HE_FIRST_LOVED_US_MOCKUP_BLACK_8b6833d1.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/aistudio/HE_FIRST_LOVED_US_MOCKUP_1d1ce7a5.png',
        frameBg: '#1D1B18',
        sheetLayout: 'stacked-178',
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
        image: '/assets/aistudio/HE_LEFT_THE_99_MOCKUP_BLACK_1714853d.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/aistudio/HE_LEFT_THE_99_MOCKUP_WHITE_2dfc6417.png',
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
        image: '/assets/aistudio/PREACH_THE_GOSPEL_MOCKUP_BLACK_38ddd310.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'White',
        swatchHex: '#FFFFFF',
        image: '/assets/aistudio/PREACH_DESIGN_WHITE_19e78620.png',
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
        image: '/assets/aistudio/SERVE_WHERE_THE_LORD_HAS_PLANTED_YOU_MOCKUP_2_7897c3ba.png',
        frameBg: '#FFFFFF',
        sheetLayout: 'stacked-200',
        hasBackMockup: true,
      },
      {
        color: 'Black / Pink',
        swatchHex: '#EC6A9F',
        image: '/assets/aistudio/SERVE_WHERE_THE_LORD_HAS_PLANTED_YOU_MOCKUP_0ecb64f5.png',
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
        image: '/assets/aistudio/GO_MAKE_DISCIPLES_OF_ALL_NATIONS_487c8442.png',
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
        image: '/assets/aistudio/JESUS_IS_MY_HOPE_acd30acb.png',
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
        image: '/assets/aistudio/GRACE_LOOKS_GOOD_ON_YOU_4251f909.png',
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
        image: '/assets/aistudio/JESUS_BRING_NEW_WINE_bc119ce2.png',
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
        image: '/assets/aistudio/CHRISTO_YO_TE_AMO_DESIGN_bc891b8f.png',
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
        image: '/assets/aistudio/JEREMIAH_DESIGN_MOCKUP_59a714c9.png',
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
        image: '/assets/aistudio/LABOURERS_OF_THE_11TH_HOUR_c5ec5f52.png',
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
        image: '/assets/aistudio/LOVE_IS_PATIENCE_BLACK_MOCKUP_4c5ef5bc.png',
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
        image: '/assets/aistudio/MOCKUP_TRUST_IN_THE_LORD_81a807fa.png',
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
        image: '/assets/aistudio/WALK_BY_FAITH_MOCKUP_BLACK_78141f75.png',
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
        image: '/assets/aistudio/WHATEVER_YOU_DO_MOCKUP_cd6135ab.png',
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
        image: '/assets/aistudio/LORD_I_CANT_BUT_YOU_CAN_MOCKUP_18f672db.png',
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
        image: '/assets/aistudio/PRAYER_CHANGES_THINGS_b5c6a104.png',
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
        image: '/assets/aistudio/PRAYER_MORE_GREEN_9a31ed5e.png',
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

export function formatPrice(amount: number): string {
  return `${BRAND_CONFIG.currencySymbol}${amount}`;
}

export function buildWhatsAppOrderUrl(
  product: Product,
  size: ShirtSize,
  color: string,
  line: 'primary' | 'secondary' = 'primary'
): string {
  const number =
    line === 'secondary'
      ? BRAND_CONFIG.whatsappSecondary
      : BRAND_CONFIG.whatsappPrimary;
  const price = getDisplayPrice(product);
  const promoNote = BRAND_CONFIG.promo.active
    ? ` (${BRAND_CONFIG.promo.label} — was ${formatPrice(product.regularPrice)})`
    : '';
  const message = `Hi ${BRAND_CONFIG.name}, I would like to order:\n\n• Design: ${product.name}\n• Color: ${color}\n• Size: ${size}\n• Price: ${formatPrice(price)}${promoNote}\n\nPlease confirm availability and delivery details.`;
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
