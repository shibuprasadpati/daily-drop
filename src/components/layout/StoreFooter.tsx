"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

export function StoreFooter() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Subscription failed",
          description: json.error || "Please enter a valid email address.",
        });
      } else {
        toast({
          type: "success",
          title: "Subscribed to Daily Drop",
          description: json.message || "You'll receive curated drops and offers.",
        });
        setEmail("");
      }
    } catch {
      toast({
        type: "error",
        title: "Network error",
        description: "Unable to subscribe right now. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <footer className="mt-20 border-t border-border bg-surface">
      <div className="dd-container py-14">
        <div className="grid gap-10 lg:grid-cols-12">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4">
            <BrandLogo showTagline />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-muted">
              India&apos;s curated marketplace uniting verified independent sellers
              and Daily Drop exclusives with GST-compliant invoicing and pan-India delivery.
            </p>
            <form onSubmit={handleSubscribe} className="mt-6">
              <label
                htmlFor="footer-newsletter-email"
                className="block text-xs font-semibold uppercase tracking-wider text-ink"
              >
                Newsletter
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  id="footer-newsletter-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="dd-input flex-1"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="dd-btn-primary shrink-0"
                >
                  {submitting ? "Joining..." : "Join"}
                </button>
              </div>
            </form>
          </div>

          {/* Marketplace */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Shop
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
                <li>
                  <Link href="/products" className="hover:text-ink">
                    All Products
                  </Link>
                </li>
                <li>
                  <Link href="/products?sort=newest" className="hover:text-ink">
                    New Arrivals
                  </Link>
                </li>
                <li>
                  <Link href="/products?discounted=true" className="hover:text-ink">
                    Special Offers
                  </Link>
                </li>
                <li>
                  <Link href="/search" className="hover:text-ink">
                    Search Catalog
                  </Link>
                </li>
                <li>
                  <Link href="/wishlist" className="hover:text-ink">
                    Saved Wishlist
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Sell &amp; Account
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
                <li>
                  <Link href="/account" className="hover:text-ink">
                    Customer Account
                  </Link>
                </li>
                <li>
                  <Link href="/account/orders" className="hover:text-ink">
                    Orders &amp; Tracking
                  </Link>
                </li>
                <li>
                  <Link href="/account/returns" className="hover:text-ink">
                    Returns &amp; Refunds
                  </Link>
                </li>
                <li>
                  <Link href="/seller/register" className="hover:text-ink">
                    Become a Seller
                  </Link>
                </li>
                <li>
                  <Link href="/seller/login" className="hover:text-ink">
                    Seller Portal Login
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Policies &amp; Support
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm text-ink-muted">
                <li>
                  <Link href="/about" className="hover:text-ink">
                    About Daily Drop
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-ink">
                    Contact Support
                  </Link>
                </li>
                <li>
                  <Link href="/shipping-policy" className="hover:text-ink">
                    Shipping Policy
                  </Link>
                </li>
                <li>
                  <Link href="/return-policy" className="hover:text-ink">
                    Return &amp; Refund Policy
                  </Link>
                </li>
                <li>
                  <Link href="/privacy-policy" className="hover:text-ink">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-ink">
                    Terms of Use
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Daily Drop Commerce. All rights reserved. Prices in INR (₹).</p>
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded border border-border px-2.5 py-1 font-medium">
              Razorpay Verified
            </span>
            <span className="rounded border border-border px-2.5 py-1 font-medium">
              Cash on Delivery
            </span>
            <span className="rounded border border-border px-2.5 py-1 font-medium">
              GST Tax Invoices
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
