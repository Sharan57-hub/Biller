import { and, desc, eq, ne } from 'drizzle-orm';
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
  TransactionLineItem,
  TransactionRecord,
} from '../types/pos.ts';
import { db } from './index.ts';
import {
  customers,
  heldOrders,
  products,
  staffMembers,
  storeSettings,
  stores,
  transactions,
  users,
} from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? null,
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('Unable to initialize user account.', { cause: error });
  }
}

export async function ensureWorkspace(uid: string) {
  try {
    await db
      .insert(storeSettings)
      .values({
        userUid: uid,
        whatsappReceipts: INITIAL_SETTINGS.whatsappReceipts,
        splitBilling: INITIAL_SETTINGS.splitBilling,
        offlineQueue: INITIAL_SETTINGS.offlineQueue,
        liveMarginPreview: INITIAL_SETTINGS.liveMarginPreview,
        trackStock: INITIAL_SETTINGS.trackStock,
        defaultGst: INITIAL_SETTINGS.defaultGst,
        nextTicketNumber: 1001,
        activeStoreCode: 'STR-01',
        activeCashierCode: null,
      })
      .onConflictDoNothing({ target: storeSettings.userUid });

    const existingStores = await db.select().from(stores).where(eq(stores.userUid, uid));
    if (existingStores.length === 0) {
      await db.insert(stores).values(
        INITIAL_STORES.map((s) => ({
          userUid: uid,
          code: s.id,
          name: s.name,
          city: s.city,
          badgeText: s.badgeText,
          badgeTone: s.badgeTone,
          terminalCount: s.terminalCount,
          gstin: s.gstin,
          prefix: s.prefix,
          terminals: s.terminals,
        }))
      );
    }

    const existingCustomers = await db.select().from(customers).where(eq(customers.userUid, uid));
    if (existingCustomers.length === 0) {
      const walkin = INITIAL_CUSTOMERS[0];
      await db.insert(customers).values({
        userUid: uid,
        code: walkin.id,
        name: walkin.name,
        tier: walkin.tier,
        points: walkin.points,
        creditAmount: walkin.creditAmount,
      });
    }
  } catch (error) {
    console.error('Failed to ensure workspace:', error);
    throw new Error('Unable to initialize store workspace.', { cause: error });
  }
}

export async function getWorkspaceBootstrap(uid: string) {
  try {
    await ensureWorkspace(uid);

    const [
      settingsRows,
      storeRows,
      productRows,
      customerRows,
      staffRows,
      heldRows,
      txnRows,
    ] = await Promise.all([
      db.select().from(storeSettings).where(eq(storeSettings.userUid, uid)),
      db.select().from(stores).where(eq(stores.userUid, uid)).orderBy(stores.id),
      db.select().from(products).where(eq(products.userUid, uid)).orderBy(desc(products.id)),
      db.select().from(customers).where(eq(customers.userUid, uid)).orderBy(customers.id),
      db.select().from(staffMembers).where(eq(staffMembers.userUid, uid)).orderBy(staffMembers.id),
      db.select().from(heldOrders).where(eq(heldOrders.userUid, uid)).orderBy(desc(heldOrders.id)),
      db.select().from(transactions).where(eq(transactions.userUid, uid)).orderBy(desc(transactions.id)),
    ]);

    const sRow = settingsRows[0];

    const mappedSettings: StoreSettings = sRow
      ? {
          whatsappReceipts: sRow.whatsappReceipts,
          splitBilling: sRow.splitBilling,
          offlineQueue: sRow.offlineQueue,
          liveMarginPreview: sRow.liveMarginPreview,
          trackStock: sRow.trackStock,
          defaultGst: sRow.defaultGst,
        }
      : INITIAL_SETTINGS;

    const mappedStores: StoreBranch[] = storeRows.map((row) => ({
      id: row.code,
      name: row.name,
      city: row.city,
      badgeText: row.badgeText,
      badgeTone: row.badgeTone === 'warning' ? 'warning' : 'success',
      terminalCount: row.terminalCount,
      gstin: row.gstin,
      prefix: row.prefix,
      terminals: row.terminals,
    }));

    const mappedProducts: Product[] = productRows.map((row) => ({
      sku: row.sku,
      name: row.name,
      category: row.category as ProductCategory,
      price: row.price,
      cost: row.cost,
      stock: row.stock,
      trackStock: row.trackStock,
      gst: row.gst,
    }));

    const mappedCustomers: Customer[] = customerRows.map((row) => ({
      id: row.code,
      name: row.name,
      tier: row.tier,
      points: row.points,
      creditAmount: row.creditAmount,
    }));

    const mappedStaff: StaffMember[] = staffRows.map((row) => ({
      id: row.code,
      name: row.name,
      role: row.role as StaffRole,
      branch: row.branch,
      status: row.status === 'Off Duty' ? 'Off Duty' : 'On Shift',
      sales: row.sales,
      tickets: row.tickets,
      pin: row.pin,
      permissions: row.permissions,
    }));

    const mappedHeld: HeldOrder[] = heldRows.map((row) => ({
      id: row.ticketId,
      customer: row.customer,
      items: row.items,
      loyaltyApplied: row.loyaltyApplied,
      tipRate: row.tipRate,
      heldAt: row.heldAt,
    }));

    const mappedTransactions: TransactionRecord[] = txnRows.map((row) => ({
      ticket: row.ticket,
      customer: row.customer,
      tender: row.tender as TenderMethod,
      margin: row.margin,
      total: row.total,
      subtotal: row.subtotal,
      cost: row.cost,
      timestamp: row.timestamp,
      createdAt: row.createdAtMs,
      items: row.items,
    }));

    return {
      settings: mappedSettings,
      stores: mappedStores,
      products: mappedProducts,
      customers: mappedCustomers,
      staff: mappedStaff,
      heldOrders: mappedHeld,
      recentTickets: mappedTransactions,
      ticketNumber: sRow?.nextTicketNumber ?? 1001,
      activeStoreId: sRow?.activeStoreCode ?? mappedStores[0]?.id ?? 'STR-01',
      activeCashierId: sRow?.activeCashierCode ?? null,
    };
  } catch (error) {
    console.error('Failed to load workspace bootstrap:', error);
    throw new Error('Failed to load store data. Please try again.', { cause: error });
  }
}

export async function upsertProduct(uid: string, prod: Product) {
  try {
    const existing = await db
      .select()
      .from(products)
      .where(and(eq(products.userUid, uid), eq(products.sku, prod.sku)));

    if (existing.length > 0) {
      await db
        .update(products)
        .set({
          name: prod.name,
          category: prod.category,
          price: prod.price,
          cost: prod.cost,
          stock: prod.stock,
          trackStock: prod.trackStock,
          gst: prod.gst,
        })
        .where(and(eq(products.userUid, uid), eq(products.sku, prod.sku)));
    } else {
      await db.insert(products).values({
        userUid: uid,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        price: prod.price,
        cost: prod.cost,
        stock: prod.stock,
        trackStock: prod.trackStock,
        gst: prod.gst,
      });
    }
    return prod;
  } catch (error) {
    console.error('Failed to save product:', error);
    throw new Error('Failed to save product.', { cause: error });
  }
}

export async function updateProductFields(
  uid: string,
  sku: string,
  patch: Partial<Pick<Product, 'stock' | 'trackStock'>>
) {
  try {
    await db
      .update(products)
      .set(patch)
      .where(and(eq(products.userUid, uid), eq(products.sku, sku)));
  } catch (error) {
    console.error('Failed to update product:', error);
    throw new Error('Failed to update product.', { cause: error });
  }
}

export async function removeProduct(uid: string, sku: string) {
  try {
    await db
      .delete(products)
      .where(and(eq(products.userUid, uid), eq(products.sku, sku)));
  } catch (error) {
    console.error('Failed to delete product:', error);
    throw new Error('Failed to remove product.', { cause: error });
  }
}

export async function createCustomerRecord(uid: string, customer: Customer) {
  try {
    await db.insert(customers).values({
      userUid: uid,
      code: customer.id,
      name: customer.name,
      tier: customer.tier,
      points: customer.points,
      creditAmount: customer.creditAmount,
    });
    return customer;
  } catch (error) {
    console.error('Failed to create customer:', error);
    throw new Error('Failed to save customer.', { cause: error });
  }
}

export async function createStaffRecord(uid: string, member: StaffMember) {
  try {
    await db.insert(staffMembers).values({
      userUid: uid,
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
    return member;
  } catch (error) {
    console.error('Failed to add staff member:', error);
    throw new Error('Failed to save staff member.', { cause: error });
  }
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
  try {
    await db
      .update(staffMembers)
      .set(patch)
      .where(and(eq(staffMembers.userUid, uid), eq(staffMembers.code, code)));
  } catch (error) {
    console.error('Failed to update staff member:', error);
    throw new Error('Failed to update staff member.', { cause: error });
  }
}

export async function removeStaffRecord(uid: string, code: string) {
  try {
    await db
      .delete(staffMembers)
      .where(and(eq(staffMembers.userUid, uid), eq(staffMembers.code, code)));
  } catch (error) {
    console.error('Failed to delete staff member:', error);
    throw new Error('Failed to remove staff member.', { cause: error });
  }
}

export async function createHeldOrderRecord(
  uid: string,
  order: HeldOrder,
  nextTicketNumber: number
) {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(heldOrders).values({
        userUid: uid,
        ticketId: order.id,
        customer: order.customer,
        items: order.items,
        loyaltyApplied: order.loyaltyApplied,
        tipRate: order.tipRate,
        heldAt: order.heldAt,
      });
      await tx
        .update(storeSettings)
        .set({ nextTicketNumber, updatedAt: new Date() })
        .where(eq(storeSettings.userUid, uid));
    });
    return order;
  } catch (error) {
    console.error('Failed to hold order:', error);
    throw new Error('Failed to hold ticket.', { cause: error });
  }
}

export async function removeHeldOrderRecord(uid: string, ticketId: number) {
  try {
    await db
      .delete(heldOrders)
      .where(and(eq(heldOrders.userUid, uid), eq(heldOrders.ticketId, ticketId)));
  } catch (error) {
    console.error('Failed to remove held order:', error);
    throw new Error('Failed to update held order.', { cause: error });
  }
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
  try {
    await db.transaction(async (tx) => {
      await tx.insert(transactions).values({
        userUid: uid,
        ticket: payload.record.ticket,
        customer: payload.record.customer,
        tender: payload.record.tender,
        margin: payload.record.margin,
        total: payload.record.total,
        subtotal: payload.record.subtotal,
        cost: payload.record.cost,
        timestamp: payload.record.timestamp,
        createdAtMs: payload.record.createdAt,
        items: payload.record.items as TransactionLineItem[],
      });

      await tx
        .update(storeSettings)
        .set({ nextTicketNumber: payload.nextTicketNumber, updatedAt: new Date() })
        .where(eq(storeSettings.userUid, uid));

      if (payload.deductStock) {
        const userProducts = await tx.select().from(products).where(eq(products.userUid, uid));
        for (const item of payload.cartItems) {
          const match = userProducts.find((p) => p.sku === item.id && p.trackStock);
          if (match) {
            await tx
              .update(products)
              .set({ stock: Math.max(0, match.stock - item.qty) })
              .where(eq(products.id, match.id));
          }
        }
      }

      if (payload.cashierCode) {
        const staffRows = await tx
          .select()
          .from(staffMembers)
          .where(and(eq(staffMembers.userUid, uid), eq(staffMembers.code, payload.cashierCode)));
        const cashier = staffRows[0];
        if (cashier) {
          await tx
            .update(staffMembers)
            .set({
              sales: cashier.sales + Math.round(payload.record.total),
              tickets: cashier.tickets + 1,
            })
            .where(eq(staffMembers.id, cashier.id));
        }
      }

      if (payload.customerCode !== 'CUS-WALKIN' && payload.earnedPoints > 0) {
        const custRows = await tx
          .select()
          .from(customers)
          .where(and(eq(customers.userUid, uid), eq(customers.code, payload.customerCode)));
        const cust = custRows[0];
        if (cust) {
          await tx
            .update(customers)
            .set({ points: cust.points + payload.earnedPoints })
            .where(eq(customers.id, cust.id));
        }
      }
    });
  } catch (error) {
    console.error('Failed to record completed sale:', error);
    throw new Error('Failed to record sale.', { cause: error });
  }
}

export async function createStoreBranchRecord(uid: string, branch: StoreBranch) {
  try {
    await db.transaction(async (tx) => {
      await tx.insert(stores).values({
        userUid: uid,
        code: branch.id,
        name: branch.name,
        city: branch.city,
        badgeText: branch.badgeText,
        badgeTone: branch.badgeTone,
        terminalCount: branch.terminalCount,
        gstin: branch.gstin,
        prefix: branch.prefix,
        terminals: branch.terminals,
      });
      await tx
        .update(storeSettings)
        .set({ activeStoreCode: branch.id, updatedAt: new Date() })
        .where(eq(storeSettings.userUid, uid));
    });
    return branch;
  } catch (error) {
    console.error('Failed to create store branch:', error);
    throw new Error('Failed to add store branch.', { cause: error });
  }
}

export async function updateStoreBranchRecord(
  uid: string,
  code: string,
  patch: Partial<Pick<StoreBranch, 'name' | 'gstin' | 'prefix'>>
) {
  try {
    await db
      .update(stores)
      .set(patch)
      .where(and(eq(stores.userUid, uid), eq(stores.code, code)));
  } catch (error) {
    console.error('Failed to update store branch:', error);
    throw new Error('Failed to update branch profile.', { cause: error });
  }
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
  try {
    await db
      .update(storeSettings)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(storeSettings.userUid, uid));
  } catch (error) {
    console.error('Failed to update settings:', error);
    throw new Error('Failed to save settings.', { cause: error });
  }
}

export async function resetWorkspaceData(uid: string) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(products).where(eq(products.userUid, uid));
      await tx.delete(heldOrders).where(eq(heldOrders.userUid, uid));
      await tx.delete(transactions).where(eq(transactions.userUid, uid));
      await tx.delete(staffMembers).where(eq(staffMembers.userUid, uid));
      await tx
        .delete(customers)
        .where(and(eq(customers.userUid, uid), ne(customers.code, 'CUS-WALKIN')));
      await tx.delete(stores).where(eq(stores.userUid, uid));
      await tx.insert(stores).values(
        INITIAL_STORES.map((s) => ({
          userUid: uid,
          code: s.id,
          name: s.name,
          city: s.city,
          badgeText: s.badgeText,
          badgeTone: s.badgeTone,
          terminalCount: s.terminalCount,
          gstin: s.gstin,
          prefix: s.prefix,
          terminals: s.terminals,
        }))
      );
      await tx
        .update(storeSettings)
        .set({
          whatsappReceipts: INITIAL_SETTINGS.whatsappReceipts,
          splitBilling: INITIAL_SETTINGS.splitBilling,
          offlineQueue: INITIAL_SETTINGS.offlineQueue,
          liveMarginPreview: INITIAL_SETTINGS.liveMarginPreview,
          trackStock: INITIAL_SETTINGS.trackStock,
          defaultGst: INITIAL_SETTINGS.defaultGst,
          nextTicketNumber: 1001,
          activeStoreCode: 'STR-01',
          activeCashierCode: null,
          updatedAt: new Date(),
        })
        .where(eq(storeSettings.userUid, uid));
    });
  } catch (error) {
    console.error('Failed to reset workspace:', error);
    throw new Error('Failed to reset terminal data.', { cause: error });
  }
}
