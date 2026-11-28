"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateIN, formatINR } from "@/lib/utils/format";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminReturnsClient({
  returns,
}: {
  returns: Array<{
    id: string;
    return_number: string;
    reason: string;
    status: string;
    created_at: string;
    order?: { order_number: string; payment_method: string } | Array<{ order_number: string; payment_method: string }>;
    items?: Array<{ quantity: number; refund_amount: number }>;
  }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busyId, setBusyId] = useState<string | null>(null);

  async function processReturn(returnId: string, decision: "approved" | "rejected") {
    setBusyId(returnId);
    try {
      const res = await fetch("/api/admin/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "process_refund",
          return_id: returnId,
          decision,
        }),
      });
      const json = (await res.json()) as { error?: string; refundStatus?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Refund action failed", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: `Return ${decision}`,
        description: json.refundStatus ? `Refund status: ${json.refundStatus}` : undefined,
      });
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="dd-card divide-y divide-border">
      {returns.length === 0 ? (
        <p className="p-6 text-sm text-ink-muted">No return requests yet.</p>
      ) : (
        returns.map((r) => {
          const ord = Array.isArray(r.order) ? r.order[0] : r.order;
          const total = (r.items ?? []).reduce((s, i) => s + Number(i.refund_amount || 0), 0);
          return (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
              <div>
                <p className="font-semibold text-ink">
                  {r.return_number} · Order {ord?.order_number} ({ord?.payment_method?.toUpperCase()})
                </p>
                <p className="text-xs text-ink-muted">
                  {r.reason} · Refundable: {formatINR(total)} · {formatDateIN(r.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium capitalize">
                  {r.status.replaceAll("_", " ")}
                </span>
                {r.status === "requested" && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => processReturn(r.id, "approved")}
                      className="dd-btn-primary py-1.5 text-xs"
                    >
                      Approve &amp; Initiate Refund
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => processReturn(r.id, "rejected")}
                      className="dd-btn-secondary py-1.5 text-xs text-danger"
                    >
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
