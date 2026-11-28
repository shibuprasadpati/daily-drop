import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateIN } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

export default async function SellerReturnsPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: returns } = supabase
    ? await supabase
        .from("returns")
        .select(
          `
          id, return_number, reason, status, created_at,
          seller_order:seller_orders!inner(sub_order_number, seller_id)
        `
        )
        .eq("seller_order.seller_id", ctx.seller.id)
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Seller Returns
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Return requests raised against your store&apos;s sub-orders.
        </p>
      </div>

      {(returns ?? []).length === 0 ? (
        <div className="dd-card p-8 text-center text-sm text-ink-muted">
          No return requests on your orders.
        </div>
      ) : (
        <div className="dd-card divide-y divide-border">
          {(returns ?? []).map((r) => {
            const so = Array.isArray(r.seller_order) ? r.seller_order[0] : r.seller_order;
            return (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm">
                <div>
                  <p className="font-semibold text-ink">
                    {r.return_number} · {so?.sub_order_number}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {r.reason} · {formatDateIN(r.created_at)}
                  </p>
                </div>
                <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium capitalize">
                  {r.status.replaceAll("_", " ")}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
