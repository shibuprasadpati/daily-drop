import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const createReturnSchema = z.object({
  order_id: z.string().uuid(),
  seller_order_id: z.string().uuid(),
  reason: z.string().trim().min(3).max(200),
  description: z.string().trim().max(1500).optional(),
  items: z
    .array(
      z.object({
        order_item_id: z.string().uuid(),
        quantity: z.number().int().min(1),
      })
    )
    .min(1),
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
  const parsed = createReturnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid return request" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { data: so } = await admin
    .from("seller_orders")
    .select("id, order_id, status, delivered_at, order:orders!inner(customer_id)")
    .eq("id", d.seller_order_id)
    .eq("order_id", d.order_id)
    .maybeSingle();

  const ord = Array.isArray(so?.order) ? so?.order[0] : so?.order;
  if (!so || ord?.customer_id !== user.id) {
    return NextResponse.json({ error: "Sub-order not found" }, { status: 404 });
  }
  if (so.status !== "delivered") {
    return NextResponse.json(
      { error: "Returns can only be requested after delivery." },
      { status: 400 }
    );
  }

  const { data: orderItems } = await admin
    .from("order_items")
    .select("id, quantity, line_total, is_returnable_snapshot, return_window_days_snapshot")
    .eq("seller_order_id", so.id);

  const itemMap = new Map((orderItems ?? []).map((i) => [i.id, i]));
  const returnItemsPayload: Array<{
    order_item_id: string;
    quantity: number;
    refund_amount: number;
  }> = [];

  for (const reqItem of d.items) {
    const oi = itemMap.get(reqItem.order_item_id);
    if (!oi || !oi.is_returnable_snapshot) {
      return NextResponse.json(
        { error: "Selected item is non-returnable." },
        { status: 400 }
      );
    }
    if (reqItem.quantity > oi.quantity) {
      return NextResponse.json(
        { error: "Return quantity exceeds purchased quantity." },
        { status: 400 }
      );
    }
    if (so.delivered_at) {
      const deadline =
        new Date(so.delivered_at).getTime() +
        oi.return_window_days_snapshot * 86400_000;
      if (Date.now() > deadline) {
        return NextResponse.json(
          { error: `The ${oi.return_window_days_snapshot}-day return window has expired.` },
          { status: 400 }
        );
      }
    }

    const perUnit = Number(oi.line_total) / oi.quantity;
    returnItemsPayload.push({
      order_item_id: oi.id,
      quantity: reqItem.quantity,
      refund_amount: Math.round(perUnit * reqItem.quantity * 100) / 100,
    });
  }

  const returnNumber = `RET-${Date.now().toString().slice(-8)}`;
  const { data: createdReturn, error } = await admin
    .from("returns")
    .insert({
      return_number: returnNumber,
      order_id: d.order_id,
      seller_order_id: d.seller_order_id,
      customer_id: user.id,
      reason: d.reason,
      description: d.description || null,
      status: "requested",
    })
    .select("id, return_number")
    .single();

  if (error || !createdReturn) {
    return NextResponse.json({ error: error?.message || "Failed" }, { status: 500 });
  }

  await admin.from("return_items").insert(
    returnItemsPayload.map((ri) => ({
      return_id: createdReturn.id,
      ...ri,
    }))
  );

  await admin
    .from("seller_orders")
    .update({ status: "return_requested" })
    .eq("id", d.seller_order_id);

  return NextResponse.json(createdReturn, { status: 201 });
}
