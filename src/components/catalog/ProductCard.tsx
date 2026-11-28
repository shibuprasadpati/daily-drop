"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, ShoppingBag, Star, ShieldCheck, Store } from "lucide-react";
import { calculateDiscountPercent, formatINR } from "@/lib/utils/format";
import { useToast } from "@/components/ui/ToastProvider";
import type { PublicProduct } from "@/types/database";

export function ProductCard({ product }: { product: PublicProduct }) {
  const { toast } = useToast();
  const [addingCart, setAddingCart] = useState(false);
  const [togglingWish, setTogglingWish] = useState(false);

  const primaryImage =
    product.images?.slice().sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.display_order - b.display_order)[0];

  const activeVariant =
    product.variants?.find((v) => v.is_active) ?? product.variants?.[0];

  const effectivePrice =
    activeVariant?.discounted_price ??
    activeVariant?.selling_price ??
    product.discounted_price ??
    product.selling_price;
  const mrp = activeVariant?.mrp ?? product.mrp;
  const discountPct = calculateDiscountPercent(mrp, effectivePrice);

  const totalStock = (product.variants ?? []).reduce((sum, v) => {
    const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
    if (!v.is_active || !inv) return sum;
    return sum + Math.max(0, inv.stock_quantity - inv.reserved_quantity);
  }, 0);

  async function handleQuickAdd(e: React.MouseEvent) {
    e.preventDefault();
    if (!activeVariant) return;
    setAddingCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          variant_id: activeVariant.id,
          quantity: 1,
        }),
      });
      if (res.status === 401) {
        toast({
          type: "info",
          title: "Sign in to add items",
          description: "Sign in to save items to your shopping bag.",
        });
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Could not add to bag",
          description: data.error || "Check product availability.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Added to bag",
        description: product.title,
      });
    } finally {
      setAddingCart(false);
    }
  }

  async function handleWishlist(e: React.MouseEvent) {
    e.preventDefault();
    setTogglingWish(true);
    try {
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          variant_id: activeVariant?.id ?? null,
        }),
      });
      if (res.status === 401) {
        toast({
          type: "info",
          title: "Sign in to save wishlist",
          description: "Create or sign in to a customer account first.",
        });
        return;
      }
      const data = (await res.json()) as { added?: boolean; error?: string };
      if (res.ok) {
        toast({
          type: "success",
          title: data.added ? "Saved to wishlist" : "Removed from wishlist",
          description: product.title,
        });
      }
    } finally {
      setTogglingWish(false);
    }
  }

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card">
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/5] w-full overflow-hidden bg-surface-muted"
      >
        {primaryImage ? (
          <Image
            src={primaryImage.public_url}
            alt={primaryImage.alt_text || product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
            No image uploaded
          </div>
        )}

        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {discountPct > 0 && (
            <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">
              {discountPct}% OFF
            </span>
          )}
          {totalStock <= 0 && (
            <span className="rounded-md bg-ink/85 px-2 py-0.5 text-[11px] font-medium text-white">
              Out of Stock
            </span>
          )}
        </div>

        {/* Quick Actions */}
        <div className="absolute right-3 top-3 flex flex-col gap-2 opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
          <button
            type="button"
            onClick={handleWishlist}
            disabled={togglingWish}
            aria-label="Toggle wishlist"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-surface/95 text-ink shadow-soft hover:text-accent"
          >
            <Heart className="h-4 w-4" />
          </button>
        </div>

        {totalStock > 0 && activeVariant && (
          <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            <button
              type="button"
              onClick={handleQuickAdd}
              disabled={addingCart}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-ink/95 py-2 text-xs font-medium text-white backdrop-blur hover:bg-accent"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {addingCart ? "Adding..." : "Quick Add"}
            </button>
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span className="truncate font-medium uppercase tracking-wider">
            {product.brand?.name || product.category?.name || "Daily Drop"}
          </span>
          {product.rating_count > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-ink">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {Number(product.rating_avg).toFixed(1)}
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-ink hover:text-accent"
        >
          {product.title}
        </Link>

        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-ink-muted">
          {product.ownership_type === "ADMIN_OWNED" ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              <span>Daily Drop Assured</span>
            </>
          ) : (
            <>
              <Store className="h-3.5 w-3.5" />
              <span className="truncate">{product.seller?.store_name || "Verified Seller"}</span>
            </>
          )}
        </div>

        <div className="mt-auto flex items-baseline gap-2 pt-3">
          <span className="text-base font-semibold text-ink">
            {formatINR(effectivePrice)}
          </span>
          {mrp > effectivePrice && (
            <span className="text-xs text-ink-muted line-through">
              {formatINR(mrp)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
