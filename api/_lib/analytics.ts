import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type AnalyticsEventType = 'visit' | 'product_view' | 'whatsapp_tap';

export interface DailyBucket {
  date: string; // YYYY-MM-DD (UTC)
  visits: number;
  productViews: number;
  whatsappTaps: number;
  orders: number;
  revenue: number;
}

export interface ProductStat {
  id: string;
  name: string;
  views: number;
  whatsappTaps: number;
}

export interface OrderLogEntry {
  orderRef: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  fulfillment: 'delivery' | 'pickup';
  itemsSummary: string;
  total: number;
  totalQuantity: number;
  deliveryStatus: 'sent' | 'fallback';
}

export interface AnalyticsStore {
  totalVisits: number;
  uniqueVisitorHashes: string[];
  productViews: number;
  whatsappTaps: number;
  ordersPlaced: number;
  totalShirtsOrdered: number;
  totalRevenue: number;
  daily: DailyBucket[];
  topProducts: ProductStat[];
  recentOrders: OrderLogEntry[];
  updatedAt: string;
}

export interface AnalyticsSnapshot {
  totals: {
    visits: number;
    uniqueVisitors: number;
    productViews: number;
    whatsappTaps: number;
    ordersPlaced: number;
    totalShirtsOrdered: number;
    totalRevenue: number;
  };
  today: DailyBucket;
  conversionRate: number; // % of visits that placed an order
  whatsappRate: number; // % of visits that tapped WhatsApp
  daily: DailyBucket[]; // last 14 days ascending
  topProducts: ProductStat[];
  recentOrders: OrderLogEntry[];
  storage: 'kv' | 'tmp' | 'file';
  updatedAt: string;
}

const KV_KEY = 'yahweh_merch_analytics_v1';
const MAX_VISITOR_HASHES = 5000;
const MAX_DAILY_DAYS = 30;
const MAX_TOP_PRODUCTS = 25;
const MAX_RECENT_ORDERS = 50;

function todayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function createEmptyStore(): AnalyticsStore {
  return {
    totalVisits: 0,
    uniqueVisitorHashes: [],
    productViews: 0,
    whatsappTaps: 0,
    ordersPlaced: 0,
    totalShirtsOrdered: 0,
    totalRevenue: 0,
    daily: [],
    topProducts: [],
    recentOrders: [],
    updatedAt: new Date().toISOString(),
  };
}

function normalizeStore(raw: unknown): AnalyticsStore {
  const base = createEmptyStore();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;
  const num = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;

  return {
    totalVisits: num(obj.totalVisits),
    uniqueVisitorHashes: Array.isArray(obj.uniqueVisitorHashes)
      ? obj.uniqueVisitorHashes
          .filter((x): x is string => typeof x === 'string' && x.length > 0)
          .slice(-MAX_VISITOR_HASHES)
      : [],
    productViews: num(obj.productViews),
    whatsappTaps: num(obj.whatsappTaps),
    ordersPlaced: num(obj.ordersPlaced),
    totalShirtsOrdered: num(obj.totalShirtsOrdered),
    totalRevenue: num(obj.totalRevenue),
    daily: Array.isArray(obj.daily)
      ? obj.daily
          .filter((d): d is DailyBucket => Boolean(d && typeof d === 'object' && typeof (d as DailyBucket).date === 'string'))
          .slice(-MAX_DAILY_DAYS)
      : [],
    topProducts: Array.isArray(obj.topProducts)
      ? obj.topProducts
          .filter((p): p is ProductStat => Boolean(p && typeof p === 'object' && typeof (p as ProductStat).name === 'string'))
          .slice(0, MAX_TOP_PRODUCTS)
      : [],
    recentOrders: Array.isArray(obj.recentOrders)
      ? obj.recentOrders
          .filter((o): o is OrderLogEntry => Boolean(o && typeof o === 'object' && typeof (o as OrderLogEntry).orderRef === 'string'))
          .slice(0, MAX_RECENT_ORDERS)
      : [],
    updatedAt: typeof obj.updatedAt === 'string' && obj.updatedAt ? obj.updatedAt : base.updatedAt,
  };
}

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

function getFallbackPath(): string {
  if (process.env.VERCEL) {
    return path.resolve('/tmp', 'yahweh-merch-analytics.json');
  }
  return path.resolve(process.cwd(), 'server', 'data', 'analytics.json');
}

function readFileAnalytics(): AnalyticsStore {
  try {
    const filePath = getFallbackPath();
    if (!fs.existsSync(filePath)) return createEmptyStore();
    return normalizeStore(JSON.parse(fs.readFileSync(filePath, 'utf8')));
  } catch {
    return createEmptyStore();
  }
}

function writeFileAnalytics(store: AnalyticsStore): 'tmp' | 'file' {
  const filePath = getFallbackPath();
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const serialized = JSON.stringify(store, null, 2);
  const tempPath = path.resolve(dir, `.analytics.${crypto.randomBytes(6).toString('hex')}.tmp`);
  try {
    fs.writeFileSync(tempPath, serialized, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup error
    }
    fs.writeFileSync(filePath, serialized, { encoding: 'utf8', mode: 0o600 });
  }
  return process.env.VERCEL ? 'tmp' : 'file';
}

export async function readAnalytics(): Promise<{ store: AnalyticsStore; storage: 'kv' | 'tmp' | 'file' }> {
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
            let parsed: unknown = JSON.parse(data.result);
            if (typeof parsed === 'string' && parsed.trim().startsWith('{')) {
              parsed = JSON.parse(parsed);
            }
            return { store: normalizeStore(parsed), storage: 'kv' };
          }
          return { store: createEmptyStore(), storage: 'kv' };
        }
      }
    } catch (err) {
      console.error(
        '[analytics] KV read unreachable:',
        err instanceof Error ? err.message : 'unknown error'
      );
    }
  }
  return { store: readFileAnalytics(), storage: process.env.VERCEL ? 'tmp' : 'file' };
}

async function writeAnalytics(store: AnalyticsStore): Promise<'kv' | 'tmp' | 'file'> {
  store.updatedAt = new Date().toISOString();
  const kv = getKvConfig();
  if (kv) {
    try {
      const res = await fetch(kv.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${kv.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(['SET', KV_KEY, JSON.stringify(store)]),
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!body.error) return 'kv';
        console.error('[analytics] KV write error:', body.error);
      } else {
        console.error('[analytics] KV write failed HTTP', res.status);
      }
      if (process.env.VERCEL) {
        throw new Error(`KV_WRITE_FAILED: HTTP ${res.status}`);
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('KV_WRITE_FAILED')) {
        throw err;
      }
      console.error(
        '[analytics] KV write unreachable:',
        err instanceof Error ? err.message : 'unknown error'
      );
      if (process.env.VERCEL) {
        throw new Error('KV_WRITE_FAILED: Unable to reach KV storage');
      }
    }
  }
  return writeFileAnalytics(store);
}

function getOrCreateDailyBucket(store: AnalyticsStore, key: string): DailyBucket {
  let bucket = store.daily.find((d) => d.date === key);
  if (!bucket) {
    bucket = { date: key, visits: 0, productViews: 0, whatsappTaps: 0, orders: 0, revenue: 0 };
    store.daily.push(bucket);
    store.daily.sort((a, b) => a.date.localeCompare(b.date));
    if (store.daily.length > MAX_DAILY_DAYS) {
      store.daily = store.daily.slice(-MAX_DAILY_DAYS);
    }
  }
  return bucket;
}

function bumpProductStat(
  store: AnalyticsStore,
  id: string,
  name: string,
  field: 'views' | 'whatsappTaps'
): void {
  const cleanName = name.trim().slice(0, 70);
  if (!cleanName) return;
  const cleanId = id.trim().slice(0, 80) || cleanName.toLowerCase();
  let entry = store.topProducts.find(
    (p) => p.id === cleanId || p.name.toLowerCase() === cleanName.toLowerCase()
  );
  if (!entry) {
    entry = { id: cleanId, name: cleanName, views: 0, whatsappTaps: 0 };
    store.topProducts.push(entry);
  }
  entry[field] += 1;
  store.topProducts.sort((a, b) => b.views + b.whatsappTaps * 2 - (a.views + a.whatsappTaps * 2));
  if (store.topProducts.length > MAX_TOP_PRODUCTS) {
    store.topProducts = store.topProducts.slice(0, MAX_TOP_PRODUCTS);
  }
}

export async function recordAnalyticsEvent(params: {
  type: AnalyticsEventType;
  visitorId?: string;
  productId?: string;
  productName?: string;
}): Promise<void> {
  const { store } = await readAnalytics();
  const bucket = getOrCreateDailyBucket(store, todayKey());

  if (params.type === 'visit') {
    store.totalVisits += 1;
    bucket.visits += 1;
    if (params.visitorId && params.visitorId.trim().length >= 6) {
      const hash = crypto
        .createHash('sha256')
        .update(`ym-visitor:${params.visitorId.trim().slice(0, 100)}`)
        .digest('hex')
        .slice(0, 16);
      if (!store.uniqueVisitorHashes.includes(hash)) {
        store.uniqueVisitorHashes.push(hash);
        if (store.uniqueVisitorHashes.length > MAX_VISITOR_HASHES) {
          store.uniqueVisitorHashes = store.uniqueVisitorHashes.slice(-MAX_VISITOR_HASHES);
        }
      }
    }
  } else if (params.type === 'product_view') {
    store.productViews += 1;
    bucket.productViews += 1;
    if (params.productName) {
      bumpProductStat(store, params.productId || '', params.productName, 'views');
    }
  } else if (params.type === 'whatsapp_tap') {
    store.whatsappTaps += 1;
    bucket.whatsappTaps += 1;
    if (params.productName) {
      bumpProductStat(store, params.productId || '', params.productName, 'whatsappTaps');
    }
  }

  await writeAnalytics(store);
}

export async function recordOrderAnalytics(entry: OrderLogEntry): Promise<void> {
  const { store } = await readAnalytics();
  const bucket = getOrCreateDailyBucket(store, todayKey());

  store.ordersPlaced += 1;
  store.totalShirtsOrdered += Math.max(0, Math.floor(entry.totalQuantity));
  store.totalRevenue += Math.max(0, Math.round(entry.total));
  bucket.orders += 1;
  bucket.revenue += Math.max(0, Math.round(entry.total));

  store.recentOrders.unshift({
    ...entry,
    customerName: entry.customerName.slice(0, 80),
    customerPhone: entry.customerPhone.slice(0, 24),
    itemsSummary: entry.itemsSummary.slice(0, 320),
  });
  if (store.recentOrders.length > MAX_RECENT_ORDERS) {
    store.recentOrders = store.recentOrders.slice(0, MAX_RECENT_ORDERS);
  }

  await writeAnalytics(store);
}

export async function resetAnalytics(): Promise<'kv' | 'tmp' | 'file'> {
  return writeAnalytics(createEmptyStore());
}

export async function getAnalyticsSnapshot(): Promise<AnalyticsSnapshot> {
  const { store, storage } = await readAnalytics();
  const now = new Date();
  const dailyMap = new Map(store.daily.map((d) => [d.date, d]));
  const last14: DailyBucket[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const dt = new Date(now);
    dt.setUTCDate(now.getUTCDate() - i);
    const key = todayKey(dt);
    last14.push(
      dailyMap.get(key) ?? {
        date: key,
        visits: 0,
        productViews: 0,
        whatsappTaps: 0,
        orders: 0,
        revenue: 0,
      }
    );
  }

  const today = last14[last14.length - 1];
  const visits = store.totalVisits;
  const conversionRate =
    visits > 0 ? Math.min(100, Math.round((store.ordersPlaced / visits) * 1000) / 10) : 0;
  const whatsappRate =
    visits > 0 ? Math.min(100, Math.round((store.whatsappTaps / visits) * 1000) / 10) : 0;

  return {
    totals: {
      visits: store.totalVisits,
      uniqueVisitors: store.uniqueVisitorHashes.length,
      productViews: store.productViews,
      whatsappTaps: store.whatsappTaps,
      ordersPlaced: store.ordersPlaced,
      totalShirtsOrdered: store.totalShirtsOrdered,
      totalRevenue: store.totalRevenue,
    },
    today,
    conversionRate,
    whatsappRate,
    daily: last14,
    topProducts: store.topProducts.slice(0, 10),
    recentOrders: store.recentOrders.slice(0, 30),
    storage,
    updatedAt: store.updatedAt,
  };
}
