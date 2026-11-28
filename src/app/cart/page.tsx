import { StoreShell } from "@/components/layout/StoreShell";
import { CartClient, type CartItemView } from "@/components/checkout/CartClient";
import { getCurrentUserContext } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "Shopping Bag" };

export default async function CartPage() {
  const userCtx = await getCurrentUserContext();
  const supabase = await createSupabaseServerClient();

  let items: CartItemView[] = [];
  if (userCtx && supabase) {
    const { data: cart } = await supabase
      .from("carts")
      .select(
        `
        id,
        items:cart_items(
          id, quantity,
          product:products(
            id, title, slug, ownership_type,
            seller:seller_profiles(id, store_name),
            images:product_images(public_url, is_primary)
          ),
          variant:product_variants(id, title, sku, mrp, selling_price, discounted_price)
        )
      `
      )
      .eq("user_id", userCtx.userId)
      .maybeSingle();

    items = ((cart?.items ?? []) as unknown as CartItemView[]).filter(
      (i) => i.product && i.variant
    );
  }

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <h1 className="mb-8 font-serif text-3xl font-semibold text-ink">
          Shopping Bag
        </h1>
        <CartClient items={items} isSignedIn={Boolean(userCtx)} />
      </div>
    </StoreShell>
  );
}
