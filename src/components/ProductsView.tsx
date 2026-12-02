import React, { useMemo, useState } from 'react';
import { formatINR, usePos } from '../context/PosContext';
import type { ProductCategory } from '../types/pos';

type FilterCategory = 'all' | ProductCategory;

export const ProductsView: React.FC = () => {
  const {
    products,
    addProduct,
    adjustStock,
    toggleProductTrackStock,
    deleteProduct,
    settings,
    toggleSetting,
    showToast,
  } = usePos();

  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Retail');
  const [price, setPrice] = useState('');
  const [cost, setCost] = useState('');
  const [trackStock, setTrackStock] = useState(false);
  const [stock, setStock] = useState('25');
  const [gst, setGst] = useState(String(settings.defaultGst));

  const lowStockCount = useMemo(
    () => (settings.trackStock ? products.filter((p) => p.trackStock && p.stock <= 5).length : 0),
    [products, settings.trackStock]
  );

  const trackedCount = useMemo(
    () => products.filter((p) => p.trackStock).length,
    [products]
  );

  const avgMargin = useMemo(() => {
    if (products.length === 0) return 0;
    const sum = products.reduce(
      (acc, p) => acc + (p.price > 0 ? ((p.price - p.cost) / p.price) * 100 : 0),
      0
    );
    return sum / products.length;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'all' || p.category === activeCategory;
      const matchQ = !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      return matchCat && matchQ;
    });
  }, [products, activeCategory, searchQuery]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const numPrice = parseFloat(price);
    if (!trimmed || Number.isNaN(numPrice) || numPrice <= 0) {
      showToast('Enter a valid product name and selling price');
      return;
    }
    const numCost = parseFloat(cost) || 0;
    const numStock = parseInt(stock, 10);
    const numGst = parseInt(gst, 10) || 0;
    const finalSku = sku.trim() || `PR-${101 + products.length}`;

    const shouldTrack = settings.trackStock && trackStock;
    addProduct({
      sku: finalSku,
      name: trimmed,
      category,
      price: numPrice,
      cost: numCost,
      stock: shouldTrack ? (Number.isNaN(numStock) ? 0 : Math.max(0, numStock)) : 0,
      trackStock: shouldTrack,
      gst: numGst,
    });

    setName('');
    setSku('');
    setPrice('');
    setCost('');
    setTrackStock(false);
    setStock('25');
    setModalOpen(false);
  };

  return (
    <main className="flex-1 flex flex-col p-6 gap-5 bg-light-surface">
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Products &amp; Inventory
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Add SKUs, set ₹ pricing, track stock counts, and monitor product margins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Product categories"
            className="inline-flex items-center gap-1 p-1 rounded bg-light-surface-container-low border border-light-outline-variant"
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
                      ? 'px-3 py-1.5 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant transition-colors duration-[90ms] whitespace-nowrap'
                      : 'px-3 py-1.5 rounded-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-[90ms] whitespace-nowrap'
                  }
                >
                  <span className="font-body text-label-lg">{label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-[90ms] whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              add
            </span>
            <span className="font-body text-label-lg">Add Product</span>
          </button>
        </div>
      </header>

      {/* 3 KPI Summary Cards */}
      <section aria-label="Inventory overview" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Total Active SKUs</span>
            <span className="font-body text-label-sm px-2 py-0.5 rounded-full bg-success-container text-on-success-container">
              Synced
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {products.length}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {products.length === 0
                ? 'No default items — add your own catalog'
                : 'Available immediately at counter terminals'}
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">
              Stock Tracking (Optional)
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.trackStock}
              aria-label="Toggle optional stock management"
              onClick={() => {
                toggleSetting('trackStock');
                showToast(
                  settings.trackStock ? 'Stock management turned off' : 'Stock management enabled'
                );
              }}
              className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                settings.trackStock ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-light-on-primary" />
            </button>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {settings.trackStock ? lowStockCount : 'Off'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              {settings.trackStock
                ? `Low stock alerts (≤ 5 units) · ${trackedCount} tracked`
                : 'Stock counts hidden — toggle on anytime'}
            </p>
          </div>
        </article>

        <article className="h-full p-4 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-body text-label-sm text-light-on-surface-variant">Avg Gross Margin</span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant">
              GST {settings.defaultGst}% default
            </span>
          </header>
          <div>
            <p className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {avgMargin.toFixed(1)}%
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Calculated across catalog SKUs
            </p>
          </div>
        </article>
      </section>

      {/* Products Table / Empty State Container */}
      <article className="flex-1 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col overflow-hidden">
        <header className="px-5 py-3.5 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-headline text-headline-md text-light-on-surface">Catalog Items</h2>
          <label className="relative flex items-center w-full sm:w-72">
            <span
              className="material-symbols-outlined text-[18px] text-light-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by product name or SKU..."
              className="w-full pl-9 pr-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface placeholder:text-light-on-surface-variant font-body text-body-sm focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
            />
          </label>
        </header>

        <div className="flex-1 flex flex-col">
          {products.length === 0 ? (
            <div className="flex-1 p-12 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-12 h-12 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  inventory_2
                </span>
              </div>
              <div>
                <h3 className="font-headline text-headline-md text-light-on-surface">
                  No products in your catalog
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  Start from a clean slate by adding your first product, service, or cafe item.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="mt-1 inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  add
                </span>
                <span className="font-body text-label-lg">Add First Product</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-10 text-center">
              <p className="font-body text-body-md text-light-on-surface-variant">
                No matching products found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-5 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">
                        Product &amp; SKU
                      </span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Category</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">GST</span>
                    </th>
                    <th className="px-4 py-2.5">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Margin</span>
                    </th>
                    {settings.trackStock && (
                      <th className="px-4 py-2.5">
                        <span className="font-body text-label-sm text-light-on-surface-variant">
                          Stock (Optional)
                        </span>
                      </th>
                    )}
                    <th className="px-4 py-2.5 text-right">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Price</span>
                    </th>
                    <th className="px-5 py-2.5 text-right">
                      <span className="font-body text-label-sm text-light-on-surface-variant">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filteredProducts.map((p) => {
                    const margin = p.price > 0 ? (((p.price - p.cost) / p.price) * 100).toFixed(1) : '0.0';
                    const low = p.stock <= 5;
                    return (
                      <tr key={p.sku} className="hover:bg-light-surface-container-low transition-colors">
                        <td className="px-5 py-3">
                          <p className="font-body text-title-md text-light-on-surface">{p.name}</p>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant">#{p.sku}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-body text-body-sm text-light-on-surface">{p.category}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                            {p.gst}%
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-mono-sm text-success tabular-nums">{margin}%</span>
                        </td>
                        {settings.trackStock && (
                          <td className="px-4 py-3">
                            {p.trackStock ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label="Decrease stock"
                                  onClick={() => adjustStock(p.sku, -1)}
                                  className="w-6 h-6 rounded-sm border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center text-light-on-surface hover:bg-light-surface-container"
                                >
                                  -
                                </button>
                                <span
                                  className={`px-2 py-0.5 rounded-full font-mono text-mono-sm tabular-nums ${
                                    low
                                      ? 'bg-warning-container text-on-warning-container'
                                      : 'bg-light-surface-container text-light-on-surface'
                                  }`}
                                >
                                  {p.stock}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Increase stock"
                                  onClick={() => adjustStock(p.sku, 1)}
                                  className="w-6 h-6 rounded-sm border border-light-outline-variant bg-light-surface-container-low flex items-center justify-center text-light-on-surface hover:bg-light-surface-container"
                                >
                                  +
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleProductTrackStock(p.sku)}
                                  title="Stop tracking stock for this item"
                                  className="ml-1 font-body text-label-sm text-light-on-surface-variant hover:text-light-on-surface underline"
                                >
                                  Off
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-2">
                                <span className="font-body text-body-sm text-light-on-surface-variant">
                                  Not tracked
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleProductTrackStock(p.sku)}
                                  className="px-2 py-0.5 rounded-sm border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary font-body text-label-sm"
                                >
                                  Track
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                        <td className="px-4 py-3 text-right">
                          <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                            {formatINR(p.price)}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            aria-label="Delete product"
                            onClick={() => deleteProduct(p.sku)}
                            className="text-light-on-surface-variant hover:text-light-error p-1"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              delete
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </article>

      {/* Add Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inv-product-modal-title"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  New Catalog Item
                </span>
                <h2
                  id="inv-product-modal-title"
                  className="font-headline text-headline-lg text-light-on-surface mt-0.5"
                >
                  Add Product
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setModalOpen(false)}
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
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Filter Coffee or Haircut"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">SKU Code</span>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="PR-101"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    <option value="Retail">Retail</option>
                    <option value="Cafe">Cafe</option>
                    <option value="Services">Services</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    Selling Price (₹)
                  </span>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="250"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    Cost Price (₹)
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={cost}
                    onChange={(e) => setCost(e.target.value)}
                    placeholder="90"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>

              {settings.trackStock && (
                <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3">
                  <div>
                    <p className="font-body text-body-sm text-light-on-surface font-medium">
                      Track Stock Quantity (Optional)
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      Leave off for services or unlimited items
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={trackStock}
                    aria-label="Track stock quantity for this product"
                    onClick={() => setTrackStock((v) => !v)}
                    className={`w-10 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                      trackStock ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-light-on-primary" />
                  </button>
                </div>
              )}

              <div className={`grid gap-3 ${settings.trackStock && trackStock ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {settings.trackStock && trackStock && (
                  <label className="flex flex-col gap-1">
                    <span className="font-body text-label-sm text-light-on-surface-variant">
                      Opening Stock
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                    />
                  </label>
                )}
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">GST Rate</span>
                  <select
                    value={gst}
                    onChange={(e) => setGst(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
    </main>
  );
};
