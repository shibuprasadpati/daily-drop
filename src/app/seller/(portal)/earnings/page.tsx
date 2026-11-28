import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function SellerEarningsPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const [{ data: earnings }, { data: ledger }] = supabase
    ? await Promise.all([
        supabase
          .from("seller_earnings")
          .select(
            "id, gross_sale_amount, commission_amount, tds_amount, tcs_amount, net_payable_amount, status, created_at, seller_order:seller_orders(sub_order_number)"
          )
          .eq("seller_id", ctx.seller.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("settlement_ledger")
          .select("*")
          .eq("seller_id", ctx.seller.id)
          .order("created_at", { ascending: false })
          .limit(50),
      ])
    : [{ data: [] }, { data: [] }];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Earnings &amp; Settlement Ledger
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Immutable commission, TDS/TCS, and net payable breakdown per sub-order.
        </p>
      </div>

      <div className="dd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Sub-Order</th>
              <th className="px-4 py-3">Gross Sale</th>
              <th className="px-4 py-3">Commission</th>
              <th className="px-4 py-3">TDS + TCS</th>
              <th className="px-4 py-3">Net Payable</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(earnings ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No seller earnings recorded yet.
                </td>
              </tr>
            ) : (
              (earnings ?? []).map((row) => {
                const so = Array.isArray(row.seller_order) ? row.seller_order[0] : row.seller_order;
                return (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-medium text-ink">{so?.sub_order_number}</td>
                    <td className="px-4 py-3">{formatINR(row.gross_sale_amount)}</td>
                    <td className="px-4 py-3 text-danger">−{formatINR(row.commission_amount)}</td>
                    <td className="px-4 py-3 text-ink-muted">
                      −{formatINR(Number(row.tds_amount) + Number(row.tcs_amount))}
                    </td>
                    <td className="px-4 py-3 font-semibold text-success">
                      {formatINR(row.net_payable_amount)}
                    </td>
                    <td className="px-4 py-3 text-xs capitalize">
                      {row.status.replaceAll("_", " ")}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="dd-card overflow-hidden">
        <div className="border-b border-border px-5 py-3">
          <h2 className="font-semibold text-ink">Audit Ledger Entries</h2>
        </div>
        <div className="divide-y divide-border text-xs">
          {(ledger ?? []).length === 0 ? (
            <p className="p-5 text-ink-muted">No ledger entries yet.</p>
          ) : (
            (ledger ?? []).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <p className="font-medium text-ink">{entry.description}</p>
                  <p className="text-ink-muted">
                    {entry.reference_code} · {formatDateTimeIN(entry.created_at)}
                  </p>
                </div>
                <span
                  className={`font-semibold ${
                    entry.direction === "credit" ? "text-success" : "text-danger"
                  }`}
                >
                  {entry.direction === "credit" ? "+" : "−"}
                  {formatINR(entry.amount)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
