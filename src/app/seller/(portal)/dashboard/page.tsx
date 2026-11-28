import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function SellerDashboardPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const [{ data: subOrders }, { data: earnings }, { data: payouts }] = supabase
    ? await Promise.all([
        supabase
          .from("seller_orders")
          .select("id, status, total_amount, created_at")
          .eq("seller_id", ctx.seller.id)
          .order("created_at", { ascending: false }),
        supabase
          .from("seller_earnings")
          .select("gross_sale_amount, commission_amount, net_payable_amount, status")
          .eq("seller_id", ctx.seller.id),
        supabase
          .from("seller_payouts")
          .select("amount, status")
          .eq("seller_id", ctx.seller.id),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const orders = subOrders ?? [];
  const earningRows = earnings ?? [];
  const payoutRows = payouts ?? [];

  const totalSales = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
  const pendingOrders = orders.filter((o) =>
    ["pending_payment", "confirmed", "packed", "shipped", "out_for_delivery"].includes(o.status)
  ).length;
  const deliveredOrders = orders.filter((o) => o.status === "delivered").length;
  const cancelledOrders = orders.filter((o) => o.status === "cancelled").length;

  const totalEarnings = earningRows
    .filter((e) => e.status !== "reversed")
    .reduce((sum, e) => sum + Number(e.net_payable_amount || 0), 0);
  const commissionDeductions = earningRows
    .filter((e) => e.status !== "reversed")
    .reduce((sum, e) => sum + Number(e.commission_amount || 0), 0);
  const availablePayout = earningRows
    .filter((e) => e.status === "available")
    .reduce((sum, e) => sum + Number(e.net_payable_amount || 0), 0);
  const pendingPayouts = payoutRows
    .filter((p) => ["requested", "processing"].includes(p.status))
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  // Build 7-day sales bar chart from real seller_orders
  const days = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    const value = orders
      .filter((o) => o.status !== "cancelled" && o.created_at.slice(0, 10) === key)
      .reduce((s, o) => s + Number(o.total_amount || 0), 0);
    return { key, label, value };
  });
  const maxDaySales = Math.max(1, ...days.map((d) => d.value));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Seller Dashboard
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Real-time sales, order fulfillment, commissions, and payout balances.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Total Sales</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatINR(totalSales)}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Total Sub-Orders</p>
          <p className="mt-2 text-2xl font-bold text-ink">{orders.length}</p>
          <p className="mt-1 text-xs text-ink-muted">
            {pendingOrders} active · {deliveredOrders} delivered · {cancelledOrders} cancelled
          </p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Net Earnings</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatINR(totalEarnings)}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Commissions deducted: {formatINR(commissionDeductions)}
          </p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Available Balance</p>
          <p className="mt-2 text-2xl font-bold text-success">{formatINR(availablePayout)}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Pending payout requests: {formatINR(pendingPayouts)}
          </p>
        </div>
      </div>

      {/* 7-Day Sales Chart */}
      <div className="dd-card p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          7-Day Sales Activity
        </h2>
        <div className="mt-6 grid grid-cols-7 items-end gap-3 h-44">
          {days.map((day) => {
            const pct = day.value > 0 ? Math.max(8, Math.round((day.value / maxDaySales) * 100)) : 4;
            return (
              <div key={day.key} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="text-[10px] font-medium text-ink-muted">
                  {day.value > 0 ? formatINR(day.value) : "₹0"}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md ${day.value > 0 ? "bg-accent" : "bg-surface-muted"}`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <span className="text-[11px] text-ink-muted">{day.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
