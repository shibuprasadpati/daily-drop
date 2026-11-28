-- ==============================================================================
-- DAILY DROP - INITIAL POSTGRESQL SCHEMA (SUPABASE)
-- Migration: 0001_initial_schema.sql
-- Currency: INR (NUMERIC(12,2)), Zero floating-point monetary storage
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ------------------------------------------------------------------------------
-- UTILITY TRIGGERS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ==============================================================================
-- 1. AUTHENTICATION, ROLES & ACCESS CONTROL
-- ==============================================================================

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  preferred_locale TEXT NOT NULL DEFAULT 'en-IN' CHECK (preferred_locale IN ('en-IN', 'hi-IN')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_profiles_email_lower ON public.profiles (LOWER(email));

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('customer', 'seller', 'admin')),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE INDEX idx_user_roles_user_id ON public.user_roles (user_id);

CREATE TABLE public.admin_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permission TEXT NOT NULL CHECK (
    permission IN (
      'super_admin',
      'catalog_manager',
      'seller_manager',
      'order_manager',
      'finance_manager',
      'marketing_manager',
      'support_manager',
      'settings_manager'
    )
  ),
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, permission)
);

CREATE INDEX idx_admin_permissions_user_id ON public.admin_permissions (user_id);

CREATE TABLE public.seller_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  store_name TEXT NOT NULL,
  store_slug TEXT NOT NULL UNIQUE,
  legal_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  business_type TEXT NOT NULL DEFAULT 'proprietorship' CHECK (
    business_type IN ('individual', 'proprietorship', 'partnership', 'llp', 'private_limited', 'public_limited')
  ),
  business_address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  pan_number TEXT NOT NULL CHECK (pan_number ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  gstin TEXT CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  is_gst_registered BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (
    status IN ('pending_approval', 'approved', 'rejected', 'suspended')
  ),
  rejection_reason TEXT,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  logo_url TEXT,
  banner_url TEXT,
  store_description TEXT,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  shiprocket_pickup_location TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seller_profiles_status ON public.seller_profiles (status);
CREATE INDEX idx_seller_profiles_featured ON public.seller_profiles (is_featured) WHERE status = 'approved';

CREATE TABLE public.seller_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (
    document_type IN ('pan_card', 'gst_certificate', 'identity_proof', 'address_proof', 'cancelled_cheque', 'business_registration')
  ),
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  review_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seller_documents_seller_id ON public.seller_documents (seller_id);

CREATE TABLE public.seller_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  account_holder_name TEXT NOT NULL,
  account_number_last4 TEXT NOT NULL CHECK (account_number_last4 ~ '^[0-9]{4}$'),
  account_number_protected TEXT NOT NULL,
  ifsc_code TEXT NOT NULL CHECK (ifsc_code ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  bank_name TEXT NOT NULL,
  branch_name TEXT,
  account_type TEXT NOT NULL DEFAULT 'current' CHECK (account_type IN ('savings', 'current')),
  razorpay_linked_account_id TEXT,
  razorpay_fund_account_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seller_bank_accounts_seller_id ON public.seller_bank_accounts (seller_id);

CREATE TABLE public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_values JSONB,
  new_values JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_admin_audit_logs_actor ON public.admin_audit_logs (actor_id, created_at DESC);
CREATE INDEX idx_admin_audit_logs_entity ON public.admin_audit_logs (entity_type, entity_id);

-- ==============================================================================
-- 2. CATALOG & INVENTORY
-- ==============================================================================

CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  default_gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00 CHECK (default_gst_rate >= 0 AND default_gst_rate <= 28),
  default_return_window_days INTEGER NOT NULL DEFAULT 7 CHECK (default_return_window_days >= 0 AND default_return_window_days <= 60),
  is_returnable BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  seo_title TEXT,
  seo_description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_categories_parent ON public.categories (parent_id);
CREATE INDEX idx_categories_active_order ON public.categories (is_active, display_order);

CREATE TABLE public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  logo_url TEXT,
  website_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  gstin TEXT CHECK (gstin IS NULL OR gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ownership_type TEXT NOT NULL CHECK (ownership_type IN ('ADMIN_OWNED', 'SELLER_OWNED')),
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  short_description TEXT,
  description TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  hsn_sac_code TEXT,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00 CHECK (gst_rate >= 0 AND gst_rate <= 28),
  mrp NUMERIC(12, 2) NOT NULL CHECK (mrp >= 0),
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0 AND selling_price <= mrp),
  discounted_price NUMERIC(12, 2) CHECK (discounted_price IS NULL OR (discounted_price >= 0 AND discounted_price <= selling_price)),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_bestseller BOOLEAN NOT NULL DEFAULT FALSE,
  is_returnable BOOLEAN NOT NULL DEFAULT TRUE,
  return_window_days INTEGER NOT NULL DEFAULT 7 CHECK (return_window_days >= 0 AND return_window_days <= 60),
  weight_grams INTEGER NOT NULL DEFAULT 500 CHECK (weight_grams > 0),
  length_cm NUMERIC(8, 2) NOT NULL DEFAULT 20.00 CHECK (length_cm > 0),
  breadth_cm NUMERIC(8, 2) NOT NULL DEFAULT 15.00 CHECK (breadth_cm > 0),
  height_cm NUMERIC(8, 2) NOT NULL DEFAULT 10.00 CHECK (height_cm > 0),
  approval_status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (
    approval_status IN ('draft', 'pending_approval', 'approved', 'rejected', 'suspended')
  ),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  rating_avg NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
  rating_count INTEGER NOT NULL DEFAULT 0,
  sales_count INTEGER NOT NULL DEFAULT 0,
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  seo_title TEXT,
  seo_description TEXT,
  search_vector TSVECTOR,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_product_ownership CHECK (
    (ownership_type = 'ADMIN_OWNED' AND seller_id IS NULL)
    OR (ownership_type = 'SELLER_OWNED' AND seller_id IS NOT NULL)
  )
);

-- Isolated admin-only purchase cost table so supplier costs never appear in catalog selects
CREATE TABLE public.admin_product_costs (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  purchase_cost NUMERIC(12, 2) NOT NULL CHECK (purchase_cost >= 0),
  supplier_sku TEXT,
  notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_products_public_catalog ON public.products (is_published, approval_status, created_at DESC);
CREATE INDEX idx_products_category ON public.products (category_id, subcategory_id);
CREATE INDEX idx_products_seller ON public.products (seller_id);
CREATE INDEX idx_products_brand ON public.products (brand_id);
CREATE INDEX idx_products_search_vector ON public.products USING GIN (search_vector);
CREATE INDEX idx_products_title_trgm ON public.products USING GIN (title gin_trgm_ops);

CREATE OR REPLACE FUNCTION public.products_search_vector_trigger()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.search_vector :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.sku, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.short_description, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'C');
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_products_search_vector
BEFORE INSERT OR UPDATE OF title, sku, short_description, description ON public.products
FOR EACH ROW EXECUTE FUNCTION public.products_search_vector_trigger();

CREATE TABLE public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  alt_text TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_images_product ON public.product_images (product_id, display_order);

CREATE TABLE public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  size TEXT,
  color TEXT,
  color_hex TEXT,
  material TEXT,
  mrp NUMERIC(12, 2) NOT NULL CHECK (mrp >= 0),
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0 AND selling_price <= mrp),
  discounted_price NUMERIC(12, 2) CHECK (discounted_price IS NULL OR (discounted_price >= 0 AND discounted_price <= selling_price)),
  weight_grams INTEGER CHECK (weight_grams IS NULL OR weight_grams > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_variants_product ON public.product_variants (product_id, is_active);

CREATE TABLE public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL UNIQUE REFERENCES public.product_variants(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_inventory_product ON public.inventory (product_id);
CREATE INDEX idx_inventory_low_stock ON public.inventory (stock_quantity, low_stock_threshold);

CREATE TABLE public.product_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('submitted', 'approved', 'rejected', 'suspended', 'reinstated')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_product_approvals_product ON public.product_approvals (product_id, created_at DESC);

-- ==============================================================================
-- 3. CUSTOMER ENGAGEMENT (ADDRESSES, WISHLISTS, CARTS, REVIEWS)
-- ==============================================================================

CREATE TABLE public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^[1-9][0-9]{5}$'),
  address_type TEXT NOT NULL DEFAULT 'home' CHECK (address_type IN ('home', 'work', 'other')),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_addresses_user ON public.addresses (user_id);

CREATE TABLE public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (wishlist_id, product_id, variant_id)
);

CREATE TABLE public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  coupon_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (cart_id, variant_id)
);

CREATE INDEX idx_cart_items_cart ON public.cart_items (cart_id);

-- ==============================================================================
-- 4. MARKETING, COUPONS & CONFIGURATION (CREATED BEFORE ORDERS FOR FKs)
-- ==============================================================================

CREATE TABLE public.commission_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL CHECK (scope IN ('global', 'category', 'seller')),
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  commission_type TEXT NOT NULL CHECK (commission_type IN ('percentage', 'fixed')),
  rate NUMERIC(10, 2) NOT NULL CHECK (rate >= 0),
  priority INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_to TIMESTAMPTZ,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_commission_scope CHECK (
    (scope = 'global' AND category_id IS NULL AND seller_id IS NULL)
    OR (scope = 'category' AND category_id IS NOT NULL AND seller_id IS NULL)
    OR (scope = 'seller' AND seller_id IS NOT NULL)
  )
);

CREATE INDEX idx_commission_rules_lookup ON public.commission_rules (is_active, scope, priority DESC);

CREATE TABLE public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percentage', 'fixed', 'free_shipping')),
  discount_value NUMERIC(12, 2) NOT NULL CHECK (discount_value >= 0),
  max_discount_amount NUMERIC(12, 2) CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
  min_order_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (min_order_amount >= 0),
  scope TEXT NOT NULL DEFAULT 'all' CHECK (scope IN ('all', 'category', 'seller')),
  category_id UUID REFERENCES public.categories(id) ON DELETE CASCADE,
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE CASCADE,
  cost_bearer TEXT NOT NULL DEFAULT 'platform' CHECK (cost_bearer IN ('platform', 'seller', 'split_50_50')),
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit > 0),
  per_customer_limit INTEGER NOT NULL DEFAULT 1 CHECK (per_customer_limit > 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_coupons_code_active ON public.coupons (UPPER(code), is_active);

CREATE TABLE public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  subtitle TEXT,
  cta_label TEXT,
  cta_url TEXT,
  image_url TEXT NOT NULL,
  mobile_image_url TEXT,
  placement TEXT NOT NULL DEFAULT 'hero' CHECK (placement IN ('hero', 'promo_strip', 'category_spotlight')),
  display_order INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'subscribed' CHECK (status IN ('subscribed', 'unsubscribed')),
  source TEXT NOT NULL DEFAULT 'homepage',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.site_settings (
  key TEXT PRIMARY KEY,
  category TEXT NOT NULL DEFAULT 'general' CHECK (category IN ('general', 'tax', 'shipping', 'payment', 'commission', 'email')),
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 5. MULTI-VENDOR ORDERS, PAYMENTS, SHIPMENTS, RETURNS & REFUNDS
-- ==============================================================================

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  shipping_address_snapshot JSONB NOT NULL,
  billing_address_snapshot JSONB NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('razorpay', 'cod')),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    payment_status IN ('pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded')
  ),
  order_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    order_status IN (
      'pending_payment', 'confirmed', 'processing', 'partially_shipped',
      'shipped', 'partially_delivered', 'delivered', 'cancelled',
      'return_requested', 'refunded'
    )
  ),
  subtotal_amount NUMERIC(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  shipping_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_amount >= 0),
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  coupon_code TEXT,
  notes TEXT,
  placed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_customer ON public.orders (customer_id, created_at DESC);
CREATE INDEX idx_orders_status ON public.orders (order_status, payment_status, created_at DESC);

CREATE TABLE public.seller_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sub_order_number TEXT NOT NULL UNIQUE,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('ADMIN_OWNED', 'SELLER_OWNED')),
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (
    status IN (
      'pending_payment', 'confirmed', 'packed', 'shipped',
      'out_for_delivery', 'delivered', 'cancelled', 'return_requested', 'returned'
    )
  ),
  subtotal_amount NUMERIC(12, 2) NOT NULL CHECK (subtotal_amount >= 0),
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
  shipping_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_amount >= 0),
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  commission_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (commission_total >= 0),
  seller_payable_total NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (seller_payable_total >= 0),
  fulfillment_mode TEXT NOT NULL DEFAULT 'self_managed' CHECK (fulfillment_mode IN ('shiprocket', 'self_managed')),
  cod_reconciled BOOLEAN NOT NULL DEFAULT FALSE,
  cod_reconciled_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  payout_eligible_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_seller_order_owner CHECK (
    (owner_type = 'ADMIN_OWNED' AND seller_id IS NULL)
    OR (owner_type = 'SELLER_OWNED' AND seller_id IS NOT NULL)
  )
);

CREATE INDEX idx_seller_orders_order ON public.seller_orders (order_id);
CREATE INDEX idx_seller_orders_seller ON public.seller_orders (seller_id, status, created_at DESC);

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_order_id UUID NOT NULL REFERENCES public.seller_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
  ownership_type TEXT NOT NULL CHECK (ownership_type IN ('ADMIN_OWNED', 'SELLER_OWNED')),
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  product_title_snapshot TEXT NOT NULL,
  variant_title_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  hsn_sac_snapshot TEXT,
  image_url_snapshot TEXT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_mrp NUMERIC(12, 2) NOT NULL CHECK (unit_mrp >= 0),
  unit_price NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0),
  line_subtotal NUMERIC(12, 2) NOT NULL CHECK (line_subtotal >= 0),
  coupon_discount_platform NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (coupon_discount_platform >= 0),
  coupon_discount_seller NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (coupon_discount_seller >= 0),
  taxable_amount NUMERIC(12, 2) NOT NULL CHECK (taxable_amount >= 0),
  gst_rate NUMERIC(5, 2) NOT NULL CHECK (gst_rate >= 0),
  gst_amount NUMERIC(12, 2) NOT NULL CHECK (gst_amount >= 0),
  line_total NUMERIC(12, 2) NOT NULL CHECK (line_total >= 0),
  commission_rule_id UUID REFERENCES public.commission_rules(id) ON DELETE SET NULL,
  commission_type_snapshot TEXT NOT NULL DEFAULT 'none' CHECK (commission_type_snapshot IN ('none', 'percentage', 'fixed')),
  commission_rate_snapshot NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
  commission_amount_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tds_rate_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  tds_amount_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tcs_rate_snapshot NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  tcs_amount_snapshot NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  seller_payable_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  return_window_days_snapshot INTEGER NOT NULL DEFAULT 7,
  is_returnable_snapshot BOOLEAN NOT NULL DEFAULT TRUE,
  item_status TEXT NOT NULL DEFAULT 'active' CHECK (item_status IN ('active', 'cancelled', 'returned', 'partially_returned')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_order_items_order ON public.order_items (order_id);
CREATE INDEX idx_order_items_seller_order ON public.order_items (seller_order_id);

CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT,
  body TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, user_id)
);

CREATE INDEX idx_reviews_product ON public.reviews (product_id, is_approved, created_at DESC);

CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('razorpay', 'cod')),
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'cod')),
  provider_order_id TEXT UNIQUE,
  provider_payment_id TEXT UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'authorized', 'paid', 'failed', 'refunded', 'partially_refunded')
  ),
  failure_reason TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payments_order ON public.payments (order_id);

CREATE TABLE public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  provider_event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_events_order ON public.payment_events (order_id);

CREATE TABLE public.shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_order_id UUID NOT NULL REFERENCES public.seller_orders(id) ON DELETE CASCADE,
  fulfillment_mode TEXT NOT NULL CHECK (fulfillment_mode IN ('shiprocket', 'self_managed')),
  courier_name TEXT,
  tracking_id TEXT,
  tracking_url TEXT,
  shiprocket_order_id TEXT,
  shiprocket_shipment_id TEXT,
  awb_code TEXT,
  label_url TEXT,
  manifest_url TEXT,
  pickup_scheduled_date DATE,
  expected_delivery_date DATE,
  shipped_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'pickup_scheduled', 'in_transit', 'out_for_delivery', 'delivered', 'cancelled', 'rto_initiated', 'rto_delivered')
  ),
  last_tracking_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_shipments_seller_order ON public.shipments (seller_order_id);
CREATE INDEX idx_shipments_awb ON public.shipments (awb_code) WHERE awb_code IS NOT NULL;

CREATE TABLE public.shipment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number TEXT NOT NULL UNIQUE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  seller_order_id UUID NOT NULL REFERENCES public.seller_orders(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (
    status IN ('requested', 'approved', 'rejected', 'pickup_scheduled', 'received', 'refund_initiated', 'refunded', 'closed')
  ),
  evidence_paths TEXT[] NOT NULL DEFAULT '{}',
  admin_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_returns_customer ON public.returns (customer_id, created_at DESC);
CREATE INDEX idx_returns_seller_order ON public.returns (seller_order_id);

CREATE TABLE public.return_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id UUID NOT NULL REFERENCES public.returns(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES public.order_items(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  refund_amount NUMERIC(12, 2) NOT NULL CHECK (refund_amount >= 0),
  condition_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id UUID REFERENCES public.returns(id) ON DELETE SET NULL,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  refund_number TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL CHECK (provider IN ('razorpay', 'manual_bank', 'cod_reversal')),
  provider_refund_id TEXT UNIQUE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'initiated', 'completed', 'failed')),
  reason TEXT NOT NULL,
  processed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refunds_order ON public.refunds (order_id);

-- ==============================================================================
-- 6. FINANCIAL LEDGER, PAYOUTS & COUPON REDEMPTIONS
-- ==============================================================================

CREATE TABLE public.seller_earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  seller_order_id UUID NOT NULL UNIQUE REFERENCES public.seller_orders(id) ON DELETE RESTRICT,
  gross_sale_amount NUMERIC(12, 2) NOT NULL CHECK (gross_sale_amount >= 0),
  coupon_seller_share NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (coupon_seller_share >= 0),
  commission_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (commission_amount >= 0),
  shipping_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_deduction >= 0),
  tds_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tds_amount >= 0),
  tcs_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (tcs_amount >= 0),
  refund_deduction NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (refund_deduction >= 0),
  net_payable_amount NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_settlement' CHECK (
    status IN ('pending_settlement', 'cod_pending_reconciliation', 'available', 'payout_requested', 'paid', 'reversed')
  ),
  available_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seller_earnings_seller_status ON public.seller_earnings (seller_id, status);

CREATE TABLE public.seller_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_number TEXT NOT NULL UNIQUE,
  seller_id UUID NOT NULL REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  bank_account_id UUID REFERENCES public.seller_bank_accounts(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'processing', 'completed', 'failed', 'cancelled')),
  settlement_mode TEXT NOT NULL DEFAULT 'manual_neft_imps' CHECK (settlement_mode IN ('manual_neft_imps', 'razorpay_route_transfer')),
  settlement_reference TEXT,
  notes TEXT,
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seller_payouts_seller ON public.seller_payouts (seller_id, status, created_at DESC);

CREATE TABLE public.settlement_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID REFERENCES public.seller_profiles(id) ON DELETE RESTRICT,
  seller_order_id UUID REFERENCES public.seller_orders(id) ON DELETE RESTRICT,
  payout_id UUID REFERENCES public.seller_payouts(id) ON DELETE RESTRICT,
  entry_type TEXT NOT NULL CHECK (
    entry_type IN ('sale_credit', 'commission_debit', 'tax_withholding', 'shipping_deduction', 'refund_debit', 'payout_debit', 'adjustment')
  ),
  direction TEXT NOT NULL CHECK (direction IN ('credit', 'debit')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  reference_code TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_settlement_ledger_seller ON public.settlement_ledger (seller_id, created_at DESC);

CREATE TABLE public.payout_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payout_id UUID NOT NULL REFERENCES public.seller_payouts(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  status TEXT NOT NULL,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  discount_amount NUMERIC(12, 2) NOT NULL CHECK (discount_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (coupon_id, order_id)
);

CREATE INDEX idx_coupon_redemptions_user ON public.coupon_redemptions (coupon_id, user_id);

-- ==============================================================================
-- ATTACH UPDATED_AT TRIGGERS
-- ==============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'seller_profiles', 'seller_bank_accounts', 'categories', 'brands',
    'suppliers', 'products', 'admin_product_costs', 'product_variants', 'inventory',
    'addresses', 'carts', 'cart_items', 'commission_rules', 'coupons', 'banners',
    'site_settings', 'orders', 'seller_orders', 'reviews', 'payments', 'shipments',
    'returns', 'refunds', 'seller_earnings', 'seller_payouts'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      tbl, tbl
    );
  END LOOP;
END;
$$;
