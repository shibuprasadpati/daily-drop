import { createSupabaseAdminClient } from "@/lib/supabase/admin";

interface AuditInput {
  actorId: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipAddress?: string;
  userAgent?: string;
}

export async function logAdminAction(input: AuditInput): Promise<void> {
  const admin = createSupabaseAdminClient();
  if (!admin) return;

  await admin.from("admin_audit_logs").insert({
    actor_id: input.actorId,
    actor_role: input.actorRole,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId ?? null,
    old_values: input.oldValues ?? null,
    new_values: input.newValues ?? null,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
  });
}
