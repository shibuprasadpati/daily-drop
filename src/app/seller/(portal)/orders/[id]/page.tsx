import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { ShipmentFulfillmentPanel } from "@/components/shipping/ShipmentFulfillmentPanel";

export const dynamic = "force-dynamic";

export default async function SellerOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const { data: so } = await supabase
    .from("seller_orders")
    .select(
      `
      *,
      order:orders(order_number, shipping_address_snapshot, payment_method, payment_status, placed_at),
      items:order_items(*),
      shipments(*)
    `
    )
    .eq("id", id)
    .eq("seller_id", ctx.seller.id)
    .maybeSingle();

  if (!so) notFound();

  const parent = Array.isArray(so.order) ? so.order[0] : so.order;
  const addr = (parent?.shipping_address_snapshot ?? {}) as {
    full_name?: string;
    phone?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/seller/orders" className="text-xs font-medium text-accent hover:underline">
          ← Back to Seller Orders
        </Link>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-ink">
          Sub-Order {so.sub_order_number}
        </h1>
        <p className="text-xs text-ink-muted">
          Parent Order {parent?.order_number} · Placed {formatDateTimeIN(parent?.placed_at)}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="dd-card p-5 text-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Ship To
          </h2>
          <p className="mt-2 font-semibold text-ink">{addr.full_name}</p>
          <p className="text-ink-muted">{addr.address_line1}</p>
          <p className="text-ink-muted">
            {addr.city}, {addr.state} — {addr.pincode}
          </p>
          <p className="mt-1 text-xs text-ink-muted">Phone: +91 {addr.phone}</p>
        </div>

        <div className="dd-card space-y-2 p-5 text-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Financial Snapshot
          </h2>
          <div className="flex justify-between">
            <span className="text-ink-muted">Gross Subtotal</span>
            <span>{formatINR(so.subtotal_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Commission</span>
            <span className="text-danger">−{formatINR(so.commission_total)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 font-bold text-ink">
            <span>Net Seller Payable</span>
            <span className="text-success">{formatINR(so.seller_payable_total)}</span>
          </div>
        </div>
      </div>

      <div className="dd-card divide-y divide-border p-5">
        {((so.items ?? []) as Array<{
          id: string;
          product_title_snapshot: string;
          variant_title_snapshot: string;
          sku_snapshot: string;
          quantity: number;
          line_total: number;
          commission_amount_snapshot: number;
          seller_payable_amount: number;
        }>).map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-sm">
            <div>
              <p className="font-medium text-ink">{item.product_title_snapshot}</p>
              <p className="text-xs text-ink-muted">
                {item.variant_title_snapshot} · SKU {item.sku_snapshot} · Qty {item.quantity}
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold text-ink">{formatINR(item.line_total)}</p>
              <p className="text-ink-muted">
                Payable: {formatINR(item.seller_payable_amount)}
              </p>
            </div>
          </div>
        ))}
      </div>

      <ShipmentFulfillmentPanel
        sellerOrderId={so.id}
        existingShipments={(so.shipments ?? []) as never[]}
      />
    </div>
  );
}
