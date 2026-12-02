import type {
  Customer,
  HeldOrder,
  StaffMember,
  StoreBranch,
  StoreSettings,
  TransactionRecord,
} from '../types/pos';

export const INITIAL_CUSTOMERS: Customer[] = [
  { id: 'CUS-WALKIN', name: 'Walk-in Guest', tier: 'Guest', points: 0, creditAmount: 0 },
];

export const INITIAL_HELD_ORDERS: HeldOrder[] = [];

export const INITIAL_RECENT_TICKETS: TransactionRecord[] = [];

export const INITIAL_STAFF: StaffMember[] = [];

export const INITIAL_STORES: StoreBranch[] = [
  {
    id: 'STR-01',
    name: 'Indiranagar Flagship',
    city: 'Bengaluru, KA',
    badgeText: 'Active',
    badgeTone: 'success',
    terminalCount: 3,
    gstin: '29AABCP4821K1Z5',
    prefix: 'PR-BLR-',
    terminals: [
      { name: 'Counter #01 · Front Desk', meta: '192.168.1.42 · Synced 1m ago', status: 'Online' },
      { name: 'Counter #02 · Main Floor', meta: '192.168.1.45 · This device', status: 'Online' },
      { name: 'Express Kiosk #03', meta: '192.168.1.51 · Synced 4m ago', status: 'Online' },
    ],
  },
  {
    id: 'STR-02',
    name: 'Bandra West Studio',
    city: 'Mumbai, MH',
    badgeText: 'Synced',
    badgeTone: 'success',
    terminalCount: 2,
    gstin: '27AABCP4821K1Z9',
    prefix: 'PR-MUM-',
    terminals: [
      { name: 'Counter #01 · Main Studio', meta: '192.168.2.14 · Synced 2m ago', status: 'Online' },
      { name: 'Counter #02 · Retail Bar', meta: '192.168.2.18 · Synced 5m ago', status: 'Online' },
    ],
  },
  {
    id: 'STR-03',
    name: 'Khan Market Express',
    city: 'New Delhi, DL',
    badgeText: '1 Queued',
    badgeTone: 'warning',
    terminalCount: 2,
    gstin: '07AABCP4821K1Z2',
    prefix: 'PR-DEL-',
    terminals: [
      { name: 'Counter #01 · Express', meta: '192.168.3.10 · Synced 3m ago', status: 'Online' },
      { name: 'Handheld #02 · Floor', meta: '192.168.3.22 · Offline queue (1)', status: 'Offline' },
    ],
  },
];

export const INITIAL_SETTINGS: StoreSettings = {
  whatsappReceipts: true,
  splitBilling: true,
  offlineQueue: true,
  liveMarginPreview: true,
  trackStock: true,
  defaultGst: 0,
};
