import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyShiprocketWebhookToken } from "@/lib/shipping/shiprocket";

export async function POST(request: NextRequest) {
  const token = request.headers.get("x-api-key");
  if (!verifyShiprocketWebhookToken(token)) {
    return NextResponse.json({ error: "Invalid Shiprocket webhook token" }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const payload = (await request.json().catch(() => null)) as {
    awb?: string;
    current_status?: string;
    etd?: string;
  } | null;

  if (!payload?.awb) {
    return NextResponse.json({ ok: true });
  }

  const rawStatus = (payload.current_status || "").toLowerCase();
  let mappedShipmentStatus = "in_transit";
  let mappedSubOrderStatus = "shipped";

  if (rawStatus.includes("delivered") && !rawStatus.includes("rto")) {
    mappedShipmentStatus = "delivered";
    mappedSubOrderStatus = "delivered";
  } else if (rawStatus.includes("out for delivery")) {
    mappedShipmentStatus = "out_for_delivery";
    mappedSubOrderStatus = "out_for_delivery";
  } else if (rawStatus.includes("cancel")) {
    mappedShipmentStatus = "cancelled";
    mappedSubOrderStatus = "cancelled";
  } else if (rawStatus.includes("rto")) {
    mappedShipmentStatus = "rto_initiated";
  }

  const { data: shipment } = await admin
    .from("shipments")
    .update({
      status: mappedShipmentStatus,
      last_tracking_payload: payload,
      ...(mappedShipmentStatus === "delivered"
        ? { delivered_at: new Date().toISOString() }
        : {}),
    })
    .eq("awb_code", payload.awb)
    .select("id, seller_order_id")
    .maybeSingle();

  if (shipment) {
    await admin
      .from("seller_orders")
      .update({
        status: mappedSubOrderStatus,
        ...(mappedSubOrderStatus === "delivered"
          ? { delivered_at: new Date().toISOString() }
          : {}),
      })
      .eq("id", shipment.seller_order_id);

    if (mappedSubOrderStatus === "delivered") {
      await admin
        .from("seller_earnings")
        .update({ status: "available", available_at: new Date().toISOString() })
        .eq("seller_order_id", shipment.seller_order_id)
        .eq("status", "pending_settlement");
    }
  }

  return NextResponse.json({ ok: true });
}
