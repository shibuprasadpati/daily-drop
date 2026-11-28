import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createRazorpayOrder } from "@/lib/payments/razorpay";
import { isRazorpayConfigured } from "@/lib/env";

export async function POST(request: NextRequest) {
  if (!isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error:
          "Razorpay is not configured on this server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
      },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const orderId = body?.order_id as string | undefined;
  if (!orderId) {
    return NextResponse.json({ error: "Missing order_id" }, { status: 400 });
  }

  const { data: order } = await admin
    .from("orders")
    .select("id, order_number, customer_id, total_amount, payment_method, payment_status")
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.payment_method !== "razorpay") {
    return NextResponse.json({ error: "Order is not a Razorpay order" }, { status: 400 });
  }
  if (order.payment_status === "paid") {
    return NextResponse.json({ error: "Order is already paid" }, { status: 409 });
  }

  // Create Razorpay order using authoritative server total_amount
  const rzpOrder = await createRazorpayOrder({
    amountInr: Number(order.total_amount),
    receipt: order.order_number,
    notes: {
      daily_drop_order_id: order.id,
      order_number: order.order_number,
    },
  });

  await admin
    .from("payments")
    .update({ provider_order_id: rzpOrder.id })
    .eq("order_id", order.id);

  return NextResponse.json({
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    orderNumber: order.order_number,
  });
}
