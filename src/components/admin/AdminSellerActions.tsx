"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminSellerActions({
  sellerId,
  status,
  isFeatured,
}: {
  sellerId: string;
  status: string;
  isFeatured: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function updateSeller(payload: Record<string, unknown>, label: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/sellers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seller_id: sellerId, ...payload }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Action failed", description: json.error });
        return;
      }
      toast({ type: "success", title: label });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap justify-end gap-2 text-xs">
      {status !== "approved" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => updateSeller({ status: "approved" }, "Seller approved")}
          className="font-semibold text-success hover:underline"
        >
          Approve
        </button>
      )}
      {status === "pending_approval" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => updateSeller({ status: "rejected" }, "Seller rejected")}
          className="font-semibold text-danger hover:underline"
        >
          Reject
        </button>
      )}
      {status === "approved" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => updateSeller({ status: "suspended" }, "Seller suspended")}
          className="font-semibold text-warning hover:underline"
        >
          Suspend
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          updateSeller({ is_featured: !isFeatured }, isFeatured ? "Unfeatured" : "Featured")
        }
        className="text-accent hover:underline"
      >
        {isFeatured ? "Unfeature" : "Feature"}
      </button>
    </div>
  );
}
