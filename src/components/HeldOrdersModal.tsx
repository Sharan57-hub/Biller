import React from 'react';
import { formatINR, usePos } from '../context/PosContext';

export const HeldOrdersModal: React.FC = () => {
  const { heldDrawerOpen, setHeldDrawerOpen, heldOrders, resumeHeldOrder, discardHeldOrder } = usePos();

  if (!heldDrawerOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-light-inverse-surface/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="held-orders-title"
      onClick={() => setHeldDrawerOpen(false)}
    >
      <div
        className="w-full max-w-lg bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-6 flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-body text-label-sm text-light-primary uppercase tracking-wider">
              Parked Tickets
            </span>
            <h2 id="held-orders-title" className="font-headline text-headline-lg text-light-on-surface mt-0.5">
              Held Orders ({heldOrders.length})
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setHeldDrawerOpen(false)}
            className="inline-flex items-center justify-center w-8 h-8 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {heldOrders.length === 0 ? (
          <div className="p-8 rounded bg-light-surface-container-low border border-light-outline-variant text-center">
            <p className="font-body text-body-md text-light-on-surface-variant">
              No tickets are currently on hold.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 max-h-[360px] overflow-y-auto">
            {heldOrders.map((order) => {
              const subtotal = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);
              const itemCount = order.items.reduce((sum, i) => sum + i.qty, 0);
              return (
                <div
                  key={order.id}
                  className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        Hold #{order.id}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant">
                        · {order.heldAt}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-light-on-surface mt-0.5 truncate">
                      {order.customer.name} · {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </p>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant truncate mt-0.5">
                      {order.items.map((i) => `${i.qty}× ${i.name}`).join(', ')}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {formatINR(subtotal)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => discardHeldOrder(order.id)}
                        className="px-2.5 py-1 rounded-sm bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-error font-body text-label-sm"
                      >
                        Void
                      </button>
                      <button
                        type="button"
                        onClick={() => resumeHeldOrder(order.id)}
                        className="px-3 py-1 rounded-sm bg-light-primary text-light-on-primary hover:bg-light-primary-container font-body text-label-sm"
                      >
                        Resume
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
