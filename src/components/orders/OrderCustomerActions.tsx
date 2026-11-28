"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function OrderCustomerActions({
  orderId,
  sellerOrderId,
  orderStatus,
  subOrderStatus,
  items,
}: {
  orderId: string;
  sellerOrderId: string;
  orderStatus: string;
  subOrderStatus: string;
  items: Array<{
    id: string;
    product_title_snapshot: string;
    quantity: number;
    is_returnable_snapshot: boolean;
  }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [showReturn, setShowReturn] = useState(false);
  const [reason, setReason] = useState("Damaged or defective product");
  const [description, setDescription] = useState("");
  const [selectedItemId, setSelectedItemId] = useState(items[0]?.id ?? "");
  const [returnQty, setReturnQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const canCancel = ["pending_payment", "confirmed", "processing"].includes(
    orderStatus
  );
  const canReturn =
    subOrderStatus === "delivered" &&
    items.some((i) => i.is_returnable_snapshot);

  async function handleCancel() {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Cannot cancel order",
          description: json.error || "Order is already being fulfilled.",
        });
        return;
      }
      toast({ type: "success", title: "Order cancelled" });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          seller_order_id: sellerOrderId,
          reason,
          description,
          items: [{ order_item_id: selectedItemId, quantity: returnQty }],
        }),
      });
      const json = (await res.json()) as { error?: string; return_number?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Return request failed",
          description: json.error || "Check return window eligibility.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Return requested",
        description: `Reference: ${json.return_number}`,
      });
      setShowReturn(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (!canCancel && !canReturn) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {canCancel && (
          <button
            type="button"
            disabled={submitting}
            onClick={handleCancel}
            className="text-xs font-semibold text-danger hover:underline"
          >
            Cancel Order
          </button>
        )}
        {canReturn && (
          <button
            type="button"
            onClick={() => setShowReturn((s) => !s)}
            className="text-xs font-semibold text-accent hover:underline"
          >
            {showReturn ? "Close Return Form" : "Request Return / Refund"}
          </button>
        )}
      </div>

      {showReturn && (
        <form
          onSubmit={handleReturnSubmit}
          className="space-y-3 rounded-xl border border-border bg-canvas p-4 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-semibold text-ink">Item</label>
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="dd-input mt-1 text-xs"
              >
                {items
                  .filter((i) => i.is_returnable_snapshot)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.product_title_snapshot} (Qty {i.quantity})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-ink">Quantity to Return</label>
              <input
                type="number"
                min={1}
                max={items.find((i) => i.id === selectedItemId)?.quantity || 1}
                value={returnQty}
                onChange={(e) => setReturnQty(Number(e.target.value))}
                className="dd-input mt-1 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-ink">Reason</label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="dd-input mt-1 text-xs"
            >
              <option>Damaged or defective product</option>
              <option>Wrong item or size received</option>
              <option>Missing accessories</option>
              <option>Product does not match description</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold text-ink">Details</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue for verification..."
              className="dd-input mt-1 text-xs"
            />
          </div>
          <button type="submit" disabled={submitting} className="dd-btn-primary py-2 text-xs">
            {submitting ? "Submitting..." : "Submit Return Request"}
          </button>
        </form>
      )}
    </div>
  );
}
