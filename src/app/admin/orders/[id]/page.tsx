import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { AdminSubOrderControls } from "@/components/admin/AdminSubOrderControls";
import { ShipmentFulfillmentPanel } from "@/components/shipping/ShipmentFulfillmentPanel";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireAdmin("order_manager");
  const admin = createSupabaseAdminClient();
  if (!admin) notFound();

  const { data: order } = await admin
    .from("orders")
    .select(
      `
      *,
      seller_orders(
        *,
        seller:seller_profiles(store_name),
        items:order_items(*),
        shipments(*)
      )
    `
    )
    .eq("id", id)
    .maybeSingle();

  if (!order) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/admin/orders" className="text-xs font-medium text-accent hover:underline">
            ← Back to Orders
          </Link>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-ink">
            Order {order.order_number}
          </h1>
          <p className="text-xs text-ink-muted">
            Placed {formatDateTimeIN(order.placed_at)} · {order.payment_method.toUpperCase()} ({order.payment_status}) · Total {formatINR(order.total_amount)}
          </p>
        </div>
        <Link href={`/api/invoices/${order.id}`} target="_blank" className="dd-btn-secondary text-xs">
          View GST Tax Invoice
        </Link>
      </div>

      {((order.seller_orders ?? []) as Array<{
        id: string;
        sub_order_number: string;
        owner_type: string;
        status: string;
        cod_reconciled: boolean;
        total_amount: number;
        commission_total: number;
        seller_payable_total: number;
        seller?: { store_name?: string } | null;
        items?: Array<{
          id: string;
          product_title_snapshot: string;
          sku_snapshot: string;
          quantity: number;
          line_total: number;
          commission_amount_snapshot: number;
        }>;
        shipments?: Array<never>;
      }>).map((so) => (
        <div key={so.id} className="space-y-4 rounded-2xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <h2 className="font-semibold text-ink">
                {so.sub_order_number} ·{" "}
                {so.owner_type === "ADMIN_OWNED"
                  ? "Daily Drop Admin Store"
                  : so.seller?.store_name || "Seller"}
              </h2>
              <p className="text-xs text-ink-muted">
                Total: {formatINR(so.total_amount)} · Commission: {formatINR(so.commission_total)} · Seller Payable: {formatINR(so.seller_payable_total)}
              </p>
            </div>
            <AdminSubOrderControls
              sellerOrderId={so.id}
              currentStatus={so.status}
              paymentMethod={order.payment_method}
              codReconciled={so.cod_reconciled}
            />
          </div>

          <div className="divide-y divide-border text-sm">
            {(so.items ?? []).map((item) => (
              <div key={item.id} className="flex justify-between py-2">
                <span>
                  {item.product_title_snapshot} ({item.sku_snapshot}) × {item.quantity}
                </span>
                <span className="font-semibold">{formatINR(item.line_total)}</span>
              </div>
            ))}
          </div>

          <ShipmentFulfillmentPanel
            sellerOrderId={so.id}
            existingShipments={so.shipments ?? []}
          />
        </div>
      ))}
    </div>
  );
}
