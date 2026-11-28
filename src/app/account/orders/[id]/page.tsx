import Link from "next/link";
import { notFound } from "next/navigation";
import { Truck, FileText, ShieldCheck, Store } from "lucide-react";
import { requireAuth } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatDateTimeIN, formatINR } from "@/lib/utils/format";
import { OrderCustomerActions } from "@/components/orders/OrderCustomerActions";

export const dynamic = "force-dynamic";

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireAuth(`/login?next=/account/orders/${id}`);
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const { data: order } = await supabase
    .from("orders")
    .select(
      `
      *,
      seller_orders(
        *,
        seller:seller_profiles(id, store_name, store_slug),
        items:order_items(*),
        shipments(*)
      )
    `
    )
    .eq("id", id)
    .eq("customer_id", ctx.userId)
    .maybeSingle();

  if (!order) notFound();

  const addr = order.shipping_address_snapshot as {
    full_name?: string;
    phone?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/account/orders"
            className="text-xs font-medium text-accent hover:underline"
          >
            ← Back to Orders
          </Link>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-ink">
            Order {order.order_number}
          </h1>
          <p className="text-xs text-ink-muted">
            Placed {formatDateTimeIN(order.placed_at)} · Payment:{" "}
            {order.payment_method.toUpperCase()} ({order.payment_status})
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/api/invoices/${order.id}`}
            target="_blank"
            className="dd-btn-secondary py-2 text-xs"
          >
            <FileText className="h-4 w-4" />
            GST Tax Invoice
          </Link>
        </div>
      </div>

      {/* Summary & Address */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="dd-card p-5 text-sm">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Delivery Address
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
            Order Totals (INR)
          </h2>
          <div className="flex justify-between">
            <span className="text-ink-muted">Subtotal</span>
            <span>{formatINR(order.subtotal_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Discount</span>
            <span className="text-success">−{formatINR(order.discount_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Shipping</span>
            <span>{formatINR(order.shipping_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-ink-muted">Included GST</span>
            <span>{formatINR(order.tax_amount)}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-2 text-base font-bold text-ink">
            <span>Grand Total</span>
            <span>{formatINR(order.total_amount)}</span>
          </div>
        </div>
      </div>

      {/* Seller Sub-Orders & Separate Shipments */}
      <div className="space-y-5">
        <h2 className="font-serif text-xl font-semibold text-ink">
          Packages &amp; Shipments ({(order.seller_orders ?? []).length})
        </h2>

        {((order.seller_orders ?? []) as Array<{
          id: string;
          sub_order_number: string;
          owner_type: string;
          status: string;
          total_amount: number;
          seller?: { store_name?: string; store_slug?: string } | null;
          items?: Array<{
            id: string;
            product_title_snapshot: string;
            variant_title_snapshot: string;
            sku_snapshot: string;
            quantity: number;
            unit_price: number;
            line_total: number;
            is_returnable_snapshot: boolean;
            return_window_days_snapshot: number;
          }>;
          shipments?: Array<{
            id: string;
            fulfillment_mode: string;
            courier_name: string | null;
            tracking_id: string | null;
            tracking_url: string | null;
            awb_code: string | null;
            status: string;
            expected_delivery_date: string | null;
          }>;
        }>).map((so) => (
          <div key={so.id} className="dd-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-5 py-3.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                {so.owner_type === "ADMIN_OWNED" ? (
                  <ShieldCheck className="h-4 w-4 text-accent" />
                ) : (
                  <Store className="h-4 w-4 text-accent" />
                )}
                <span>
                  {so.sub_order_number} ·{" "}
                  {so.owner_type === "ADMIN_OWNED"
                    ? "Daily Drop Assured"
                    : so.seller?.store_name || "Verified Seller"}
                </span>
              </div>
              <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold capitalize text-ink">
                {so.status.replaceAll("_", " ")}
              </span>
            </div>

            <div className="divide-y divide-border p-5">
              {(so.items ?? []).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {item.product_title_snapshot}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {item.variant_title_snapshot} · SKU {item.sku_snapshot} · Qty {item.quantity}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-ink">
                    {formatINR(item.line_total)}
                  </p>
                </div>
              ))}
            </div>

            {(so.shipments ?? []).length > 0 && (
              <div className="border-t border-border bg-canvas px-5 py-3.5 text-xs">
                {(so.shipments ?? []).map((sh) => (
                  <div key={sh.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <Truck className="h-4 w-4 text-accent" />
                      {sh.courier_name || sh.fulfillment_mode} · Tracking:{" "}
                      {sh.awb_code || sh.tracking_id || "Pending AWB"} ({sh.status})
                    </span>
                    {sh.tracking_url && (
                      <a
                        href={sh.tracking_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-accent underline"
                      >
                        Track Shipment
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-border px-5 py-3">
              <OrderCustomerActions
                orderId={order.id}
                sellerOrderId={so.id}
                orderStatus={order.order_status}
                subOrderStatus={so.status}
                items={so.items ?? []}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
