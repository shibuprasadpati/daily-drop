import React from "react";
import { StoreHeader } from "@/components/layout/StoreHeader";
import { StoreFooter } from "@/components/layout/StoreFooter";
import { getCurrentUserContext } from "@/lib/auth/guards";
import { getActiveCategories, getStorefrontSettings } from "@/lib/data/catalog";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function StoreShell({ children }: { children: React.ReactNode }) {
  const [userCtx, categories, settings, supabase] = await Promise.all([
    getCurrentUserContext(),
    getActiveCategories(),
    getStorefrontSettings(),
    createSupabaseServerClient(),
  ]);

  let cartCount = 0;
  let wishlistCount = 0;

  if (userCtx && supabase) {
    const [{ data: cart }, { data: wishlist }] = await Promise.all([
      supabase
        .from("carts")
        .select("id, cart_items(quantity)")
        .eq("user_id", userCtx.userId)
        .maybeSingle(),
      supabase
        .from("wishlists")
        .select("id, wishlist_items(id)")
        .eq("user_id", userCtx.userId)
        .maybeSingle(),
    ]);

    if (cart?.cart_items && Array.isArray(cart.cart_items)) {
      cartCount = cart.cart_items.reduce(
        (sum, item) => sum + ((item as { quantity: number }).quantity || 0),
        0
      );
    }
    if (wishlist?.wishlist_items && Array.isArray(wishlist.wishlist_items)) {
      wishlistCount = wishlist.wishlist_items.length;
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <StoreHeader
        announcement={settings.announcement}
        categories={categories}
        cartCount={cartCount}
        wishlistCount={wishlistCount}
        user={
          userCtx
            ? {
                email: userCtx.email,
                fullName: userCtx.fullName,
                isAdmin: userCtx.roles.includes("admin"),
                isSeller: Boolean(userCtx.seller),
              }
            : null
        }
      />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <StoreFooter />
    </div>
  );
}
