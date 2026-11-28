"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminCommissionsClient({
  rules,
  categories,
  sellers,
}: {
  rules: Array<{
    id: string;
    scope: string;
    commission_type: string;
    rate: number;
    priority: number;
    category?: { name: string } | Array<{ name: string }> | null;
    seller?: { store_name: string } | Array<{ store_name: string }> | null;
  }>;
  categories: Array<{ id: string; name: string }>;
  sellers: Array<{ id: string; store_name: string }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [scope, setScope] = useState("global");
  const [categoryId, setCategoryId] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [commissionType, setCommissionType] = useState("percentage");
  const [rate, setRate] = useState(10);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_commission_rule",
        scope,
        category_id: categoryId,
        seller_id: sellerId,
        commission_type: commissionType,
        rate,
      }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Commission rule created" });
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCreate} className="dd-card space-y-4 p-5 lg:col-span-5">
        <h2 className="font-semibold text-ink">New Commission Rule</h2>
        <select value={scope} onChange={(e) => setScope(e.target.value)} className="dd-input">
          <option value="global">Global Marketplace Default</option>
          <option value="category">Category-Specific</option>
          <option value="seller">Seller-Specific</option>
        </select>
        {scope === "category" && (
          <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="dd-input">
            <option value="">Select category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
        {scope === "seller" && (
          <select required value={sellerId} onChange={(e) => setSellerId(e.target.value)} className="dd-input">
            <option value="">Select seller</option>
            {sellers.map((s) => <option key={s.id} value={s.id}>{s.store_name}</option>)}
          </select>
        )}
        <div className="grid grid-cols-2 gap-3">
          <select value={commissionType} onChange={(e) => setCommissionType(e.target.value)} className="dd-input">
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed per unit (₹)</option>
          </select>
          <input type="number" step="0.01" required value={rate} onChange={(e) => setRate(Number(e.target.value))} className="dd-input" />
        </div>
        <button type="submit" className="dd-btn-primary w-full">Save Rule</button>
      </form>

      <div className="dd-card divide-y divide-border lg:col-span-7">
        {rules.map((r) => {
          const cat = Array.isArray(r.category) ? r.category[0] : r.category;
          const sel = Array.isArray(r.seller) ? r.seller[0] : r.seller;
          return (
            <div key={r.id} className="flex items-center justify-between p-4 text-sm">
              <div>
                <p className="font-semibold capitalize text-ink">
                  {r.scope} {cat ? `· ${cat.name}` : ""} {sel ? `· ${sel.store_name}` : ""}
                </p>
                <p className="text-xs text-ink-muted">
                  {r.commission_type === "percentage" ? `${r.rate}%` : `₹${r.rate} / unit`}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
