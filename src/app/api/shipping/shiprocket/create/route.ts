import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getServerEnv, isShiprocketConfigured } from "@/lib/env";
import {
  assignShiprocketAwb,
  createShiprocketOrder,
  generateShiprocketLabel,
  generateShiprocketManifest,
  generateShiprocketPickup,
} from "@/lib/shipping/shiprocket";

export async function POST(request: NextRequest) {
  if (!isShiprocketConfigured()) {
    return NextResponse.json(
      {
        error:
          "Shiprocket credentials are not configured. Set SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD on the server.",
      },
      { status: 503 }
    );
  }

  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const sellerOrderId = body?.seller_order_id as string | undefined;
  if (!sellerOrderId) {
    return NextResponse.json({ error: "Missing seller_order_id" }, { status: 400 });
  }

  const { data: so } = await admin
    .from("seller_orders")
    .select(
      `
      *,
      seller:seller_profiles(shiprocket_pickup_location),
      order:orders(*, customer:profiles(email)),
      items:order_items(*)
    `
    )
    .eq("id", sellerOrderId)
    .maybeSingle();

  if (!so) return NextResponse.json({ error: "Sub-order not found" }, { status: 404 });

  const isOrderAdmin = hasAdminAccess(ctx, "order_manager");
  const isOwnerSeller = ctx.seller?.id && so.seller_id === ctx.seller.id;
  if (!isOrderAdmin && !isOwnerSeller) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parentOrder = Array.isArray(so.order) ? so.order[0] : so.order;
  const cust = Array.isArray(parentOrder?.customer)
    ? parentOrder?.customer[0]
    : parentOrder?.customer;
  const sellerObj = Array.isArray(so.seller) ? so.seller[0] : so.seller;
  const addr = (parentOrder?.shipping_address_snapshot ?? {}) as {
    full_name?: string;
    phone?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };

  const nameParts = (addr.full_name || "Customer").trim().split(/\s+/);
  const firstName = nameParts[0] || "Customer";
  const lastName = nameParts.slice(1).join(" ") || ".";

  const env = getServerEnv();
  const pickupLocation =
    sellerObj?.shiprocket_pickup_location || env.shiprocketPickupLocation;

  try {
    const srOrder = await createShiprocketOrder({
      order_id: so.sub_order_number,
      order_date: new Date(parentOrder.placed_at).toISOString().slice(0, 16).replace("T", " "),
      pickup_location: pickupLocation,
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: addr.address_line1 || "",
      billing_city: addr.city || "",
      billing_pincode: addr.pincode || "",
      billing_state: addr.state || "",
      billing_country: "India",
      billing_email: cust?.email || "noreply@dailydrop.in",
      billing_phone: addr.phone || "",
      shipping_is_billing: true,
      order_items: ((so.items ?? []) as Array<{
        product_title_snapshot: string;
        sku_snapshot: string;
        quantity: number;
        unit_price: number;
        hsn_sac_snapshot: string | null;
      }>).map((item) => ({
        name: item.product_title_snapshot,
        sku: item.sku_snapshot,
        units: item.quantity,
        selling_price: Number(item.unit_price),
        hsn: item.hsn_sac_snapshot || undefined,
      })),
      payment_method: parentOrder.payment_method === "cod" ? "COD" : "Prepaid",
      sub_total: Number(so.total_amount),
      length: 20,
      breadth: 15,
      height: 10,
      weight: 0.5,
    });

    const awbRes = await assignShiprocketAwb({ shipmentId: srOrder.shipment_id });
    const awbData = awbRes.response?.data;

    const [pickupRes, labelRes, manifestRes] = await Promise.allSettled([
      generateShiprocketPickup(srOrder.shipment_id),
      generateShiprocketLabel(srOrder.shipment_id),
      generateShiprocketManifest(srOrder.shipment_id),
    ]);

    const awbCode = awbData?.awb_code || null;
    const courierName = awbData?.courier_name || "Shiprocket Courier";
    const labelUrl =
      labelRes.status === "fulfilled" ? labelRes.value.label_url || null : null;
    const manifestUrl =
      manifestRes.status === "fulfilled"
        ? manifestRes.value.manifest_url || null
        : null;
    const pickupDate =
      pickupRes.status === "fulfilled"
        ? pickupRes.value.response?.pickup_scheduled_date || null
        : null;

    await admin.from("shipments").insert({
      order_id: so.order_id,
      seller_order_id: so.id,
      fulfillment_mode: "shiprocket",
      courier_name: courierName,
      tracking_id: awbCode,
      tracking_url: awbCode ? `https://shiprocket.co/tracking/${awbCode}` : null,
      shiprocket_order_id: String(srOrder.order_id),
      shiprocket_shipment_id: String(srOrder.shipment_id),
      awb_code: awbCode,
      label_url: labelUrl,
      manifest_url: manifestUrl,
      pickup_scheduled_date: pickupDate,
      status: "pickup_scheduled",
    });

    await admin
      .from("seller_orders")
      .update({ fulfillment_mode: "shiprocket", status: "packed" })
      .eq("id", so.id);

    return NextResponse.json({
      ok: true,
      shiprocket_order_id: srOrder.order_id,
      shipment_id: srOrder.shipment_id,
      awb_code: awbCode,
      label_url: labelUrl,
      manifest_url: manifestUrl,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Shiprocket shipment creation failed",
      },
      { status: 502 }
    );
  }
}
