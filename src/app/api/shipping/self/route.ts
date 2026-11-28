import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sendTransactionalEmail } from "@/lib/email/mailer";

const selfShipSchema = z.object({
  seller_order_id: z.string().uuid(),
  courier_name: z.string().trim().min(2).max(100),
  tracking_id: z.string().trim().min(3).max(100),
  tracking_url: z.string().url().nullable().optional(),
  expected_delivery_date: z.string().nullable().optional(),
  status: z.enum([
    "pickup_scheduled",
    "in_transit",
    "out_for_delivery",
    "delivered",
  ]),
});

export async function POST(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const parsed = selfShipSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid shipment payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { data: so } = await admin
    .from("seller_orders")
    .select("id, order_id, sub_order_number, owner_type, seller_id, order:orders(customer_id, order_number, customer:profiles(email))")
    .eq("id", d.seller_order_id)
    .maybeSingle();

  if (!so) return NextResponse.json({ error: "Sub-order not found" }, { status: 404 });

  const isOrderAdmin = hasAdminAccess(ctx, "order_manager");
  const isOwnerSeller = ctx.seller?.id && so.seller_id === ctx.seller.id;

  if (!isOrderAdmin && !isOwnerSeller) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: existingShipment } = await admin
    .from("shipments")
    .select("id")
    .eq("seller_order_id", so.id)
    .maybeSingle();

  if (existingShipment) {
    await admin
      .from("shipments")
      .update({
        fulfillment_mode: "self_managed",
        courier_name: d.courier_name,
        tracking_id: d.tracking_id,
        tracking_url: d.tracking_url ?? null,
        expected_delivery_date: d.expected_delivery_date ?? null,
        status: d.status,
        shipped_at: d.status === "in_transit" ? new Date().toISOString() : undefined,
        delivered_at: d.status === "delivered" ? new Date().toISOString() : undefined,
      })
      .eq("id", existingShipment.id);
  } else {
    const { data: created } = await admin
      .from("shipments")
      .insert({
        order_id: so.order_id,
        seller_order_id: so.id,
        fulfillment_mode: "self_managed",
        courier_name: d.courier_name,
        tracking_id: d.tracking_id,
        tracking_url: d.tracking_url ?? null,
        expected_delivery_date: d.expected_delivery_date ?? null,
        status: d.status,
        shipped_at: new Date().toISOString(),
        delivered_at: d.status === "delivered" ? new Date().toISOString() : null,
      })
      .select("id")
      .single();

    if (created) {
      const { data: items } = await admin
        .from("order_items")
        .select("id, quantity")
        .eq("seller_order_id", so.id);
      if (items && items.length > 0) {
        await admin.from("shipment_items").insert(
          items.map((it) => ({
            shipment_id: created.id,
            order_item_id: it.id,
            quantity: it.quantity,
          }))
        );
      }
    }
  }

  const mappedSubStatus =
    d.status === "delivered"
      ? "delivered"
      : d.status === "out_for_delivery"
        ? "out_for_delivery"
        : "shipped";

  await admin
    .from("seller_orders")
    .update({
      fulfillment_mode: "self_managed",
      status: mappedSubStatus,
      ...(mappedSubStatus === "delivered" ? { delivered_at: new Date().toISOString() } : {}),
    })
    .eq("id", so.id);

  if (mappedSubStatus === "delivered") {
    await admin
      .from("seller_earnings")
      .update({ status: "available", available_at: new Date().toISOString() })
      .eq("seller_order_id", so.id)
      .eq("status", "pending_settlement");
  }

  const parentOrder = Array.isArray(so.order) ? so.order[0] : so.order;
  const cust = Array.isArray(parentOrder?.customer)
    ? parentOrder?.customer[0]
    : parentOrder?.customer;

  if (cust?.email) {
    await sendTransactionalEmail({
      to: cust.email,
      subject: `Shipment Update for ${so.sub_order_number}`,
      html: `<p>Your package <strong>${so.sub_order_number}</strong> has been updated via <strong>${d.courier_name}</strong> (Tracking: ${d.tracking_id}). Status: ${d.status}.</p>`,
    });
  }

  return NextResponse.json({ ok: true });
}
