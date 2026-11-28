import Link from "next/link";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCurrentUserContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PublicProduct } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Wishlist",
};

export default async function WishlistPage() {
  const userCtx = await getCurrentUserContext();
  const supabase = await createSupabaseServerClient();

  let products: PublicProduct[] = [];
  if (userCtx && supabase) {
    const { data: wishlist } = await supabase
      .from("wishlists")
      .select(
        `
        id,
        items:wishlist_items(
          product:products(
            id, ownership_type, seller_id, category_id, subcategory_id, brand_id,
            title, slug, short_description, description, sku, hsn_sac_code, gst_rate,
            mrp, selling_price, discounted_price, is_featured, is_trending,
            is_new_arrival, is_bestseller, is_returnable, return_window_days,
            rating_avg, rating_count, sales_count, specifications,
            seo_title, seo_description, created_at,
            category:categories!products_category_id_fkey(id, name, slug),
            brand:brands(id, name, slug),
            seller:seller_profiles(id, store_name, store_slug, city, state),
            images:product_images(id, product_id, storage_path, public_url, alt_text, display_order, is_primary),
            variants:product_variants(
              id, product_id, sku, title, size, color, color_hex, material,
              mrp, selling_price, discounted_price, weight_grams, is_active,
              inventory(stock_quantity, reserved_quantity, low_stock_threshold)
            )
          )
        )
      `
      )
      .eq("user_id", userCtx.userId)
      .maybeSingle();

    products = ((wishlist?.items ?? []) as unknown as Array<{ product: PublicProduct | PublicProduct[] | null }>)
      .map((i) => (Array.isArray(i.product) ? i.product[0] : i.product) ?? null)
      .filter((p): p is PublicProduct => Boolean(p));
  }

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="mb-8 flex items-end justify-between border-b border-border pb-5">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-ink">
              Saved Wishlist
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              {userCtx
                ? `${products.length} saved item${products.length === 1 ? "" : "s"}`
                : "Sign in to sync your saved products across devices."}
            </p>
          </div>
          {!userCtx && (
            <Link href="/login?next=/wishlist" className="dd-btn-primary">
              Sign In
            </Link>
          )}
        </div>

        {products.length === 0 ? (
          <EmptyState
            variant="wishlist"
            title="Your wishlist is empty"
            description="Save products you want to revisit or compare across Daily Drop and verified sellers."
            actionLabel="Discover Products"
            actionHref="/products"
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </StoreShell>
  );
}
