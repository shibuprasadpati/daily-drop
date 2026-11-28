"use client";

import React, { useState } from "react";
import Script from "next/script";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShieldCheck, Store, CheckCircle2 } from "lucide-react";
import { formatINR } from "@/lib/utils/format";
import { INDIAN_STATES } from "@/lib/validators/india";
import { publicEnv } from "@/lib/env";
import { useToast } from "@/components/ui/ToastProvider";

interface CheckoutLine {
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
}

interface AddressOption {
  id: string;
  full_name: string;
  phone: string;
  address_line1: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export function CheckoutClient({
  lines,
  initialAddresses,
  customerEmail,
  freeShippingThreshold,
  standardShippingFee,
  isBuyNow,
}: {
  lines: CheckoutLine[];
  initialAddresses: AddressOption[];
  customerEmail: string;
  freeShippingThreshold: number;
  standardShippingFee: number;
  isBuyNow: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [addresses, setAddresses] = useState<AddressOption[]>(initialAddresses);
  const [selectedAddressId, setSelectedAddressId] = useState(
    initialAddresses.find((a) => a.is_default)?.id ?? initialAddresses[0]?.id ?? ""
  );
  const [showNewAddress, setShowNewAddress] = useState(initialAddresses.length === 0);
  const [paymentMethod, setPaymentMethod] = useState<"razorpay" | "cod">("razorpay");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discountAmount: number;
    freeShipping: boolean;
  } | null>(null);
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);

  const [newAddr, setNewAddr] = useState({
    full_name: "",
    phone: "",
    address_line1: "",
    city: "",
    state: "Maharashtra",
    pincode: "",
    is_default: true,
  });

  // Group packages
  const packageMap = new Map<string, { label: string; subtotal: number }>();
  for (const line of lines) {
    const key = line.ownershipType === "ADMIN_OWNED" ? "ADMIN" : line.sellerId || "SELLER";
    const cur = packageMap.get(key) ?? { label: line.storeName, subtotal: 0 };
    cur.subtotal += line.unitPrice * line.quantity;
    packageMap.set(key, cur);
  }

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const discount = appliedCoupon?.discountAmount ?? 0;
  const estimatedShipping = Array.from(packageMap.values()).reduce((sum, pkg) => {
    if (appliedCoupon?.freeShipping) return sum;
    return sum + (pkg.subtotal < freeShippingThreshold ? standardShippingFee : 0);
  }, 0);
  const estimatedTotal = Math.max(0, subtotal - discount + estimatedShipping);

  async function handleSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newAddr),
    });
    const json = (await res.json()) as { address?: AddressOption; error?: string };
    if (!res.ok || !json.address) {
      toast({ type: "error", title: "Address error", description: json.error });
      return;
    }
    setAddresses((prev) => [json.address!, ...prev]);
    setSelectedAddressId(json.address.id);
    setShowNewAddress(false);
    toast({ type: "success", title: "Delivery address added" });
  }

  async function handleApplyCoupon() {
    if (!couponInput.trim()) return;
    const res = await fetch("/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: couponInput.trim(),
        items: lines.map((l) => ({
          lineSubtotal: l.unitPrice * l.quantity,
          categoryId: l.categoryId,
          sellerId: l.sellerId,
          ownershipType: l.ownershipType,
        })),
      }),
    });
    const json = (await res.json()) as {
      valid?: boolean;
      code?: string;
      discountAmount?: number;
      freeShipping?: boolean;
      error?: string;
    };
    if (!res.ok || !json.valid) {
      toast({ type: "error", title: "Coupon invalid", description: json.error });
      setAppliedCoupon(null);
      return;
    }
    setAppliedCoupon({
      code: json.code!,
      discountAmount: json.discountAmount ?? 0,
      freeShipping: Boolean(json.freeShipping),
    });
    toast({ type: "success", title: `Coupon ${json.code} applied` });
  }

  async function handlePlaceOrder() {
    if (!selectedAddressId) {
      toast({ type: "error", title: "Select a delivery address first" });
      return;
    }

    setPlacing(true);
    try {
      // 1. Atomic multi-vendor order creation on server
      const checkoutRes = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address_id: selectedAddressId,
          payment_method: paymentMethod,
          coupon_code: appliedCoupon?.code || "",
          notes,
          ...(isBuyNow
            ? {
                direct_items: lines.map((l) => ({
                  variant_id: l.variantId,
                  quantity: l.quantity,
                })),
              }
            : {}),
        }),
      });

      const orderResult = (await checkoutRes.json()) as {
        order_id?: string;
        order_number?: string;
        total_amount?: number;
        error?: string;
      };

      if (!checkoutRes.ok || !orderResult.order_id) {
        toast({
          type: "error",
          title: "Checkout failed",
          description: orderResult.error || "Unable to place order.",
        });
        return;
      }

      if (paymentMethod === "cod") {
        toast({
          type: "success",
          title: "COD Order Confirmed",
          description: `Order ${orderResult.order_number} placed.`,
        });
        router.push(`/account/orders/${orderResult.order_id}`);
        router.refresh();
        return;
      }

      // 2. Razorpay server-side order creation
      const rzpRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderResult.order_id }),
      });

      const rzpJson = (await rzpRes.json()) as {
        razorpayOrderId?: string;
        amount?: number;
        currency?: string;
        error?: string;
      };

      if (!rzpRes.ok || !rzpJson.razorpayOrderId || !window.Razorpay) {
        toast({
          type: "error",
          title: "Razorpay gateway unavailable",
          description:
            rzpJson.error ||
            "Order created as pending_payment. Configure Razorpay keys or retry from your order page.",
        });
        router.push(`/account/orders/${orderResult.order_id}`);
        return;
      }

      const selectedAddr = addresses.find((a) => a.id === selectedAddressId);
      const rzp = new window.Razorpay({
        key: publicEnv.razorpayKeyId,
        amount: rzpJson.amount,
        currency: rzpJson.currency || "INR",
        name: "Daily Drop",
        description: `Order ${orderResult.order_number}`,
        order_id: rzpJson.razorpayOrderId,
        prefill: {
          name: selectedAddr?.full_name || "",
          email: customerEmail,
          contact: selectedAddr?.phone || "",
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              order_id: orderResult.order_id,
              ...response,
            }),
          });
          if (verifyRes.ok) {
            toast({
              type: "success",
              title: "Payment verified!",
              description: `Order ${orderResult.order_number} confirmed.`,
            });
            router.push(`/account/orders/${orderResult.order_id}`);
            router.refresh();
          } else {
            toast({
              type: "error",
              title: "Payment signature verification failed",
              description: "Contact support if amount was debited.",
            });
          }
        },
      });
      rzp.open();
    } finally {
      setPlacing(false);
    }
  }

  return (
    <>
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="lazyOnload" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          {/* 1. Delivery Address */}
          <div className="dd-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-semibold text-ink">
                1. Delivery Address (India)
              </h2>
              <button
                type="button"
                onClick={() => setShowNewAddress((s) => !s)}
                className="text-xs font-semibold text-accent hover:underline"
              >
                {showNewAddress ? "Cancel" : "+ Add New Address"}
              </button>
            </div>

            {addresses.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`cursor-pointer rounded-xl border p-4 text-sm transition-colors ${
                      selectedAddressId === addr.id
                        ? "border-accent bg-accent-soft/40"
                        : "border-border bg-surface"
                    }`}
                  >
                    <input
                      type="radio"
                      name="address"
                      checked={selectedAddressId === addr.id}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="sr-only"
                    />
                    <p className="font-semibold text-ink">{addr.full_name}</p>
                    <p className="mt-1 text-xs text-ink-muted">{addr.address_line1}</p>
                    <p className="text-xs text-ink-muted">
                      {addr.city}, {addr.state} — {addr.pincode}
                    </p>
                    <p className="mt-1 text-xs text-ink-muted">+91 {addr.phone}</p>
                  </label>
                ))}
              </div>
            )}

            {showNewAddress && (
              <form onSubmit={handleSaveAddress} className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                <input type="text" required value={newAddr.full_name} onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })} placeholder="Full Name" className="dd-input" />
                <input type="tel" required maxLength={10} value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} placeholder="10-digit Mobile" className="dd-input" />
                <input type="text" required value={newAddr.address_line1} onChange={(e) => setNewAddr({ ...newAddr, address_line1: e.target.value })} placeholder="Street / Building / Flat" className="dd-input sm:col-span-2" />
                <input type="text" required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} placeholder="City" className="dd-input" />
                <select value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="dd-input">
                  {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
                <input type="text" required maxLength={6} value={newAddr.pincode} onChange={(e) => setNewAddr({ ...newAddr, pincode: e.target.value })} placeholder="6-digit PIN Code" className="dd-input" />
                <button type="submit" className="dd-btn-secondary">Save Address</button>
              </form>
            )}
          </div>

          {/* 2. Multi-Seller Split Preview */}
          <div className="dd-card p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">
              2. Shipment Split Preview ({packageMap.size} Package{packageMap.size > 1 ? "s" : ""})
            </h2>
            <div className="space-y-3">
              {lines.map((line) => (
                <div key={line.variantId} className="flex items-center justify-between border-b border-border/60 pb-3 last:border-b-0 last:pb-0 text-sm">
                  <div>
                    <p className="font-medium text-ink">{line.title}</p>
                    <p className="inline-flex items-center gap-1 text-xs text-ink-muted">
                      {line.ownershipType === "ADMIN_OWNED" ? (
                        <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                      ) : (
                        <Store className="h-3.5 w-3.5 text-accent" />
                      )}
                      {line.storeName} · {line.variantTitle} × {line.quantity}
                    </p>
                  </div>
                  <span className="font-semibold">{formatINR(line.unitPrice * line.quantity)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Payment Method */}
          <div className="dd-card p-6 space-y-4">
            <h2 className="font-serif text-xl font-semibold text-ink">
              3. Payment Method
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`cursor-pointer rounded-xl border p-4 ${
                  paymentMethod === "razorpay"
                    ? "border-accent bg-accent-soft/40"
                    : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "razorpay"}
                  onChange={() => setPaymentMethod("razorpay")}
                  className="sr-only"
                />
                <p className="font-semibold text-ink">Razorpay Online</p>
                <p className="mt-1 text-xs text-ink-muted">
                  UPI, Credit/Debit Cards, Netbanking &amp; Wallets
                </p>
              </label>

              <label
                className={`cursor-pointer rounded-xl border p-4 ${
                  paymentMethod === "cod"
                    ? "border-accent bg-accent-soft/40"
                    : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "cod"}
                  onChange={() => setPaymentMethod("cod")}
                  className="sr-only"
                />
                <p className="font-semibold text-ink">Cash on Delivery (COD)</p>
                <p className="mt-1 text-xs text-ink-muted">
                  Pay in cash/UPI at doorstep delivery
                </p>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Delivery Instructions (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Landmark, gate instructions, preferred time..."
                className="dd-input mt-1"
              />
            </div>
          </div>
        </div>

        {/* Summary & Coupon */}
        <aside className="dd-card h-fit space-y-5 p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Order Summary
          </h2>

          <div className="flex gap-2">
            <input
              type="text"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
              placeholder="Coupon code"
              className="dd-input flex-1 uppercase"
            />
            <button type="button" onClick={handleApplyCoupon} className="dd-btn-secondary">
              Apply
            </button>
          </div>
          {appliedCoupon && (
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
              <CheckCircle2 className="h-4 w-4" /> {appliedCoupon.code} applied
            </p>
          )}

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Items Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-success">
                <span>Coupon Discount</span>
                <span>−{formatINR(discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-ink-muted">Shipping ({packageMap.size} pkg)</span>
              <span>{estimatedShipping === 0 ? "Free" : formatINR(estimatedShipping)}</span>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-ink">
              <span>Payable Total</span>
              <span>{formatINR(estimatedTotal)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={placing}
            onClick={handlePlaceOrder}
            className="dd-btn-primary w-full py-3"
          >
            {placing
              ? "Processing Order..."
              : paymentMethod === "razorpay"
                ? `Pay ${formatINR(estimatedTotal)} with Razorpay`
                : `Confirm COD Order (${formatINR(estimatedTotal)})`}
          </button>

          <p className="text-[11px] leading-relaxed text-ink-muted">
            Final prices, GST, and inventory reservations are verified atomically on the server.{" "}
            <Link href="/return-policy" className="underline">
              Return Policy
            </Link>
          </p>
        </aside>
      </div>
    </>
  );
}
