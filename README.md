# PulseRegister

PulseRegister is a full-stack, multi-store Point-of-Sale (POS) web application built for retail counters, cafes, and service businesses. It brings counter billing, product catalog management, optional stock tracking, real-time shift sales analytics, staff permissions, and multi-branch configuration together into a fast, responsive terminal interface backed by Supabase PostgreSQL.

---

## Technologies Used

### Frontend
- **React 19** & **TypeScript** — Modular component architecture with Context-based state management
- **Vite** — Fast development server and production bundler
- **Tailwind CSS v4** — Utility-first styling with custom warm-linen and crimson POS design tokens
- **Typography & Icons** — Google Fonts (`Outfit`, `Hanken Grotesk`, `Geist Mono`) and `Material Symbols Outlined`

### Backend & Database
- **Node.js** & **Express** — Full-stack server (`server.ts`) hosting REST `/api/*` routes and serving the Vite SPA
- **Supabase (`@supabase/supabase-js`)** — Hosted PostgreSQL persistence for products, customers, staff, branches, held orders, completed transactions, and store settings
- **tsx** & **dotenv** — TypeScript runtime execution and environment configuration

---

## Features

- **Counter Register (Home Terminal)**
  - Barcode/SKU instant search (with `/` keyboard shortcut) and category filtering (`All Items`, `Retail`, `Cafe`, `Services`)
  - **Quick Item** button for instant ad-hoc billing with price presets (`₹50`, `₹100`, `₹250`, `₹500`), quantity, and an optional toggle to save the item to the catalog
  - Live billing ticket with quantity controls, customer loyalty directory & credit application, configurable GST slab, tip presets, and estimated live margin preview
  - Multi-tender checkout (`Card`, `UPI QR`, `Cash`, and `Split` billing) with instant digital/thermal receipt confirmation
  - **Hold & Resume Orders** drawer to park and restore in-progress tickets

- **Products & Optional Inventory Management**
  - Clean-slate catalog with fast SKU creation, pricing, category tagging, and deletion
  - Completely **optional stock management**: toggle inventory tracking store-wide in Settings and individually per SKU, with stock adjustment controls and low-stock indicators only when enabled

- **Real-Time Sales Analytics**
  - Live shift revenue, transaction count, average ticket value, gross margin metrics, tender method breakdown, and itemized recent ticket history

- **Staff Management**
  - Add and manage team members (`Manager`, `Cashier`, `Specialist`), assign branches, toggle `On Shift` / `Off Duty` status, reset 4-digit PINs, configure granular permissions (`Refunds`, `Discounts`, `View Margin`, `Close Shift`), and switch the active register operator

- **Multi-Store Settings**
  - Manage multiple store branches (GSTIN, invoice prefix, terminal hardware list), switch the active branch, toggle operational preferences (WhatsApp receipts, split billing, offline queue, live margin preview, stock tracking), configure default GST rates, and reset terminal data

---

## Execution Instructions

### 1. Prerequisites
- **Node.js** v18+ and **npm**
- A **Supabase** project ([supabase.com](https://supabase.com))

### 2. Install Dependencies
```bash
npm install
```

### 3. Set Up the Supabase Database
1. Open your **Supabase Dashboard → SQL Editor**.
2. Copy and execute the SQL script in [`supabase/schema.sql`](./supabase/schema.sql) to create all 8 tables (`users`, `store_settings`, `stores`, `products`, `customers`, `staff_members`, `held_orders`, `transactions`).
3. If using the publishable/anon key, ensure table and sequence permissions are granted:
   ```sql
   GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
   GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
   GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
   ```

### 4. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase credentials:
```bash
cp .env.example .env
```

```env
SUPABASE_URL="https://YOUR-PROJECT-REF.supabase.co"
SUPABASE_PUBLISHABLE_KEY="YOUR_SUPABASE_PUBLISHABLE_KEY"
# Or use SUPABASE_SERVICE_ROLE_KEY for server-side elevated access
```

### 5. Run in Development Mode
Starts the Express API server with Vite middleware on port `3000`:
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 6. Type-Check & Production Build
Run TypeScript validation:
```bash
npm run lint
```

Build the production frontend bundle and start the server:
```bash
npm run build
NODE_ENV=production npm start
```
