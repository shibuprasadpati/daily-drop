import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminCategoriesClient } from "@/components/admin/AdminCategoriesClient";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireAdmin("catalog_manager");
  const admin = createSupabaseAdminClient();
  const { data: categories } = admin
    ? await admin.from("categories").select("*").order("display_order").order("name")
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Category &amp; GST Slab Management
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure categories, subcategories, default GST rates, and category return windows.
        </p>
      </div>
      <AdminCategoriesClient categories={(categories ?? []) as never[]} />
    </div>
  );
}
