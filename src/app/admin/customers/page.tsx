import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDateIN } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  await requireAdmin("support_manager");
  const admin = createSupabaseAdminClient();

  const { data: profiles } = admin
    ? await admin
        .from("profiles")
        .select("id, full_name, email, phone, is_active, created_at, user_roles(role)")
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl font-semibold text-ink">
        Customers &amp; Accounts
      </h1>
      <div className="dd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Roles</th>
              <th className="px-4 py-3">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(profiles ?? []).map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium text-ink">{p.full_name || "—"}</td>
                <td className="px-4 py-3 text-xs">{p.email}</td>
                <td className="px-4 py-3 text-xs">{p.phone || "—"}</td>
                <td className="px-4 py-3 text-xs capitalize">
                  {((p.user_roles ?? []) as Array<{ role: string }>).map((r) => r.role).join(", ")}
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">{formatDateIN(p.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
