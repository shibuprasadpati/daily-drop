-- ==============================================================================
-- DAILY DROP - POSTGRESQL SCHEMA, TABLE, SEQUENCE & FUNCTION GRANTS
-- Migration: 0004_schema_grants.sql
-- Fixes PostgreSQL 42501 ("permission denied for table ...") while keeping
-- strict Row Level Security (RLS) enforced on every table.
-- ==============================================================================

-- 1. Schema usage for API roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- 2. Full privileges for backend service_role
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- 3. Authenticated role privileges (enforced row-by-row via RLS policies)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- 4. Anon (public storefront) privileges — strictly read-only catalog/storefront + newsletter signup
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT SELECT ON
  public.categories,
  public.brands,
  public.products,
  public.product_images,
  public.product_variants,
  public.inventory,
  public.seller_profiles,
  public.reviews,
  public.banners,
  public.coupons,
  public.site_settings
TO anon;

GRANT SELECT (id, full_name) ON public.profiles TO anon;

GRANT INSERT ON public.newsletter_subscribers TO anon;
GRANT EXECUTE ON FUNCTION
  public.is_admin(UUID),
  public.has_admin_permission(TEXT, UUID),
  public.get_seller_id(UUID),
  public.is_approved_seller(UUID)
TO anon;

-- 5. Ensure future migrations inherit service_role & authenticated privileges
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO service_role;
