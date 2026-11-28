"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

interface InventoryRow {
  id: string;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  variant?: { title: string; sku: string } | Array<{ title: string; sku: string }>;
  product?: { title: string } | Array<{ title: string }>;
}

export function SellerInventoryClient({ items }: { items: InventoryRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [stocks, setStocks] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((i) => [i.id, i.stock_quantity]))
  );
  const [savingId, setSavingId] = useState<string | null>(null);

  async function handleSave(id: string) {
    setSavingId(id);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("inventory")
        .update({ stock_quantity: Math.max(0, stocks[id] ?? 0) })
        .eq("id", id);

      if (error) {
        toast({ type: "error", title: "Update failed", description: error.message });
      } else {
        toast({ type: "success", title: "Stock updated" });
        router.refresh();
      }
    } finally {
      setSavingId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="dd-card p-6 text-sm text-ink-muted">
        No inventory records yet. Add a product first.
      </div>
    );
  }

  return (
    <div className="dd-card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
          <tr>
            <th className="px-4 py-3">Product / Variant</th>
            <th className="px-4 py-3">SKU</th>
            <th className="px-4 py-3">Reserved</th>
            <th className="px-4 py-3">Total Stock</th>
            <th className="px-4 py-3 text-right">Update</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {items.map((row) => {
            const p = Array.isArray(row.product) ? row.product[0] : row.product;
            const v = Array.isArray(row.variant) ? row.variant[0] : row.variant;
            return (
              <tr key={row.id}>
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{p?.title}</p>
                  <p className="text-xs text-ink-muted">{v?.title}</p>
                </td>
                <td className="px-4 py-3 text-xs text-ink-muted">{v?.sku}</td>
                <td className="px-4 py-3 text-xs">{row.reserved_quantity}</td>
                <td className="px-4 py-3">
                  <input
                    type="number"
                    min={row.reserved_quantity}
                    value={stocks[row.id] ?? 0}
                    onChange={(e) =>
                      setStocks((prev) => ({
                        ...prev,
                        [row.id]: Number(e.target.value),
                      }))
                    }
                    className="dd-input w-24 py-1 text-xs"
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    disabled={savingId === row.id}
                    onClick={() => handleSave(row.id)}
                    className="dd-btn-secondary py-1 text-xs"
                  >
                    {savingId === row.id ? "Saving..." : "Save"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
