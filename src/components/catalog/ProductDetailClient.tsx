"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Heart,
  ShoppingBag,
  Zap,
  ShieldCheck,
  Store,
  Truck,
  RotateCcw,
  Star,
  ZoomIn,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { calculateDiscountPercent, formatDateIN, formatINR } from "@/lib/utils/format";
import { useToast } from "@/components/ui/ToastProvider";
import type { PublicProduct } from "@/types/database";

interface ReviewItem {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  is_verified_purchase: boolean;
  created_at: string;
  profile?: { full_name?: string } | Array<{ full_name?: string }> | null;
}

export function ProductDetailClient({
  product,
  reviews,
}: {
  product: PublicProduct;
  reviews: ReviewItem[];
}) {
  const router = useRouter();
  const { toast } = useToast();

  const images = useMemo(
    () =>
      (product.images ?? [])
        .slice()
        .sort(
          (a, b) =>
            Number(b.is_primary) - Number(a.is_primary) ||
            a.display_order - b.display_order
        ),
    [product.images]
  );

  const activeVariants = useMemo(
    () => (product.variants ?? []).filter((v) => v.is_active),
    [product.variants]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(
    activeVariants[0]?.id ?? ""
  );
  const [quantity, setQuantity] = useState(1);
  const [addingCart, setAddingCart] = useState(false);
  const [buyingNow, setBuyingNow] = useState(false);

  // PIN Serviceability Check
  const [pincode, setPincode] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [pinResult, setPinResult] = useState<{
    serviceable: boolean;
    message: string;
    estimatedDays?: string;
    codAvailable?: boolean;
  } | null>(null);

  // Review Submission
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const selectedVariant =
    activeVariants.find((v) => v.id === selectedVariantId) ?? activeVariants[0];

  const invObj = selectedVariant?.inventory
    ? Array.isArray(selectedVariant.inventory)
      ? selectedVariant.inventory[0]
      : selectedVariant.inventory
    : null;
  const availableStock = invObj
    ? Math.max(0, invObj.stock_quantity - invObj.reserved_quantity)
    : 0;

  const effectivePrice =
    selectedVariant?.discounted_price ??
    selectedVariant?.selling_price ??
    product.discounted_price ??
    product.selling_price;
  const mrp = selectedVariant?.mrp ?? product.mrp;
  const discountPct = calculateDiscountPercent(mrp, effectivePrice);

  async function handleAddToCart() {
    if (!selectedVariant) return;
    setAddingCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          variant_id: selectedVariant.id,
          quantity,
        }),
      });
      if (res.status === 401) {
        router.push(`/login?next=/products/${product.slug}`);
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Unable to add to cart",
          description: data.error || "Please verify stock availability.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Added to Shopping Bag",
        description: `${quantity} × ${product.title}`,
      });
      router.refresh();
    } finally {
      setAddingCart(false);
    }
  }

  async function handleBuyNow() {
    if (!selectedVariant) return;
    setBuyingNow(true);
    try {
      router.push(
        `/checkout?buyNowVariant=${encodeURIComponent(selectedVariant.id)}&qty=${quantity}`
      );
    } finally {
      setBuyingNow(false);
    }
  }

  async function handleWishlist() {
    const res = await fetch("/api/wishlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        product_id: product.id,
        variant_id: selectedVariant?.id ?? null,
      }),
    });
    if (res.status === 401) {
      router.push(`/login?next=/products/${product.slug}`);
      return;
    }
    const json = (await res.json()) as { added?: boolean; error?: string };
    if (res.ok) {
      toast({
        type: "success",
        title: json.added ? "Saved to Wishlist" : "Removed from Wishlist",
      });
    }
  }

  async function handlePincodeCheck(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[1-9]\d{5}$/.test(pincode.trim())) {
      setPinResult({
        serviceable: false,
        message: "Enter a valid 6-digit Indian PIN code.",
      });
      return;
    }
    setPinLoading(true);
    try {
      const weightKg = ((selectedVariant?.weight_grams ?? 500) * quantity) / 1000;
      const res = await fetch("/api/shipping/serviceability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pincode: pincode.trim(),
          weightKg,
          cod: true,
        }),
      });
      const json = (await res.json()) as {
        serviceable: boolean;
        message: string;
        estimatedDays?: string;
        codAvailable?: boolean;
      };
      setPinResult(json);
    } finally {
      setPinLoading(false);
    }
  }

  async function handleSubmitReview(e: React.FormEvent) {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: product.id,
          rating: reviewRating,
          title: reviewTitle,
          body: reviewBody,
        }),
      });
      if (res.status === 401) {
        router.push(`/login?next=/products/${product.slug}`);
        return;
      }
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Review could not be saved",
          description: json.error || "Please try again.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Thank you for your review",
      });
      setReviewTitle("");
      setReviewBody("");
      router.refresh();
    } finally {
      setSubmittingReview(false);
    }
  }

  const specsEntries = Object.entries(product.specifications ?? {});

  return (
    <div className="space-y-14">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Image Gallery + Zoom */}
        <div className="lg:col-span-6">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-border bg-surface-muted">
            {images[selectedImageIdx] ? (
              <Image
                src={images[selectedImageIdx]!.public_url}
                alt={images[selectedImageIdx]!.alt_text || product.title}
                fill
                priority
                className={`object-cover transition-transform duration-300 ${
                  zoomed ? "scale-150 cursor-zoom-out" : "cursor-zoom-in"
                }`}
                onClick={() => setZoomed((z) => !z)}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">
                No product photography uploaded
              </div>
            )}
            {images[selectedImageIdx] && (
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label="Toggle image zoom"
                className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink shadow-soft"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                {zoomed ? "Reset Zoom" : "Zoom"}
              </button>
            )}
          </div>

          {images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2.5">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setSelectedImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`relative aspect-square overflow-hidden rounded-lg border-2 ${
                    idx === selectedImageIdx ? "border-accent" : "border-border"
                  }`}
                >
                  <Image
                    src={img.public_url}
                    alt={img.alt_text || `${product.title} ${idx + 1}`}
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Purchase Info */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {product.brand && (
              <Link
                href={`/products?brand=${product.brand.id}`}
                className="font-semibold uppercase tracking-wider text-accent hover:underline"
              >
                {product.brand.name}
              </Link>
            )}
            <span className="text-ink-muted">SKU: {selectedVariant?.sku || product.sku}</span>
            {product.rating_count > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-ink">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                {Number(product.rating_avg).toFixed(1)} ({product.rating_count})
              </span>
            )}
          </div>

          <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight text-ink sm:text-4xl">
            {product.title}
          </h1>

          {/* Seller / Ownership Badge (Never exposing supplier purchase cost!) */}
          <div className="mt-3 flex items-center gap-2 text-sm">
            {product.ownership_type === "ADMIN_OWNED" ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                <ShieldCheck className="h-4 w-4" />
                Sold &amp; Fulfilled by Daily Drop Assured
              </span>
            ) : (
              <Link
                href={`/sellers/${product.seller?.store_slug ?? ""}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-ink hover:border-accent"
              >
                <Store className="h-4 w-4 text-accent" />
                Sold by {product.seller?.store_name || "Verified Seller"}
                {product.seller?.city ? ` · ${product.seller.city}` : ""}
              </Link>
            )}
          </div>

          {/* Price Block */}
          <div className="mt-6 border-y border-border py-5">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold text-ink">
                {formatINR(effectivePrice)}
              </span>
              {mrp > effectivePrice && (
                <>
                  <span className="text-base text-ink-muted line-through">
                    {formatINR(mrp)}
                  </span>
                  <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">
                    Save {discountPct}%
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Inclusive of GST ({product.gst_rate}%) ·{" "}
              {availableStock > 0 ? (
                <span className="font-medium text-success">
                  In stock ({availableStock} available)
                </span>
              ) : (
                <span className="font-medium text-danger">Currently out of stock</span>
              )}
            </p>
          </div>

          {/* Variants Selector */}
          {activeVariants.length > 0 && (
            <div className="mt-5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                Select Option / Variant
              </label>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {activeVariants.map((variant) => {
                  const vInv = Array.isArray(variant.inventory)
                    ? variant.inventory[0]
                    : variant.inventory;
                  const vStock = vInv
                    ? Math.max(0, vInv.stock_quantity - vInv.reserved_quantity)
                    : 0;
                  const isSelected = variant.id === selectedVariant?.id;

                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-ink bg-ink text-white"
                          : "border-border bg-surface text-ink hover:border-accent"
                      } ${vStock === 0 ? "opacity-50" : ""}`}
                    >
                      {variant.color_hex && (
                        <span
                          className="h-3 w-3 rounded-full border border-black/15"
                          style={{ backgroundColor: variant.color_hex }}
                        />
                      )}
                      <span>
                        {variant.title}
                        {variant.size ? ` · ${variant.size}` : ""}
                        {variant.color ? ` · ${variant.color}` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-border bg-surface">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3 py-2.5 text-sm font-semibold hover:bg-surface-muted"
              >
                −
              </button>
              <span className="min-w-10 text-center text-sm font-medium">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                }
                aria-label="Increase quantity"
                className="px-3 py-2.5 text-sm font-semibold hover:bg-surface-muted"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={addingCart || availableStock <= 0}
              className="dd-btn-primary flex-1 py-3"
            >
              <ShoppingBag className="h-4 w-4" />
              {addingCart ? "Adding..." : "Add to Bag"}
            </button>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={buyingNow || availableStock <= 0}
              className="dd-btn-accent flex-1 py-3"
            >
              <Zap className="h-4 w-4" />
              Buy Now
            </button>

            <button
              type="button"
              onClick={handleWishlist}
              aria-label="Save to wishlist"
              className="dd-btn-secondary px-3.5 py-3"
            >
              <Heart className="h-4 w-4" />
            </button>
          </div>

          {/* Delivery Serviceability Checker */}
          <div className="mt-6 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink">
              <Truck className="h-4 w-4 text-accent" />
              Check Delivery &amp; COD Serviceability
            </div>
            <form onSubmit={handlePincodeCheck} className="mt-2.5 flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                placeholder="Enter 6-digit PIN code (e.g. 400001)"
                className="dd-input flex-1"
              />
              <button
                type="submit"
                disabled={pinLoading}
                className="dd-btn-secondary shrink-0"
              >
                {pinLoading ? "Checking..." : "Check"}
              </button>
            </form>
            {pinResult && (
              <div
                className={`mt-2.5 flex items-start gap-2 text-xs ${
                  pinResult.serviceable ? "text-success" : "text-danger"
                }`}
              >
                {pinResult.serviceable ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-medium">{pinResult.message}</p>
                  {pinResult.estimatedDays && (
                    <p className="text-ink-muted">
                      Estimated delivery: {pinResult.estimatedDays} ·{" "}
                      {pinResult.codAvailable ? "COD available" : "Prepaid only"}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Policy Summary */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-3.5 text-xs">
              <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-ink">
                  {product.is_returnable
                    ? `${product.return_window_days}-Day Return Policy`
                    : "Non-Returnable Item"}
                </p>
                <p className="mt-0.5 text-ink-muted">
                  <Link href="/return-policy" className="underline">
                    View return eligibility
                  </Link>
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-3.5 text-xs">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
              <div>
                <p className="font-semibold text-ink">GST Tax Invoice Included</p>
                <p className="mt-0.5 text-ink-muted">
                  {product.hsn_sac_code ? `HSN/SAC: ${product.hsn_sac_code}` : "Verified Indian GST billing"}
                </p>
              </div>
            </div>
          </div>

          {/* Description & Specifications */}
          <div className="mt-8 space-y-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-ink">
                Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-muted">
                {product.description}
              </p>
            </div>

            {specsEntries.length > 0 && (
              <div>
                <h2 className="font-serif text-xl font-semibold text-ink">
                  Specifications
                </h2>
                <dl className="mt-3 divide-y divide-border rounded-xl border border-border bg-surface">
                  {specsEntries.map(([key, val]) => (
                    <div key={key} className="grid grid-cols-3 gap-4 px-4 py-2.5 text-xs">
                      <dt className="font-medium text-ink-muted">{key}</dt>
                      <dd className="col-span-2 text-ink">{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="border-t border-border pt-10">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="font-serif text-2xl font-semibold text-ink">
              Customer Reviews
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {product.rating_count > 0
                ? `${Number(product.rating_avg).toFixed(1)} out of 5 across ${product.rating_count} reviews`
                : "No customer reviews yet. Verified buyers can share feedback below."}
            </p>

            <form
              onSubmit={handleSubmitReview}
              className="dd-card mt-6 space-y-4 p-5"
            >
              <h3 className="text-sm font-semibold text-ink">Write a Review</h3>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Rating
                </label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="dd-input mt-1"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Good</option>
                  <option value={2}>2 Stars — Fair</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Headline
                </label>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="Summarize your experience"
                  className="dd-input mt-1"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted">
                  Review
                </label>
                <textarea
                  rows={3}
                  required
                  value={reviewBody}
                  onChange={(e) => setReviewBody(e.target.value)}
                  placeholder="Share build quality, sizing, delivery experience..."
                  className="dd-input mt-1"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReview}
                className="dd-btn-primary w-full"
              >
                {submittingReview ? "Submitting..." : "Post Review"}
              </button>
            </form>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {reviews.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-muted">
                No published reviews for this product yet.
              </div>
            ) : (
              reviews.map((rev) => {
                const prof = Array.isArray(rev.profile)
                  ? rev.profile[0]
                  : rev.profile;
                return (
                  <div key={rev.id} className="dd-card p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded bg-surface-muted px-2 py-0.5 text-xs font-semibold text-ink">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {rev.rating}
                        </span>
                        {rev.title && (
                          <h4 className="text-sm font-semibold text-ink">
                            {rev.title}
                          </h4>
                        )}
                      </div>
                      <span className="text-xs text-ink-muted">
                        {formatDateIN(rev.created_at)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-muted">{rev.body}</p>
                    <p className="mt-3 text-xs text-ink-muted">
                      {prof?.full_name || "Customer"}
                      {rev.is_verified_purchase && (
                        <span className="ml-2 font-medium text-success">
                          · Verified Purchase
                        </span>
                      )}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
