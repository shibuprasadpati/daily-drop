import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";
import { createRazorpayRefund } from "@/lib/payments/razorpay";

export async function POST(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "finance_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const action = body?.action as string;

  if (action === "create_commission_rule") {
    const { data, error } = await admin
      .from("commission_rules")
      .insert({
        scope: body.scope,
        category_id: body.scope === "category" ? body.category_id : null,
        seller_id: body.scope === "seller" ? body.seller_id : null,
        commission_type: body.commission_type,
        rate: Number(body.rate),
        priority: Number(body.priority ?? 0),
        is_active: true,
        created_by: ctx.userId,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "create_commission_rule",
      entityType: "commission_rule",
      entityId: data.id,
      newValues: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (action === "settle_payout") {
    const payoutId = body.payout_id as string;
    const reference = String(body.settlement_reference || "").trim();
    if (!payoutId || !reference) {
      return NextResponse.json(
        { error: "Settlement UTR/reference number is required before marking payout completed." },
        { status: 400 }
      );
    }

    const { data: payout, error } = await admin
      .from("seller_payouts")
      .update({
        status: "completed",
        settlement_reference: reference,
        completed_at: new Date().toISOString(),
      })
      .eq("id", payoutId)
      .select("*")
      .single();

    if (error || !payout) {
      return NextResponse.json({ error: error?.message || "Payout not found" }, { status: 404 });
    }

    await admin
      .from("seller_earnings")
      .update({ status: "paid" })
      .eq("seller_id", payout.seller_id)
      .eq("status", "payout_requested");

    await admin.from("settlement_ledger").insert({
      seller_id: payout.seller_id,
      payout_id: payout.id,
      entry_type: "payout_debit",
      direction: "debit",
      amount: payout.amount,
      reference_code: reference,
      description: `Settled payout ${payout.payout_number} (Ref: ${reference})`,
    });

    await admin.from("payout_events").insert({
      payout_id: payout.id,
      event_type: "payout_completed",
      status: "completed",
      actor_id: ctx.userId,
      notes: `Manual settlement verified with reference ${reference}`,
    });

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "complete_seller_payout",
      entityType: "seller_payout",
      entityId: payout.id,
      newValues: { settlement_reference: reference, amount: payout.amount },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "process_refund") {
    const returnId = body.return_id as string;
    const decision = body.decision as "approved" | "rejected";
    if (!returnId) return NextResponse.json({ error: "Missing return_id" }, { status: 400 });

    const { data: ret } = await admin
      .from("returns")
      .select("*, items:return_items(*), order:orders(*, payments(*))")
      .eq("id", returnId)
      .maybeSingle();

    if (!ret) return NextResponse.json({ error: "Return not found" }, { status: 404 });

    if (decision === "rejected") {
      await admin
        .from("returns")
        .update({
          status: "rejected",
          admin_notes: body.admin_notes || "Return rejected after review",
          reviewed_by: ctx.userId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", returnId);
      return NextResponse.json({ ok: true });
    }

    const totalRefund = ((ret.items ?? []) as Array<{ refund_amount: number }>).reduce(
      (s, i) => s + Number(i.refund_amount || 0),
      0
    );

    const ord = Array.isArray(ret.order) ? ret.order[0] : ret.order;
    const payments = (ord?.payments ?? []) as Array<{
      id: string;
      provider: string;
      provider_payment_id: string | null;
      status: string;
    }>;
    const paidRazorpay = payments.find(
      (p) => p.provider === "razorpay" && p.provider_payment_id && p.status === "paid"
    );

    const refundNumber = `RFD-${Date.now().toString().slice(-8)}`;
    let providerRefundId: string | null = null;
    let refundStatus: "initiated" | "completed" | "failed" = "initiated";
    let provider: "razorpay" | "manual_bank" = "manual_bank";

    if (paidRazorpay?.provider_payment_id) {
      provider = "razorpay";
      try {
        const rzpRefund = await createRazorpayRefund({
          paymentId: paidRazorpay.provider_payment_id,
          amountInr: totalRefund,
          notes: { return_number: ret.return_number },
        });
        providerRefundId = rzpRefund.id;
        // Mark completed only if Razorpay immediately confirms processed status
        refundStatus = rzpRefund.status === "processed" ? "completed" : "initiated";
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? `Razorpay refund failed: ${err.message}`
                : "Razorpay refund API error",
          },
          { status: 502 }
        );
      }
    } else if (body.confirm_manual_transfer === true) {
      refundStatus = "completed";
    }

    await admin.from("refunds").insert({
      return_id: ret.id,
      order_id: ret.order_id,
      payment_id: paidRazorpay?.id ?? null,
      refund_number: refundNumber,
      provider,
      provider_refund_id: providerRefundId,
      amount: totalRefund,
      status: refundStatus,
      reason: ret.reason,
      processed_by: ctx.userId,
      completed_at: refundStatus === "completed" ? new Date().toISOString() : null,
    });

    await admin
      .from("returns")
      .update({
        status: refundStatus === "completed" ? "refunded" : "refund_initiated",
        admin_notes: body.admin_notes || null,
        reviewed_by: ctx.userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", returnId);

    // Deduct from seller earnings if applicable
    if (ret.seller_order_id) {
      await admin
        .from("seller_earnings")
        .update({ refund_deduction: totalRefund })
        .eq("seller_order_id", ret.seller_order_id);
    }

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "approve_return_refund",
      entityType: "return",
      entityId: returnId,
      newValues: { refundNumber, totalRefund, refundStatus, provider },
    });

    return NextResponse.json({ ok: true, refundStatus, refundNumber });
  }

  return NextResponse.json({ error: "Unsupported finance action" }, { status: 400 });
}
