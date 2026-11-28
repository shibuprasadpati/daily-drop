import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: order } = await admin
    .from("orders")
    .select("id, customer_id, order_status, payment_status")
    .eq("id", id)
    .eq("customer_id", user.id)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  if (!["pending_payment", "confirmed", "processing"].includes(order.order_status)) {
    return NextResponse.json(
      { error: "Order has already shipped and cannot be cancelled directly." },
      { status: 400 }
    );
  }

  await admin.rpc("release_order_inventory", {
    p_order_id: order.id,
    p_new_order_status: "cancelled",
    p_new_payment_status: order.payment_status === "paid" ? "refunded" : "failed",
    p_failure_reason: "Cancelled by customer prior to dispatch",
  });

  return NextResponse.json({ ok: true });
}
