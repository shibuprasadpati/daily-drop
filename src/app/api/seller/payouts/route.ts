import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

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

  const { data: seller } = await supabase
    .from("seller_profiles")
    .select("id, status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!seller || seller.status !== "approved") {
    return NextResponse.json({ error: "Seller account not approved" }, { status: 403 });
  }

  const { data: bank } = await supabase
    .from("seller_bank_accounts")
    .select("id, verification_status")
    .eq("seller_id", seller.id)
    .eq("is_primary", true)
    .maybeSingle();

  const { data: availableRows } = await admin
    .from("seller_earnings")
    .select("id, net_payable_amount")
    .eq("seller_id", seller.id)
    .eq("status", "available");

  const availableAmount = (availableRows ?? []).reduce(
    (sum, r) => sum + Number(r.net_payable_amount || 0),
    0
  );

  const { data: paySetting } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "payment_config")
    .maybeSingle();

  const minPayout = Number(
    (paySetting?.value as { minimum_payout_amount?: number } | null)?.minimum_payout_amount ?? 500
  );

  if (availableAmount < minPayout) {
    return NextResponse.json(
      { error: `Minimum payout threshold is ₹${minPayout}. Available balance: ₹${availableAmount.toFixed(2)}.` },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const payoutNumber = `PAY-${Date.now().toString().slice(-8)}`;

  const { data: payout, error } = await admin
    .from("seller_payouts")
    .insert({
      payout_number: payoutNumber,
      seller_id: seller.id,
      bank_account_id: bank?.id ?? null,
      amount: availableAmount,
      status: "requested",
      settlement_mode: "manual_neft_imps",
      notes: typeof body?.notes === "string" ? body.notes : null,
      initiated_by: user.id,
    })
    .select("id, payout_number, amount")
    .single();

  if (error || !payout) {
    return NextResponse.json({ error: error?.message || "Failed to request payout" }, { status: 500 });
  }

  const earningIds = (availableRows ?? []).map((r) => r.id);
  if (earningIds.length > 0) {
    await admin
      .from("seller_earnings")
      .update({ status: "payout_requested" })
      .in("id", earningIds);
  }

  await admin.from("payout_events").insert({
    payout_id: payout.id,
    event_type: "payout_requested",
    status: "requested",
    actor_id: user.id,
    notes: "Seller requested manual NEFT/IMPS settlement payout",
  });

  return NextResponse.json({ payout }, { status: 201 });
}
