import React, { useEffect, useState } from 'react';
import { usePos } from '../context/PosContext';
import type { StoreSettings } from '../types/pos';

export const SettingsView: React.FC = () => {
  const {
    stores,
    activeStore,
    selectStore,
    updateStoreProfile,
    addStoreBranch,
    settings,
    toggleSetting,
    setDefaultGst,
    clearTerminalCache,
    showToast,
  } = usePos();

  const [branchName, setBranchName] = useState(activeStore.name);
  const [gstin, setGstin] = useState(activeStore.gstin);
  const [prefix, setPrefix] = useState(activeStore.prefix);

  const [addBranchOpen, setAddBranchOpen] = useState(false);
  const [newBranchName, setNewBranchName] = useState('');
  const [newBranchCity, setNewBranchCity] = useState('');
  const [newBranchGstin, setNewBranchGstin] = useState('');
  const [newBranchPrefix, setNewBranchPrefix] = useState('');

  useEffect(() => {
    setBranchName(activeStore.name);
    setGstin(activeStore.gstin);
    setPrefix(activeStore.prefix);
  }, [activeStore]);

  const handleSaveChanges = () => {
    updateStoreProfile(activeStore.id, {
      name: branchName.trim() || activeStore.name,
      gstin: gstin.trim() || activeStore.gstin,
      prefix: prefix.trim() || activeStore.prefix,
    });
    showToast(`Saved settings for ${branchName.trim() || activeStore.name}`);
  };

  const handleCreateBranch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBranchName.trim();
    if (!trimmed) {
      showToast('Enter a branch name');
      return;
    }
    addStoreBranch({
      name: trimmed,
      city: newBranchCity.trim() || 'Hyderabad, TS',
      gstin: newBranchGstin.trim() || '36AABCP4821K1Z8',
      prefix: newBranchPrefix.trim() || 'PR-HYD-',
    });
    setNewBranchName('');
    setNewBranchCity('');
    setNewBranchGstin('');
    setNewBranchPrefix('');
    setAddBranchOpen(false);
  };

  const toggleRows: {
    key: keyof Omit<StoreSettings, 'defaultGst'>;
    title: string;
    subtitle: string;
  }[] = [
    {
      key: 'whatsappReceipts',
      title: 'WhatsApp & QR Digital Receipts',
      subtitle: 'Generate instant QR invoice link on every completed sale',
    },
    {
      key: 'splitBilling',
      title: 'Multi-Tender Split Billing',
      subtitle: 'Allow combining Card, UPI QR, and Cash on one ticket',
    },
    {
      key: 'offlineQueue',
      title: 'Offline-First Local Queue',
      subtitle: 'Keep billing during internet drops and auto-sync later',
    },
    {
      key: 'liveMarginPreview',
      title: 'Live Margin Preview on Register',
      subtitle: 'Display estimated gross margin pill to store managers',
    },
    {
      key: 'trackStock',
      title: 'Optional Stock Management',
      subtitle: 'Track inventory quantities, deduct on sale, and show low-stock alerts',
    },
  ];

  const onlineTerminals = activeStore.terminals.filter((t) => t.status === 'Online').length;

  return (
    <main className="flex-1 flex flex-col p-6 gap-5 bg-light-surface">
      {/* Top Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface">Multi-Store Settings</h1>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            Configure branches, GSTIN billing profiles, offline sync, and customer terminals
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAddBranchOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-[90ms] whitespace-nowrap"
          >
            <span className="material-symbols-outlined text-[18px] text-light-primary" aria-hidden="true">
              add_business
            </span>
            <span className="font-body text-label-lg">Add Branch</span>
          </button>

          <button
            type="button"
            onClick={handleSaveChanges}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-[90ms] whitespace-nowrap"
          >
            <span className="font-body text-label-lg">Save Changes</span>
          </button>
        </div>
      </header>

      {/* Store Branch Switcher Grid */}
      <section aria-label="Store branches" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {stores.map((store) => {
          const isSelected = store.id === activeStore.id;
          return (
            <div
              key={store.id}
              role="button"
              tabIndex={0}
              onClick={() => selectStore(store.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectStore(store.id);
                }
              }}
              className={`h-full p-4 rounded bg-light-surface-container-lowest border cursor-pointer flex flex-col justify-between gap-3 transition-colors duration-[90ms] ${
                isSelected
                  ? 'border-light-primary'
                  : 'border-light-outline-variant hover:border-light-primary'
              }`}
            >
              <header className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">#{store.id}</span>
                  <h2 className="font-body text-title-md text-light-on-surface mt-0.5">{store.name}</h2>
                </div>
                <span
                  className={`font-body text-label-sm px-2.5 py-0.5 rounded-full whitespace-nowrap ${
                    store.badgeTone === 'warning'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-success-container text-on-success-container'
                  }`}
                >
                  {isSelected ? 'Active' : store.badgeText}
                </span>
              </header>
              <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                <span className="font-body text-body-sm text-light-on-surface-variant">{store.city}</span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  {store.terminalCount} {store.terminalCount === 1 ? 'Terminal' : 'Terminals'}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* Settings Configuration Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): Branch Profile, Toggles & Danger Zone */}
        <div className="lg:col-span-7 flex flex-col gap-5">
          {/* Branch Profile & GST Card */}
          <article className="p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-4">
            <header className="flex items-center justify-between border-b border-light-outline-variant pb-3">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Branch &amp; GST Profile
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Printed on thermal and QR digital tax invoices
                </p>
              </div>
              <span className="font-mono text-mono-sm px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface">
                #{activeStore.id}
              </span>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface-variant">Branch Name</span>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface-variant">GSTIN Number</span>
                <input
                  type="text"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Invoice Prefix
                </span>
                <input
                  type="text"
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-body text-label-sm text-light-on-surface-variant">
                  Store Currency
                </span>
                <input
                  type="text"
                  value="Indian Rupee (₹ INR)"
                  readOnly
                  className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>
            </div>
          </article>

          {/* Register Feature Toggles */}
          <article className="p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-3">
            <header className="border-b border-light-outline-variant pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Customer Checkout Automation
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Control smart checkout features for this branch
              </p>
            </header>

            <div className="divide-y divide-light-outline-variant">
              {toggleRows.map((row, idx) => {
                const checked = settings[row.key];
                return (
                  <div
                    key={row.key}
                    className={`${idx === toggleRows.length - 1 ? 'pt-3' : 'py-3'} flex items-center justify-between gap-4`}
                  >
                    <div>
                      <p className="font-body text-title-md text-light-on-surface">{row.title}</p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {row.subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={`Toggle ${row.title}`}
                      onClick={() => toggleSetting(row.key)}
                      className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                        checked ? 'bg-light-primary justify-end' : 'bg-light-outline justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-light-on-primary" />
                    </button>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Isolated Destructive Action */}
          <article className="p-4 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-body text-title-md text-light-on-surface">
                Reset Offline Terminal Cache
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Clear local browser SKU cache and restore default branch profiles
              </p>
            </div>
            <button
              type="button"
              onClick={clearTerminalCache}
              className="px-3.5 py-2 rounded bg-light-error-container text-light-on-error-container hover:opacity-90 transition-opacity font-body text-label-sm"
            >
              Clear Cache
            </button>
          </article>
        </div>

        {/* Right Column (5 cols): Connected Terminals & Tax / Loyalty Rules */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Connected Terminals */}
          <article className="rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col">
            <header className="px-5 py-3.5 border-b border-light-outline-variant flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface">Active Terminals</h2>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                {onlineTerminals} online
              </span>
            </header>

            <div className="divide-y divide-light-outline-variant">
              {activeStore.terminals.map((term) => (
                <div key={term.name} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-body text-title-md text-light-on-surface">{term.name}</p>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant">{term.meta}</p>
                  </div>
                  <span
                    className={`font-body text-label-sm px-2 py-0.5 rounded-full ${
                      term.status === 'Online'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {term.status}
                  </span>
                </div>
              ))}
            </div>
          </article>

          {/* GST & Loyalty Defaults */}
          <article className="p-5 rounded bg-light-surface-container-lowest border border-light-outline-variant flex flex-col gap-4">
            <header className="border-b border-light-outline-variant pb-3">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                GST &amp; Loyalty Rules
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Default tax slab and member reward credit
              </p>
            </header>

            <div className="flex flex-col gap-2">
              <span className="font-body text-label-sm text-light-on-surface-variant">
                Default GST Slab
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 5, 12, 18].map((slab) => {
                  const active = settings.defaultGst === slab;
                  return (
                    <button
                      key={slab}
                      type="button"
                      onClick={() => setDefaultGst(slab)}
                      className={
                        active
                          ? 'px-2 py-2 rounded-sm bg-light-surface-container-lowest border border-light-primary text-light-primary font-mono text-mono-sm tabular-nums'
                          : 'px-2 py-2 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface font-mono text-mono-sm tabular-nums'
                      }
                    >
                      {slab}%
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Loyalty Earn Rate
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                  1 pt / ₹100
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Instant Redemption
                </span>
                <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                  ₹250.00 / 400 pts
                </span>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Add Branch Modal */}
      {addBranchOpen && (
        <div
          className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="branch-modal-title"
          onClick={() => setAddBranchOpen(false)}
        >
          <form
            onSubmit={handleCreateBranch}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
                  Store Expansion
                </span>
                <h2 id="branch-modal-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
                  Add Branch
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setAddBranchOpen(false)}
                className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  close
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">Branch Name</span>
                <input
                  type="text"
                  autoFocus
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder="e.g. Jubilee Hills Atelier"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-body text-label-sm text-light-on-surface-variant">City &amp; State</span>
                <input
                  type="text"
                  value={newBranchCity}
                  onChange={(e) => setNewBranchCity(e.target.value)}
                  placeholder="Hyderabad, TS"
                  className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-body-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">GSTIN</span>
                  <input
                    type="text"
                    value={newBranchGstin}
                    onChange={(e) => setNewBranchGstin(e.target.value)}
                    placeholder="36AABCP4821K1Z8"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-body text-label-sm text-light-on-surface-variant">
                    Invoice Prefix
                  </span>
                  <input
                    type="text"
                    value={newBranchPrefix}
                    onChange={(e) => setNewBranchPrefix(e.target.value)}
                    placeholder="PR-HYD-"
                    className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-mono text-mono-md focus:border-light-primary focus:ring-1 focus:ring-light-primary focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAddBranchOpen(false)}
                className="px-4 py-2.5 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-body text-label-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-lg"
              >
                Create Branch
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
