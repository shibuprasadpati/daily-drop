import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils/format";
import { AdminProductActions } from "@/components/admin/AdminProductActions";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  await requireAdmin("catalog_manager");
  const admin = createSupabaseAdminClient();

  const { data: products } = admin
    ? await admin
        .from("products")
        .select(
          `
          id, title, sku, ownership_type, selling_price, discounted_price,
          approval_status, is_published, is_featured, created_at,
          seller:seller_profiles(store_name),
          cost:admin_product_costs(purchase_cost)
        `
        )
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Products &amp; Seller Approval Queue
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage Daily Drop Assured (ADMIN_OWNED) products and review SELLER_OWNED submissions.
          </p>
        </div>
        <Link href="/admin/products/add" className="dd-btn-primary">
          <Plus className="h-4 w-4" /> Add Admin Product
        </Link>
      </div>

      <div className="dd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Ownership / Seller</th>
              <th className="px-4 py-3">Cost / Price</th>
              <th className="px-4 py-3">Approval</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(products ?? []).length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-ink-muted">
                  No products in database yet. Click &ldquo;Add Admin Product&rdquo; to create the first listing.
                </td>
              </tr>
            ) : (
              (products ?? []).map((p) => {
                const seller = Array.isArray(p.seller) ? p.seller[0] : p.seller;
                const costObj = Array.isArray(p.cost) ? p.cost[0] : p.cost;
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{p.title}</p>
                      <p className="text-xs text-ink-muted">SKU {p.sku}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="font-semibold text-ink">{p.ownership_type}</span>
                      {seller?.store_name && (
                        <p className="text-ink-muted">{seller.store_name}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-ink">
                        {formatINR(p.discounted_price ?? p.selling_price)}
                      </p>
                      {costObj?.purchase_cost !== undefined && (
                        <p className="text-ink-muted">
                          Cost: {formatINR(costObj.purchase_cost)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium capitalize">
                        {p.approval_status.replaceAll("_", " ")}
                      </span>
                      {p.is_published && (
                        <span className="ml-1.5 text-success font-semibold">· Live</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <AdminProductActions
                        productId={p.id}
                        approvalStatus={p.approval_status}
                        isPublished={p.is_published}
                        isFeatured={p.is_featured}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
