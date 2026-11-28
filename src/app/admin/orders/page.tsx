import Link from "next/link";
import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin("order_manager");
  const sp = await searchParams;
  const statusFilter = typeof sp.status === "string" ? sp.status : "";
  const paymentFilter = typeof sp.payment === "string" ? sp.payment : "";
  const admin = createSupabaseAdminClient();

  let query = admin
    ? admin
        .from("orders")
        .select(
          `
          id, order_number, payment_method, payment_status, order_status,
          total_amount, placed_at,
          customer:profiles(full_name, email),
          seller_orders(id, sub_order_number, owner_type, status, seller:seller_profiles(store_name))
        `
        )
        .order("placed_at", { ascending: false })
        .limit(100)
    : null;

  if (query && statusFilter) query = query.eq("order_status", statusFilter);
  if (query && paymentFilter) query = query.eq("payment_method", paymentFilter);

  const { data: orders } = query ? await query : { data: [] };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Multi-Vendor Orders
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Parent customer orders and split seller sub-orders.
          </p>
        </div>
        <Link href="/api/admin/reports/orders" className="dd-btn-secondary text-xs">
          Export Orders CSV
        </Link>
      </div>

      <form method="GET" className="dd-card flex flex-wrap gap-3 p-4">
        <select name="status" defaultValue={statusFilter} className="dd-input w-48 text-xs">
          <option value="">All Order Statuses</option>
          <option value="pending_payment">Pending Payment</option>
          <option value="confirmed">Confirmed</option>
          <option value="processing">Processing</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <select name="payment" defaultValue={paymentFilter} className="dd-input w-48 text-xs">
          <option value="">All Payment Methods</option>
          <option value="razorpay">Razorpay</option>
          <option value="cod">Cash on Delivery</option>
        </select>
        <button type="submit" className="dd-btn-primary py-2 text-xs">
          Filter
        </button>
      </form>

      <div className="dd-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Split Sub-Orders</th>
              <th className="px-4 py-3">Total</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(orders ?? []).length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                  No orders match your filters.
                </td>
              </tr>
            ) : (
              (orders ?? []).map((o) => {
                const cust = Array.isArray(o.customer) ? o.customer[0] : o.customer;
                return (
                  <tr key={o.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{o.order_number}</p>
                      <p className="text-xs text-ink-muted">{formatDateTimeIN(o.placed_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-medium text-ink">{cust?.full_name || "Customer"}</p>
                      <p className="text-ink-muted">{cust?.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs uppercase">
                      {o.payment_method} · <strong>{o.payment_status}</strong>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {((o.seller_orders ?? []) as Array<{
                        id: string;
                        sub_order_number: string;
                        status: string;
                      }>).map((so) => (
                        <div key={so.id}>
                          {so.sub_order_number} ({so.status})
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-semibold">{formatINR(o.total_amount)}</td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/orders/${o.id}`} className="text-xs font-semibold text-accent hover:underline">
                        Manage
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
