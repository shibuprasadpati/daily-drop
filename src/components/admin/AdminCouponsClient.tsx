"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminCouponsClient({
  coupons,
  categories,
  sellers,
}: {
  coupons: Array<{
    id: string;
    code: string;
    title: string;
    discount_type: string;
    discount_value: number;
    cost_bearer: string;
    used_count: number;
    usage_limit: number | null;
  }>;
  categories: Array<{ id: string; name: string }>;
  sellers: Array<{ id: string; store_name: string }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [form, setForm] = useState({
    code: "",
    title: "",
    discount_type: "percentage",
    discount_value: 10,
    max_discount_amount: "",
    min_order_amount: 499,
    scope: "all",
    category_id: "",
    seller_id: "",
    cost_bearer: "platform",
    usage_limit: "",
    per_customer_limit: 1,
    expires_at: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource: "coupon", ...form }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ type: "error", title: "Invalid coupon", description: json.error });
      return;
    }
    toast({ type: "success", title: "Coupon created" });
    setForm({ ...form, code: "", title: "" });
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCreate} className="dd-card space-y-3 p-5 lg:col-span-5">
        <h2 className="font-semibold text-ink">Create Coupon</h2>
        <input type="text" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="Code (e.g. WELCOME10)" className="dd-input uppercase" />
        <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" className="dd-input" />
        <div className="grid grid-cols-2 gap-2">
          <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="dd-input">
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed (₹)</option>
            <option value="free_shipping">Free Shipping</option>
          </select>
          <input type="number" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })} placeholder="Value" className="dd-input" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={form.min_order_amount} onChange={(e) => setForm({ ...form, min_order_amount: Number(e.target.value) })} placeholder="Min Order ₹" className="dd-input" />
          <input type="number" value={form.max_discount_amount} onChange={(e) => setForm({ ...form, max_discount_amount: e.target.value })} placeholder="Max Cap ₹" className="dd-input" />
        </div>
        <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="dd-input">
          <option value="all">Entire Marketplace</option>
          <option value="category">Specific Category</option>
          <option value="seller">Specific Seller</option>
        </select>
        {form.scope === "category" && (
          <select value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} className="dd-input">
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {form.scope === "seller" && (
          <select value={form.seller_id} onChange={(e) => setForm({ ...form, seller_id: e.target.value })} className="dd-input">
            <option value="">Select seller</option>
            {sellers.map((s) => <option key={s.id} value={s.id}>{s.store_name}</option>)}
          </select>
        )}
        <select value={form.cost_bearer} onChange={(e) => setForm({ ...form, cost_bearer: e.target.value })} className="dd-input">
          <option value="platform">Funded by Platform</option>
          <option value="seller">Funded by Seller</option>
          <option value="split_50_50">Split 50 / 50</option>
        </select>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={form.usage_limit} onChange={(e) => setForm({ ...form, usage_limit: e.target.value })} placeholder="Total Limit" className="dd-input" />
          <input type="number" value={form.per_customer_limit} onChange={(e) => setForm({ ...form, per_customer_limit: Number(e.target.value) })} placeholder="Per User" className="dd-input" />
        </div>
        <input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="dd-input" />
        <button type="submit" className="dd-btn-primary w-full">Save Coupon</button>
      </form>

      <div className="dd-card divide-y divide-border lg:col-span-7">
        {coupons.map((c) => (
          <div key={c.id} className="flex items-center justify-between p-4 text-sm">
            <div>
              <p className="font-semibold text-ink">{c.code} — {c.title}</p>
              <p className="text-xs text-ink-muted">
                {c.discount_type} ({c.discount_value}) · Cost bearer: {c.cost_bearer} · Used {c.used_count}/{c.usage_limit ?? "∞"}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/admin/catalog?resource=coupon&id=${c.id}`, { method: "DELETE" });
                router.refresh();
              }}
              className="text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
