import Link from "next/link";
import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

export default async function SellerOrdersPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: subOrders } = supabase
    ? await supabase
        .from("seller_orders")
        .select(
          `
          id, sub_order_number, status, total_amount, commission_total, seller_payable_total,
          created_at,
          order:orders(order_number, payment_method, payment_status)
        `
        )
        .eq("seller_id", ctx.seller.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Seller Sub-Orders
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Fulfill and track only the packages belonging to your store.
        </p>
      </div>

      {(subOrders ?? []).length === 0 ? (
        <EmptyState
          variant="orders"
          title="No orders received yet"
          description="When customers purchase your approved products, your dedicated sub-orders will appear here."
        />
      ) : (
        <div className="dd-card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/60 text-xs uppercase text-ink-muted">
              <tr>
                <th className="px-4 py-3">Sub-Order</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Gross</th>
                <th className="px-4 py-3">Payable</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(subOrders ?? []).map((so) => {
                const parent = Array.isArray(so.order) ? so.order[0] : so.order;
                return (
                  <tr key={so.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{so.sub_order_number}</p>
                      <p className="text-xs text-ink-muted">{formatDateTimeIN(so.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs uppercase">
                      {parent?.payment_method} ({parent?.payment_status})
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium capitalize">
                        {so.status.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-4 py-3">{formatINR(so.total_amount)}</td>
                    <td className="px-4 py-3 font-semibold text-success">
                      {formatINR(so.seller_payable_total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/seller/orders/${so.id}`}
                        className="text-xs font-semibold text-accent hover:underline"
                      >
                        Manage &amp; Ship
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
