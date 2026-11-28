import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminBrandsClient } from "@/components/admin/AdminBrandsClient";

export const dynamic = "force-dynamic";

export default async function AdminBrandsPage() {
  await requireAdmin("catalog_manager");
  const admin = createSupabaseAdminClient();

  const [{ data: brands }, { data: suppliers }] = admin
    ? await Promise.all([
        admin.from("brands").select("*").order("name"),
        admin.from("suppliers").select("*").order("name"),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Brands &amp; Private Suppliers
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage storefront brands and private suppliers for Admin-owned sourcing.
        </p>
      </div>
      <AdminBrandsClient
        brands={(brands ?? []) as never[]}
        suppliers={(suppliers ?? []) as never[]}
      />
    </div>
  );
}
