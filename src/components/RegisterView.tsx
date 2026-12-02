import React, { useEffect, useMemo, useRef, useState } from 'react';
import { formatINR, usePos } from '../context/PosContext';
import type { ProductCategory, TenderMethod } from '../types/pos';

type FilterCategory = 'all' | ProductCategory;

export const RegisterView: React.FC = () => {
  const {
    products,
    addProduct,
    cart,
    ticketNumber,
    activeCustomer,
    setActiveCustomer,
    customers,
    addCustomer,
    loyaltyApplied,
    toggleLoyalty,
    tipRate,
    setTipRate,
    activeTender,
    setActiveTender,
    addToCart,
    addCustomItemToCart,
    updateCartQty,
    clearCart,
    holdCurrentOrder,
    heldOrders,
    setHeldDrawerOpen,
    completeSale,
    activeStore,
    activeCashier,
    settings,
    showToast,
  } = usePos();

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Modals
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [addProductOpen, setAddProductOpen] = useState(false);
  const [customItemOpen, setCustomItemOpen] = useState(false);
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false);

  // Add Product form state
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newCat, setNewCat] = useState<ProductCategory>('Retail');
  const [newTrackStock, setNewTrackStock] = useState(false);
  const [newStock, setNewStock] = useState('25');

  // Quick Item form state
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customQty, setCustomQty] = useState('1');
  const [customSaveToCatalog, setCustomSaveToCatalog] = useState(false);
  const [customCat, setCustomCat] = useState<ProductCategory>('Retail');

  // New Customer inline form state
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerCredit, setNewCustomerCredit] = useState('0');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      const matchesCat = activeCategory === 'all' || item.category === activeCategory;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [products, activeCategory, searchQuery]);

  const totals = useMemo(() => {
    const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
    const totalCost = cart.reduce((acc, item) => acc + (item.cost || 0) * item.qty, 0);
    const maxCredit = activeCustomer.creditAmount || 0;
    const discount = loyaltyApplied && subtotal > 0 && maxCredit > 0 ? Math.min(maxCredit, subtotal) : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * (settings.defaultGst / 100);
    const tip = taxable * tipRate;
    const total = taxable + tax + tip;
    const marginPct = taxable > 0 ? ((taxable - totalCost) / taxable) * 100 : 0;
    return { subtotal, discount, tax, tip, total, marginPct };
  }, [cart, activeCustomer.creditAmount, loyaltyApplied, settings.defaultGst, tipRate]);

  const handleBarcodeEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return;
    const exactMatch = products.find(
      (p) => p.sku.toLowerCase() === q || p.sku.toLowerCase() === `#${q}`.replace('##', '#')
    );
    if (exactMatch) {
      addToCart(exactMatch);
      setSearchQuery('');
      showToast(`Scanned ${exactMatch.name}`);
    } else if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0]);
      setSearchQuery('');
    }
  };

  const handleSaveNewProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const price = parseFloat(newPrice);
    if (!trimmed || Number.isNaN(price) || price <= 0) {
      showToast('Enter a valid product name and price');
      return;
    }
    const sku = newSku.trim() || `PR-${101 + products.length}`;
    const shouldTrack = settings.trackStock && newTrackStock;
    const parsedStock = parseInt(newStock, 10);
    addProduct({
      sku,
      name: trimmed,
      category: newCat,
      price,
      cost: Math.round(price * 0.35),
      stock: shouldTrack ? (Number.isNaN(parsedStock) ? 0 : Math.max(0, parsedStock)) : 0,
      trackStock: shouldTrack,
      gst: settings.defaultGst,
    });
    setNewName('');
    setNewSku('');
    setNewPrice('');
    setNewTrackStock(false);
    setNewStock('25');
    setAddProductOpen(false);
  };

  const handleSaveQuickItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = parseFloat(customPrice);
    const qty = Math.max(1, parseInt(customQty, 10) || 1);
    if (Number.isNaN(price) || price <= 0) {
      showToast('Enter a valid item price');
      return;
    }
    const cleanName = customName.trim() || 'Quick Item';
    if (customSaveToCatalog) {
      const sku = `PR-${101 + products.length}`;
      const created = {
        sku,
        name: cleanName,
        category: customCat,
        price,
        cost: Math.round(price * 0.35),
        stock: 0,
        trackStock: false,
        gst: settings.defaultGst,
      };
      addProduct(created);
      for (let i = 0; i < qty; i += 1) {
        addToCart(created);
      }
    } else {
      addCustomItemToCart(cleanName, price, qty);
    }
    setCustomName('');
    setCustomPrice('');
    setCustomQty('1');
    setCustomSaveToCatalog(false);
    setCustomItemOpen(false);
  };

  const topHoldId = heldOrders[0]?.id;

  return (
    <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-screen">
      {/* Left Column (7 cols): Smart Catalog & Command Bar */}
      <section className="lg:col-span-7 flex flex-col p-5 gap-4 border-b lg:border-b-0 lg:border-r border-light-outline-variant bg-light-surface">
        {/* Top Utility Header */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Counter #02 · {activeStore.name}
              </h1>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Customer Billing · {activeCashier ? activeCashier.name : 'Store Operator'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              role="status"
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span className="font-body text-label-sm">
                {settings.offlineQueue ? 'Synced · Offline Ready' : 'Online · Direct Sync'}
              </span>
            </span>

            {settings.liveMarginPreview && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface">
                <span className="font-body text-label-sm text-light-on-surface-variant">Est. Margin</span>
                <span className="font-mono text-mono-sm text-success tabular-nums">
                  {totals.marginPct.toFixed(1)}%
                </span>
              </span>
            )}
          </div>
        </header>

        {/* Command / Barcode Search Bar + Quick Custom Item */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <label className="flex-1">
            <span className="sr-only font-body text-label-sm">Search catalog or scan barcode</span>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
              >
                qr_code_scanner
              </span>
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleBarcodeEnter}
                placeholder="Scan barcode, type SKU (#PR-104), or press / to search..."
                className="w-full pl-9 pr-10 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
              />
              <span className="font-mono text-mono-sm px-1.5 py-0.5 rounded-sm bg-light-surface-container text-light-on-surface-variant border border-light-outline-variant absolute right-2.5 pointer-events-none">
                /
              </span>
            </div>
          </label>

          <button
            type="button"
            onClick={() => setCustomItemOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-[90ms] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              bolt
            </span>
            <span className="font-body text-label-lg">Quick Item</span>
          </button>

          <button
            type="button"
            onClick={() => setAddProductOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-[90ms] shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
              add
            </span>
            <span className="font-body text-label-lg">Add Product</span>
          </button>
        </div>

        {/* Industry / Category Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Catalog categories"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
          >
            {(['all', 'Retail', 'Cafe', 'Services'] as FilterCategory[]).map((cat) => {
              const active = activeCategory === cat;
              const label = cat === 'all' ? 'All Items' : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCategory(cat)}
                  className={
                    active
                      ? 'px-3.5 py-1.5 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant transition-colors duration-[90ms] whitespace-nowrap'
                      : 'px-3.5 py-1.5 rounded-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-[90ms] whitespace-nowrap'
                  }
                >
                  <span className="font-body text-label-lg">{label}</span>
                </button>
              );
            })}
          </div>

          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'SKU active' : 'SKUs active'}
          </span>
        </div>

        {/* Catalog SKU Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 items-stretch">
          {products.length === 0 ? (
            <div className="col-span-full p-10 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col items-center justify-center text-center gap-3">
              <div className="w-11 h-11 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                  inventory_2
                </span>
              </div>
              <div>
                <h2 className="font-body text-title-md text-light-on-surface">No products added yet</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1 max-w-md">
                  Add products to your catalog, or tap Quick Item to bill any item immediately.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setCustomItemOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    bolt
                  </span>
                  <span className="font-body text-label-lg">Quick Item</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAddProductOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
                    add
                  </span>
                  <span className="font-body text-label-lg">Add First Product</span>
                </button>
              </div>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="col-span-full p-8 rounded bg-light-surface-container-lowest border border-light-outline-variant text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No matching items or SKUs found.
              </p>
            </div>
          ) : (
            filteredProducts.map((item) => {
              const showStock = settings.trackStock && item.trackStock;
              const lowStock = showStock && item.stock <= 5;
              return (
                <div
                  key={item.sku}
                  role="button"
                  tabIndex={0}
                  onClick={() => addToCart(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      addToCart(item);
                    }
                  }}
                  className="p-3.5 rounded bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary active:scale-[0.99] transition-colors duration-[90ms] cursor-pointer flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                >
                  <header className="flex items-start justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant">#{item.sku}</span>
                    {showStock && (
                      <span
                        className={`font-body text-label-sm px-2 py-0.5 rounded-full tabular-nums ${
                          lowStock
                            ? 'bg-warning-container text-on-warning-container'
                            : 'bg-light-surface-container-low text-light-on-surface-variant'
                        }`}
                      >
                        {item.stock > 0 ? `${item.stock} left` : 'Out of stock'}
                      </span>
                    )}
                  </header>
                  <div>
                    <h3 className="font-body text-title-md text-light-on-surface">{item.name}</h3>
                    <div className="flex items-baseline justify-between mt-1.5">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {formatINR(item.price)}
                      </span>
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        {item.category}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right Column (5 cols): Live Billing Ticket & Split-Pay Dock */}
      <section className="lg:col-span-5 flex flex-col justify-between bg-light-surface-container-low p-5 gap-4">
        <div className="flex flex-col gap-3.5">
          {/* Ticket Header & Held Orders Switcher */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-mono-md px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface tabular-nums">
                Ticket #{ticketNumber}
              </span>
              <button
                type="button"
                onClick={() => setHeldDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container hover:opacity-90 transition-opacity duration-[90ms]"
              >
                <span className="font-body text-label-sm">
                  {topHoldId ? `Hold #${topHoldId}` : 'Held Orders'}
                </span>
                <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-full bg-light-secondary text-light-on-secondary font-mono tabular-nums">
                  <span className="font-mono text-mono-sm">{heldOrders.length}</span>
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-light-on-surface-variant hover:text-light-error hover:bg-light-surface-container transition-colors duration-[90ms]"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                delete_sweep
              </span>
              <span className="font-body text-label-sm">Clear</span>
            </button>
          </div>

          {/* Customer Loyalty Card */}
          <article className="p-3 rounded bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setCustomerPickerOpen(true)}
              className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-80 transition-opacity"
              title="Switch customer"
            >
              <div className="w-8 h-8 rounded-full bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  workspace_premium
                </span>
              </div>
              <div className="min-w-0">
                <h2 className="font-body text-title-md text-light-on-surface truncate">
                  {activeCustomer.name}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {activeCustomer.tier} · {activeCustomer.points} pts
                </p>
              </div>
            </button>

            <button
              type="button"
              aria-pressed={loyaltyApplied}
              disabled={activeCustomer.creditAmount <= 0}
              onClick={toggleLoyalty}
              className={`px-3 py-1.5 rounded-sm bg-light-secondary-container text-light-on-secondary-container border transition-colors duration-[90ms] shrink-0 disabled:opacity-40 ${
                loyaltyApplied
                  ? 'border-light-secondary'
                  : 'border-transparent hover:border-light-secondary'
              }`}
            >
              <span className="font-body text-label-sm">
                {activeCustomer.creditAmount <= 0
                  ? 'No Credit'
                  : loyaltyApplied
                  ? 'Credit Applied'
                  : `Apply -${formatINR(activeCustomer.creditAmount)}`}
              </span>
            </button>
          </article>

          {/* Line Items List */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded flex flex-col divide-y divide-light-outline-variant">
            <div className="px-3.5 py-2 bg-light-surface-container flex items-center justify-between">
              <span className="font-body text-label-sm text-light-on-surface-variant">Item &amp; SKU</span>
              <span className="font-body text-label-sm text-light-on-surface-variant">Qty / Total</span>
            </div>
            <div className="divide-y divide-light-outline-variant max-h-[300px] overflow-y-auto">
              {cart.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Ticket is empty. Tap an item or scan a barcode to start.
                  </p>
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-title-md text-light-on-surface truncate">{item.name}</p>
                      <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                        #{item.id} · {formatINR(item.price)} ea
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center border border-light-outline-variant rounded-sm bg-light-surface-container-low">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateCartQty(item.id, -1)}
                          className="w-7 h-7 flex items-center justify-center text-light-on-surface hover:bg-light-surface-container"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            remove
                          </span>
                        </button>
                        <span className="w-7 text-center font-mono text-mono-sm text-light-on-surface tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => updateCartQty(item.id, 1)}
                          className="w-7 h-7 flex items-center justify-center text-light-on-surface hover:bg-light-surface-container"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            add
                          </span>
                        </button>
                      </div>
                      <span className="w-20 text-right font-mono text-mono-md text-light-on-surface tabular-nums">
                        {formatINR(item.price * item.qty)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Bottom Billing Summary & Tender Dock */}
        <div className="flex flex-col gap-3 pt-2 border-t border-light-outline-variant">
          {/* Tip Presets */}
          <div className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Tip</span>
            <div className="grid grid-cols-4 gap-1.5 flex-1 max-w-[260px]">
              {[
                { label: '0%', rate: 0 },
                { label: '10%', rate: 0.1 },
                { label: '15%', rate: 0.15 },
                { label: '20%', rate: 0.2 },
              ].map((t) => {
                const active = tipRate === t.rate;
                return (
                  <button
                    key={t.label}
                    type="button"
                    onClick={() => setTipRate(t.rate)}
                    className={
                      active
                        ? 'px-2 py-1 rounded-sm bg-light-surface-container-lowest border border-light-primary text-light-primary font-mono text-mono-sm tabular-nums'
                        : 'px-2 py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm tabular-nums'
                    }
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Totals Breakdown */}
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-3.5 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">Subtotal</span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {formatINR(totals.subtotal)}
              </span>
            </div>
            {totals.discount > 0 && (
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-secondary">Loyalty Credit</span>
                <span className="font-mono text-mono-md text-light-secondary tabular-nums">
                  -{formatINR(totals.discount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                GST ({settings.defaultGst}%)
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {formatINR(totals.tax)}
              </span>
            </div>
            {totals.tip > 0 && (
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">Tip</span>
                <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {formatINR(totals.tip)}
                </span>
              </div>
            )}
            <div className="pt-2 mt-1 border-t border-light-outline-variant flex items-baseline justify-between">
              <span className="font-body text-title-md text-light-on-surface">Total Due</span>
              <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {formatINR(totals.total)}
              </span>
            </div>
          </div>

          {/* Tender Method Selector Tabs */}
          <div role="tablist" aria-label="Tender methods" className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'Card', icon: 'credit_card' },
                { id: 'UPI QR', icon: 'qr_code_2' },
                { id: 'Cash', icon: 'payments' },
                { id: 'Split', icon: 'call_split' },
              ] as { id: TenderMethod; icon: string }[]
            ).map((tender) => {
              const disabled = tender.id === 'Split' && !settings.splitBilling;
              const active = activeTender === tender.id;
              return (
                <button
                  key={tender.id}
                  type="button"
                  role="tab"
                  disabled={disabled}
                  aria-selected={active}
                  onClick={() => setActiveTender(tender.id)}
                  className={
                    active
                      ? 'inline-flex items-center justify-center gap-1 px-2 py-2 rounded bg-light-surface-container-lowest text-light-primary border border-light-primary transition-colors duration-[90ms] whitespace-nowrap'
                      : 'inline-flex items-center justify-center gap-1 px-2 py-2 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:text-light-on-surface transition-colors duration-[90ms] whitespace-nowrap disabled:opacity-40 disabled:pointer-events-none'
                  }
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {tender.icon}
                  </span>
                  <span className="font-body text-label-sm">{tender.id}</span>
                </button>
              );
            })}
          </div>

          {/* Primary Action Row */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={holdCurrentOrder}
              disabled={cart.length === 0}
              className="col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-3 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-[90ms] disabled:opacity-50 disabled:pointer-events-none"
            >
              <span className="font-body text-label-lg">Hold</span>
            </button>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={() => setCheckoutOpen(true)}
              className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-3 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container active:scale-[0.99] transition-colors duration-[90ms] disabled:bg-light-surface-container-high disabled:text-light-on-surface-variant disabled:border disabled:border-light-outline-variant disabled:pointer-events-none"
            >
              <span className="font-body text-label-lg tabular-nums">
                Charge {formatINR(totals.total)}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Payment & Instant QR Receipt Modal */}
      {checkoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-title"
          onClick={() => setCheckoutOpen(false)}
        >
          <div
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  {activeTender} Tender
                </span>
                <h2 id="modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Complete Payment
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setCheckoutOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="p-4 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between">
              <span className="font-body text-body-md text-light-on-surface-variant">Amount to Collect</span>
              <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
                {formatINR(totals.total)}
              </span>
            </div>

            {activeTender === 'Split' && (
              <div className="p-3.5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Split 1 (Card · 50%)
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatINR(totals.total / 2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    Split 2 (UPI / Cash · 50%)
                  </span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                    {formatINR(totals.total - totals.total / 2)}
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 p-3 rounded bg-light-surface-container-lowest border border-light-outline-variant">
              <div className="w-12 h-12 rounded bg-light-surface-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[28px] text-light-on-surface" aria-hidden="true">
                  qr_code_2
                </span>
              </div>
              <div>
                <p className="font-body text-title-md text-light-on-surface">
                  {settings.whatsappReceipts ? 'Instant Digital Receipt' : 'Thermal Invoice Ready'}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {settings.whatsappReceipts
                    ? `Customer scans or receives SMS/WhatsApp receipt (${activeStore.prefix}${ticketNumber}).`
                    : `Print thermal tax invoice (${activeStore.prefix}${ticketNumber}) · GSTIN ${activeStore.gstin}.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-body text-label-lg"
              >
                Back to Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheckoutOpen(false);
                  completeSale();
                }}
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg"
              >
                Confirm &amp; Print
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {addProductOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
          onClick={() => setAddProductOpen(false)}
        >
          <form
            onSubmit={handleSaveNewProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  Catalog Setup
                </span>
                <h2 id="product-modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Add Product
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setAddProductOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Product or Service Name
                </span>
                <input
                  type="text"
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Filter Coffee or Haircut"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">SKU Code</span>
                  <input
                    type="text"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    placeholder="PR-101"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">Price (₹)</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    placeholder="250"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">Category</span>
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as ProductCategory)}
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                >
                  <option value="Retail">Retail</option>
                  <option value="Cafe">Cafe</option>
                  <option value="Services">Services</option>
                </select>
              </label>

              {settings.trackStock && (
                <div className="flex flex-col gap-2.5 p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-body text-body-sm text-light-on-surface font-medium">
                        Track Stock (Optional)
                      </p>
                      <p className="font-body text-label-sm text-light-on-surface-variant">
                        Leave off for services or untracked SKUs
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={newTrackStock}
                      aria-label="Track stock for this product"
                      onClick={() => setNewTrackStock((v) => !v)}
                      className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                        newTrackStock ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
                      }`}
                    >
                      <span className="w-4 h-4 rounded-full bg-light-on-primary" />
                    </button>
                  </div>
                  {newTrackStock && (
                    <label className="flex flex-col gap-1">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Opening Stock
                      </span>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={newStock}
                        onChange={(e) => setNewStock(e.target.value)}
                        className="w-full px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAddProductOpen(false)}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-body text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Quick Item Modal */}
      {customItemOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="custom-modal-title"
          onClick={() => setCustomItemOpen(false)}
        >
          <form
            onSubmit={handleSaveQuickItem}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  Instant Billing
                </span>
                <h2 id="custom-modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Quick Item
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setCustomItemOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">Item Name</span>
                <input
                  type="text"
                  autoFocus
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Tea, Gift Wrap, Express Repair"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="col-span-2 flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">Price (₹)</span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={customPrice}
                    onChange={(e) => setCustomPrice(e.target.value)}
                    placeholder="150"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">Qty</span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={customQty}
                    onChange={(e) => setCustomQty(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {['50', '100', '250', '500'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCustomPrice(preset)}
                    className="py-1.5 rounded-sm bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface hover:border-light-primary tabular-nums cursor-pointer"
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2.5 p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface font-medium">
                      Also save to catalog
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      Reuse this item in future bills
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={customSaveToCatalog}
                    aria-label="Also save quick item to catalog"
                    onClick={() => setCustomSaveToCatalog((v) => !v)}
                    className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 cursor-pointer ${
                      customSaveToCatalog ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-light-on-primary" />
                  </button>
                </div>
                {customSaveToCatalog && (
                  <select
                    value={customCat}
                    onChange={(e) => setCustomCat(e.target.value as ProductCategory)}
                    className="w-full px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    <option value="Retail">Retail</option>
                    <option value="Cafe">Cafe</option>
                    <option value="Services">Services</option>
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCustomItemOpen(false)}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-body text-label-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg cursor-pointer"
              >
                Add to Ticket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Customer Loyalty Switcher Modal */}
      {customerPickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customer-modal-title"
          onClick={() => setCustomerPickerOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  Loyalty Directory
                </span>
                <h2 id="customer-modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Attach Customer
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setCustomerPickerOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2 max-h-52 overflow-y-auto">
              {customers.map((c) => {
                const selected = c.id === activeCustomer.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setActiveCustomer(c);
                      setCustomerPickerOpen(false);
                      showToast(`Attached ${c.name} to ticket`);
                    }}
                    className={`p-3 rounded border text-left flex items-center justify-between gap-2 transition-colors ${
                      selected
                        ? 'bg-light-surface-container-low border-light-primary'
                        : 'bg-light-surface-container-lowest border-light-outline-variant hover:border-light-primary'
                    }`}
                  >
                    <div>
                      <p className="font-body text-title-md text-light-on-surface">{c.name}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {c.tier} · {c.points} pts
                      </p>
                    </div>
                    {c.creditAmount > 0 && (
                      <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                        {formatINR(c.creditAmount)} credit
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = newCustomerName.trim();
                if (!trimmed) {
                  showToast('Enter a customer name');
                  return;
                }
                addCustomer(trimmed, parseFloat(newCustomerCredit) || 0);
                setNewCustomerName('');
                setNewCustomerCredit('0');
                setCustomerPickerOpen(false);
              }}
              className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5"
            >
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Add New Customer
              </span>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Customer name"
                  className="col-span-2 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={newCustomerCredit}
                  onChange={(e) => setNewCustomerCredit(e.target.value)}
                  placeholder="Credit ₹"
                  title="Optional loyalty credit (₹)"
                  className="px-2.5 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-sm transition-colors"
              >
                Add &amp; Attach Customer
              </button>
            </form>
          </div>
        </div>
      )}
    </main>
  );
};
