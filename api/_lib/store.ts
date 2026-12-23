import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type ShirtSizeRecord = 'S' | 'M' | 'L' | 'XL' | '2XL' | '3XL' | '4XL';

export interface ProductVariantRecord {
  color: string;
  swatchHex: string;
  image: string;
  regularPrice?: number;
  promoPrice?: number;
  stock?: Partial<Record<ShirtSizeRecord, number>>;
  outOfStock?: boolean;
  frameBg: string;
  sheetLayout: 'stacked-179' | 'stacked-200' | 'stacked-178' | 'single';
  hasBackMockup: boolean;
}

export interface ProductRecord {
  id: string;
  name: string;
  scripture?: string;
  regularPrice: number;
  promoPrice: number;
  category: 'Typography' | 'Illustration' | 'Scripture';
  fit: string;
  description: string;
  sizes: ShirtSizeRecord[];
  variants: ProductVariantRecord[];
  featured: boolean;
  defaultSide: 'back' | 'front';
  isCustom?: boolean;
  createdAt?: string;
}

export const ALL_SHIRT_SIZES: ShirtSizeRecord[] = [
  'S',
  'M',
  'L',
  'XL',
  '2XL',
  '3XL',
  '4XL',
];

export const DEFAULT_SIZES: ShirtSizeRecord[] = [
  'M',
  'L',
  'XL',
  '2XL',
  '3XL',
  '4XL',
];

const VALID_SIZE_SET = new Set<string>(ALL_SHIRT_SIZES);
const KV_KEY = 'yahweh_merch_custom_products_v1';

function getKvConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ''
  ).trim();
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ''
  ).trim();
  if (!url || !token) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return { url: url.replace(/\/+$/, ''), token };
  } catch {
    return null;
  }
}

function getFallbackStorePath(): string {
  // Vercel serverless filesystem is read-only except /tmp
  if (process.env.VERCEL) {
    return path.resolve('/tmp', 'yahweh-merch-store.json');
  }
  const dir = path.resolve(process.cwd(), 'server', 'data');
  return path.resolve(dir, 'store.json');
}

function pickLegacyImageField(obj: Record<string, unknown>): string {
  const candidates = [obj.image, obj.imageUrl, obj.mockupUrl, obj.photo];
  for (const c of candidates) {
    if (typeof c === 'string') {
      const trimmed = c.trim();
      if (trimmed && !trimmed.toLowerCase().startsWith('blob:')) {
        return trimmed;
      }
    }
  }
  return '';
}

export function sanitizeStockMap(raw: unknown): Partial<Record<ShirtSizeRecord, number>> | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const input = raw as Record<string, unknown>;
  const out: Partial<Record<ShirtSizeRecord, number>> = {};
  let hasAny = false;
  for (const size of ALL_SHIRT_SIZES) {
    if (!(size in input)) continue;
    const val = input[size];
    if (val === '' || val === null || val === undefined) continue;
    const num = Number(val);
    if (Number.isFinite(num) && num >= 0 && num <= 9999) {
      out[size] = Math.floor(num);
      hasAny = true;
    }
  }
  return hasAny ? out : undefined;
}

export function normalizeVariantRecord(
  raw: unknown,
  fallbackImage = ''
): ProductVariantRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const color = typeof v.color === 'string' ? v.color.trim() : '';
  if (!color) return null;
  const swatchHex =
    typeof v.swatchHex === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.swatchHex.trim())
      ? v.swatchHex.trim().toUpperCase()
      : '#141413';
  const image = pickLegacyImageField(v) || fallbackImage;
  const regPrice =
    typeof v.regularPrice === 'number' && Number.isFinite(v.regularPrice) && v.regularPrice >= 1
      ? Math.round(v.regularPrice)
      : undefined;
  const promoPrice =
    typeof v.promoPrice === 'number' && Number.isFinite(v.promoPrice) && v.promoPrice >= 1
      ? Math.round(v.promoPrice)
      : undefined;
  const stock = sanitizeStockMap(v.stock);
  const sheetLayout =
    v.sheetLayout === 'stacked-179' ||
    v.sheetLayout === 'stacked-200' ||
    v.sheetLayout === 'stacked-178' ||
    v.sheetLayout === 'single'
      ? v.sheetLayout
      : 'single';
  const frameBg =
    typeof v.frameBg === 'string' && v.frameBg.trim()
      ? v.frameBg.trim()
      : '#F5F4F0';

  return {
    color,
    swatchHex,
    image,
    ...(regPrice !== undefined ? { regularPrice: regPrice } : {}),
    ...(promoPrice !== undefined ? { promoPrice } : {}),
    ...(stock ? { stock } : {}),
    ...(v.outOfStock === true ? { outOfStock: true } : {}),
    frameBg,
    sheetLayout,
    hasBackMockup: Boolean(v.hasBackMockup),
  };
}

/**
 * Safely migrates legacy single-product records and merges duplicate design names
 * into ONE grouped design product with color variants[].
 */
export function normalizeAndGroupProducts(rawList: unknown): ProductRecord[] {
  if (!Array.isArray(rawList)) return [];

  const groupedByName = new Map<string, ProductRecord>();
  const ordered: ProductRecord[] = [];

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const name = typeof raw.name === 'string' ? raw.name.trim() : '';
    const id = typeof raw.id === 'string' ? raw.id.trim() : '';
    if (!name || !id) continue;

    const legacyTopImage = pickLegacyImageField(raw);
    const rawVariants = Array.isArray(raw.variants) ? raw.variants : [];
    const variants: ProductVariantRecord[] = [];
    for (const rv of rawVariants) {
      const normalized = normalizeVariantRecord(rv, legacyTopImage);
      if (normalized) variants.push(normalized);
    }

    if (variants.length === 0) {
      variants.push({
        color: 'Black',
        swatchHex: '#141413',
        image: legacyTopImage,
        frameBg: '#F5F4F0',
        sheetLayout: 'single',
        hasBackMockup: false,
      });
    }

    const rawSizes = Array.isArray(raw.sizes) ? raw.sizes : DEFAULT_SIZES;
    const sizes = rawSizes.filter(
      (s): s is ShirtSizeRecord => typeof s === 'string' && VALID_SIZE_SET.has(s)
    );
    const finalSizes: ShirtSizeRecord[] = sizes.length > 0 ? sizes : [...DEFAULT_SIZES];

    const category =
      raw.category === 'Illustration' || raw.category === 'Scripture'
        ? raw.category
        : 'Typography';

    const record: ProductRecord = {
      id,
      name,
      scripture:
        typeof raw.scripture === 'string' && raw.scripture.trim()
          ? raw.scripture.trim()
          : undefined,
      regularPrice:
        typeof raw.regularPrice === 'number' && Number.isFinite(raw.regularPrice)
          ? Math.round(raw.regularPrice)
          : 150,
      promoPrice:
        typeof raw.promoPrice === 'number' && Number.isFinite(raw.promoPrice)
          ? Math.round(raw.promoPrice)
          : 100,
      category,
      fit: typeof raw.fit === 'string' && raw.fit.trim() ? raw.fit.trim() : 'Relaxed unisex fit',
      description:
        typeof raw.description === 'string' && raw.description.trim()
          ? raw.description.trim()
          : 'New YAHWEH MERCH release available in sizes M to 4XL.',
      sizes: finalSizes,
      variants,
      featured: Boolean(raw.featured),
      defaultSide: raw.defaultSide === 'back' ? 'back' : 'front',
      isCustom: raw.isCustom !== false,
      createdAt:
        typeof raw.createdAt === 'string' && raw.createdAt
          ? raw.createdAt
          : undefined,
    };

    const nameKey = name.toLowerCase().replace(/\s+/g, ' ');
    const existingGroup = groupedByName.get(nameKey);
    if (!existingGroup) {
      groupedByName.set(nameKey, record);
      ordered.push(record);
    } else {
      // Merge variants from duplicate design name without losing any color or image
      for (const v of record.variants) {
        const existingVar = existingGroup.variants.find(
          (ev) => ev.color.toLowerCase() === v.color.toLowerCase()
        );
        if (!existingVar) {
          existingGroup.variants.push(v);
        } else if (!existingVar.image && v.image) {
          existingVar.image = v.image;
        }
      }
      // Union sizes so all tracked variant sizes appear
      for (const s of record.sizes) {
        if (!existingGroup.sizes.includes(s)) existingGroup.sizes.push(s);
      }
    }
  }

  return ordered;
}

export function getStorageMode(): 'kv' | 'tmp' | 'file' {
  if (getKvConfig()) return 'kv';
  return process.env.VERCEL ? 'tmp' : 'file';
}

function parseKvPayload(rawResult: string): ProductRecord[] {
  let parsed: unknown = JSON.parse(rawResult);
  // Handle any legacy double-stringified payload written earlier to Upstash KV
  if (typeof parsed === 'string' && parsed.trim().startsWith('[')) {
    parsed = JSON.parse(parsed);
  }
  return normalizeAndGroupProducts(parsed);
}

function writeFileStore(products: ProductRecord[]): 'tmp' | 'file' {
  const filePath = getFallbackStorePath();
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  let existing: Record<string, unknown> = {};
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        existing = parsed as Record<string, unknown>;
      }
    }
  } catch {
    existing = {};
  }
  const serialized = JSON.stringify({ ...existing, customProducts: products }, null, 2);
  const tempPath = path.resolve(dir, `.store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(tempPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch {
    // Clean up temp file if rename fails (e.g. EXDEV/EPERM) and write directly
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup failure
    }
    fs.writeFileSync(filePath, serialized, { encoding: 'utf8', mode: 0o600 });
  }
  return process.env.VERCEL ? 'tmp' : 'file';
}

function readFileStore(): ProductRecord[] {
  try {
    const filePath = getFallbackStorePath();
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as { customProducts?: unknown } | unknown[];
    if (Array.isArray(parsed)) return normalizeAndGroupProducts(parsed);
    return normalizeAndGroupProducts(parsed.customProducts);
  } catch {
    return [];
  }
}

export async function readCustomProducts(): Promise<ProductRecord[]> {
  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(`${kv.url}/get/${encodeURIComponent(KV_KEY)}`, {
        headers: { Authorization: `Bearer ${kv.token}` },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = (await res.json()) as { result?: string | null; error?: string };
        if (!data.error) {
          if (typeof data.result === 'string' && data.result) {
            return parseKvPayload(data.result);
          }
          return [];
        }
        console.error('[store] KV read error:', data.error);
      } else {
        console.error('[store] KV read failed HTTP', res.status);
      }
    } catch (err) {
      console.error(
        '[store] KV read unreachable:',
        err instanceof Error ? err.message : 'unknown error'
      );
    }
  }

  return readFileStore();
}

export async function writeCustomProducts(products: ProductRecord[]): Promise<'kv' | 'tmp' | 'file'> {
  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', KV_KEY, JSON.stringify(products)]),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!body.error) {
          return 'kv';
        }
        console.error('[store] KV write error:', body.error);
        if (process.env.VERCEL) {
          throw new Error(`KV_WRITE_FAILED: ${body.error}`);
        }
      } else {
        console.error('[store] KV write failed HTTP', res.status);
        if (process.env.VERCEL) {
          throw new Error(`KV_WRITE_FAILED: HTTP ${res.status}`);
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('KV_WRITE_FAILED')) {
        throw err;
      }
      console.error(
        '[store] KV write unreachable:',
        err instanceof Error ? err.message : 'unknown error'
      );
      if (process.env.VERCEL) {
        throw new Error('KV_WRITE_FAILED: Unable to reach KV storage');
      }
    }
  }

  return writeFileStore(products);
}

export const PROMO_CONFIG = {
  active: true,
  label: 'Christmas Promo',
  endsAt: '2027-01-31T23:59:59Z',
  currency: 'GHS',
  currencySymbol: 'GH₵',
};

export function isPromoActiveNow(): boolean {
  if (!PROMO_CONFIG.active) return false;
  return Date.now() <= new Date(PROMO_CONFIG.endsAt).getTime();
}

export const BASE_CATALOG_MAP: Record<
  string,
  { name: string; regularPrice: number; promoPrice: number }
> = {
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
