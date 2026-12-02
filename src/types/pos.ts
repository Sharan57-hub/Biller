export type NavView = 'register' | 'inventory' | 'staff' | 'analytics' | 'settings';

export type ProductCategory = 'Retail' | 'Cafe' | 'Services';

export interface Product {
  sku: string;
  name: string;
  category: ProductCategory;
  price: number;
  cost: number;
  stock: number;
  trackStock: boolean;
  gst: number;
}

export interface CartItem {
  id: string;
  name: string;
  category: string;
  price: number;
  cost: number;
  gst: number;
  qty: number;
  isCustom?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  tier: string;
  points: number;
  creditAmount: number;
}

export type TenderMethod = 'Card' | 'UPI QR' | 'Cash' | 'Split';

export interface HeldOrder {
  id: number;
  customer: Customer;
  items: CartItem[];
  loyaltyApplied: boolean;
  tipRate: number;
  heldAt: string;
}

export interface TransactionLineItem {
  id: string;
  name: string;
  category: string;
  qty: number;
  revenue: number;
}

export interface TransactionRecord {
  ticket: string;
  customer: string;
  tender: TenderMethod;
  margin: number;
  total: number;
  subtotal: number;
  cost: number;
  timestamp: string;
  createdAt: number;
  items: TransactionLineItem[];
}

export type StaffRole = 'Manager' | 'Cashier' | 'Specialist';

export interface StaffPermissions {
  refunds: boolean;
  discounts: boolean;
  viewMargin: boolean;
  closeShift: boolean;
}

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  branch: string;
  status: 'On Shift' | 'Off Duty';
  sales: number;
  tickets: number;
  pin: string;
  permissions: StaffPermissions;
}

export interface TerminalDevice {
  name: string;
  meta: string;
  status: 'Online' | 'Offline';
}

export interface StoreBranch {
  id: string;
  name: string;
  city: string;
  badgeText: string;
  badgeTone: 'success' | 'warning';
  terminalCount: number;
  gstin: string;
  prefix: string;
  terminals: TerminalDevice[];
}

export interface StoreSettings {
  whatsappReceipts: boolean;
  splitBilling: boolean;
  offlineQueue: boolean;
  liveMarginPreview: boolean;
  trackStock: boolean;
  defaultGst: number;
}
