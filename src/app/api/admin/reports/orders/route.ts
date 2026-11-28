import { NextResponse } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "finance_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { data: orders } = await admin
    .from("orders")
    .select("order_number, payment_method, payment_status, order_status, subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount, placed_at")
    .order("placed_at", { ascending: false })
    .limit(1000);

  const header = [
    "order_number",
    "payment_method",
    "payment_status",
    "order_status",
    "subtotal_inr",
    "discount_inr",
    "shipping_inr",
    "gst_inr",
    "total_inr",
    "placed_at",
  ].join(",");

  const rows = (orders ?? []).map((o) =>
    [
      o.order_number,
      o.payment_method,
      o.payment_status,
      o.order_status,
      o.subtotal_amount,
      o.discount_amount,
      o.shipping_amount,
      o.tax_amount,
      o.total_amount,
      o.placed_at,
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="daily-drop-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
