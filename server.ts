import dotenv from 'dotenv';
dotenv.config({ override: true });
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  createCustomerRecord,
  createHeldOrderRecord,
  createStaffRecord,
  createStoreBranchRecord,
  getOrCreateUser,
  getWorkspaceBootstrap,
  recordCompletedSale,
  removeHeldOrderRecord,
  removeProduct,
  removeStaffRecord,
  resetWorkspaceData,
  updateProductFields,
  updateStaffRecord,
  updateStoreBranchRecord,
  updateStoreSettingsRecord,
  upsertProduct,
} from './src/db/supabaseRepository.ts';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Sync user and load complete store workspace
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@pulseregister.local`;
      await getOrCreateUser(uid, email, req.user!.name ?? null);
      const data = await getWorkspaceBootstrap(uid);
      res.json(data);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load workspace';
      res.status(500).json({ error: msg });
    }
  });

  // Products
  app.post('/api/products', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await upsertProduct(req.user!.uid, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save product';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/products/:sku', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sku = decodeURIComponent(String(req.params.sku));
      await updateProductFields(req.user!.uid, sku, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update product';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/products/:sku', requireAuth, async (req: AuthRequest, res) => {
    try {
      const sku = decodeURIComponent(String(req.params.sku));
      await removeProduct(req.user!.uid, sku);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to delete product';
      res.status(500).json({ error: msg });
    }
  });

  // Customers
  app.post('/api/customers', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await createCustomerRecord(req.user!.uid, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save customer';
      res.status(500).json({ error: msg });
    }
  });

  // Staff
  app.post('/api/staff', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await createStaffRecord(req.user!.uid, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to add staff member';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/staff/:code', requireAuth, async (req: AuthRequest, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await updateStaffRecord(req.user!.uid, code, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update staff member';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/staff/:code', requireAuth, async (req: AuthRequest, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await removeStaffRecord(req.user!.uid, code);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to remove staff member';
      res.status(500).json({ error: msg });
    }
  });

  // Held Orders
  app.post('/api/held-orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const { order, nextTicketNumber } = req.body;
      const saved = await createHeldOrderRecord(req.user!.uid, order, nextTicketNumber);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to hold ticket';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/held-orders/:ticketId', requireAuth, async (req: AuthRequest, res) => {
    try {
      const ticketId = parseInt(String(req.params.ticketId), 10);
      await removeHeldOrderRecord(req.user!.uid, ticketId);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to remove held order';
      res.status(500).json({ error: msg });
    }
  });

  // Completed Sales / Transactions
  app.post('/api/sales', requireAuth, async (req: AuthRequest, res) => {
    try {
      await recordCompletedSale(req.user!.uid, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to record sale';
      res.status(500).json({ error: msg });
    }
  });

  // Stores
  app.post('/api/stores', requireAuth, async (req: AuthRequest, res) => {
    try {
      const saved = await createStoreBranchRecord(req.user!.uid, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to create branch';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/stores/:code', requireAuth, async (req: AuthRequest, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await updateStoreBranchRecord(req.user!.uid, code, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update branch';
      res.status(500).json({ error: msg });
    }
  });

  // Settings
  app.patch('/api/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      await updateStoreSettingsRecord(req.user!.uid, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update settings';
      res.status(500).json({ error: msg });
    }
  });

  // Reset Workspace
  app.post('/api/reset', requireAuth, async (req: AuthRequest, res) => {
    try {
      await resetWorkspaceData(req.user!.uid);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to reset workspace';
      res.status(500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PulseRegister server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
