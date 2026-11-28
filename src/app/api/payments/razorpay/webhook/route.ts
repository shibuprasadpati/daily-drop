import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";

export async function POST(request: NextRequest) {
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  const eventIdHeader = request.headers.get("x-razorpay-event-id");

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Malformed JSON" }, { status: 400 });
  }

  const eventType = String(payload.event || "unknown");
  const paymentEntity = ((payload.payload as Record<string, unknown> | undefined)?.payment as {
    entity?: { id?: string; order_id?: string; error_description?: string };
  } | undefined)?.entity;

  const refundEntity = ((payload.payload as Record<string, unknown> | undefined)?.refund as {
    entity?: { id?: string; payment_id?: string; status?: string };
  } | undefined)?.entity;

  const providerEventId =
    eventIdHeader ||
    `rzp_${eventType}_${paymentEntity?.id || refundEntity?.id || Date.now()}`;

  // Idempotent event check
  const { data: existingEvent } = await admin
    .from("payment_events")
    .select("id")
    .eq("provider_event_id", providerEventId)
    .maybeSingle();

  if (existingEvent) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  let matchedPaymentId: string | null = null;
  let matchedOrderId: string | null = null;

  if (paymentEntity?.order_id) {
    const { data: payment } = await admin
      .from("payments")
      .select("id, order_id")
      .eq("provider_order_id", paymentEntity.order_id)
      .maybeSingle();
    matchedPaymentId = payment?.id ?? null;
    matchedOrderId = payment?.order_id ?? null;
  }

  await admin.from("payment_events").insert({
    payment_id: matchedPaymentId,
    order_id: matchedOrderId,
    provider: "razorpay",
    provider_event_id: providerEventId,
    event_type: eventType,
    signature_verified: true,
    payload,
    processed_at: new Date().toISOString(),
  });

  if (eventType === "payment.captured" && matchedOrderId) {
    await admin.rpc("finalize_order_payment", {
      p_order_id: matchedOrderId,
      p_provider_payment_id: paymentEntity?.id ?? null,
    });
  } else if (eventType === "payment.failed" && matchedOrderId) {
    await admin.rpc("release_order_inventory", {
      p_order_id: matchedOrderId,
      p_new_order_status: "cancelled",
      p_new_payment_status: "failed",
      p_failure_reason: paymentEntity?.error_description || "Payment failed at Razorpay",
    });
  } else if (eventType === "refund.processed" && refundEntity?.id) {
    await admin
      .from("refunds")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("provider_refund_id", refundEntity.id);
  }

  return NextResponse.json({ ok: true });
}
