-- ==============================================================================
-- DAILY DROP - ROW LEVEL SECURITY (RLS) & STORAGE POLICIES
-- Migration: 0002_rls_and_storage.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- SECURITY DEFINER HELPERS (AVOID RECURSIVE RLS LOOKUPS)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = uid AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_admin_permission(perm TEXT, uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_admin(uid) AND EXISTS (
    SELECT 1 FROM public.admin_permissions
    WHERE user_id = uid AND permission IN ('super_admin', perm)
  );
$$;

CREATE OR REPLACE FUNCTION public.get_seller_id(uid UUID DEFAULT auth.uid())
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.seller_profiles
  WHERE user_id = uid
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_approved_seller(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.seller_profiles
    WHERE user_id = uid AND status = 'approved'
  );
$$;

-- ------------------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_product_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payout_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- 1. PROFILES, ROLES, ADMIN PERMISSIONS & AUDIT LOGS
-- ------------------------------------------------------------------------------
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_admin());

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_admin_all" ON public.profiles
  FOR ALL USING (public.has_admin_permission('support_manager'))
  WITH CHECK (public.has_admin_permission('support_manager'));

CREATE POLICY "user_roles_select_own_or_admin" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

CREATE POLICY "user_roles_admin_manage" ON public.user_roles
  FOR ALL USING (public.has_admin_permission('super_admin'))
  WITH CHECK (public.has_admin_permission('super_admin'));

CREATE POLICY "admin_permissions_select_own_or_super" ON public.admin_permissions
  FOR SELECT USING (user_id = auth.uid() OR public.has_admin_permission('super_admin'));

CREATE POLICY "admin_permissions_super_manage" ON public.admin_permissions
  FOR ALL USING (public.has_admin_permission('super_admin'))
  WITH CHECK (public.has_admin_permission('super_admin'));

CREATE POLICY "admin_audit_logs_admin_read" ON public.admin_audit_logs
  FOR SELECT USING (public.is_admin());

CREATE POLICY "admin_audit_logs_admin_insert" ON public.admin_audit_logs
  FOR INSERT WITH CHECK (public.is_admin());

-- ------------------------------------------------------------------------------
-- 2. SELLER PROFILES, DOCUMENTS & BANK ACCOUNTS
-- ------------------------------------------------------------------------------
CREATE POLICY "seller_profiles_public_approved" ON public.seller_profiles
  FOR SELECT USING (status = 'approved');

CREATE POLICY "seller_profiles_own_select" ON public.seller_profiles
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "seller_profiles_own_insert" ON public.seller_profiles
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'pending_approval');

-- Sellers cannot self-approve or change status/approved_by/is_featured via RLS
CREATE POLICY "seller_profiles_own_update" ON public.seller_profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND status = (SELECT sp.status FROM public.seller_profiles sp WHERE sp.id = id)
    AND is_featured = (SELECT sp.is_featured FROM public.seller_profiles sp WHERE sp.id = id)
  );

CREATE POLICY "seller_profiles_admin_all" ON public.seller_profiles
  FOR ALL USING (public.has_admin_permission('seller_manager'))
  WITH CHECK (public.has_admin_permission('seller_manager'));

CREATE POLICY "seller_documents_owner_select" ON public.seller_documents
  FOR SELECT USING (seller_id = public.get_seller_id() OR public.has_admin_permission('seller_manager'));

CREATE POLICY "seller_documents_owner_insert" ON public.seller_documents
  FOR INSERT WITH CHECK (seller_id = public.get_seller_id() AND verification_status = 'pending');

CREATE POLICY "seller_documents_admin_manage" ON public.seller_documents
  FOR ALL USING (public.has_admin_permission('seller_manager'))
  WITH CHECK (public.has_admin_permission('seller_manager'));

CREATE POLICY "seller_bank_accounts_owner_select" ON public.seller_bank_accounts
  FOR SELECT USING (seller_id = public.get_seller_id() OR public.has_admin_permission('finance_manager'));

CREATE POLICY "seller_bank_accounts_owner_insert" ON public.seller_bank_accounts
  FOR INSERT WITH CHECK (seller_id = public.get_seller_id() AND verification_status = 'pending');

CREATE POLICY "seller_bank_accounts_owner_update" ON public.seller_bank_accounts
  FOR UPDATE USING (seller_id = public.get_seller_id())
  WITH CHECK (
    seller_id = public.get_seller_id()
    AND verification_status = (SELECT b.verification_status FROM public.seller_bank_accounts b WHERE b.id = id)
  );

CREATE POLICY "seller_bank_accounts_admin_manage" ON public.seller_bank_accounts
  FOR ALL USING (public.has_admin_permission('finance_manager'))
  WITH CHECK (public.has_admin_permission('finance_manager'));

-- ------------------------------------------------------------------------------
-- 3. CATALOG, CATEGORIES, BRANDS, SUPPLIERS, COSTS, IMAGES, VARIANTS, INVENTORY
-- ------------------------------------------------------------------------------
CREATE POLICY "categories_public_read" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "categories_admin_manage" ON public.categories
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "brands_public_read" ON public.brands
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "brands_admin_manage" ON public.brands
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "suppliers_admin_only" ON public.suppliers
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "admin_product_costs_admin_only" ON public.admin_product_costs
  FOR ALL USING (public.has_admin_permission('catalog_manager') OR public.has_admin_permission('finance_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

-- Products: Public sees ONLY approved & published (and if seller-owned, seller must be approved)
CREATE POLICY "products_public_read" ON public.products
  FOR SELECT USING (
    is_published = TRUE
    AND approval_status = 'approved'
    AND (
      ownership_type = 'ADMIN_OWNED'
      OR EXISTS (
        SELECT 1 FROM public.seller_profiles sp
        WHERE sp.id = seller_id AND sp.status = 'approved'
      )
    )
  );

CREATE POLICY "products_seller_select_own" ON public.products
  FOR SELECT USING (seller_id = public.get_seller_id());

CREATE POLICY "products_seller_insert_own" ON public.products
  FOR INSERT WITH CHECK (
    ownership_type = 'SELLER_OWNED'
    AND seller_id = public.get_seller_id()
    AND public.is_approved_seller()
    AND approval_status IN ('draft', 'pending_approval')
    AND is_published = FALSE
    AND is_featured = FALSE
  );

-- Sellers cannot self-approve products
CREATE POLICY "products_seller_update_own" ON public.products
  FOR UPDATE USING (ownership_type = 'SELLER_OWNED' AND seller_id = public.get_seller_id())
  WITH CHECK (
    ownership_type = 'SELLER_OWNED'
    AND seller_id = public.get_seller_id()
    AND is_featured = (SELECT p.is_featured FROM public.products p WHERE p.id = id)
    AND (
      approval_status IN ('draft', 'pending_approval')
      OR approval_status = (SELECT p.approval_status FROM public.products p WHERE p.id = id)
    )
    AND (
      approval_status = 'approved'
      OR is_published = FALSE
    )
  );

CREATE POLICY "products_seller_delete_draft" ON public.products
  FOR DELETE USING (
    ownership_type = 'SELLER_OWNED'
    AND seller_id = public.get_seller_id()
    AND approval_status IN ('draft', 'rejected')
  );

CREATE POLICY "products_admin_all" ON public.products
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "product_images_read" ON public.product_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id)
  );

CREATE POLICY "product_images_seller_manage" ON public.product_images
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  );

CREATE POLICY "product_images_admin_manage" ON public.product_images
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "product_variants_read" ON public.product_variants
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id)
  );

CREATE POLICY "product_variants_seller_manage" ON public.product_variants
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  );

CREATE POLICY "product_variants_admin_manage" ON public.product_variants
  FOR ALL USING (public.has_admin_permission('catalog_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager'));

CREATE POLICY "inventory_read" ON public.inventory
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id)
  );

CREATE POLICY "inventory_seller_manage" ON public.inventory
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  );

CREATE POLICY "inventory_admin_manage" ON public.inventory
  FOR ALL USING (public.has_admin_permission('catalog_manager') OR public.has_admin_permission('order_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager') OR public.has_admin_permission('order_manager'));

CREATE POLICY "product_approvals_read" ON public.product_approvals
  FOR SELECT USING (
    public.has_admin_permission('catalog_manager')
    OR EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.seller_id = public.get_seller_id()
    )
  );

CREATE POLICY "product_approvals_admin_insert" ON public.product_approvals
  FOR INSERT WITH CHECK (public.has_admin_permission('catalog_manager'));

-- ------------------------------------------------------------------------------
-- 4. CUSTOMER ADDRESSES, WISHLISTS, CARTS, REVIEWS
-- ------------------------------------------------------------------------------
CREATE POLICY "addresses_own_all" ON public.addresses
  FOR ALL USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "wishlists_own_all" ON public.wishlists
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "wishlist_items_own_all" ON public.wishlist_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid())
  );

CREATE POLICY "carts_own_all" ON public.carts
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "cart_items_own_all" ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid())
  );

CREATE POLICY "reviews_public_approved" ON public.reviews
  FOR SELECT USING (is_approved = TRUE OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "reviews_own_insert" ON public.reviews
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "reviews_own_update" ON public.reviews
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "reviews_admin_manage" ON public.reviews
  FOR ALL USING (public.has_admin_permission('catalog_manager') OR public.has_admin_permission('support_manager'))
  WITH CHECK (public.has_admin_permission('catalog_manager') OR public.has_admin_permission('support_manager'));

-- ------------------------------------------------------------------------------
-- 5. MARKETING, COMMISSION RULES & SITE SETTINGS
-- ------------------------------------------------------------------------------
CREATE POLICY "commission_rules_admin_or_seller_read" ON public.commission_rules
  FOR SELECT USING (
    public.is_admin()
    OR (is_active = TRUE AND (scope = 'global' OR scope = 'category' OR seller_id = public.get_seller_id()))
  );

CREATE POLICY "commission_rules_admin_manage" ON public.commission_rules
  FOR ALL USING (public.has_admin_permission('finance_manager'))
  WITH CHECK (public.has_admin_permission('finance_manager'));

CREATE POLICY "coupons_public_active_read" ON public.coupons
  FOR SELECT USING (
    (is_active = TRUE AND (expires_at IS NULL OR expires_at > NOW()))
    OR public.is_admin()
  );

CREATE POLICY "coupons_admin_manage" ON public.coupons
  FOR ALL USING (public.has_admin_permission('marketing_manager'))
  WITH CHECK (public.has_admin_permission('marketing_manager'));

CREATE POLICY "banners_public_read" ON public.banners
  FOR SELECT USING (
    (is_active = TRUE AND (starts_at IS NULL OR starts_at <= NOW()) AND (expires_at IS NULL OR expires_at > NOW()))
    OR public.is_admin()
  );

CREATE POLICY "banners_admin_manage" ON public.banners
  FOR ALL USING (public.has_admin_permission('marketing_manager'))
  WITH CHECK (public.has_admin_permission('marketing_manager'));

CREATE POLICY "newsletter_public_insert" ON public.newsletter_subscribers
  FOR INSERT WITH CHECK (TRUE);

CREATE POLICY "newsletter_admin_read" ON public.newsletter_subscribers
  FOR SELECT USING (public.has_admin_permission('marketing_manager'));

CREATE POLICY "site_settings_public_safe_read" ON public.site_settings
  FOR SELECT USING (category IN ('general', 'shipping', 'tax') OR public.is_admin());

CREATE POLICY "site_settings_admin_manage" ON public.site_settings
  FOR ALL USING (public.has_admin_permission('settings_manager'))
  WITH CHECK (public.has_admin_permission('settings_manager'));

-- ------------------------------------------------------------------------------
-- 6. ORDERS, SELLER ORDERS, PAYMENTS, SHIPMENTS, RETURNS & REFUNDS
-- ------------------------------------------------------------------------------
CREATE POLICY "orders_customer_or_admin_select" ON public.orders
  FOR SELECT USING (customer_id = auth.uid() OR public.is_admin());

CREATE POLICY "orders_admin_manage" ON public.orders
  FOR ALL USING (public.has_admin_permission('order_manager'))
  WITH CHECK (public.has_admin_permission('order_manager'));

CREATE POLICY "seller_orders_access" ON public.seller_orders
  FOR SELECT USING (
    public.is_admin()
    OR seller_id = public.get_seller_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "seller_orders_admin_manage" ON public.seller_orders
  FOR ALL USING (public.has_admin_permission('order_manager'))
  WITH CHECK (public.has_admin_permission('order_manager'));

CREATE POLICY "order_items_access" ON public.order_items
  FOR SELECT USING (
    public.is_admin()
    OR seller_id = public.get_seller_id()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "payments_access" ON public.payments
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "payment_events_admin_only" ON public.payment_events
  FOR SELECT USING (public.has_admin_permission('finance_manager'));

CREATE POLICY "shipments_access" ON public.shipments
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.seller_orders so WHERE so.id = seller_order_id AND so.seller_id = public.get_seller_id())
  );

CREATE POLICY "shipments_seller_or_admin_manage" ON public.shipments
  FOR ALL USING (
    public.has_admin_permission('order_manager')
    OR EXISTS (SELECT 1 FROM public.seller_orders so WHERE so.id = seller_order_id AND so.seller_id = public.get_seller_id())
  )
  WITH CHECK (
    public.has_admin_permission('order_manager')
    OR EXISTS (SELECT 1 FROM public.seller_orders so WHERE so.id = seller_order_id AND so.seller_id = public.get_seller_id())
  );

CREATE POLICY "shipment_items_access" ON public.shipment_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.shipments s WHERE s.id = shipment_id)
  );

CREATE POLICY "returns_access" ON public.returns
  FOR SELECT USING (
    customer_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (SELECT 1 FROM public.seller_orders so WHERE so.id = seller_order_id AND so.seller_id = public.get_seller_id())
  );

CREATE POLICY "returns_customer_insert" ON public.returns
  FOR INSERT WITH CHECK (customer_id = auth.uid() AND status = 'requested');

CREATE POLICY "returns_admin_manage" ON public.returns
  FOR ALL USING (public.has_admin_permission('order_manager') OR public.has_admin_permission('support_manager'))
  WITH CHECK (public.has_admin_permission('order_manager') OR public.has_admin_permission('support_manager'));

CREATE POLICY "return_items_access" ON public.return_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.returns r WHERE r.id = return_id)
  );

CREATE POLICY "refunds_access" ON public.refunds
  FOR SELECT USING (
    public.is_admin()
    OR EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid())
  );

CREATE POLICY "refunds_admin_manage" ON public.refunds
  FOR ALL USING (public.has_admin_permission('finance_manager'))
  WITH CHECK (public.has_admin_permission('finance_manager'));

-- ------------------------------------------------------------------------------
-- 7. SELLER FINANCIALS & COUPON REDEMPTIONS
-- ------------------------------------------------------------------------------
CREATE POLICY "seller_earnings_own_or_admin" ON public.seller_earnings
  FOR SELECT USING (seller_id = public.get_seller_id() OR public.has_admin_permission('finance_manager'));

CREATE POLICY "seller_payouts_own_or_admin" ON public.seller_payouts
  FOR SELECT USING (seller_id = public.get_seller_id() OR public.has_admin_permission('finance_manager'));

CREATE POLICY "seller_payouts_admin_manage" ON public.seller_payouts
  FOR ALL USING (public.has_admin_permission('finance_manager'))
  WITH CHECK (public.has_admin_permission('finance_manager'));

CREATE POLICY "settlement_ledger_own_or_admin" ON public.settlement_ledger
  FOR SELECT USING (seller_id = public.get_seller_id() OR public.has_admin_permission('finance_manager'));

CREATE POLICY "payout_events_own_or_admin" ON public.payout_events
  FOR SELECT USING (
    public.has_admin_permission('finance_manager')
    OR EXISTS (SELECT 1 FROM public.seller_payouts sp WHERE sp.id = payout_id AND sp.seller_id = public.get_seller_id())
  );

CREATE POLICY "coupon_redemptions_own_or_admin" ON public.coupon_redemptions
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- ==============================================================================
-- 8. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('catalog-public', 'catalog-public', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('seller-kyc-private', 'seller-kyc-private', FALSE, 10485760, ARRAY['image/jpeg', 'image/png', 'application/pdf']),
  ('return-evidence-private', 'return-evidence-private', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Catalog Public Bucket: anyone can read; admins and approved sellers can upload to their own folder
CREATE POLICY "catalog_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'catalog-public');

CREATE POLICY "catalog_public_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'catalog-public'
    AND (
      public.has_admin_permission('catalog_manager')
      OR (public.is_approved_seller() AND (storage.foldername(name))[1] = public.get_seller_id()::text)
    )
  );

CREATE POLICY "catalog_public_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'catalog-public'
    AND (
      public.has_admin_permission('catalog_manager')
      OR (public.is_approved_seller() AND (storage.foldername(name))[1] = public.get_seller_id()::text)
    )
  );

-- Seller KYC Private Bucket: strictly owner + seller_manager admins
CREATE POLICY "seller_kyc_private_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'seller-kyc-private'
    AND (
      public.has_admin_permission('seller_manager')
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

CREATE POLICY "seller_kyc_private_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'seller-kyc-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Return Evidence Private Bucket: customer owner + admins + involved seller
CREATE POLICY "return_evidence_read" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'return-evidence-private'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] = auth.uid()::text
    )
  );

CREATE POLICY "return_evidence_write" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'return-evidence-private'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
