import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminBannersClient } from "@/components/admin/AdminBannersClient";

export const dynamic = "force-dynamic";

export default async function AdminBannersPage() {
  await requireAdmin("marketing_manager");
  const admin = createSupabaseAdminClient();
  const { data: banners } = admin
    ? await admin.from("banners").select("*").order("display_order")
    : { data: [] };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold text-ink">
        Promotional Banners
      </h1>
      <AdminBannersClient banners={(banners ?? []) as never[]} />
    </div>
  );
}
