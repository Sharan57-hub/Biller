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

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_STORE_UID = 'store-owner-default';
const DEFAULT_STORE_EMAIL = 'terminal@pulseregister.local';

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json());

  // Initialize default workspace and load all store data from Supabase
  app.get('/api/bootstrap', async (_req, res) => {
    try {
      await getOrCreateUser(DEFAULT_STORE_UID, DEFAULT_STORE_EMAIL, 'Store Terminal');
      const data = await getWorkspaceBootstrap(DEFAULT_STORE_UID);
      res.json(data);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load workspace';
      res.status(500).json({ error: msg });
    }
  });

  // Products
  app.post('/api/products', async (req, res) => {
    try {
      const saved = await upsertProduct(DEFAULT_STORE_UID, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save product';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/products/:sku', async (req, res) => {
    try {
      const sku = decodeURIComponent(String(req.params.sku));
      await updateProductFields(DEFAULT_STORE_UID, sku, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update product';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/products/:sku', async (req, res) => {
    try {
      const sku = decodeURIComponent(String(req.params.sku));
      await removeProduct(DEFAULT_STORE_UID, sku);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to delete product';
      res.status(500).json({ error: msg });
    }
  });

  // Customers
  app.post('/api/customers', async (req, res) => {
    try {
      const saved = await createCustomerRecord(DEFAULT_STORE_UID, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save customer';
      res.status(500).json({ error: msg });
    }
  });

  // Staff
  app.post('/api/staff', async (req, res) => {
    try {
      const saved = await createStaffRecord(DEFAULT_STORE_UID, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to add staff member';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/staff/:code', async (req, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await updateStaffRecord(DEFAULT_STORE_UID, code, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update staff member';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/staff/:code', async (req, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await removeStaffRecord(DEFAULT_STORE_UID, code);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to remove staff member';
      res.status(500).json({ error: msg });
    }
  });

  // Held Orders
  app.post('/api/held-orders', async (req, res) => {
    try {
      const { order, nextTicketNumber } = req.body;
      const saved = await createHeldOrderRecord(DEFAULT_STORE_UID, order, nextTicketNumber);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to hold ticket';
      res.status(500).json({ error: msg });
    }
  });

  app.delete('/api/held-orders/:ticketId', async (req, res) => {
    try {
      const ticketId = parseInt(String(req.params.ticketId), 10);
      await removeHeldOrderRecord(DEFAULT_STORE_UID, ticketId);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to remove held order';
      res.status(500).json({ error: msg });
    }
  });

  // Completed Sales / Transactions
  app.post('/api/sales', async (req, res) => {
    try {
      await recordCompletedSale(DEFAULT_STORE_UID, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to record sale';
      res.status(500).json({ error: msg });
    }
  });

  // Stores
  app.post('/api/stores', async (req, res) => {
    try {
      const saved = await createStoreBranchRecord(DEFAULT_STORE_UID, req.body);
      res.json(saved);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to create branch';
      res.status(500).json({ error: msg });
    }
  });

  app.patch('/api/stores/:code', async (req, res) => {
    try {
      const code = decodeURIComponent(String(req.params.code));
      await updateStoreBranchRecord(DEFAULT_STORE_UID, code, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update branch';
      res.status(500).json({ error: msg });
    }
  });

  // Settings
  app.patch('/api/settings', async (req, res) => {
    try {
      await updateStoreSettingsRecord(DEFAULT_STORE_UID, req.body);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update settings';
      res.status(500).json({ error: msg });
    }
  });

  // Reset Workspace
  app.post('/api/reset', async (_req, res) => {
    try {
      await resetWorkspaceData(DEFAULT_STORE_UID);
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
