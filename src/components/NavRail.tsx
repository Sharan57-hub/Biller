import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { formatINR, usePos } from '../context/PosContext';
import type { NavView } from '../types/pos';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return 'MV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const NavRail: React.FC = () => {
  const { user, signOutUser } = useAuth();
  const {
    activeView,
    setActiveView,
    heldOrders,
    setHeldDrawerOpen,
    staff,
    activeCashier,
    setActiveCashierId,
    showToast,
  } = usePos();

  const [cashierMenuOpen, setCashierMenuOpen] = useState(false);

  const navBtnClass = (view: NavView) =>
    activeView === view
      ? 'w-10 h-10 rounded bg-light-surface-container-lowest text-light-primary border border-light-primary flex items-center justify-center transition-colors duration-[90ms]'
      : 'w-10 h-10 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface flex items-center justify-center transition-colors duration-[90ms]';

  const avatarLabel = activeCashier
    ? getInitials(activeCashier.name)
    : user?.displayName
      ? getInitials(user.displayName)
      : 'OP';

  return (
    <aside className="w-full lg:w-16 min-h-[56px] lg:min-h-screen bg-light-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant flex lg:flex-col items-center justify-between px-4 py-2.5 lg:py-4 lg:px-0 shrink-0 relative z-30">
      <div className="flex lg:flex-col items-center gap-4">
        <button
          type="button"
          onClick={() => setActiveView('register')}
          className="w-9 h-9 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:bg-light-primary-container transition-colors"
          title="PulseRegister"
          aria-label="PulseRegister Home"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            point_of_sale
          </span>
        </button>

        <nav aria-label="Primary terminal navigation" className="flex lg:flex-col items-center gap-1.5">
          <button
            type="button"
            aria-label="Register"
            title="Counter Register"
            aria-current={activeView === 'register' ? 'page' : undefined}
            onClick={() => setActiveView('register')}
            className={navBtnClass('register')}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              grid_view
            </span>
          </button>

          <button
            type="button"
            aria-label="Held Orders"
            title={`Held Orders (${heldOrders.length})`}
            onClick={() => setHeldDrawerOpen(true)}
            className="w-10 h-10 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface flex items-center justify-center transition-colors duration-[90ms] relative"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              receipt_long
            </span>
            {heldOrders.length > 0 && (
              <span
                className="w-2 h-2 rounded-full bg-light-primary absolute top-2 right-2"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            aria-label="Staff & Customers"
            title="Staff Management"
            aria-current={activeView === 'staff' ? 'page' : undefined}
            onClick={() => setActiveView('staff')}
            className={navBtnClass('staff')}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              group
            </span>
          </button>

          <button
            type="button"
            aria-label="Inventory"
            title="Products & Inventory"
            aria-current={activeView === 'inventory' ? 'page' : undefined}
            onClick={() => setActiveView('inventory')}
            className={navBtnClass('inventory')}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              inventory_2
            </span>
          </button>

          <button
            type="button"
            aria-label="Shift Analytics"
            title="Real-Time Sales Analytics"
            aria-current={activeView === 'analytics' ? 'page' : undefined}
            onClick={() => setActiveView('analytics')}
            className={navBtnClass('analytics')}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              monitoring
            </span>
          </button>
        </nav>
      </div>

      <div className="flex lg:flex-col items-center gap-2 relative">
        <button
          type="button"
          aria-label="Terminal Settings"
          title="Multi-Store Settings"
          aria-current={activeView === 'settings' ? 'page' : undefined}
          onClick={() => setActiveView('settings')}
          className={navBtnClass('settings')}
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            tune
          </span>
        </button>

        <button
          type="button"
          onClick={() => setCashierMenuOpen((prev) => !prev)}
          className="w-8 h-8 rounded-full bg-light-inverse-surface text-light-inverse-on-surface flex items-center justify-center hover:opacity-90 transition-opacity"
          title={
            activeCashier
              ? `Cashier: ${activeCashier.name} (Click to switch)`
              : 'Operator: Store Default (Click for account)'
          }
          aria-label={activeCashier ? `Active cashier ${activeCashier.name}` : 'Account and operator'}
          aria-expanded={cashierMenuOpen}
        >
          <span className="font-body text-label-sm">{avatarLabel}</span>
        </button>

        {cashierMenuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setCashierMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="fixed lg:absolute right-4 top-14 lg:top-auto lg:bottom-0 lg:left-16 lg:right-auto z-50 w-64 rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-3 flex flex-col gap-2 shadow-sm">
              <div className="pb-2 border-b border-light-outline-variant">
                <p className="font-body text-label-sm text-light-on-surface-variant">Active Terminal Operator</p>
                <p className="font-body text-title-md text-light-on-surface mt-0.5 truncate">
                  {activeCashier ? activeCashier.name : user?.displayName || 'Store Operator'}
                </p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate">
                  {activeCashier
                    ? `${activeCashier.role} · ${formatINR(activeCashier.sales, 0)} today`
                    : user?.email || 'No staff assigned yet'}
                </p>
              </div>
              {staff.length === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setCashierMenuOpen(false);
                    setActiveView('staff');
                  }}
                  className="w-full px-3 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-sm transition-colors"
                >
                  Add Staff Member
                </button>
              ) : (
                <>
                  <p className="font-body text-label-sm text-light-on-surface-variant">Switch Cashier</p>
                  <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                    {staff.map((member) => {
                      const isCurrent = activeCashier?.id === member.id;
                      return (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            setActiveCashierId(member.id);
                            setCashierMenuOpen(false);
                            showToast(`Operator switched to ${member.name}`);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-sm flex items-center justify-between gap-2 transition-colors ${
                            isCurrent
                              ? 'bg-light-surface-container-low text-light-primary border border-light-primary'
                              : 'text-light-on-surface hover:bg-light-surface-container-low'
                          }`}
                        >
                          <span className="font-body text-body-sm truncate">{member.name}</span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0">
                            {member.role}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              <div className="pt-2 mt-1 border-t border-light-outline-variant flex flex-col gap-1.5">
                {user?.email && (
                  <p className="font-mono text-mono-sm text-light-on-surface-variant truncate px-0.5">
                    {user.email}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCashierMenuOpen(false);
                    void signOutUser();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-sm border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-body text-label-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    logout
                  </span>
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
