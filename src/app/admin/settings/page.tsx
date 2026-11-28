import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin("settings_manager");
  const admin = createSupabaseAdminClient();
  const { data: rows } = admin
    ? await admin.from("site_settings").select("*")
    : { data: [] };

  const settingsMap = Object.fromEntries(
    (rows ?? []).map((r) => [r.key, r.value])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Platform, Tax, Shipping &amp; Payment Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configurable Indian GST, TDS/TCS statutory defaults, shipping rates, and payment modes.
        </p>
      </div>
      <AdminSettingsClient settings={settingsMap} />
    </div>
  );
}
