import React, { useMemo, useState } from 'react';
import { formatINR, usePos } from '../context/PosContext';
import type { TenderMethod } from '../types/pos';

type RangeKey = 'today' | '7d' | '30d';

const HOURS_SLOTS = [
  { hour: 9, label: '09a' },
  { hour: 10, label: '10a' },
  { hour: 11, label: '11a' },
  { hour: 12, label: '12p' },
  { hour: 13, label: '01p' },
  { hour: 14, label: '02p' },
  { hour: 15, label: '03p' },
  { hour: 16, label: '04p' },
  { hour: 17, label: '05p' },
  { hour: 18, label: '06p' },
];

export const AnalyticsView: React.FC = () => {
  const { recentTickets, heldOrders, products, activeStore, settings, setActiveView, showToast } =
    usePos();
  const [range, setRange] = useState<RangeKey>('today');

  const filteredTickets = useMemo(() => {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return recentTickets.filter((t) => {
      const ts = t.createdAt || now;
      if (range === 'today') return ts >= startOfToday.getTime();
      if (range === '7d') return now - ts <= 7 * dayMs;
      return now - ts <= 30 * dayMs;
    });
  }, [recentTickets, range]);

  const metrics = useMemo(() => {
    const totalSales = filteredTickets.reduce((sum, t) => sum + t.total, 0);
    const totalSubtotal = filteredTickets.reduce((sum, t) => sum + t.subtotal, 0);
    const totalCost = filteredTickets.reduce((sum, t) => sum + t.cost, 0);
    const totalProfit = Math.max(0, totalSubtotal - totalCost);
    const ticketCount = filteredTickets.length;
    const avgTicket = ticketCount > 0 ? totalSales / ticketCount : 0;
    const marginPct = totalSubtotal > 0 ? (totalProfit / totalSubtotal) * 100 : 0;

    const digitalTxns = filteredTickets.filter(
      (t) => t.tender === 'UPI QR' || t.tender === 'Split'
    ).length;
    const digitalShare = ticketCount > 0 ? (digitalTxns / ticketCount) * 100 : 0;

    // Tender breakdown
    const tenderTotals: Record<TenderMethod, number> = {
      Card: 0,
      'UPI QR': 0,
      Split: 0,
      Cash: 0,
    };
    filteredTickets.forEach((t) => {
      tenderTotals[t.tender] = (tenderTotals[t.tender] || 0) + t.total;
    });

    const tenderRows = (
      [
        { key: 'Card', label: 'Card Terminal', color: 'bg-light-primary' },
        { key: 'UPI QR', label: 'UPI Instant QR', color: 'bg-light-secondary' },
        { key: 'Split', label: 'Split Multi-Tender', color: 'bg-light-tertiary' },
        { key: 'Cash', label: 'Cash Drawer', color: 'bg-light-outline' },
      ] as { key: TenderMethod; label: string; color: string }[]
    ).map((row) => {
      const amount = tenderTotals[row.key] || 0;
      const pct = totalSales > 0 ? (amount / totalSales) * 100 : 0;
      return { ...row, amount, pct };
    });

    // Category breakdown
    const catRevenue: Record<string, number> = { Services: 0, Retail: 0, Cafe: 0 };
    let totalItemRevenue = 0;
    const skuMap = new Map<string, { sku: string; name: string; qty: number; revenue: number }>();

    filteredTickets.forEach((t) => {
      (t.items || []).forEach((item) => {
        totalItemRevenue += item.revenue;
        if (item.category in catRevenue) {
          catRevenue[item.category] += item.revenue;
        }
        const prev = skuMap.get(item.id);
        if (prev) {
          prev.qty += item.qty;
          prev.revenue += item.revenue;
        } else {
          skuMap.set(item.id, {
            sku: item.id,
            name: item.name,
            qty: item.qty,
            revenue: item.revenue,
          });
        }
      });
    });

    const catPct = {
      Services: totalItemRevenue > 0 ? Math.round((catRevenue.Services / totalItemRevenue) * 100) : 0,
      Retail: totalItemRevenue > 0 ? Math.round((catRevenue.Retail / totalItemRevenue) * 100) : 0,
      Cafe: totalItemRevenue > 0 ? Math.round((catRevenue.Cafe / totalItemRevenue) * 100) : 0,
    };

    const topSkus = Array.from(skuMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);

    // Hourly velocity buckets
    const buckets = HOURS_SLOTS.map((slot) => ({ label: slot.label, hour: slot.hour, val: 0 }));
    filteredTickets.forEach((t) => {
      const hr = new Date(t.createdAt || Date.now()).getHours();
      const clampedIdx = Math.min(Math.max(hr - 9, 0), buckets.length - 1);
      buckets[clampedIdx].val += t.total;
    });
    const maxBucket = Math.max(...buckets.map((b) => b.val), 0);
    const peakBucket = maxBucket > 0 ? buckets.find((b) => b.val === maxBucket) : null;

    return {
      totalSales,
      totalProfit,
      ticketCount,
      avgTicket,
      marginPct,
      digitalTxns,
      digitalShare,
      tenderRows,
      catPct,
      topSkus,
      buckets,
      maxBucket,
      peakLabel: peakBucket ? `${peakBucket.label} · ${formatINR(peakBucket.val, 0)}` : 'No peak yet',
    };
  }, [filteredTickets]);

  const lowStockItems = useMemo(
    () => (settings.trackStock ? products.filter((p) => p.trackStock && p.stock <= 5) : []),
    [products, settings.trackStock]
  );

  return (
    <main className="flex-1 flex flex-col p-6 gap-5 bg-light-surface">
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              Real-Time Sales Analytics
            </h1>
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span className="font-body text-label-sm">Live Stream</span>
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Counter #02 · {activeStore.name} · Live shift ledger
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Tabs */}
          <div
            role="tablist"
            aria-label="Analytics time range"
            className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
          >
            {(
              [
                { key: 'today', label: 'Today' },
                { key: '7d', label: '7 Days' },
                { key: '30d', label: '30 Days' },
              ] as { key: RangeKey; label: string }[]
            ).map((tab) => {
              const active = range === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setRange(tab.key)}
                  className={
                    active
                      ? 'px-3 py-1.5 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant transition-colors duration-[90ms] whitespace-nowrap'
                      : 'px-3 py-1.5 rounded-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-[90ms] whitespace-nowrap'
                  }
                >
                  <span className="font-body text-label-lg">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => showToast('Shift analytics synced')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-[90ms] whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
              sync
            </span>
            <span className="font-body text-label-lg">Sync Shift</span>
          </button>
        </div>
      </header>

      {/* 4 KPI Metric Cards */}
      <section aria-label="Key shift metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Gross Sales</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {metrics.ticketCount > 0 ? 'Live' : '—'}
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {formatINR(metrics.totalSales, 0)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Net after loyalty credits
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Tickets Completed
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              Avg {formatINR(metrics.avgTicket, 0)}
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {metrics.ticketCount}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {heldOrders.length} {heldOrders.length === 1 ? 'ticket' : 'tickets'} currently on hold
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Gross Margin</span>
            <span className="font-mono text-mono-sm text-success tabular-nums">
              {formatINR(metrics.totalProfit, 0)}
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {metrics.marginPct.toFixed(1)}%
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Real-time SKU cost tracking
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              UPI &amp; Split Share
            </span>
            <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
              {metrics.digitalTxns} txns
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {metrics.digitalShare.toFixed(1)}%
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Digital &amp; multi-tender payments
            </p>
          </div>
        </article>
      </section>

      {/* Middle Analytics Row: Hourly Velocity + Tender & Category Mix */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Hourly Sales Velocity Chart (7 cols) */}
        <article className="lg:col-span-7 p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Hourly Sales Velocity
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Revenue captured per hour across active counters
              </p>
            </div>
            <div className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center gap-2">
              <span className="font-body text-label-sm text-light-on-surface-variant">Peak Hour</span>
              <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                {metrics.peakLabel}
              </span>
            </div>
          </header>

          {metrics.ticketCount === 0 ? (
            <div className="h-52 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col items-center justify-center text-center p-6 gap-2">
              <p className="font-body text-title-md text-light-on-surface">No sales recorded yet</p>
              <p className="font-body text-body-sm text-light-on-surface-variant max-w-sm">
                Complete a ticket on the Counter Register to see real-time hourly revenue velocity.
              </p>
              <button
                type="button"
                onClick={() => setActiveView('register')}
                className="mt-1 px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-sm transition-colors"
              >
                Open Register
              </button>
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-10 gap-2 items-end h-48 pt-4 border-b border-light-outline-variant pb-2">
                {metrics.buckets.map((h) => {
                  const pct =
                    metrics.maxBucket > 0 && h.val > 0
                      ? Math.max(12, Math.round((h.val / metrics.maxBucket) * 100))
                      : 4;
                  const isPeak = metrics.maxBucket > 0 && h.val === metrics.maxBucket;
                  return (
                    <div key={h.label} className="flex flex-col items-center justify-end h-full gap-1 group">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity tabular-nums whitespace-nowrap">
                        ₹{Math.round(h.val).toLocaleString('en-IN')}
                      </span>
                      <div
                        className={`w-full rounded-sm transition-colors ${
                          isPeak
                            ? 'bg-light-primary'
                            : h.val > 0
                            ? 'bg-light-surface-container-highest group-hover:bg-light-primary-container'
                            : 'bg-light-surface-container'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-10 gap-2 text-center mt-2">
                {metrics.buckets.map((h) => (
                  <span
                    key={h.label}
                    className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums"
                  >
                    {h.label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* Tender & Industry Category Mix (5 cols) */}
        <article className="lg:col-span-5 p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-3">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface">Tender Mix</h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {metrics.ticketCount > 0 ? '100% settled' : '0 settled'}
              </span>
            </header>

            <div className="flex flex-col gap-2.5">
              {metrics.tenderRows.map((t) => (
                <div key={t.key} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-body text-body-sm text-light-on-surface">{t.label}</span>
                    <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {t.pct.toFixed(1)}% · {formatINR(t.amount, 0)}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-light-surface-container">
                    <div className={`h-2 rounded-full ${t.color}`} style={{ width: `${t.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-light-outline-variant grid grid-cols-3 gap-2">
            <div className="p-2.5 rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-body text-label-sm text-light-on-surface-variant">Services</span>
              <p className="font-mono text-mono-md text-light-on-surface mt-0.5 tabular-nums">
                {metrics.catPct.Services}%
              </p>
            </div>
            <div className="p-2.5 rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-body text-label-sm text-light-on-surface-variant">Retail</span>
              <p className="font-mono text-mono-md text-light-on-surface mt-0.5 tabular-nums">
                {metrics.catPct.Retail}%
              </p>
            </div>
            <div className="p-2.5 rounded bg-light-surface-container-low border border-light-outline-variant">
              <span className="font-body text-label-sm text-light-on-surface-variant">Cafe</span>
              <p className="font-mono text-mono-md text-light-on-surface mt-0.5 tabular-nums">
                {metrics.catPct.Cafe}%
              </p>
            </div>
          </div>
        </article>
      </section>

      {/* Bottom Row: Live Ticket Feed & Top Moving SKUs */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Live Ticket Feed (7 cols) */}
        <article className="lg:col-span-7 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col overflow-hidden">
          <header className="px-5 py-3.5 border-b border-light-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Recent Customer Tickets
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">Auto-synced</span>
          </header>

          {filteredTickets.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center justify-center gap-1.5">
              <p className="font-body text-title-md text-light-on-surface">No completed tickets yet</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Completed sales from the Register will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-5 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Ticket</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Customer</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Tender</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Margin</span>
                    </th>
                    <th className="px-5 py-2.5 text-right">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Total</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredTickets.slice(0, 8).map((row) => (
                    <tr key={row.ticket} className="hover:bg-light-surface-container-low transition-colors">
                      <td className="px-5 py-3">
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {row.ticket}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-body text-body-md text-light-on-surface">{row.customer}</span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-body text-label-sm px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface whitespace-nowrap">
                          {row.tender}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-mono-sm text-success tabular-nums">
                          {row.margin.toFixed(1)}%
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          {formatINR(row.total)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>

        {/* Top Moving SKUs & Low-Stock Alerts (5 cols) */}
        <article className="lg:col-span-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col">
          <header className="px-5 py-3.5 border-b border-light-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {settings.trackStock ? 'Top SKUs & Stock Watch' : 'Top Moving SKUs'}
            </h2>
            {settings.trackStock ? (
              <span
                className={`font-body text-label-sm px-2 py-0.5 rounded-full ${
                  lowStockItems.length > 0
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {lowStockItems.length} Low Stock
              </span>
            ) : (
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                Stock tracking off
              </span>
            )}
          </header>

          {metrics.topSkus.length === 0 && lowStockItems.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center justify-center gap-1.5">
              <p className="font-body text-title-md text-light-on-surface">No SKU activity yet</p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Top-selling products and optional low-stock alerts will show here as you bill items.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {metrics.topSkus.map((sku) => (
                <div key={sku.sku} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-body text-title-md text-light-on-surface">{sku.name}</p>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant">
                      #{sku.sku} · {sku.qty} {sku.qty === 1 ? 'unit' : 'units'}
                    </p>
                  </div>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatINR(sku.revenue)}
                  </span>
                </div>
              ))}

              {settings.trackStock &&
                lowStockItems.slice(0, 3).map((item) => (
                  <div key={`low-${item.sku}`} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-body text-title-md text-light-on-surface">{item.name}</p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant">
                        #{item.sku} · {item.category}
                      </p>
                    </div>
                    <span className="font-body text-label-sm px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container">
                      {item.stock} left
                    </span>
                  </div>
                ))}
            </div>
          )}
        </article>
      </section>
    </main>
  );
};
