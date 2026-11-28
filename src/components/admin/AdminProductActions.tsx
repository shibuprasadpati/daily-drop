"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminProductActions({
  productId,
  approvalStatus,
  isPublished,
  isFeatured,
}: {
  productId: string;
  approvalStatus: string;
  isPublished: boolean;
  isFeatured: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function callPatch(payload: Record<string, unknown>, label: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId, ...payload }),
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
    <div className="inline-flex flex-wrap items-center justify-end gap-2 text-xs">
      {approvalStatus !== "approved" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => callPatch({ approval_action: "approved" }, "Product approved & published")}
          className="font-semibold text-success hover:underline"
        >
          Approve
        </button>
      )}
      {approvalStatus === "pending_approval" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => callPatch({ approval_action: "rejected" }, "Product rejected")}
          className="font-semibold text-danger hover:underline"
        >
          Reject
        </button>
      )}
      {approvalStatus === "approved" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => callPatch({ approval_action: "suspended" }, "Product suspended")}
          className="font-semibold text-warning hover:underline"
        >
          Suspend
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={() => callPatch({ is_published: !isPublished }, isPublished ? "Unpublished" : "Published")}
        className="text-ink-muted hover:text-ink"
      >
        {isPublished ? "Unpublish" : "Publish"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => callPatch({ is_featured: !isFeatured }, isFeatured ? "Unfeatured" : "Featured")}
        className="text-ink-muted hover:text-accent"
      >
        {isFeatured ? "Unfeature" : "Feature"}
      </button>
      <Link href={`/admin/products/${productId}/edit`} className="font-semibold text-accent hover:underline">
        Edit
      </Link>
    </div>
  );
}
