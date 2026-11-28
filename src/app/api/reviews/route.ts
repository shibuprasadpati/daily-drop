import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const reviewSchema = z.object({
  product_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  body: z.string().trim().min(5, "Review must be at least 5 characters").max(2000),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid review" },
      { status: 400 }
    );
  }

  // Check if user has a verified purchase for this product
  const { data: purchasedItem } = await supabase
    .from("order_items")
    .select("id, orders!inner(customer_id, payment_status)")
    .eq("product_id", parsed.data.product_id)
    .eq("orders.customer_id", user.id)
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("reviews").upsert(
    {
      product_id: parsed.data.product_id,
      user_id: user.id,
      order_item_id: purchasedItem?.id ?? null,
      rating: parsed.data.rating,
      title: parsed.data.title || null,
      body: parsed.data.body,
      is_verified_purchase: Boolean(purchasedItem),
      is_approved: true,
    },
    { onConflict: "product_id,user_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
