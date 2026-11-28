import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { SellerPayoutRequestButton } from "@/components/seller/SellerPayoutRequestButton";

export const dynamic = "force-dynamic";

export default async function SellerPayoutsPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const [{ data: earnings }, { data: payouts }] = supabase
    ? await Promise.all([
        supabase
          .from("seller_earnings")
          .select("net_payable_amount, status")
          .eq("seller_id", ctx.seller.id),
        supabase
          .from("seller_payouts")
          .select("*")
          .eq("seller_id", ctx.seller.id)
          .order("created_at", { ascending: false }),
      ])
    : [{ data: [] }, { data: [] }];

  const available = (earnings ?? [])
    .filter((e) => e.status === "available")
    .reduce((sum, e) => sum + Number(e.net_payable_amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Seller Payouts
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Available Balance: <strong className="text-success">{formatINR(available)}</strong>
          </p>
        </div>
        <SellerPayoutRequestButton availableBalance={available} />
      </div>

      <div className="dd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Payout #</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Reference</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Requested</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(payouts ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No payout records yet.
                </td>
              </tr>
            ) : (
              (payouts ?? []).map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-ink">{p.payout_number}</td>
                  <td className="px-4 py-3 font-semibold">{formatINR(p.amount)}</td>
                  <td className="px-4 py-3 text-xs">{p.settlement_mode}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{p.settlement_reference || "—"}</td>
                  <td className="px-4 py-3 text-xs capitalize">{p.status}</td>
                  <td className="px-4 py-3 text-xs text-ink-muted">{formatDateTimeIN(p.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
