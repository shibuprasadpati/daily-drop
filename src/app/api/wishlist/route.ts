import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const toggleWishlistSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
});

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = toggleWishlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid wishlist payload" }, { status: 400 });
  }

  let { data: wishlist } = await supabase
    .from("wishlists")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!wishlist) {
    const { data: created } = await supabase
      .from("wishlists")
      .insert({ user_id: user.id })
      .select("id")
      .single();
    wishlist = created;
  }

  if (!wishlist) {
    return NextResponse.json({ error: "Could not access wishlist" }, { status: 500 });
  }

  let query = supabase
    .from("wishlist_items")
    .select("id")
    .eq("wishlist_id", wishlist.id)
    .eq("product_id", parsed.data.product_id);

  if (parsed.data.variant_id) {
    query = query.eq("variant_id", parsed.data.variant_id);
  } else {
    query = query.is("variant_id", null);
  }

  const { data: existing } = await query.maybeSingle();

  if (existing) {
    await supabase.from("wishlist_items").delete().eq("id", existing.id);
    return NextResponse.json({ added: false });
  }

  await supabase.from("wishlist_items").insert({
    wishlist_id: wishlist.id,
    product_id: parsed.data.product_id,
    variant_id: parsed.data.variant_id ?? null,
  });

  return NextResponse.json({ added: true });
}
