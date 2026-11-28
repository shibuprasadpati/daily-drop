import Link from "next/link";
import { requireAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateIN, formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

export default async function AccountOverviewPage() {
  const ctx = await requireAuth("/login?next=/account");
  const supabase = await createSupabaseServerClient();

  const [{ count: orderCount }, { count: addressCount }, { count: returnCount }, { data: recentOrders }] =
    supabase
      ? await Promise.all([
          supabase
            .from("orders")
            .select("*", { count: "exact", head: true })
            .eq("customer_id", ctx.userId),
          supabase
            .from("addresses")
            .select("*", { count: "exact", head: true })
            .eq("user_id", ctx.userId),
          supabase
            .from("returns")
            .select("*", { count: "exact", head: true })
            .eq("customer_id", ctx.userId),
          supabase
            .from("orders")
            .select("id, order_number, order_status, payment_status, total_amount, placed_at")
            .eq("customer_id", ctx.userId)
            .order("placed_at", { ascending: false })
            .limit(5),
        ])
      : [{ count: 0 }, { count: 0 }, { count: 0 }, { data: [] }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-semibold text-ink">
          Welcome, {ctx.fullName || "Shopper"}
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your orders, Indian delivery addresses, and returns.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Total Orders
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">{orderCount ?? 0}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Saved Addresses
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">{addressCount ?? 0}</p>
        </div>
        <div className="dd-card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Return Requests
          </p>
          <p className="mt-2 text-3xl font-bold text-ink">{returnCount ?? 0}</p>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-serif text-xl font-semibold text-ink">
            Recent Orders
          </h2>
          <Link href="/account/orders" className="text-sm font-medium text-accent hover:underline">
            View all
          </Link>
        </div>

        {(recentOrders ?? []).length === 0 ? (
          <EmptyState
            variant="orders"
            title="No orders placed yet"
            description="Your confirmed Daily Drop orders and multi-seller shipment tracking will appear here."
            actionLabel="Start Shopping"
            actionHref="/products"
          />
        ) : (
          <div className="dd-card divide-y divide-border overflow-hidden">
            {(recentOrders ?? []).map((order) => (
              <Link
                key={order.id}
                href={`/account/orders/${order.id}`}
                className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-surface-muted/60"
              >
                <div>
                  <p className="font-semibold text-ink">{order.order_number}</p>
                  <p className="text-xs text-ink-muted">
                    Placed {formatDateIN(order.placed_at)}
                  </p>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium capitalize">
                    {order.order_status.replaceAll("_", " ")}
                  </span>
                  <span className="font-semibold text-ink">
                    {formatINR(order.total_amount)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
