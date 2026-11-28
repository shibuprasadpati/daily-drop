import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const range = typeof sp.range === "string" ? sp.range : "30d";

  const admin = createSupabaseAdminClient();
  let cutoffIso: string | null = null;
  if (range === "7d") cutoffIso = new Date(Date.now() - 7 * 86400_000).toISOString();
  if (range === "30d") cutoffIso = new Date(Date.now() - 30 * 86400_000).toISOString();
  if (range === "90d") cutoffIso = new Date(Date.now() - 90 * 86400_000).toISOString();

  if (!admin) {
    return (
      <div className="dd-card p-6 text-sm text-ink-muted">
        Configure <code>SUPABASE_SERVICE_ROLE_KEY</code> in your server environment to load Admin metrics.
      </div>
    );
  }

  let ordersQ = admin.from("orders").select("total_amount, order_status, payment_status, placed_at");
  if (cutoffIso) ordersQ = ordersQ.gte("placed_at", cutoffIso);

  const [
    ordersRes,
    subOrdersRes,
    productsRes,
    customersRes,
    sellersRes,
    pendingSellersRes,
    pendingProductsRes,
    refundsRes,
    lowStockRes,
    liabilitiesRes,
  ] = await Promise.all([
    ordersQ,
    admin.from("seller_orders").select("owner_type, total_amount, commission_total, status"),
    admin.from("products").select("*", { count: "exact", head: true }),
    admin.from("user_roles").select("*", { count: "exact", head: true }).eq("role", "customer"),
    admin.from("seller_profiles").select("*", { count: "exact", head: true }),
    admin.from("seller_profiles").select("*", { count: "exact", head: true }).eq("status", "pending_approval"),
    admin.from("products").select("*", { count: "exact", head: true }).eq("approval_status", "pending_approval"),
    admin.from("returns").select("*", { count: "exact", head: true }).in("status", ["requested", "approved"]),
    admin.from("inventory").select("stock_quantity, low_stock_threshold"),
    admin.from("seller_earnings").select("net_payable_amount, status").in("status", ["pending_settlement", "cod_pending_reconciliation", "available", "payout_requested"]),
  ]);

  const orders = ordersRes.data ?? [];
  const subOrders = subOrdersRes.data ?? [];

  const gmv = orders
    .filter((o) => o.order_status !== "cancelled")
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const commissionRevenue = subOrders
    .filter((s) => s.status !== "cancelled")
    .reduce((sum, s) => sum + Number(s.commission_total || 0), 0);

  const adminOwnedRevenue = subOrders
    .filter((s) => s.owner_type === "ADMIN_OWNED" && s.status !== "cancelled")
    .reduce((sum, s) => sum + Number(s.total_amount || 0), 0);

  const totalPlatformRevenue = adminOwnedRevenue + commissionRevenue;

  const pendingOrdersCount = orders.filter((o) =>
    ["pending_payment", "confirmed", "processing"].includes(o.order_status)
  ).length;

  const lowStockCount = (lowStockRes.data ?? []).filter(
    (inv) => inv.stock_quantity <= inv.low_stock_threshold
  ).length;

  const sellerLiabilities = (liabilitiesRes.data ?? []).reduce(
    (sum, e) => sum + Number(e.net_payable_amount || 0),
    0
  );

  const metrics = [
    { label: "Gross Merchandise Value", value: formatINR(gmv) },
    { label: "Platform Revenue (Admin + Comm.)", value: formatINR(totalPlatformRevenue) },
    { label: "Commission Revenue", value: formatINR(commissionRevenue) },
    { label: "Seller Payout Liabilities", value: formatINR(sellerLiabilities) },
    { label: "Total Orders", value: String(orders.length), sub: `${pendingOrdersCount} pending fulfillment` },
    { label: "Total Products", value: String(productsRes.count ?? 0), sub: `${pendingProductsRes.count ?? 0} awaiting approval` },
    { label: "Customers", value: String(customersRes.count ?? 0) },
    { label: "Sellers", value: String(sellersRes.count ?? 0), sub: `${pendingSellersRes.count ?? 0} pending KYC` },
    { label: "Active Return / Refund Requests", value: String(refundsRes.count ?? 0) },
    { label: "Low-Stock Variants", value: String(lowStockCount) },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Marketplace Executive Overview
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live multi-vendor telemetry from PostgreSQL.
          </p>
        </div>

        <div className="flex gap-2 text-xs">
          {[
            { k: "7d", l: "7 Days" },
            { k: "30d", l: "30 Days" },
            { k: "90d", l: "90 Days" },
            { k: "all", l: "All Time" },
          ].map((opt) => (
            <Link
              key={opt.k}
              href={`/admin?range=${opt.k}`}
              className={
                range === opt.k
                  ? "dd-btn-primary py-1.5 text-xs"
                  : "dd-btn-secondary py-1.5 text-xs"
              }
            >
              {opt.l}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <div key={m.label} className="dd-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {m.label}
            </p>
            <p className="mt-2 text-2xl font-bold text-ink">{m.value}</p>
            {m.sub && <p className="mt-1 text-xs text-ink-muted">{m.sub}</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/admin/sellers" className="dd-card p-5 hover:border-accent">
          <p className="text-sm font-semibold text-ink">
            Pending Seller Applications ({pendingSellersRes.count ?? 0})
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Review PAN, GSTIN, bank proof, and approve or reject applications.
          </p>
        </Link>
        <Link href="/admin/products" className="dd-card p-5 hover:border-accent">
          <p className="text-sm font-semibold text-ink">
            Pending Product Approvals ({pendingProductsRes.count ?? 0})
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Moderate seller listings or publish Daily Drop Assured items.
          </p>
        </Link>
        <Link href="/admin/payouts" className="dd-card p-5 hover:border-accent">
          <p className="text-sm font-semibold text-ink">
            Seller Settlement Queue
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Reconcile COD collections and settle verified bank payouts.
          </p>
        </Link>
      </div>
    </div>
  );
}
