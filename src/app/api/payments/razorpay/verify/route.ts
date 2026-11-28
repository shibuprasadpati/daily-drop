import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { verifyRazorpayPaymentSignature } from "@/lib/payments/razorpay";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { formatINR } from "@/lib/utils/format";

const verifySchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification payload" }, { status: 400 });
  }

  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    parsed.data;

  const { data: payment } = await admin
    .from("payments")
    .select("id, order_id, provider_order_id, amount, status")
    .eq("order_id", order_id)
    .maybeSingle();

  const { data: order } = await admin
    .from("orders")
    .select("id, order_number, customer_id, total_amount")
    .eq("id", order_id)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (!payment || !order || payment.provider_order_id !== razorpay_order_id) {
    return NextResponse.json({ error: "Order payment mismatch" }, { status: 400 });
  }

  const validSig = verifyRazorpayPaymentSignature({
    razorpayOrderId: razorpay_order_id,
    razorpayPaymentId: razorpay_payment_id,
    razorpaySignature: razorpay_signature,
  });

  if (!validSig) {
    await admin.from("payment_events").insert({
      payment_id: payment.id,
      order_id: order.id,
      provider: "razorpay",
      provider_event_id: `verify_failed_${razorpay_payment_id}`,
      event_type: "signature_verification_failed",
      signature_verified: false,
      payload: body,
    });
    return NextResponse.json(
      { error: "Payment signature verification failed" },
      { status: 400 }
    );
  }

  // Record verified payment event idempotently
  await admin.from("payment_events").upsert(
    {
      payment_id: payment.id,
      order_id: order.id,
      provider: "razorpay",
      provider_event_id: `verify_${razorpay_payment_id}`,
      event_type: "payment.verified",
      signature_verified: true,
      payload: body,
      processed_at: new Date().toISOString(),
    },
    { onConflict: "provider_event_id" }
  );

  await admin.rpc("finalize_order_payment", {
    p_order_id: order.id,
    p_provider_payment_id: razorpay_payment_id,
  });

  if (user.email) {
    await sendTransactionalEmail({
      to: user.email,
      subject: `Payment Confirmed for Order ${order.order_number}`,
      html: `<p>Your Razorpay payment of <strong>${formatINR(order.total_amount)}</strong> for Daily Drop order <strong>${order.order_number}</strong> is verified.</p>`,
    });
  }

  return NextResponse.json({ verified: true, orderId: order.id });
}
