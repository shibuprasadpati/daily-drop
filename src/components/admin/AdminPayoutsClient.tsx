"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminPayoutsClient({
  payouts,
}: {
  payouts: Array<{
    id: string;
    payout_number: string;
    amount: number;
    status: string;
    settlement_reference: string | null;
    created_at: string;
    seller?: { store_name: string } | Array<{ store_name: string }>;
    bank?: { bank_name: string; account_number_protected: string; ifsc_code: string } | Array<{ bank_name: string; account_number_protected: string; ifsc_code: string }>;
  }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [refs, setRefs] = useState<Record<string, string>>({});

  async function settle(payoutId: string) {
    const ref = refs[payoutId]?.trim();
    if (!ref) {
      toast({ type: "error", title: "Enter bank UTR / settlement reference" });
      return;
    }
    const res = await fetch("/api/admin/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "settle_payout",
        payout_id: payoutId,
        settlement_reference: ref,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      toast({ type: "error", title: "Settlement failed", description: json.error });
      return;
    }
    toast({ type: "success", title: "Payout marked settled" });
    router.refresh();
  }

  return (
    <div className="dd-card divide-y divide-border">
      {payouts.length === 0 ? (
        <p className="p-6 text-sm text-ink-muted">No payout requests yet.</p>
      ) : (
        payouts.map((p) => {
          const seller = Array.isArray(p.seller) ? p.seller[0] : p.seller;
          const bank = Array.isArray(p.bank) ? p.bank[0] : p.bank;
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-5 text-sm">
              <div>
                <p className="font-semibold text-ink">
                  {p.payout_number} · {seller?.store_name} · {formatINR(p.amount)}
                </p>
                <p className="text-xs text-ink-muted">
                  {bank ? `${bank.bank_name} (${bank.account_number_protected} · ${bank.ifsc_code})` : "Bank pending"} · Requested {formatDateTimeIN(p.created_at)}
                </p>
              </div>
              {p.status === "completed" ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-success">
                  Settled · Ref: {p.settlement_reference}
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={refs[p.id] ?? ""}
                    onChange={(e) => setRefs({ ...refs, [p.id]: e.target.value })}
                    placeholder="UTR / NEFT Reference"
                    className="dd-input w-48 py-1.5 text-xs"
                  />
                  <button type="button" onClick={() => settle(p.id)} className="dd-btn-primary py-1.5 text-xs">
                    Verify &amp; Settle
                  </button>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
