import { requireAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateIN, formatINR } from "@/lib/utils/format";
import { EmptyState } from "@/components/ui/EmptyState";

export const dynamic = "force-dynamic";

export default async function AccountReturnsPage() {
  const ctx = await requireAuth("/login?next=/account/returns");
  const supabase = await createSupabaseServerClient();

  const { data: returns } = supabase
    ? await supabase
        .from("returns")
        .select(
          `
          id, return_number, reason, status, created_at,
          order:orders(order_number),
          items:return_items(quantity, refund_amount)
        `
        )
        .eq("customer_id", ctx.userId)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Returns &amp; Refunds
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Track return requests, verification, and provider-confirmed refunds.
        </p>
      </div>

      {(returns ?? []).length === 0 ? (
        <EmptyState
          variant="orders"
          title="No return requests"
          description="Eligible delivered items can be returned from your individual order detail page."
          actionLabel="View Orders"
          actionHref="/account/orders"
        />
      ) : (
        <div className="space-y-4">
          {(returns ?? []).map((ret) => {
            const ord = Array.isArray(ret.order) ? ret.order[0] : ret.order;
            const totalRefund = ((ret.items ?? []) as Array<{ refund_amount: number }>).reduce(
              (sum, i) => sum + Number(i.refund_amount || 0),
              0
            );
            return (
              <div key={ret.id} className="dd-card flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-semibold text-ink">
                    {ret.return_number} · Order {ord?.order_number}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Reason: {ret.reason} · Requested {formatDateIN(ret.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium capitalize">
                    {ret.status.replaceAll("_", " ")}
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    {formatINR(totalRefund)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
