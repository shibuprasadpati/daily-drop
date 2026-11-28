import Link from "next/link";
import { requireAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

export default async function AccountOrdersPage() {
  const ctx = await requireAuth("/login?next=/account/orders");
  const supabase = await createSupabaseServerClient();

  const { data: orders } = supabase
    ? await supabase
        .from("orders")
        .select(
          `
          id, order_number, payment_method, payment_status, order_status,
          total_amount, placed_at,
          seller_orders(id, sub_order_number, status, owner_type)
        `
        )
        .eq("customer_id", ctx.userId)
        .order("placed_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Order History
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Unified order history across Daily Drop Assured and independent sellers.
        </p>
      </div>

      {(orders ?? []).length === 0 ? (
        <EmptyState
          variant="orders"
          title="No orders found"
          description="Once you complete checkout, your parent orders and per-seller shipments will appear here."
          actionLabel="Explore Catalog"
          actionHref="/products"
        />
      ) : (
        <div className="space-y-4">
          {(orders ?? []).map((order) => (
            <div key={order.id} className="dd-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-3">
                <div>
                  <p className="font-semibold text-ink">{order.order_number}</p>
                  <p className="text-xs text-ink-muted">
                    Placed {formatDateTimeIN(order.placed_at)} ·{" "}
                    {order.payment_method.toUpperCase()} ({order.payment_status})
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium capitalize">
                    {order.order_status.replaceAll("_", " ")}
                  </span>
                  <span className="text-base font-semibold text-ink">
                    {formatINR(order.total_amount)}
                  </span>
                  <Link
                    href={`/account/orders/${order.id}`}
                    className="dd-btn-secondary py-1.5 text-xs"
                  >
                    View Details
                  </Link>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-ink-muted">
                {((order.seller_orders ?? []) as Array<{ id: string; sub_order_number: string; status: string }>).map(
                  (so) => (
                    <span
                      key={so.id}
                      className="rounded-md border border-border px-2.5 py-1"
                    >
                      Package {so.sub_order_number}:{" "}
                      <strong className="capitalize text-ink">
                        {so.status.replaceAll("_", " ")}
                      </strong>
                    </span>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
