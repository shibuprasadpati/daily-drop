import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const addCartSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid(),
  quantity: z.number().int().min(1).max(50).default(1),
});

const patchCartSchema = z.object({
  item_id: z.string().uuid(),
  quantity: z.number().int().min(0).max(50),
});

async function getOrCreateCartId(
  supabase: NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>,
  userId: string
) {
  const { data: existing } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data: created, error } = await supabase
    .from("carts")
    .insert({ user_id: userId })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error("Could not initialize cart");
  }
  return created.id;
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ items: [] });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: cart } = await supabase
    .from("carts")
    .select(
      `
      id, coupon_code,
      items:cart_items(
        id, quantity, product_id, variant_id,
        product:products(
          id, title, slug, ownership_type, seller_id, category_id, gst_rate, is_published, approval_status,
          seller:seller_profiles(id, store_name, store_slug),
          images:product_images(public_url, is_primary, display_order)
        ),
        variant:product_variants(
          id, title, sku, size, color, mrp, selling_price, discounted_price, is_active,
          inventory(stock_quantity, reserved_quantity)
        )
      )
    `
    )
    .eq("user_id", user.id)
    .maybeSingle();

  return NextResponse.json({ cart: cart ?? null });
}

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = addCartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid cart item payload" }, { status: 400 });
  }

  // Verify variant is published, approved, and has stock
  const { data: variant } = await supabase
    .from("product_variants")
    .select(
      `
      id, product_id, is_active,
      product:products(id, is_published, approval_status),
      inventory(stock_quantity, reserved_quantity)
    `
    )
    .eq("id", parsed.data.variant_id)
    .eq("product_id", parsed.data.product_id)
    .maybeSingle();

  const prod = Array.isArray(variant?.product) ? variant?.product[0] : variant?.product;
  const inv = Array.isArray(variant?.inventory) ? variant?.inventory[0] : variant?.inventory;
  const available = inv ? inv.stock_quantity - inv.reserved_quantity : 0;

  if (!variant || !variant.is_active || !prod?.is_published || prod.approval_status !== "approved") {
    return NextResponse.json({ error: "Product variant is unavailable" }, { status: 404 });
  }
  if (available < parsed.data.quantity) {
    return NextResponse.json(
      { error: `Only ${Math.max(0, available)} unit(s) available in stock` },
      { status: 409 }
    );
  }

  const cartId = await getOrCreateCartId(supabase, user.id);

  const { data: existingItem } = await supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("cart_id", cartId)
    .eq("variant_id", parsed.data.variant_id)
    .maybeSingle();

  if (existingItem) {
    const nextQty = Math.min(50, existingItem.quantity + parsed.data.quantity);
    if (nextQty > available) {
      return NextResponse.json(
        { error: `Only ${available} unit(s) available in stock` },
        { status: 409 }
      );
    }
    await supabase
      .from("cart_items")
      .update({ quantity: nextQty })
      .eq("id", existingItem.id);
  } else {
    await supabase.from("cart_items").insert({
      cart_id: cartId,
      product_id: parsed.data.product_id,
      variant_id: parsed.data.variant_id,
      quantity: parsed.data.quantity,
    });
  }

  return NextResponse.json({ ok: true });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = patchCartSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  if (parsed.data.quantity === 0) {
    await supabase.from("cart_items").delete().eq("id", parsed.data.item_id);
    return NextResponse.json({ ok: true });
  }

  const { data: item } = await supabase
    .from("cart_items")
    .select("id, variant_id")
    .eq("id", parsed.data.item_id)
    .maybeSingle();

  if (!item) return NextResponse.json({ error: "Cart item not found" }, { status: 404 });

  const { data: inv } = await supabase
    .from("inventory")
    .select("stock_quantity, reserved_quantity")
    .eq("variant_id", item.variant_id)
    .maybeSingle();

  const available = inv ? inv.stock_quantity - inv.reserved_quantity : 0;
  if (parsed.data.quantity > available) {
    return NextResponse.json(
      { error: `Only ${Math.max(0, available)} unit(s) available` },
      { status: 409 }
    );
  }

  await supabase
    .from("cart_items")
    .update({ quantity: parsed.data.quantity })
    .eq("id", parsed.data.item_id);

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const itemId = new URL(request.url).searchParams.get("itemId");
  if (!itemId) return NextResponse.json({ error: "Missing itemId" }, { status: 400 });

  await supabase.from("cart_items").delete().eq("id", itemId);
  return NextResponse.json({ ok: true });
}
