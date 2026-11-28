"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function SellerProductRowActions({
  productId,
  approvalStatus,
  isPublished,
}: {
  productId: string;
  approvalStatus: string;
  isPublished: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function togglePublish() {
    setBusy(true);
    try {
      const res = await fetch(`/api/seller/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggle_publish: !isPublished }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Action failed", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: !isPublished ? "Product published" : "Product unpublished",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inline-flex items-center gap-3 text-xs">
      {approvalStatus === "approved" && (
        <button
          type="button"
          disabled={busy}
          onClick={togglePublish}
          className="font-semibold text-accent hover:underline"
        >
          {isPublished ? "Unpublish" : "Publish"}
        </button>
      )}
      <Link
        href={`/seller/products/${productId}/edit`}
        className="font-semibold text-ink hover:underline"
      >
        Edit
      </Link>
    </div>
  );
}
