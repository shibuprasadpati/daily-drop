import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getActiveBrands, getActiveCategories } from "@/lib/data/catalog";
import { ProductEditorForm } from "@/components/catalog/ProductEditorForm";

export const dynamic = "force-dynamic";

export default async function AdminAddProductPage() {
  await requireAdmin("catalog_manager");
  const admin = createSupabaseAdminClient();

  const [categories, brands, suppliersRes] = await Promise.all([
    getActiveCategories(),
    getActiveBrands(),
    admin
      ? admin.from("suppliers").select("id, name").eq("is_active", true).order("name")
      : Promise.resolve({ data: [] }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Add Admin-Owned Product (Daily Drop Assured)
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create a platform-owned listing with isolated supplier purchase cost tracking.
        </p>
      </div>
      <ProductEditorForm
        mode="admin"
        categories={categories}
        brands={brands}
        suppliers={(suppliersRes.data ?? []) as Array<{ id: string; name: string }>}
        submitEndpoint="/api/admin/products"
        method="POST"
        redirectPath="/admin/products"
      />
    </div>
  );
}
