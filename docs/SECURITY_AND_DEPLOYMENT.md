# Daily Drop — Security Checklist & Production Deployment Guide

## Security Checklist
- [x] **No secrets in client code:** `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `SHIPROCKET_PASSWORD` are isolated inside server-only modules (`src/lib/env.ts` `getServerEnv()`).
- [x] **Row Level Security (RLS):** Enabled on all 42 PostgreSQL tables in `0002_rls_and_storage.sql`.
- [x] **Anti-Privilege Escalation:** `handle_new_user()` assigns only `'customer'`; seller onboarding assigns only `'seller'` in `pending_approval`; RLS prevents sellers from self-approving stores or products.
- [x] **Supplier Purchase Cost Isolation:** Stored in `admin_product_costs` (RLS restricted exclusively to `catalog_manager` and `finance_manager` admins).
- [x] **Private Storage Buckets:** `seller-kyc-private` and `return-evidence-private` are non-public buckets accessed via short-lived signed URLs for verified owners/admins only.
- [x] **Price & Stock Tamper Prevention:** `create_marketplace_order` locks `inventory` rows (`FOR UPDATE OF inv`), reads prices/GST/commissions exclusively from DB, and prevents stock overselling.
- [x] **Payment & Webhook Integrity:** Constant-time HMAC-SHA256 verification (`crypto.timingSafeEqual`) + idempotency key `payment_events.provider_event_id UNIQUE`.
- [x] **Rate Limiting & Security Headers:** Sliding-window rate limits on search, newsletter, coupon validation, and checkout; `X-Frame-Options: DENY`, `HSTS`, `nosniff`, `Referrer-Policy` configured in `next.config.ts`.

## Production Deployment Steps (Vercel / Node Host + Supabase)
1. Provision a production Supabase project in Mumbai (`ap-south-1`) for optimal Indian latency.
2. Execute `0001_initial_schema.sql`, `0002_rls_and_storage.sql`, and `0003_transactional_rpcs.sql`.
3. Set all environment variables from `.env.example` in your hosting provider's encrypted secrets vault.
4. Configure Razorpay live webhook endpoint: `https://<domain>/api/payments/razorpay/webhook` subscribing to `payment.captured`, `payment.failed`, `refund.processed`.
5. Configure Shiprocket webhook endpoint: `https://<domain>/api/shipping/shiprocket/webhook`.
6. Provision the Super Admin account via SQL, configure GSTIN & legal entity in `/admin/settings`, create initial categories, and begin onboarding sellers or publishing Admin-owned products.
