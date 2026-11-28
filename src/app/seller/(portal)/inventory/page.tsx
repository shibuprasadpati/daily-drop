import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SellerInventoryClient } from "@/components/seller/SellerInventoryClient";

export const dynamic = "force-dynamic";

export default async function SellerInventoryPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: items } = supabase
    ? await supabase
        .from("inventory")
        .select(
          `
          id, stock_quantity, reserved_quantity, low_stock_threshold,
          variant:product_variants(id, title, sku),
          product:products!inner(id, title, seller_id)
        `
        )
        .eq("product.seller_id", ctx.seller.id)
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Inventory Management
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Adjust live stock quantities across your approved and draft variants.
        </p>
      </div>
      <SellerInventoryClient items={(items ?? []) as never[]} />
    </div>
  );
}
