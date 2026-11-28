import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";

export async function PATCH(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "settings_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const key = body?.key as string;
  const category = body?.category as string;
  const value = body?.value;

  if (!key || !value || typeof value !== "object") {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  const { error } = await admin.from("site_settings").upsert({
    key,
    category: category || "general",
    value,
    updated_by: ctx.userId,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAdminAction({
    actorId: ctx.userId,
    actorRole: ctx.adminPermissions.join(","),
    action: "update_site_settings",
    entityType: "site_settings",
    entityId: key,
    newValues: value,
  });

  return NextResponse.json({ ok: true });
}
