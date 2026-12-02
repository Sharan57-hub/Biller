import { INITIAL_CUSTOMERS, INITIAL_SETTINGS, INITIAL_STORES } from '../data/initialData.ts';
import type {
  CartItem,
  Customer,
  HeldOrder,
  Product,
  ProductCategory,
  StaffMember,
  StaffPermissions,
  StaffRole,
  StoreBranch,
  StoreSettings,
  TenderMethod,
  TerminalDevice,
  TransactionLineItem,
  TransactionRecord,
} from '../types/pos.ts';
import { getSupabaseClient } from './supabaseClient.ts';

function formatSupabaseError(error: { code?: string; message?: string } | null, fallback: string): Error {
  if (!error) return new Error(fallback);
  if (error.code === 'PGRST205' || error.code === '42P01') {
    return new Error(
      'Supabase tables not found. Run supabase/schema.sql in your Supabase SQL Editor first.'
    );
  }
  console.error('Supabase error:', error);
  return new Error(fallback);
}

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('users')
    .upsert(
      {
        uid,
        email,
        display_name: displayName ?? null,
      },
      { onConflict: 'uid' }
    );

  if (error) {
    throw formatSupabaseError(error, 'Unable to initialize user account in Supabase.');
  }
}

export async function ensureWorkspace(uid: string) {
  const supabase = getSupabaseClient();

  const { error: settingsErr } = await supabase
    .from('store_settings')
    .upsert(
      {
        user_uid: uid,
        whatsapp_receipts: INITIAL_SETTINGS.whatsappReceipts,
        split_billing: INITIAL_SETTINGS.splitBilling,
        offline_queue: INITIAL_SETTINGS.offlineQueue,
        live_margin_preview: INITIAL_SETTINGS.liveMarginPreview,
        track_stock: INITIAL_SETTINGS.trackStock,
        default_gst: INITIAL_SETTINGS.defaultGst,
        next_ticket_number: 1001,
        active_store_code: 'STR-01',
        active_cashier_code: null,
      },
      { onConflict: 'user_uid', ignoreDuplicates: true }
    );
  if (settingsErr) {
    throw formatSupabaseError(settingsErr, 'Unable to initialize store settings in Supabase.');
  }

  const { data: existingStores, error: storeCheckErr } = await supabase
    .from('stores')
    .select('id')
    .eq('user_uid', uid)
    .limit(1);
  if (storeCheckErr) {
    throw formatSupabaseError(storeCheckErr, 'Unable to check store branches in Supabase.');
  }
  if (!existingStores || existingStores.length === 0) {
    const { error: insertStoreErr } = await supabase.from('stores').insert(
      INITIAL_STORES.map((s) => ({
        user_uid: uid,
        code: s.id,
        name: s.name,
        city: s.city,
        badge_text: s.badgeText,
        badge_tone: s.badgeTone,
        terminal_count: s.terminalCount,
        gstin: s.gstin,
        prefix: s.prefix,
        terminals: s.terminals,
      }))
    );
    if (insertStoreErr) {
      throw formatSupabaseError(insertStoreErr, 'Unable to seed default branches in Supabase.');
    }
  }

  const { data: existingCustomers, error: custCheckErr } = await supabase
    .from('customers')
    .select('id')
    .eq('user_uid', uid)
    .limit(1);
  if (custCheckErr) {
    throw formatSupabaseError(custCheckErr, 'Unable to check customers in Supabase.');
  }
  if (!existingCustomers || existingCustomers.length === 0) {
    const walkin = INITIAL_CUSTOMERS[0];
    const { error: insertCustErr } = await supabase.from('customers').insert({
      user_uid: uid,
      code: walkin.id,
      name: walkin.name,
      tier: walkin.tier,
      points: walkin.points,
      credit_amount: walkin.creditAmount,
    });
    if (insertCustErr) {
      throw formatSupabaseError(insertCustErr, 'Unable to initialize Walk-in Guest in Supabase.');
    }
  }
}

export async function getWorkspaceBootstrap(uid: string) {
  await ensureWorkspace(uid);
  const supabase = getSupabaseClient();

  const [
    settingsRes,
    storesRes,
    productsRes,
    customersRes,
    staffRes,
    heldRes,
    txnsRes,
  ] = await Promise.all([
    supabase.from('store_settings').select('*').eq('user_uid', uid).maybeSingle(),
    supabase.from('stores').select('*').eq('user_uid', uid).order('id', { ascending: true }),
    supabase.from('products').select('*').eq('user_uid', uid).order('id', { ascending: false }),
    supabase.from('customers').select('*').eq('user_uid', uid).order('id', { ascending: true }),
    supabase.from('staff_members').select('*').eq('user_uid', uid).order('id', { ascending: true }),
    supabase.from('held_orders').select('*').eq('user_uid', uid).order('id', { ascending: false }),
    supabase.from('transactions').select('*').eq('user_uid', uid).order('id', { ascending: false }),
  ]);

  if (settingsRes.error) throw formatSupabaseError(settingsRes.error, 'Failed to load store settings.');
  if (storesRes.error) throw formatSupabaseError(storesRes.error, 'Failed to load store branches.');
  if (productsRes.error) throw formatSupabaseError(productsRes.error, 'Failed to load products.');
  if (customersRes.error) throw formatSupabaseError(customersRes.error, 'Failed to load customers.');
  if (staffRes.error) throw formatSupabaseError(staffRes.error, 'Failed to load staff.');
  if (heldRes.error) throw formatSupabaseError(heldRes.error, 'Failed to load held orders.');
  if (txnsRes.error) throw formatSupabaseError(txnsRes.error, 'Failed to load transactions.');

  const sRow = settingsRes.data;
  const mappedSettings: StoreSettings = sRow
    ? {
        whatsappReceipts: Boolean(sRow.whatsapp_receipts),
        splitBilling: Boolean(sRow.split_billing),
        offlineQueue: Boolean(sRow.offline_queue),
        liveMarginPreview: Boolean(sRow.live_margin_preview),
        trackStock: Boolean(sRow.track_stock),
        defaultGst: Number(sRow.default_gst),
      }
    : INITIAL_SETTINGS;

  const mappedStores: StoreBranch[] = (storesRes.data ?? []).map((row) => ({
    id: String(row.code),
    name: String(row.name),
    city: String(row.city),
    badgeText: String(row.badge_text),
    badgeTone: row.badge_tone === 'warning' ? 'warning' : 'success',
    terminalCount: Number(row.terminal_count),
    gstin: String(row.gstin),
    prefix: String(row.prefix),
    terminals: (row.terminals ?? []) as TerminalDevice[],
  }));

  const mappedProducts: Product[] = (productsRes.data ?? []).map((row) => ({
    sku: String(row.sku),
    name: String(row.name),
    category: row.category as ProductCategory,
    price: Number(row.price),
    cost: Number(row.cost),
    stock: Number(row.stock),
    trackStock: Boolean(row.track_stock),
    gst: Number(row.gst),
  }));

  const mappedCustomers: Customer[] = (customersRes.data ?? []).map((row) => ({
    id: String(row.code),
    name: String(row.name),
    tier: String(row.tier),
    points: Number(row.points),
    creditAmount: Number(row.credit_amount),
  }));

  const mappedStaff: StaffMember[] = (staffRes.data ?? []).map((row) => ({
    id: String(row.code),
    name: String(row.name),
    role: row.role as StaffRole,
    branch: String(row.branch),
    status: row.status === 'Off Duty' ? 'Off Duty' : 'On Shift',
    sales: Number(row.sales),
    tickets: Number(row.tickets),
    pin: String(row.pin),
    permissions: row.permissions as StaffPermissions,
  }));

  const mappedHeld: HeldOrder[] = (heldRes.data ?? []).map((row) => ({
    id: Number(row.ticket_id),
    customer: row.customer as Customer,
    items: (row.items ?? []) as CartItem[],
    loyaltyApplied: Boolean(row.loyalty_applied),
    tipRate: Number(row.tip_rate),
    heldAt: String(row.held_at),
  }));

  const mappedTransactions: TransactionRecord[] = (txnsRes.data ?? []).map((row) => ({
    ticket: String(row.ticket),
    customer: String(row.customer),
    tender: row.tender as TenderMethod,
    margin: Number(row.margin),
    total: Number(row.total),
    subtotal: Number(row.subtotal),
    cost: Number(row.cost),
    timestamp: String(row.timestamp),
    createdAt: Number(row.created_at_ms),
    items: (row.items ?? []) as TransactionLineItem[],
  }));

  return {
    settings: mappedSettings,
    stores: mappedStores,
    products: mappedProducts,
    customers: mappedCustomers,
    staff: mappedStaff,
    heldOrders: mappedHeld,
    recentTickets: mappedTransactions,
    ticketNumber: Number(sRow?.next_ticket_number ?? 1001),
    activeStoreId: String(sRow?.active_store_code ?? mappedStores[0]?.id ?? 'STR-01'),
    activeCashierId: sRow?.active_cashier_code ? String(sRow.active_cashier_code) : null,
  };
}

export async function upsertProduct(uid: string, prod: Product) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('products').upsert(
    {
      user_uid: uid,
      sku: prod.sku,
      name: prod.name,
      category: prod.category,
      price: prod.price,
      cost: prod.cost,
      stock: prod.stock,
      track_stock: prod.trackStock,
      gst: prod.gst,
    },
    { onConflict: 'user_uid,sku' }
  );
  if (error) throw formatSupabaseError(error, 'Failed to save product.');
  return prod;
}

export async function updateProductFields(
  uid: string,
  sku: string,
  patch: Partial<Pick<Product, 'stock' | 'trackStock'>>
) {
  const supabase = getSupabaseClient();
  const payload: Record<string, unknown> = {};
  if (typeof patch.stock === 'number') payload.stock = patch.stock;
  if (typeof patch.trackStock === 'boolean') payload.track_stock = patch.trackStock;

  const { error } = await supabase
    .from('products')
    .update(payload)
    .eq('user_uid', uid)
    .eq('sku', sku);
  if (error) throw formatSupabaseError(error, 'Failed to update product.');
}

export async function removeProduct(uid: string, sku: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('user_uid', uid)
    .eq('sku', sku);
  if (error) throw formatSupabaseError(error, 'Failed to remove product.');
}

export async function createCustomerRecord(uid: string, customer: Customer) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('customers').insert({
    user_uid: uid,
    code: customer.id,
    name: customer.name,
    tier: customer.tier,
    points: customer.points,
    credit_amount: customer.creditAmount,
  });
  if (error) throw formatSupabaseError(error, 'Failed to save customer.');
  return customer;
}

export async function createStaffRecord(uid: string, member: StaffMember) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('staff_members').insert({
    user_uid: uid,
    code: member.id,
    name: member.name,
    role: member.role,
    branch: member.branch,
    status: member.status,
    sales: member.sales,
    tickets: member.tickets,
    pin: member.pin,
    permissions: member.permissions,
  });
  if (error) throw formatSupabaseError(error, 'Failed to save staff member.');
  return member;
}

export async function updateStaffRecord(
  uid: string,
  code: string,
  patch: Partial<{
    pin: string;
    status: 'On Shift' | 'Off Duty';
    permissions: StaffPermissions;
  }>
) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('staff_members')
    .update(patch)
    .eq('user_uid', uid)
    .eq('code', code);
  if (error) throw formatSupabaseError(error, 'Failed to update staff member.');
}

export async function removeStaffRecord(uid: string, code: string) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('staff_members')
    .delete()
    .eq('user_uid', uid)
    .eq('code', code);
  if (error) throw formatSupabaseError(error, 'Failed to remove staff member.');
}

export async function createHeldOrderRecord(
  uid: string,
  order: HeldOrder,
  nextTicketNumber: number
) {
  const supabase = getSupabaseClient();
  const { error: holdErr } = await supabase.from('held_orders').upsert(
    {
      user_uid: uid,
      ticket_id: order.id,
      customer: order.customer,
      items: order.items,
      loyalty_applied: order.loyaltyApplied,
      tip_rate: order.tipRate,
      held_at: order.heldAt,
    },
    { onConflict: 'user_uid,ticket_id' }
  );
  if (holdErr) throw formatSupabaseError(holdErr, 'Failed to save held ticket.');

  const { error: seqErr } = await supabase
    .from('store_settings')
    .update({ next_ticket_number: nextTicketNumber, updated_at: new Date().toISOString() })
    .eq('user_uid', uid);
  if (seqErr) throw formatSupabaseError(seqErr, 'Failed to update ticket sequence.');

  return order;
}

export async function removeHeldOrderRecord(uid: string, ticketId: number) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('held_orders')
    .delete()
    .eq('user_uid', uid)
    .eq('ticket_id', ticketId);
  if (error) throw formatSupabaseError(error, 'Failed to remove held ticket.');
}

export interface SalePayload {
  record: TransactionRecord;
  nextTicketNumber: number;
  cartItems: CartItem[];
  deductStock: boolean;
  cashierCode: string | null;
  customerCode: string;
  earnedPoints: number;
}

export async function recordCompletedSale(uid: string, payload: SalePayload) {
  const supabase = getSupabaseClient();

  const { error: txnErr } = await supabase.from('transactions').insert({
    user_uid: uid,
    ticket: payload.record.ticket,
    customer: payload.record.customer,
    tender: payload.record.tender,
    margin: payload.record.margin,
    total: payload.record.total,
    subtotal: payload.record.subtotal,
    cost: payload.record.cost,
    timestamp: payload.record.timestamp,
    created_at_ms: payload.record.createdAt,
    items: payload.record.items,
  });
  if (txnErr) throw formatSupabaseError(txnErr, 'Failed to record sale.');

  const { error: seqErr } = await supabase
    .from('store_settings')
    .update({ next_ticket_number: payload.nextTicketNumber, updated_at: new Date().toISOString() })
    .eq('user_uid', uid);
  if (seqErr) throw formatSupabaseError(seqErr, 'Failed to update ticket number.');

  if (payload.deductStock) {
    const { data: userProducts } = await supabase
      .from('products')
      .select('id, sku, stock, track_stock')
      .eq('user_uid', uid);

    for (const item of payload.cartItems) {
      const match = (userProducts ?? []).find((p) => p.sku === item.id && p.track_stock);
      if (match) {
        await supabase
          .from('products')
          .update({ stock: Math.max(0, Number(match.stock) - item.qty) })
          .eq('id', match.id);
      }
    }
  }

  if (payload.cashierCode) {
    const { data: cashier } = await supabase
      .from('staff_members')
      .select('id, sales, tickets')
      .eq('user_uid', uid)
      .eq('code', payload.cashierCode)
      .maybeSingle();

    if (cashier) {
      await supabase
        .from('staff_members')
        .update({
          sales: Number(cashier.sales) + Math.round(payload.record.total),
          tickets: Number(cashier.tickets) + 1,
        })
        .eq('id', cashier.id);
    }
  }

  if (payload.customerCode !== 'CUS-WALKIN' && payload.earnedPoints > 0) {
    const { data: cust } = await supabase
      .from('customers')
      .select('id, points')
      .eq('user_uid', uid)
      .eq('code', payload.customerCode)
      .maybeSingle();

    if (cust) {
      await supabase
        .from('customers')
        .update({ points: Number(cust.points) + payload.earnedPoints })
        .eq('id', cust.id);
    }
  }
}

export async function createStoreBranchRecord(uid: string, branch: StoreBranch) {
  const supabase = getSupabaseClient();
  const { error: insertErr } = await supabase.from('stores').insert({
    user_uid: uid,
    code: branch.id,
    name: branch.name,
    city: branch.city,
    badge_text: branch.badgeText,
    badge_tone: branch.badgeTone,
    terminal_count: branch.terminalCount,
    gstin: branch.gstin,
    prefix: branch.prefix,
    terminals: branch.terminals,
  });
  if (insertErr) throw formatSupabaseError(insertErr, 'Failed to add store branch.');

  const { error: activeErr } = await supabase
    .from('store_settings')
    .update({ active_store_code: branch.id, updated_at: new Date().toISOString() })
    .eq('user_uid', uid);
  if (activeErr) throw formatSupabaseError(activeErr, 'Failed to select new branch.');

  return branch;
}

export async function updateStoreBranchRecord(
  uid: string,
  code: string,
  patch: Partial<Pick<StoreBranch, 'name' | 'gstin' | 'prefix'>>
) {
  const supabase = getSupabaseClient();
  const { error } = await supabase
    .from('stores')
    .update(patch)
    .eq('user_uid', uid)
    .eq('code', code);
  if (error) throw formatSupabaseError(error, 'Failed to update branch profile.');
}

export async function updateStoreSettingsRecord(
  uid: string,
  patch: Partial<
    StoreSettings & {
      activeStoreCode: string;
      activeCashierCode: string | null;
      nextTicketNumber: number;
    }
  >
) {
  const supabase = getSupabaseClient();
  const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof patch.whatsappReceipts === 'boolean') payload.whatsapp_receipts = patch.whatsappReceipts;
  if (typeof patch.splitBilling === 'boolean') payload.split_billing = patch.splitBilling;
  if (typeof patch.offlineQueue === 'boolean') payload.offline_queue = patch.offlineQueue;
  if (typeof patch.liveMarginPreview === 'boolean') payload.live_margin_preview = patch.liveMarginPreview;
  if (typeof patch.trackStock === 'boolean') payload.track_stock = patch.trackStock;
  if (typeof patch.defaultGst === 'number') payload.default_gst = patch.defaultGst;
  if (typeof patch.activeStoreCode === 'string') payload.active_store_code = patch.activeStoreCode;
  if (patch.activeCashierCode !== undefined) payload.active_cashier_code = patch.activeCashierCode;
  if (typeof patch.nextTicketNumber === 'number') payload.next_ticket_number = patch.nextTicketNumber;

  const { error } = await supabase.from('store_settings').update(payload).eq('user_uid', uid);
  if (error) throw formatSupabaseError(error, 'Failed to save settings.');
}

export async function resetWorkspaceData(uid: string) {
  const supabase = getSupabaseClient();
  await Promise.all([
    supabase.from('products').delete().eq('user_uid', uid),
    supabase.from('held_orders').delete().eq('user_uid', uid),
    supabase.from('transactions').delete().eq('user_uid', uid),
    supabase.from('staff_members').delete().eq('user_uid', uid),
    supabase.from('customers').delete().eq('user_uid', uid).neq('code', 'CUS-WALKIN'),
  ]);

  await supabase.from('stores').delete().eq('user_uid', uid);
  await supabase.from('stores').insert(
    INITIAL_STORES.map((s) => ({
      user_uid: uid,
      code: s.id,
      name: s.name,
      city: s.city,
      badge_text: s.badgeText,
      badge_tone: s.badgeTone,
      terminal_count: s.terminalCount,
      gstin: s.gstin,
      prefix: s.prefix,
      terminals: s.terminals,
    }))
  );

  const { error } = await supabase
    .from('store_settings')
    .update({
      whatsapp_receipts: INITIAL_SETTINGS.whatsappReceipts,
      split_billing: INITIAL_SETTINGS.splitBilling,
      offline_queue: INITIAL_SETTINGS.offlineQueue,
      live_margin_preview: INITIAL_SETTINGS.liveMarginPreview,
      track_stock: INITIAL_SETTINGS.trackStock,
      default_gst: INITIAL_SETTINGS.defaultGst,
      next_ticket_number: 1001,
      active_store_code: 'STR-01',
      active_cashier_code: null,
      updated_at: new Date().toISOString(),
    })
    .eq('user_uid', uid);

  if (error) throw formatSupabaseError(error, 'Failed to reset terminal data.');
}
