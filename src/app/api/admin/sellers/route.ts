import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";
import { sendTransactionalEmail } from "@/lib/email/mailer";

export async function PATCH(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!hasAdminAccess(ctx, "seller_manager") || !ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const sellerId = body?.seller_id as string | undefined;
  if (!sellerId) {
    return NextResponse.json({ error: "Missing seller_id" }, { status: 400 });
  }

  const { data: seller } = await admin
    .from("seller_profiles")
    .select("*")
    .eq("id", sellerId)
    .maybeSingle();

  if (!seller) {
    return NextResponse.json({ error: "Seller not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (
    typeof body?.status === "string" &&
    ["pending_approval", "approved", "rejected", "suspended"].includes(body.status)
  ) {
    updates.status = body.status;
    if (body.status === "approved") {
      updates.approved_by = ctx.userId;
      updates.approved_at = new Date().toISOString();
      updates.rejection_reason = null;
    } else if (body.status === "rejected") {
      updates.rejection_reason = body.reason || "KYC requirements not met";
    }
  }

  if (typeof body?.is_featured === "boolean") {
    updates.is_featured = body.is_featured;
  }

  if (Object.keys(updates).length > 0) {
    const { error } = await admin
      .from("seller_profiles")
      .update(updates)
      .eq("id", sellerId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    if (updates.status === "approved") {
      await admin
        .from("seller_documents")
        .update({
          verification_status: "verified",
          reviewed_by: ctx.userId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("seller_id", sellerId)
        .eq("verification_status", "pending");

      await admin
        .from("seller_bank_accounts")
        .update({ verification_status: "verified" })
        .eq("seller_id", sellerId)
        .eq("verification_status", "pending");
    }

    // If seller suspended/rejected, unpublish their products
    if (updates.status === "suspended" || updates.status === "rejected") {
      await admin
        .from("products")
        .update({ is_published: false })
        .eq("seller_id", sellerId);
    }

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: `seller_${String(updates.status ?? "updated")}`,
      entityType: "seller_profile",
      entityId: sellerId,
      oldValues: { status: seller.status, is_featured: seller.is_featured },
      newValues: updates,
    });

    if (updates.status && seller.email) {
      await sendTransactionalEmail({
        to: seller.email,
        subject: `Daily Drop Seller Application Update: ${String(updates.status).replaceAll("_", " ")}`,
        html: `<p>Hello ${seller.store_name},</p><p>Your Daily Drop seller account status is now <strong>${String(updates.status).replaceAll("_", " ")}</strong>.</p>`,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
