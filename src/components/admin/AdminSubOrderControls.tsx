"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminSubOrderControls({
  sellerOrderId,
  currentStatus,
  paymentMethod,
  codReconciled,
}: {
  sellerOrderId: string;
  currentStatus: string;
  paymentMethod: string;
  codReconciled: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [status, setStatus] = useState(currentStatus);
  const [busy, setBusy] = useState(false);

  async function handleStatusSave() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seller_order_id: sellerOrderId, status }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Failed", description: json.error });
        return;
      }
      toast({ type: "success", title: "Sub-order status updated" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleCodReconcile() {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seller_order_id: sellerOrderId,
          action: "reconcile_cod",
        }),
      });
      if (res.ok) {
        toast({ type: "success", title: "COD collection reconciled" });
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        value={status}
        onChange={(e) => setStatus(e.target.value)}
        className="dd-input w-44 py-1.5 text-xs"
      >
        <option value="confirmed">Confirmed</option>
        <option value="packed">Packed</option>
        <option value="shipped">Shipped</option>
        <option value="out_for_delivery">Out for Delivery</option>
        <option value="delivered">Delivered</option>
        <option value="cancelled">Cancelled</option>
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={handleStatusSave}
        className="dd-btn-primary py-1.5 text-xs"
      >
        Update Status
      </button>

      {paymentMethod === "cod" && !codReconciled && (
        <button
          type="button"
          disabled={busy}
          onClick={handleCodReconcile}
          className="dd-btn-accent py-1.5 text-xs"
        >
          Reconcile COD Payment
        </button>
      )}
    </div>
  );
}
