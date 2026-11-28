"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminBrandsClient({
  brands,
  suppliers,
}: {
  brands: Array<{ id: string; name: string; slug: string }>;
  suppliers: Array<{ id: string; name: string; city: string | null; gstin: string | null }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [brandName, setBrandName] = useState("");
  const [supName, setSupName] = useState("");
  const [supCity, setSupCity] = useState("");
  const [supGstin, setSupGstin] = useState("");

  async function addBrand(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource: "brand", name: brandName }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Brand added" });
      setBrandName("");
      router.refresh();
    }
  }

  async function addSupplier(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource: "supplier",
        name: supName,
        city: supCity,
        gstin: supGstin || null,
      }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Supplier saved" });
      setSupName("");
      setSupCity("");
      setSupGstin("");
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="dd-card space-y-4 p-5">
        <h2 className="font-semibold text-ink">Brands</h2>
        <form onSubmit={addBrand} className="flex gap-2">
          <input
            type="text"
            required
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="Brand name"
            className="dd-input flex-1"
          />
          <button type="submit" className="dd-btn-primary">Add</button>
        </form>
        <div className="divide-y divide-border text-sm">
          {brands.map((b) => (
            <div key={b.id} className="flex items-center justify-between py-2">
              <span>{b.name}</span>
              <button
                type="button"
                onClick={async () => {
                  await fetch(`/api/admin/catalog?resource=brand&id=${b.id}`, { method: "DELETE" });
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

      <div className="dd-card space-y-4 p-5">
        <h2 className="font-semibold text-ink">Private Suppliers (Admin Sourcing)</h2>
        <form onSubmit={addSupplier} className="space-y-2">
          <input
            type="text"
            required
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
            placeholder="Supplier legal name"
            className="dd-input"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={supCity}
              onChange={(e) => setSupCity(e.target.value)}
              placeholder="City"
              className="dd-input"
            />
            <input
              type="text"
              value={supGstin}
              onChange={(e) => setSupGstin(e.target.value.toUpperCase())}
              placeholder="GSTIN (Optional)"
              className="dd-input uppercase"
            />
          </div>
          <button type="submit" className="dd-btn-primary w-full">Add Supplier</button>
        </form>
        <div className="divide-y divide-border text-xs">
          {suppliers.map((s) => (
            <div key={s.id} className="py-2">
              <p className="font-medium text-ink">{s.name}</p>
              <p className="text-ink-muted">{s.city || "India"} · {s.gstin || "No GSTIN"}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
