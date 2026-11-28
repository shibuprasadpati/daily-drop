import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDateTimeIN } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireAdmin();
  const admin = createSupabaseAdminClient();

  const { data: logs } = admin
    ? await admin
        .from("admin_audit_logs")
        .select("*, actor:profiles(full_name, email)")
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Admin Audit Logs
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Immutable log of administrative approvals, financial settlements, and configuration changes.
        </p>
      </div>

      <div className="dd-card divide-y divide-border text-xs">
        {(logs ?? []).length === 0 ? (
          <p className="p-6 text-ink-muted">No admin actions recorded yet.</p>
        ) : (
          (logs ?? []).map((log) => {
            const actor = Array.isArray(log.actor) ? log.actor[0] : log.actor;
            return (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3">
                <div>
                  <p className="font-semibold text-ink">
                    {log.action} · {log.entity_type} ({log.entity_id || "—"})
                  </p>
                  <p className="text-ink-muted">
                    Actor: {actor?.email || log.actor_id} ({log.actor_role})
                  </p>
                </div>
                <span className="text-ink-muted">{formatDateTimeIN(log.created_at)}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
