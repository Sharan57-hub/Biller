import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  INITIAL_CUSTOMERS,
  INITIAL_HELD_ORDERS,
  INITIAL_RECENT_TICKETS,
  INITIAL_SETTINGS,
  INITIAL_STAFF,
  INITIAL_STORES,
} from '../data/initialData';
import { apiFetch } from '../lib/api';
import type {
  CartItem,
  Customer,
  HeldOrder,
  NavView,
  Product,
  ProductCategory,
  StaffMember,
  StaffPermissions,
  StaffRole,
  StoreBranch,
  StoreSettings,
  TenderMethod,
  TransactionRecord,
} from '../types/pos';
import { useAuth } from './AuthContext';

interface BootstrapResponse {
  settings: StoreSettings;
  stores: StoreBranch[];
  products: Product[];
  customers: Customer[];
  staff: StaffMember[];
  heldOrders: HeldOrder[];
  recentTickets: TransactionRecord[];
  ticketNumber: number;
  activeStoreId: string;
  activeCashierId: string | null;
}

function nextSequentialCode(existingIds: string[], prefix: string, startNum: number, padLength = 0): string {
  const maxNum = existingIds.reduce((max, id) => {
    const match = id.match(new RegExp(`^${prefix}(\\d+)$`));
    if (!match) return max;
    const parsed = parseInt(match[1], 10);
    return Number.isNaN(parsed) ? max : Math.max(max, parsed);
  }, startNum - 1);
  const next = maxNum + 1;
  return `${prefix}${padLength > 0 ? String(next).padStart(padLength, '0') : next}`;
}

export function formatINR(value: number, decimals = 2): string {
  return (
    '₹' +
    Math.max(0, value).toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

interface PosContextValue {
  workspaceLoading: boolean;
  activeView: NavView;
  setActiveView: (view: NavView) => void;
  heldDrawerOpen: boolean;
  setHeldDrawerOpen: (open: boolean) => void;

  // Catalog & Inventory
  products: Product[];
  addProduct: (prod: Product) => void;
  adjustStock: (sku: string, delta: number) => void;
  toggleProductTrackStock: (sku: string) => void;
  deleteProduct: (sku: string) => void;

  // Register Cart & Checkout
  cart: CartItem[];
  ticketNumber: number;
  activeCustomer: Customer;
  setActiveCustomer: (c: Customer) => void;
  customers: Customer[];
  addCustomer: (name: string, creditAmount?: number) => Customer;
  loyaltyApplied: boolean;
  toggleLoyalty: () => void;
  tipRate: number;
  setTipRate: (rate: number) => void;
  activeTender: TenderMethod;
  setActiveTender: (tender: TenderMethod) => void;
  addToCart: (product: Product) => void;
  addCustomItemToCart: (name: string, price: number, qty?: number) => void;
  updateCartQty: (id: string, delta: number) => void;
  clearCart: () => void;
  holdCurrentOrder: () => void;
  resumeHeldOrder: (orderId: number) => void;
  discardHeldOrder: (orderId: number) => void;
  heldOrders: HeldOrder[];
  completeSale: () => void;
  recentTickets: TransactionRecord[];

  // Staff
  staff: StaffMember[];
  activeCashier: StaffMember | null;
  setActiveCashierId: (id: string | null) => void;
  addStaffMember: (member: Omit<StaffMember, 'id' | 'sales' | 'tickets' | 'status' | 'permissions'>) => StaffMember;
  deleteStaffMember: (id: string) => void;
  resetStaffPin: (id: string) => string;
  toggleStaffPermission: (id: string, key: keyof StaffPermissions) => void;
  toggleStaffShiftStatus: (id: string) => void;

  // Stores & Settings
  stores: StoreBranch[];
  activeStore: StoreBranch;
  selectStore: (id: string) => void;
  updateStoreProfile: (id: string, patch: Partial<Pick<StoreBranch, 'name' | 'gstin' | 'prefix'>>) => void;
  addStoreBranch: (branch: { name: string; city: string; gstin: string; prefix: string }) => void;
  settings: StoreSettings;
  toggleSetting: (key: keyof Omit<StoreSettings, 'defaultGst'>) => void;
  setDefaultGst: (gst: number) => void;
  clearTerminalCache: () => void;

  // Toast
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export const PosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  const [workspaceLoading, setWorkspaceLoading] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<NavView>('register');
  const [heldDrawerOpen, setHeldDrawerOpen] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>(INITIAL_HELD_ORDERS);
  const [recentTickets, setRecentTickets] = useState<TransactionRecord[]>(INITIAL_RECENT_TICKETS);
  const [staff, setStaff] = useState<StaffMember[]>(INITIAL_STAFF);
  const [stores, setStores] = useState<StoreBranch[]>(INITIAL_STORES);
  const [activeStoreId, setActiveStoreId] = useState<string>('STR-01');
  const [settings, setSettings] = useState<StoreSettings>(INITIAL_SETTINGS);
  const [ticketNumber, setTicketNumber] = useState<number>(1001);
  const [activeCashierId, setActiveCashierIdState] = useState<string | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeCustomer, setActiveCustomer] = useState<Customer>(INITIAL_CUSTOMERS[0]);
  const [loyaltyApplied, setLoyaltyApplied] = useState(false);
  const [tipRate, setTipRate] = useState(0);
  const [activeTender, setActiveTender] = useState<TenderMethod>('Card');

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const persist = useCallback(
    (action: () => Promise<unknown>, fallbackError: string) => {
      void action().catch((error: unknown) => {
        const message = error instanceof Error && error.message ? error.message : fallbackError;
        showToast(message);
      });
    },
    [showToast]
  );

  // Hydrate workspace from backend whenever signed-in user changes
  useEffect(() => {
    if (!user) {
      setWorkspaceLoading(false);
      return;
    }

    let cancelled = false;
    setWorkspaceLoading(true);

    apiFetch<BootstrapResponse>('/api/bootstrap')
      .then((data) => {
        if (cancelled) return;
        const loadedCustomers = data.customers.length > 0 ? data.customers : INITIAL_CUSTOMERS;
        const loadedStores = data.stores.length > 0 ? data.stores : INITIAL_STORES;

        setProducts(
          data.products.map((p) => ({
            ...p,
            trackStock: typeof p.trackStock === 'boolean' ? p.trackStock : false,
          }))
        );
        setCustomers(loadedCustomers);
        setActiveCustomer(loadedCustomers[0]);
        setHeldOrders(data.heldOrders);
        setRecentTickets(data.recentTickets);
        setStaff(data.staff);
        setStores(loadedStores);
        setActiveStoreId(data.activeStoreId || loadedStores[0].id);
        setSettings({ ...INITIAL_SETTINGS, ...data.settings });
        setTicketNumber(data.ticketNumber || 1001);
        setActiveCashierIdState(data.activeCashierId ?? null);
        setCart([]);
        setLoyaltyApplied(false);
        setTipRate(0);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const msg = error instanceof Error ? error.message : 'Unable to load store data.';
        showToast(msg);
      })
      .finally(() => {
        if (!cancelled) {
          setWorkspaceLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user, showToast]);

  const activeStore = stores.find((s) => s.id === activeStoreId) ?? stores[0];
  const activeCashier = staff.find((s) => s.id === activeCashierId) ?? staff[0] ?? null;

  const setActiveCashierId = useCallback(
    (id: string | null) => {
      setActiveCashierIdState(id);
      persist(
        () =>
          apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ activeCashierCode: id }),
          }),
        'Failed to save active operator'
      );
    },
    [persist]
  );

  const addProduct = useCallback(
    (prod: Product) => {
      setProducts((prev) => {
        if (prev.some((p) => p.sku.toLowerCase() === prod.sku.toLowerCase())) {
          return prev.map((p) => (p.sku.toLowerCase() === prod.sku.toLowerCase() ? prod : p));
        }
        return [prod, ...prev];
      });
      showToast(`${prod.name} added to catalog`);
      persist(
        () =>
          apiFetch('/api/products', {
            method: 'POST',
            body: JSON.stringify(prod),
          }),
        'Failed to save product'
      );
    },
    [persist, showToast]
  );

  const adjustStock = useCallback(
    (sku: string, delta: number) => {
      const target = products.find((p) => p.sku === sku);
      if (!target) return;
      const nextStock = Math.max(0, target.stock + delta);
      setProducts((prev) => prev.map((p) => (p.sku === sku ? { ...p, stock: nextStock } : p)));
      persist(
        () =>
          apiFetch(`/api/products/${encodeURIComponent(sku)}`, {
            method: 'PATCH',
            body: JSON.stringify({ stock: nextStock }),
          }),
        'Failed to update stock'
      );
    },
    [persist, products]
  );

  const toggleProductTrackStock = useCallback(
    (sku: string) => {
      const target = products.find((p) => p.sku === sku);
      if (!target) return;
      const nextTrackStock = !target.trackStock;
      const nextStock = nextTrackStock && target.stock === 0 ? 10 : target.stock;
      setProducts((prev) =>
        prev.map((p) => (p.sku === sku ? { ...p, trackStock: nextTrackStock, stock: nextStock } : p))
      );
      persist(
        () =>
          apiFetch(`/api/products/${encodeURIComponent(sku)}`, {
            method: 'PATCH',
            body: JSON.stringify({ trackStock: nextTrackStock, stock: nextStock }),
          }),
        'Failed to update stock tracking'
      );
    },
    [persist, products]
  );

  const deleteProduct = useCallback(
    (sku: string) => {
      setProducts((prev) => prev.filter((p) => p.sku !== sku));
      showToast(`Removed #${sku} from catalog`);
      persist(
        () =>
          apiFetch(`/api/products/${encodeURIComponent(sku)}`, {
            method: 'DELETE',
          }),
        'Failed to remove product'
      );
    },
    [persist, showToast]
  );

  const addCustomer = useCallback(
    (name: string, creditAmount = 0) => {
      const created: Customer = {
        id: nextSequentialCode(
          customers.map((c) => c.id),
          'CUS-',
          101
        ),
        name: name.trim(),
        tier: creditAmount > 0 ? 'Member' : 'Regular',
        points: 0,
        creditAmount: Math.max(0, creditAmount),
      };
      setCustomers((prev) => [...prev, created]);
      setActiveCustomer(created);
      setLoyaltyApplied(false);
      showToast(`${created.name} attached to ticket`);
      persist(
        () =>
          apiFetch('/api/customers', {
            method: 'POST',
            body: JSON.stringify(created),
          }),
        'Failed to save customer'
      );
      return created;
    },
    [customers, persist, showToast]
  );

  const addToCart = useCallback((product: Product) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.id === product.sku);
      if (existing) {
        return prev.map((c) => (c.id === product.sku ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          id: product.sku,
          name: product.name,
          category: product.category,
          price: product.price,
          cost: product.cost,
          gst: product.gst,
          qty: 1,
        },
      ];
    });
  }, []);

  const addCustomItemToCart = useCallback(
    (name: string, price: number, qty = 1) => {
      const cleanName = name.trim() || 'Quick Item';
      const safeQty = Math.max(1, Math.floor(qty) || 1);
      const sku = `QI-${100 + Math.floor(Math.random() * 899)}`;
      setCart((prev) => {
        const existing = prev.find((c) => c.name === cleanName && c.price === price && c.isCustom);
        if (existing) {
          return prev.map((c) => (c.id === existing.id ? { ...c, qty: c.qty + safeQty } : c));
        }
        return [
          ...prev,
          {
            id: sku,
            name: cleanName,
            category: 'Services' as ProductCategory,
            price,
            cost: Math.round(price * 0.35),
            gst: settings.defaultGst,
            qty: safeQty,
            isCustom: true,
          },
        ];
      });
      showToast(
        safeQty > 1
          ? `Added ${safeQty} × ${cleanName} (${formatINR(price * safeQty)})`
          : `Added ${cleanName} (${formatINR(price)})`
      );
    },
    [settings.defaultGst, showToast]
  );

  const updateCartQty = useCallback((id: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setLoyaltyApplied(false);
    setTipRate(0);
  }, []);

  const toggleLoyalty = useCallback(() => {
    setLoyaltyApplied((prev) => !prev);
  }, []);

  const holdCurrentOrder = useCallback(() => {
    if (cart.length === 0) return;
    const now = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const newHold: HeldOrder = {
      id: ticketNumber,
      customer: activeCustomer,
      items: cart,
      loyaltyApplied,
      tipRate,
      heldAt: now,
    };
    const nextTicket = ticketNumber + 1;
    setHeldOrders((prev) => [newHold, ...prev]);
    showToast(`Ticket #${ticketNumber} placed on Hold`);
    setTicketNumber(nextTicket);
    setCart([]);
    setLoyaltyApplied(false);
    setTipRate(0);
    persist(
      () =>
        apiFetch('/api/held-orders', {
          method: 'POST',
          body: JSON.stringify({ order: newHold, nextTicketNumber: nextTicket }),
        }),
      'Failed to save held ticket'
    );
  }, [activeCustomer, cart, loyaltyApplied, persist, showToast, ticketNumber, tipRate]);

  const resumeHeldOrder = useCallback(
    (orderId: number) => {
      const target = heldOrders.find((o) => o.id === orderId);
      if (!target) return;
      setCart(target.items);
      setActiveCustomer(target.customer);
      setLoyaltyApplied(target.loyaltyApplied);
      setTipRate(target.tipRate);
      setHeldOrders((prev) => prev.filter((o) => o.id !== orderId));
      setHeldDrawerOpen(false);
      setActiveView('register');
      showToast(`Resumed Hold #${orderId} onto Register`);
      persist(
        () =>
          apiFetch(`/api/held-orders/${orderId}`, {
            method: 'DELETE',
          }),
        'Failed to update held order'
      );
    },
    [heldOrders, persist, showToast]
  );

  const discardHeldOrder = useCallback(
    (orderId: number) => {
      setHeldOrders((prev) => prev.filter((o) => o.id !== orderId));
      showToast(`Discarded Hold #${orderId}`);
      persist(
        () =>
          apiFetch(`/api/held-orders/${orderId}`, {
            method: 'DELETE',
          }),
        'Failed to discard held order'
      );
    },
    [persist, showToast]
  );

  const completeSale = useCallback(() => {
    if (cart.length === 0) return;

    const subtotal = cart.reduce((acc, item) => acc + item.price * item.qty, 0);
    const totalCost = cart.reduce((acc, item) => acc + (item.cost || 0) * item.qty, 0);
    const creditCap = activeCustomer.creditAmount || 0;
    const discount = loyaltyApplied && subtotal > 0 && creditCap > 0 ? Math.min(creditCap, subtotal) : 0;
    const taxable = Math.max(0, subtotal - discount);
    const tax = taxable * (settings.defaultGst / 100);
    const tip = taxable * tipRate;
    const total = taxable + tax + tip;
    const marginPct = taxable > 0 ? ((taxable - totalCost) / taxable) * 100 : 0;

    const now = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const record: TransactionRecord = {
      ticket: `#${ticketNumber}`,
      customer: activeCustomer.name,
      tender: activeTender,
      margin: Number(marginPct.toFixed(1)),
      total,
      subtotal: taxable,
      cost: totalCost,
      timestamp: now,
      createdAt: Date.now(),
      items: cart.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        qty: c.qty,
        revenue: c.price * c.qty,
      })),
    };

    const nextTicket = ticketNumber + 1;
    const earnedPts = activeCustomer.id !== 'CUS-WALKIN' ? Math.floor(total / 100) : 0;
    const soldCart = [...cart];

    setRecentTickets((prev) => [record, ...prev]);

    // Decrement product stock only when store and SKU track stock
    if (settings.trackStock) {
      setProducts((prev) =>
        prev.map((prod) => {
          if (!prod.trackStock) return prod;
          const sold = soldCart.find((c) => c.id === prod.sku);
          if (!sold) return prod;
          return { ...prod, stock: Math.max(0, prod.stock - sold.qty) };
        })
      );
    }

    // Credit active cashier's sales if a staff member is assigned
    if (activeCashier) {
      setStaff((prev) =>
        prev.map((s) =>
          s.id === activeCashier.id
            ? { ...s, sales: s.sales + Math.round(total), tickets: s.tickets + 1 }
            : s
        )
      );
    }

    // Award loyalty points to non-guest customers
    if (activeCustomer.id !== 'CUS-WALKIN' && earnedPts > 0) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === activeCustomer.id ? { ...c, points: c.points + earnedPts } : c))
      );
      setActiveCustomer((prev) => ({ ...prev, points: prev.points + earnedPts }));
    }

    showToast(`Ticket #${ticketNumber} paid via ${activeTender} · Digital receipt ready`);
    setTicketNumber(nextTicket);
    setCart([]);
    setLoyaltyApplied(false);
    setTipRate(0);

    persist(
      () =>
        apiFetch('/api/sales', {
          method: 'POST',
          body: JSON.stringify({
            record,
            nextTicketNumber: nextTicket,
            cartItems: soldCart,
            deductStock: settings.trackStock,
            cashierCode: activeCashier?.id ?? null,
            customerCode: activeCustomer.id,
            earnedPoints: earnedPts,
          }),
        }),
      'Failed to record sale'
    );
  }, [
    activeCashier,
    activeCustomer,
    activeTender,
    cart,
    loyaltyApplied,
    persist,
    settings.defaultGst,
    settings.trackStock,
    showToast,
    ticketNumber,
    tipRate,
  ]);

  const addStaffMember = useCallback(
    (member: { name: string; role: StaffRole; branch: string; pin: string }) => {
      const newId = nextSequentialCode(
        staff.map((s) => s.id),
        'STF-',
        101
      );
      const isManager = member.role === 'Manager';
      const created: StaffMember = {
        id: newId,
        name: member.name,
        role: member.role,
        branch: member.branch,
        status: 'On Shift',
        sales: 0,
        tickets: 0,
        pin: member.pin || '1234',
        permissions: {
          refunds: isManager,
          discounts: isManager || member.role === 'Specialist',
          viewMargin: isManager,
          closeShift: isManager,
        },
      };
      setStaff((prev) => [...prev, created]);
      const shouldAssignActive = !activeCashierId;
      if (shouldAssignActive) {
        setActiveCashierIdState(created.id);
      }
      showToast(`${member.name} added to team`);
      persist(async () => {
        await apiFetch('/api/staff', {
          method: 'POST',
          body: JSON.stringify(created),
        });
        if (shouldAssignActive) {
          await apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ activeCashierCode: created.id }),
          });
        }
      }, 'Failed to save staff member');
      return created;
    },
    [activeCashierId, persist, showToast, staff]
  );

  const deleteStaffMember = useCallback(
    (id: string) => {
      const clearingActive = activeCashierId === id;
      setStaff((prev) => prev.filter((s) => s.id !== id));
      if (clearingActive) {
        setActiveCashierIdState(null);
      }
      showToast('Staff member removed');
      persist(async () => {
        await apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        if (clearingActive) {
          await apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ activeCashierCode: null }),
          });
        }
      }, 'Failed to remove staff member');
    },
    [activeCashierId, persist, showToast]
  );

  const resetStaffPin = useCallback(
    (id: string) => {
      const nextPin = String(Math.floor(1000 + Math.random() * 9000));
      const target = staff.find((s) => s.id === id);
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, pin: nextPin } : s)));
      showToast(`New PIN generated for ${target?.name || id}`);
      persist(
        () =>
          apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ pin: nextPin }),
          }),
        'Failed to update staff PIN'
      );
      return nextPin;
    },
    [persist, showToast, staff]
  );

  const toggleStaffPermission = useCallback(
    (id: string, key: keyof StaffPermissions) => {
      const target = staff.find((s) => s.id === id);
      if (!target) return;
      const nextPermissions: StaffPermissions = {
        ...target.permissions,
        [key]: !target.permissions[key],
      };
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, permissions: nextPermissions } : s)));
      persist(
        () =>
          apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ permissions: nextPermissions }),
          }),
        'Failed to update staff permissions'
      );
    },
    [persist, staff]
  );

  const toggleStaffShiftStatus = useCallback(
    (id: string) => {
      const target = staff.find((s) => s.id === id);
      if (!target) return;
      const nextStatus: 'On Shift' | 'Off Duty' =
        target.status === 'On Shift' ? 'Off Duty' : 'On Shift';
      setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, status: nextStatus } : s)));
      showToast('Updated shift status');
      persist(
        () =>
          apiFetch(`/api/staff/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          }),
        'Failed to update shift status'
      );
    },
    [persist, showToast, staff]
  );

  const selectStore = useCallback(
    (id: string) => {
      setActiveStoreId(id);
      const found = stores.find((s) => s.id === id);
      if (found) {
        showToast(`Switched active branch to ${found.name}`);
      }
      persist(
        () =>
          apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ activeStoreCode: id }),
          }),
        'Failed to switch active branch'
      );
    },
    [persist, showToast, stores]
  );

  const updateStoreProfile = useCallback(
    (id: string, patch: Partial<Pick<StoreBranch, 'name' | 'gstin' | 'prefix'>>) => {
      setStores((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      persist(
        () =>
          apiFetch(`/api/stores/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
          }),
        'Failed to update branch profile'
      );
    },
    [persist]
  );

  const addStoreBranch = useCallback(
    (branch: { name: string; city: string; gstin: string; prefix: string }) => {
      const newId = nextSequentialCode(
        stores.map((s) => s.id),
        'STR-',
        1,
        2
      );
      const suffix = newId.replace('STR-', '');
      const created: StoreBranch = {
        id: newId,
        name: branch.name,
        city: branch.city || 'Bengaluru, KA',
        badgeText: 'Synced',
        badgeTone: 'success',
        terminalCount: 1,
        gstin: branch.gstin || '29AABCP4821K1Z5',
        prefix: branch.prefix || `PR-STR${suffix}-`,
        terminals: [{ name: 'Counter #01 · Main Desk', meta: '192.168.1.60 · Just added', status: 'Online' }],
      };
      setStores((prev) => [...prev, created]);
      setActiveStoreId(newId);
      showToast(`${branch.name} added and selected`);
      persist(
        () =>
          apiFetch('/api/stores', {
            method: 'POST',
            body: JSON.stringify(created),
          }),
        'Failed to add store branch'
      );
    },
    [persist, showToast, stores]
  );

  const toggleSetting = useCallback(
    (key: keyof Omit<StoreSettings, 'defaultGst'>) => {
      const nextValue = !settings[key];
      setSettings((prev) => {
        const next = { ...prev, [key]: nextValue };
        if (key === 'splitBilling' && !next.splitBilling && activeTender === 'Split') {
          setActiveTender('Card');
        }
        return next;
      });
      persist(
        () =>
          apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ [key]: nextValue }),
          }),
        'Failed to update setting'
      );
    },
    [activeTender, persist, settings]
  );

  const setDefaultGst = useCallback(
    (gst: number) => {
      setSettings((prev) => ({ ...prev, defaultGst: gst }));
      showToast(`Default GST slab set to ${gst}%`);
      persist(
        () =>
          apiFetch('/api/settings', {
            method: 'PATCH',
            body: JSON.stringify({ defaultGst: gst }),
          }),
        'Failed to save GST setting'
      );
    },
    [persist, showToast]
  );

  const clearTerminalCache = useCallback(() => {
    setProducts([]);
    setCustomers(INITIAL_CUSTOMERS);
    setActiveCustomer(INITIAL_CUSTOMERS[0]);
    setHeldOrders([]);
    setRecentTickets([]);
    setStaff([]);
    setActiveCashierIdState(null);
    setStores(INITIAL_STORES);
    setActiveStoreId('STR-01');
    setSettings(INITIAL_SETTINGS);
    setTicketNumber(1001);
    setCart([]);
    setLoyaltyApplied(false);
    setTipRate(0);
    showToast('Terminal data cleared');
    persist(
      () =>
        apiFetch('/api/reset', {
          method: 'POST',
        }),
      'Failed to reset terminal data'
    );
  }, [persist, showToast]);

  return (
    <PosContext.Provider
      value={{
        workspaceLoading,
        activeView,
        setActiveView,
        heldDrawerOpen,
        setHeldDrawerOpen,
        products,
        addProduct,
        adjustStock,
        toggleProductTrackStock,
        deleteProduct,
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
        resumeHeldOrder,
        discardHeldOrder,
        heldOrders,
        completeSale,
        recentTickets,
        staff,
        activeCashier,
        setActiveCashierId,
        addStaffMember,
        deleteStaffMember,
        resetStaffPin,
        toggleStaffPermission,
        toggleStaffShiftStatus,
        stores,
        activeStore,
        selectStore,
        updateStoreProfile,
        addStoreBranch,
        settings,
        toggleSetting,
        setDefaultGst,
        clearTerminalCache,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </PosContext.Provider>
  );
};

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used within PosProvider');
  return ctx;
}
