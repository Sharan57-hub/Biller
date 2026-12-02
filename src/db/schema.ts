import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  CartItem,
  Customer,
  StaffPermissions,
  TerminalDevice,
  TransactionLineItem,
} from '../types/pos.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const storeSettings = pgTable('store_settings', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .unique()
    .references(() => users.uid, { onDelete: 'cascade' }),
  whatsappReceipts: boolean('whatsapp_receipts').notNull().default(true),
  splitBilling: boolean('split_billing').notNull().default(true),
  offlineQueue: boolean('offline_queue').notNull().default(true),
  liveMarginPreview: boolean('live_margin_preview').notNull().default(true),
  trackStock: boolean('track_stock').notNull().default(true),
  defaultGst: integer('default_gst').notNull().default(0),
  nextTicketNumber: integer('next_ticket_number').notNull().default(1001),
  activeStoreCode: text('active_store_code').notNull().default('STR-01'),
  activeCashierCode: text('active_cashier_code'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const stores = pgTable('stores', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  badgeText: text('badge_text').notNull().default('Synced'),
  badgeTone: text('badge_tone').notNull().default('success'),
  terminalCount: integer('terminal_count').notNull().default(1),
  gstin: text('gstin').notNull(),
  prefix: text('prefix').notNull(),
  terminals: jsonb('terminals').$type<TerminalDevice[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  sku: text('sku').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  price: doublePrecision('price').notNull(),
  cost: doublePrecision('cost').notNull().default(0),
  stock: integer('stock').notNull().default(0),
  trackStock: boolean('track_stock').notNull().default(false),
  gst: integer('gst').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  name: text('name').notNull(),
  tier: text('tier').notNull().default('Regular'),
  points: integer('points').notNull().default(0),
  creditAmount: doublePrecision('credit_amount').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const staffMembers = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  branch: text('branch').notNull(),
  status: text('status').notNull().default('On Shift'),
  sales: integer('sales').notNull().default(0),
  tickets: integer('tickets').notNull().default(0),
  pin: text('pin').notNull(),
  permissions: jsonb('permissions').$type<StaffPermissions>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const heldOrders = pgTable('held_orders', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  ticketId: integer('ticket_id').notNull(),
  customer: jsonb('customer').$type<Customer>().notNull(),
  items: jsonb('items').$type<CartItem[]>().notNull(),
  loyaltyApplied: boolean('loyalty_applied').notNull().default(false),
  tipRate: doublePrecision('tip_rate').notNull().default(0),
  heldAt: text('held_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  ticket: text('ticket').notNull(),
  customer: text('customer').notNull(),
  tender: text('tender').notNull(),
  margin: doublePrecision('margin').notNull(),
  total: doublePrecision('total').notNull(),
  subtotal: doublePrecision('subtotal').notNull(),
  cost: doublePrecision('cost').notNull(),
  timestamp: text('timestamp').notNull(),
  createdAtMs: bigint('created_at_ms', { mode: 'number' }).notNull(),
  items: jsonb('items').$type<TransactionLineItem[]>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  settings: one(storeSettings, {
    fields: [users.uid],
    references: [storeSettings.userUid],
  }),
  stores: many(stores),
  products: many(products),
  customers: many(customers),
  staffMembers: many(staffMembers),
  heldOrders: many(heldOrders),
  transactions: many(transactions),
}));
