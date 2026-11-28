"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function SellerPayoutRequestButton({
  availableBalance,
}: {
  availableBalance: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function requestPayout() {
    setBusy(true);
    try {
      const res = await fetch("/api/seller/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { error?: string; payout?: { payout_number: string } };
      if (!res.ok) {
        toast({ type: "error", title: "Payout not available", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: "Payout requested",
        description: `Reference ${json.payout?.payout_number}`,
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy || availableBalance <= 0}
      onClick={requestPayout}
      className="dd-btn-primary"
    >
      {busy ? "Requesting..." : "Request Payout"}
    </button>
  );
}
