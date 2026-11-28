"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Trash2, ShieldCheck, Store, ArrowRight } from "lucide-react";
import { formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";

export interface CartItemView {
  id: string;
  quantity: number;
  product: {
    id: string;
    title: string;
    slug: string;
    ownership_type: "ADMIN_OWNED" | "SELLER_OWNED";
    seller?: { id: string; store_name: string } | null;
    images?: Array<{ public_url: string; is_primary: boolean }>;
  };
  variant: {
    id: string;
    title: string;
    sku: string;
    mrp: number;
    selling_price: number;
    discounted_price: number | null;
  };
}

export function CartClient({
  items,
  isSignedIn,
}: {
  items: CartItemView[];
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!isSignedIn) {
    return (
      <EmptyState
        variant="cart"
        title="Sign in to view your shopping bag"
        description="Your cart syncs securely with your Daily Drop account across desktop and mobile."
        actionLabel="Sign In"
        actionHref="/login?next=/cart"
        secondaryLabel="Browse Catalog"
        secondaryHref="/products"
      />
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        variant="cart"
        title="Your shopping bag is empty"
        description="Add items from Daily Drop Assured or verified Indian sellers — check out together in one unified payment."
        actionLabel="Explore Products"
        actionHref="/products"
      />
    );
  }

  // Group items by owner so multi-vendor splitting is transparent before checkout
  const groups = new Map<string, { label: string; isAdmin: boolean; rows: CartItemView[] }>();
  for (const item of items) {
    const key =
      item.product.ownership_type === "ADMIN_OWNED"
        ? "ADMIN"
        : item.product.seller?.id || "SELLER";
    const label =
      item.product.ownership_type === "ADMIN_OWNED"
        ? "Daily Drop Assured"
        : item.product.seller?.store_name || "Verified Seller";
    const group = groups.get(key) ?? {
      label,
      isAdmin: item.product.ownership_type === "ADMIN_OWNED",
      rows: [],
    };
    group.rows.push(item);
    groups.set(key, group);
  }

  const subtotal = items.reduce((sum, item) => {
    const price = item.variant.discounted_price ?? item.variant.selling_price;
    return sum + price * item.quantity;
  }, 0);

  async function updateQty(itemId: string, quantity: number) {
    setBusyId(itemId);
    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ item_id: itemId, quantity }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Could not update quantity", description: json.error });
        return;
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        {Array.from(groups.entries()).map(([key, group]) => (
          <div key={key} className="dd-card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border bg-surface-muted/60 px-5 py-3 text-xs font-semibold text-ink">
              {group.isAdmin ? (
                <ShieldCheck className="h-4 w-4 text-accent" />
              ) : (
                <Store className="h-4 w-4 text-accent" />
              )}
              <span>Shipment Package: {group.label}</span>
            </div>

            <div className="divide-y divide-border p-5">
              {group.rows.map((item) => {
                const img =
                  item.product.images?.find((i) => i.is_primary) ??
                  item.product.images?.[0];
                const price = item.variant.discounted_price ?? item.variant.selling_price;
                return (
                  <div key={item.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                    <div className="relative h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                      {img && (
                        <Image
                          src={img.public_url}
                          alt={item.product.title}
                          fill
                          className="object-cover"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/products/${item.product.slug}`}
                            className="font-medium text-ink hover:text-accent"
                          >
                            {item.product.title}
                          </Link>
                          <p className="text-xs text-ink-muted">
                            {item.variant.title} · SKU {item.variant.sku}
                          </p>
                        </div>
                        <p className="font-semibold text-ink">
                          {formatINR(price * item.quantity)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded-lg border border-border">
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => updateQty(item.id, item.quantity - 1)}
                            className="px-2.5 py-1 text-xs font-semibold hover:bg-surface-muted"
                          >
                            −
                          </button>
                          <span className="px-3 text-xs font-medium">{item.quantity}</span>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => updateQty(item.id, item.quantity + 1)}
                            className="px-2.5 py-1 text-xs font-semibold hover:bg-surface-muted"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => updateQty(item.id, 0)}
                          className="inline-flex items-center gap-1 text-xs text-danger hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <aside className="dd-card h-fit space-y-4 p-6 lg:col-span-4">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Bag Summary
        </h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-ink-muted">Items ({items.length})</span>
            <span className="font-medium">{formatINR(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Seller Packages</span>
            <span>{groups.size}</span>
          </div>
        </div>
        <p className="text-xs text-ink-muted">
          Taxes (GST), coupons, and per-seller shipping are verified cleanly at checkout.
        </p>
        <Link href="/checkout" className="dd-btn-primary w-full py-3">
          Proceed to Checkout <ArrowRight className="h-4 w-4" />
        </Link>
      </aside>
    </div>
  );
}
