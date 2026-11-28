import Link from "next/link";
import { Plus } from "lucide-react";
import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { SellerProductRowActions } from "@/components/seller/SellerProductRowActions";

export const dynamic = "force-dynamic";

export default async function SellerProductsPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: products } = supabase
    ? await supabase
        .from("products")
        .select(
          `
          id, title, slug, sku, selling_price, discounted_price,
          approval_status, is_published, created_at,
          variants:product_variants(id, inventory(stock_quantity, reserved_quantity))
        `
        )
        .eq("seller_id", ctx.seller.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            My Products
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage listings. Products appear on the storefront only after admin approval and publishing.
          </p>
        </div>
        <Link href="/seller/products/add" className="dd-btn-primary">
          <Plus className="h-4 w-4" /> Add Product
        </Link>
      </div>

      {(products ?? []).length === 0 ? (
        <EmptyState
          variant="catalog"
          title="No seller products yet"
          description="Create your first product listing and submit it for Daily Drop approval."
          actionLabel="Add Product"
          actionHref="/seller/products/add"
        />
      ) : (
        <div className="dd-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(products ?? []).map((p) => {
                const stock = ((p.variants ?? []) as Array<{
                  inventory?: { stock_quantity: number; reserved_quantity: number } | Array<{ stock_quantity: number; reserved_quantity: number }>;
                }>).reduce((sum, v) => {
                  const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
                  return sum + (inv ? inv.stock_quantity - inv.reserved_quantity : 0);
                }, 0);

                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-ink">{p.title}</td>
                    <td className="px-4 py-3 text-xs text-ink-muted">{p.sku}</td>
                    <td className="px-4 py-3">{formatINR(p.discounted_price ?? p.selling_price)}</td>
                    <td className="px-4 py-3">{stock}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium capitalize">
                        {p.approval_status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <SellerProductRowActions
                        productId={p.id}
                        approvalStatus={p.approval_status}
                        isPublished={p.is_published}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
