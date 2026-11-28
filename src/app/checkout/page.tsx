import Link from "next/link";
import { StoreShell } from "@/components/layout/StoreShell";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata = { title: "Secure Checkout" };

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireAuth("/login?next=/checkout");
  const sp = await searchParams;
  const buyNowVariant = typeof sp.buyNowVariant === "string" ? sp.buyNowVariant : undefined;
  const buyNowQty = typeof sp.qty === "string" ? Math.max(1, Number(sp.qty) || 1) : 1;

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return (
      <StoreShell>
        <div className="dd-container py-12">Database not configured.</div>
      </StoreShell>
    );
  }

  const [{ data: addresses }, { data: shipSetting }] = await Promise.all([
    supabase
      .from("addresses")
      .select("*")
      .eq("user_id", ctx.userId)
      .order("is_default", { ascending: false }),
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "shipping_config")
      .maybeSingle(),
  ]);

  const shipCfg = (shipSetting?.value ?? {}) as {
    free_shipping_threshold?: number;
    standard_shipping_fee?: number;
  };

  let lines: Array<{
    productId: string;
    variantId: string;
    title: string;
    variantTitle: string;
    categoryId: string;
    sellerId: string | null;
    ownershipType: "ADMIN_OWNED" | "SELLER_OWNED";
    storeName: string;
    unitPrice: number;
    quantity: number;
  }> = [];

  if (buyNowVariant) {
    const { data: v } = await supabase
      .from("product_variants")
      .select(
        `
        id, title, selling_price, discounted_price,
        product:products(
          id, title, category_id, seller_id, ownership_type,
          seller:seller_profiles(store_name)
        )
      `
      )
      .eq("id", buyNowVariant)
      .maybeSingle();

    const prod = Array.isArray(v?.product) ? v?.product[0] : v?.product;
    if (v && prod) {
      const sel = Array.isArray(prod.seller) ? prod.seller[0] : prod.seller;
      lines = [
        {
          productId: prod.id,
          variantId: v.id,
          title: prod.title,
          variantTitle: v.title,
          categoryId: prod.category_id,
          sellerId: prod.seller_id,
          ownershipType: prod.ownership_type,
          storeName:
            prod.ownership_type === "ADMIN_OWNED"
              ? "Daily Drop Assured"
              : sel?.store_name || "Verified Seller",
          unitPrice: Number(v.discounted_price ?? v.selling_price),
          quantity: buyNowQty,
        },
      ];
    }
  } else {
    const { data: cart } = await supabase
      .from("carts")
      .select(
        `
        id,
        items:cart_items(
          quantity,
          product:products(
            id, title, category_id, seller_id, ownership_type,
            seller:seller_profiles(store_name)
          ),
          variant:product_variants(id, title, selling_price, discounted_price)
        )
      `
      )
      .eq("user_id", ctx.userId)
      .maybeSingle();

    lines = ((cart?.items ?? []) as unknown as Array<{
      quantity: number;
      product: {
        id: string;
        title: string;
        category_id: string;
        seller_id: string | null;
        ownership_type: "ADMIN_OWNED" | "SELLER_OWNED";
        seller?: { store_name: string } | Array<{ store_name: string }>;
      } | null;
      variant: {
        id: string;
        title: string;
        selling_price: number;
        discounted_price: number | null;
      } | null;
    }>)
      .filter(
        (
          i
        ): i is {
          quantity: number;
          product: NonNullable<typeof i.product>;
          variant: NonNullable<typeof i.variant>;
        } => Boolean(i.product && i.variant)
      )
      .map((i) => {
        const sel = Array.isArray(i.product.seller)
          ? i.product.seller[0]
          : i.product.seller;
        return {
          productId: i.product.id,
          variantId: i.variant.id,
          title: i.product.title,
          variantTitle: i.variant.title,
          categoryId: i.product.category_id,
          sellerId: i.product.seller_id,
          ownershipType: i.product.ownership_type,
          storeName:
            i.product.ownership_type === "ADMIN_OWNED"
              ? "Daily Drop Assured"
              : sel?.store_name || "Verified Seller",
          unitPrice: Number(i.variant.discounted_price ?? i.variant.selling_price),
          quantity: i.quantity,
        };
      });
  }

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Multi-Vendor Checkout
          </h1>
          <Link href="/cart" className="text-sm font-medium text-accent hover:underline">
            Edit Bag
          </Link>
        </div>

        {lines.length === 0 ? (
          <EmptyState
            variant="cart"
            title="Nothing to check out"
            description="Your bag is empty. Add products before proceeding to checkout."
            actionLabel="Explore Catalog"
            actionHref="/products"
          />
        ) : (
          <CheckoutClient
            lines={lines}
            initialAddresses={(addresses ?? []) as never[]}
            customerEmail={ctx.email}
            freeShippingThreshold={Number(shipCfg.free_shipping_threshold ?? 999)}
            standardShippingFee={Number(shipCfg.standard_shipping_fee ?? 79)}
            isBuyNow={Boolean(buyNowVariant)}
          />
        )}
      </div>
    </StoreShell>
  );
}
