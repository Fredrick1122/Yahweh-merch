import { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Eye,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Users,
} from 'lucide-react';
import { formatPrice } from '../data/catalog';

interface DailyBucket {
  date: string;
  visits: number;
  productViews: number;
  whatsappTaps: number;
  orders: number;
  revenue: number;
}

interface ProductStat {
  id: string;
  name: string;
  views: number;
  whatsappTaps: number;
}

interface OrderLogEntry {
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

interface AnalyticsSnapshot {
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
  conversionRate: number;
  whatsappRate: number;
  daily: DailyBucket[];
  topProducts: ProductStat[];
  recentOrders: OrderLogEntry[];
  storage: 'kv' | 'tmp' | 'file';
  updatedAt: string;
}

interface AdminReportPanelProps {
  token: string;
}

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function formatOrderTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GH', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function AdminReportPanel({ token }: AdminReportPanelProps) {
  const [data, setData] = useState<AnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastFetchedAt, setLastFetchedAt] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadReport = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/admin/analytics', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const json = (await res.json().catch(() => null)) as
          | (AnalyticsSnapshot & { error?: string })
          | null;
        if (!res.ok || !json || !json.totals) {
          setError(json?.error || `Could not load report (HTTP ${res.status}).`);
          return;
        }
        setData(json);
        setLastFetchedAt(
          new Date().toLocaleTimeString('en-GH', {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      } catch {
        setError('Unable to reach server to load live report.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token]
  );

  useEffect(() => {
    void loadReport(false);
    const timer = window.setInterval(() => {
      void loadReport(true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [loadReport]);

  const handleReset = async () => {
    setResetting(true);
    setError('');
    try {
      const res = await fetch('/api/admin/analytics', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = (await res.json().catch(() => null)) as {
        snapshot?: AnalyticsSnapshot;
        error?: string;
      } | null;
      if (!res.ok || !json?.snapshot) {
        setError(json?.error || `Could not reset report (HTTP ${res.status}).`);
        return;
      }
      setData(json.snapshot);
      setConfirmReset(false);
      setLastFetchedAt(
        new Date().toLocaleTimeString('en-GH', {
          hour: 'numeric',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch {
      setError('Unable to reach server.');
    } finally {
      setResetting(false);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
        <RefreshCw className="h-5 w-5 animate-spin stroke-[1.5] text-brand-secondary" aria-hidden="true" />
        <p className="text-[13px] text-brand-secondary">Loading live report...</p>
      </div>
    );
  }

  const maxDailyValue = data
    ? Math.max(1, ...data.daily.map((d) => Math.max(d.visits, d.orders)))
    : 1;

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-normal text-brand-primary">
            Live Store Report
          </h3>
          <p className="mt-0.5 text-[12px] text-brand-secondary">
            Live visits, shirt taps, WhatsApp clicks, and placed orders
            {lastFetchedAt ? ` · Updated ${lastFetchedAt}` : ''} · Auto-refreshes every 15s
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void loadReport(true)}
            className="inline-flex h-9 items-center gap-1.5 hairline-all bg-brand-surface px-3 text-[11.5px] font-medium text-brand-primary hover:border-brand-primary disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 stroke-[1.6] ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          {confirmReset ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleReset()}
                className="inline-flex h-9 items-center bg-red-600 px-2.5 text-[11px] font-medium text-white disabled:opacity-50"
              >
                {resetting ? 'Clearing...' : 'Confirm Reset'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="inline-flex h-9 items-center hairline-all bg-brand-surface px-2.5 text-[11px] text-brand-secondary hover:text-brand-primary"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-9 items-center gap-1 hairline-all bg-brand-surface px-2.5 text-[11px] font-medium text-brand-secondary hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-[12px] font-medium text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}

      {data && (
        <>
          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="hairline-all bg-brand-surface p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                <Users className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                <span>Link Visits</span>
              </p>
              <p className="mt-2 font-display text-3xl font-normal tabular-nums leading-none text-brand-primary">
                {data.totals.visits}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-secondary tabular-nums">
                {data.today.visits} today · {data.totals.uniqueVisitors} unique
              </p>
            </div>

            <div className="hairline-all bg-brand-surface p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                <Eye className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                <span>Shirt Taps</span>
              </p>
              <p className="mt-2 font-display text-3xl font-normal tabular-nums leading-none text-brand-primary">
                {data.totals.productViews}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-secondary tabular-nums">
                {data.today.productViews} today
              </p>
            </div>

            <div className="hairline-all bg-brand-surface p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                <MessageCircle className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                <span>WhatsApp Taps</span>
              </p>
              <p className="mt-2 font-display text-3xl font-normal tabular-nums leading-none text-brand-primary">
                {data.totals.whatsappTaps}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-secondary tabular-nums">
                {data.today.whatsappTaps} today · {data.whatsappRate}% rate
              </p>
            </div>

            <div className="hairline-all bg-brand-surface p-3.5">
              <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
                <ShoppingBag className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                <span>Orders Placed</span>
              </p>
              <p className="mt-2 font-display text-3xl font-normal tabular-nums leading-none text-brand-primary">
                {data.totals.ordersPlaced}
              </p>
              <p className="mt-1.5 text-[11px] text-brand-secondary tabular-nums">
                {data.today.orders} today · {formatPrice(data.totals.totalRevenue)}
              </p>
            </div>
          </div>

          {/* Conversion summary strip */}
          <div className="grid grid-cols-3 gap-3 hairline-all bg-brand-surface/60 px-4 py-3 text-center">
            <div>
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-brand-secondary">
                Order Rate
              </p>
              <p className="mt-0.5 text-[15px] font-medium tabular-nums text-brand-primary">
                {data.conversionRate}%
              </p>
            </div>
            <div className="border-x border-[var(--brand-border)]">
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-brand-secondary">
                Shirts Ordered
              </p>
              <p className="mt-0.5 text-[15px] font-medium tabular-nums text-brand-primary">
                {data.totals.totalShirtsOrdered}
              </p>
            </div>
            <div>
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-brand-secondary">
                Today Revenue
              </p>
              <p className="mt-0.5 text-[15px] font-medium tabular-nums text-brand-primary">
                {formatPrice(data.today.revenue)}
              </p>
            </div>
          </div>

          {/* 14-day activity bar chart */}
          <div className="hairline-all bg-brand-surface p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-brand-primary">
                <BarChart3 className="h-3.5 w-3.5 stroke-[1.6]" aria-hidden="true" />
                <span>Last 14 Days</span>
              </p>
              <div className="flex items-center gap-3 text-[11px] text-brand-secondary">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 bg-brand-primary" />
                  <span>Visits</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 bg-emerald-600" />
                  <span>Orders</span>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-14 items-end gap-1 pt-2 h-32">
              {data.daily.map((day) => {
                const visitPct = Math.round((day.visits / maxDailyValue) * 100);
                const orderPct = Math.round((day.orders / maxDailyValue) * 100);
                return (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day.visits} visits, ${day.productViews} shirt taps, ${day.whatsappTaps} WhatsApp taps, ${day.orders} orders (${formatPrice(day.revenue)})`}
                    className="flex h-full flex-col items-center justify-end gap-1"
                  >
                    <div className="flex h-24 w-full items-end justify-center gap-[2px]">
                      <div
                        className="w-1.5 bg-brand-primary/85 transition-all"
                        style={{ height: day.visits > 0 ? `${Math.max(8, visitPct)}%` : '2px', opacity: day.visits > 0 ? 1 : 0.15 }}
                      />
                      <div
                        className="w-1.5 bg-emerald-600 transition-all"
                        style={{ height: day.orders > 0 ? `${Math.max(10, orderPct)}%` : '2px', opacity: day.orders > 0 ? 1 : 0.15 }}
                      />
                    </div>
                    <span className="hidden text-[9px] tabular-nums text-brand-secondary sm:block">
                      {formatShortDate(day.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Most tapped designs */}
          <div className="hairline-all bg-brand-surface p-4">
            <h4 className="text-[12px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
              Most Tapped Designs
            </h4>
            {data.topProducts.length === 0 ? (
              <p className="mt-2 text-[12px] text-brand-secondary">
                No shirt taps recorded yet. As shoppers browse designs and tap WhatsApp, the top shirts appear here.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2">
                {data.topProducts.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-3 hairline-b pb-2 text-[12.5px] last:border-b-0 last:pb-0"
                  >
                    <span className="truncate font-medium text-brand-primary">{p.name}</span>
                    <span className="shrink-0 tabular-nums text-[11.5px] text-brand-secondary">
                      {p.views} views · {p.whatsappTaps} WhatsApp
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Recent placed orders */}
          <div className="hairline-all bg-brand-surface p-4">
            <h4 className="text-[12px] font-medium uppercase tracking-[0.08em] text-brand-secondary">
              Recent Orders ({data.recentOrders.length})
            </h4>
            {data.recentOrders.length === 0 ? (
              <p className="mt-2 text-[12px] text-brand-secondary">
                No orders placed through checkout yet. Every order submitted via the Order Bag appears here instantly.
              </p>
            ) : (
              <ul className="mt-3 flex flex-col gap-2.5">
                {data.recentOrders.map((order) => (
                  <li
                    key={`${order.orderRef}-${order.createdAt}`}
                    className="hairline-all bg-brand-bg/60 p-3 text-[12px]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-medium text-brand-primary">
                        {order.customerName}{' '}
                        <span className="font-normal text-brand-secondary">
                          ({order.orderRef})
                        </span>
                      </p>
                      <span className="tabular-nums text-[13px] font-medium text-brand-primary">
                        {formatPrice(order.total)}
                      </span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-brand-secondary">
                      {order.itemsSummary}
                    </p>
                    <p className="mt-1 text-[11px] text-brand-secondary tabular-nums">
                      {order.customerPhone} ·{' '}
                      {order.fulfillment === 'delivery' ? 'Delivery' : 'Pick Up'} ·{' '}
                      {order.totalQuantity} {order.totalQuantity === 1 ? 'shirt' : 'shirts'} ·{' '}
                      {formatOrderTime(order.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
