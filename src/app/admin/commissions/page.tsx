import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminCommissionsClient } from "@/components/admin/AdminCommissionsClient";

export const dynamic = "force-dynamic";

export default async function AdminCommissionsPage() {
  await requireAdmin("finance_manager");
  const admin = createSupabaseAdminClient();

  const [{ data: rules }, { data: categories }, { data: sellers }] = admin
    ? await Promise.all([
        admin
          .from("commission_rules")
          .select("*, category:categories(name), seller:seller_profiles(store_name)")
          .order("priority", { ascending: false }),
        admin.from("categories").select("id, name").eq("is_active", true),
        admin.from("seller_profiles").select("id, store_name").eq("status", "approved"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Commission Rules Engine
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure global, category-level, and seller-specific commissions. Priority: Seller &gt; Category &gt; Global. Historical orders retain immutable snapshots.
        </p>
      </div>
      <AdminCommissionsClient
        rules={(rules ?? []) as never[]}
        categories={(categories ?? []) as never[]}
        sellers={(sellers ?? []) as never[]}
      />
    </div>
  );
}
