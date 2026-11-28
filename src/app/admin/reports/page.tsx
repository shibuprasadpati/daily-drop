import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requireAdmin("finance_manager");
  const admin = createSupabaseAdminClient();

  const [{ data: orders }, { data: subOrders }] = admin
    ? await Promise.all([
        admin.from("orders").select("payment_method, payment_status, order_status, total_amount, tax_amount"),
        admin.from("seller_orders").select("owner_type, total_amount, commission_total, seller_payable_total, status"),
      ])
    : [{ data: [] }, { data: [] }];

  const totalTax = (orders ?? [])
    .filter((o) => o.order_status !== "cancelled")
    .reduce((s, o) => s + Number(o.tax_amount || 0), 0);
  const razorpayVol = (orders ?? [])
    .filter((o) => o.payment_method === "razorpay" && o.payment_status === "paid")
    .reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const codVol = (orders ?? [])
    .filter((o) => o.payment_method === "cod" && o.order_status !== "cancelled")
    .reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const totalCommissions = (subOrders ?? [])
    .filter((s) => s.status !== "cancelled")
    .reduce((sum, s) => sum + Number(s.commission_total || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Financial Reports &amp; Tax Analytics
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Actual database GST, Razorpay, COD, and commission summaries.
          </p>
        </div>
        <Link href="/api/admin/reports/orders" className="dd-btn-primary text-xs">
          Download Orders CSV
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase text-ink-muted">Paid via Razorpay</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatINR(razorpayVol)}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase text-ink-muted">COD Order Volume</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatINR(codVol)}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase text-ink-muted">GST Collected</p>
          <p className="mt-2 text-2xl font-bold text-ink">{formatINR(totalTax)}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase text-ink-muted">Platform Commissions</p>
          <p className="mt-2 text-2xl font-bold text-success">{formatINR(totalCommissions)}</p>
        </div>
      </div>
    </div>
  );
}
