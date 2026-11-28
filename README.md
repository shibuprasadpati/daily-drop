# Daily Drop — Multi-Vendor Indian E-Commerce Marketplace

**Tagline:** *Discover More. Shop Better.*

Daily Drop is a production-oriented Indian multi-vendor e-commerce marketplace built with **Next.js App Router, TypeScript (strict), Tailwind CSS, Supabase (PostgreSQL + Auth + Storage + RLS), Razorpay, Cash on Delivery, and Shiprocket**.

It supports two business models simultaneously in a unified customer storefront:
1. **Admin-Owned (`ADMIN_OWNED`)** — Platform-sourced products with isolated supplier cost tracking (`admin_product_costs`).
2. **Multi-Vendor (`SELLER_OWNED`)** — PAN/GSTIN-verified independent Indian sellers with dedicated storefronts, approval queues, split sub-orders, commissions, and payout ledgers.

---

## 1. Quick Start & Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and supply your real credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required for full runtime:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
   - `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_WEBHOOK_TOKEN`, `SHIPROCKET_PICKUP_PINCODE`, `SHIPROCKET_PICKUP_LOCATION`
   - `EMAIL_PROVIDER` (`resend` | `webhook` | `disabled`), `RESEND_API_KEY` (when using Resend)

3. **Apply Supabase SQL Migrations (in exact order):**
   Run the four migration files in your Supabase SQL Editor or via `supabase db push`:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_and_storage.sql`
   - `supabase/migrations/0003_transactional_rpcs.sql`
   - `supabase/migrations/0004_schema_grants.sql`

4. **Start the development server:**
   ```bash
   npm run dev
   ```

---

## 2. Admin Account Provisioning (Secure Server-Only)

Customer and seller registration **never** allow choosing an `admin` role. To provision your initial Super Admin:

1. Register a normal user account at `/register` and verify the email.
2. Obtain the user's `id` (`UUID`) from Supabase Authentication -> Users.
3. Run the following SQL in the Supabase SQL Editor:

```sql
INSERT INTO public.user_roles (user_id, role)
VALUES ('<USER_UUID>', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

INSERT INTO public.admin_permissions (user_id, permission)
VALUES ('<USER_UUID>', 'super_admin')
ON CONFLICT (user_id, permission) DO NOTHING;
```

You can grant granular permissions (`catalog_manager`, `seller_manager`, `order_manager`, `finance_manager`, `marketing_manager`, `support_manager`, `settings_manager`) to additional staff accounts in `public.admin_permissions`.

---

## 3. Seller Onboarding Workflow

1. Prospective sellers apply at `/seller/register`, submitting PAN, GSTIN (if registered), business address, bank account details, and private KYC documents (uploaded to private `seller-kyc-private` bucket).
2. Seller status defaults to `pending_approval`.
3. An Admin (`seller_manager` or `super_admin`) reviews signed KYC document links at `/admin/sellers` and clicks **Approve**.
4. Approved sellers log in at `/seller/login` -> `/seller/dashboard` to list products (`pending_approval` -> Admin approves & publishes at `/admin/products`).

---

## 4. Razorpay & Multi-Vendor Settlement Notes

- **Checkout & Webhook Verification:** Orders are created atomically in PostgreSQL via `create_marketplace_order`. Razorpay orders are created strictly from server-stored `orders.total_amount`, verified via HMAC-SHA256 in `/api/payments/razorpay/verify`, and synchronized idempotently via `/api/payments/razorpay/webhook` (`payment_events.provider_event_id UNIQUE`).
- **Marketplace Settlement Architecture:** Standard Razorpay accounts do not automatically enable Razorpay Route split transfers without merchant onboarding approval. Daily Drop therefore uses an auditable `seller_earnings` + `settlement_ledger` + `seller_payouts` workflow where payouts remain `requested` until verified via UTR/NEFT reference by a `finance_manager` at `/admin/payouts` (with `settlement_mode` extensible to `razorpay_route_transfer` once Route is approved).
- **COD Reconciliation:** COD seller earnings start as `cod_pending_reconciliation` and become `available` only after an Admin reconciles COD cash collection at `/admin/orders/[id]`.

---

## 5. Shiprocket Logistics Setup

1. Create a Shiprocket API User in your Shiprocket Dashboard (Settings -> API -> Configure).
2. Set `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_PINCODE`, and `SHIPROCKET_PICKUP_LOCATION` in server environment variables.
3. Configure Shiprocket Webhook URL to `https://your-domain.com/api/shipping/shiprocket/webhook` with header `x-api-key: <SHIPROCKET_WEBHOOK_TOKEN>`.
4. Both Admins and Sellers can dispatch either via Shiprocket (`/api/shipping/shiprocket/create`) or Self-Managed courier tracking (`/api/shipping/self`).

---

## 6. Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
