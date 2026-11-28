import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";

export async function PATCH(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "order_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const sellerOrderId = body?.seller_order_id as string | undefined;

  if (!sellerOrderId) {
    return NextResponse.json({ error: "Missing seller_order_id" }, { status: 400 });
  }

  // Reconcile COD settlement so seller earnings become available after delivery
  if (body?.action === "reconcile_cod") {
    const { data: so } = await admin
      .from("seller_orders")
      .select("id, order_id, status")
      .eq("id", sellerOrderId)
      .maybeSingle();

    if (!so) return NextResponse.json({ error: "Sub-order not found" }, { status: 404 });

    await admin
      .from("seller_orders")
      .update({
        cod_reconciled: true,
        cod_reconciled_at: new Date().toISOString(),
      })
      .eq("id", sellerOrderId);

    await admin
      .from("payments")
      .update({ status: "paid", verified_at: new Date().toISOString() })
      .eq("order_id", so.order_id)
      .eq("payment_method", "cod");

    await admin
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", so.order_id);

    await admin
      .from("seller_earnings")
      .update({
        status: "available",
        available_at: new Date().toISOString(),
      })
      .eq("seller_order_id", sellerOrderId)
      .eq("status", "cod_pending_reconciliation");

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "reconcile_cod_order",
      entityType: "seller_order",
      entityId: sellerOrderId,
    });

    return NextResponse.json({ ok: true });
  }

  // Update sub-order status & release prepaid seller earnings on delivery
  if (typeof body?.status === "string") {
    const allowed = [
      "confirmed",
      "packed",
      "shipped",
      "out_for_delivery",
      "delivered",
      "cancelled",
    ];
    if (!allowed.includes(body.status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const updates: Record<string, unknown> = { status: body.status };
    if (body.status === "delivered") {
      updates.delivered_at = new Date().toISOString();
    }

    const { data: so } = await admin
      .from("seller_orders")
      .update(updates)
      .eq("id", sellerOrderId)
      .select("id, order_id")
      .single();

    if (so && body.status === "delivered") {
      // Mark prepaid pending_settlement earnings as available
      await admin
        .from("seller_earnings")
        .update({ status: "available", available_at: new Date().toISOString() })
        .eq("seller_order_id", sellerOrderId)
        .eq("status", "pending_settlement");

      // Sync parent order status when all sub-orders are delivered
      const { data: siblings } = await admin
        .from("seller_orders")
        .select("status")
        .eq("order_id", so.order_id);

      const allDelivered = (siblings ?? []).every((s) => s.status === "delivered");
      await admin
        .from("orders")
        .update({
          order_status: allDelivered ? "delivered" : "partially_delivered",
        })
        .eq("id", so.order_id);
    }

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "update_sub_order_status",
      entityType: "seller_order",
      entityId: sellerOrderId,
      newValues: { status: body.status },
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "No valid action provided" }, { status: 400 });
}
