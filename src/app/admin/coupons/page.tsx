import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminCouponsClient } from "@/components/admin/AdminCouponsClient";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage() {
  await requireAdmin("marketing_manager");
  const admin = createSupabaseAdminClient();
  const [{ data: coupons }, { data: categories }, { data: sellers }] = admin
    ? await Promise.all([
        admin.from("coupons").select("*").order("created_at", { ascending: false }),
        admin.from("categories").select("id, name").eq("is_active", true),
        admin.from("seller_profiles").select("id, store_name").eq("status", "approved"),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Coupons &amp; Promotions
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create server-validated percentage, fixed, free-shipping, category, and seller coupons with cost-bearer allocation.
        </p>
      </div>
      <AdminCouponsClient
        coupons={(coupons ?? []) as never[]}
        categories={(categories ?? []) as never[]}
        sellers={(sellers ?? []) as never[]}
      />
    </div>
  );
}
