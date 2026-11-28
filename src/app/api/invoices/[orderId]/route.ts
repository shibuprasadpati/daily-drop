import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatDateIN, formatINR } from "@/lib/utils/format";

function escapeHtml(val: unknown): string {
  return String(val ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ orderId: string }> }
) {
  const { orderId } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { data: order } = await admin
    .from("orders")
    .select("*, items:order_items(*, seller:seller_profiles(store_name, legal_name, gstin, state))")
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const isAdmin = hasAdminAccess(ctx, "order_manager");
  if (!isAdmin && order.customer_id !== ctx.userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { data: taxSetting } = await admin
    .from("site_settings")
    .select("value")
    .eq("key", "tax_config")
    .maybeSingle();

  const taxCfg = (taxSetting?.value ?? {}) as {
    legal_entity_name?: string;
    platform_gstin?: string;
    registered_state?: string;
  };

  const addr = (order.shipping_address_snapshot ?? {}) as {
    full_name?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
  };

  const items = (order.items ?? []) as Array<{
    product_title_snapshot: string;
    sku_snapshot: string;
    hsn_sac_snapshot: string | null;
    quantity: number;
    taxable_amount: number;
    gst_rate: number;
    gst_amount: number;
    line_total: number;
    ownership_type: string;
    seller?: { legal_name?: string; gstin?: string } | null;
  }>;

  const html = `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8" />
<title>GST Tax Invoice ${escapeHtml(order.order_number)} — Daily Drop</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #191817; max-width: 860px; margin: 32px auto; padding: 0 20px; }
  h1 { font-size: 22px; margin: 0; }
  .meta { display: flex; justify-content: space-between; border-bottom: 2px solid #191817; padding-bottom: 16px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
  th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
  th { background: #f5f3ef; }
  .right { text-align: right; }
  .totals { margin-top: 20px; width: 320px; margin-left: auto; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 4px 0; }
  .grand { border-top: 2px solid #191817; font-weight: 700; padding-top: 8px; margin-top: 6px; }
</style>
</head>
<body>
  <div class="meta">
    <div>
      <h1>TAX INVOICE — DAILY DROP</h1>
      <p>${escapeHtml(taxCfg.legal_entity_name || "Daily Drop Commerce")}</p>
      <p>GSTIN: ${escapeHtml(taxCfg.platform_gstin || "Pending CA Configuration")} · State: ${escapeHtml(taxCfg.registered_state || "Maharashtra")}</p>
    </div>
    <div style="text-align:right">
      <p><strong>Invoice / Order #:</strong> ${escapeHtml(order.order_number)}</p>
      <p><strong>Date:</strong> ${escapeHtml(formatDateIN(order.placed_at))}</p>
      <p><strong>Payment:</strong> ${escapeHtml(order.payment_method.toUpperCase())} (${escapeHtml(order.payment_status)})</p>
    </div>
  </div>
  <div>
    <strong>Billed &amp; Shipped To:</strong><br/>
    ${escapeHtml(addr.full_name)}<br/>
    ${escapeHtml(addr.address_line1)}, ${escapeHtml(addr.city)}, ${escapeHtml(addr.state)} - ${escapeHtml(addr.pincode)}<br/>
    Phone: +91 ${escapeHtml(addr.phone)}
  </div>
  <table>
    <thead>
      <tr>
        <th>Item Description</th>
        <th>HSN/SAC</th>
        <th>Seller</th>
        <th class="right">Qty</th>
        <th class="right">Taxable (₹)</th>
        <th class="right">GST</th>
        <th class="right">Total (₹)</th>
      </tr>
    </thead>
    <tbody>
      ${items
        .map(
          (it) => `<tr>
            <td>${escapeHtml(it.product_title_snapshot)} (${escapeHtml(it.sku_snapshot)})</td>
            <td>${escapeHtml(it.hsn_sac_snapshot || "—")}</td>
            <td>${it.ownership_type === "ADMIN_OWNED" ? "Daily Drop" : escapeHtml(it.seller?.legal_name || "Seller")}</td>
            <td class="right">${it.quantity}</td>
            <td class="right">${escapeHtml(formatINR(it.taxable_amount))}</td>
            <td class="right">${it.gst_rate}% (${escapeHtml(formatINR(it.gst_amount))})</td>
            <td class="right">${escapeHtml(formatINR(it.line_total))}</td>
          </tr>`
        )
        .join("")}
    </tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${escapeHtml(formatINR(order.subtotal_amount))}</span></div>
    <div><span>Discount</span><span>−${escapeHtml(formatINR(order.discount_amount))}</span></div>
    <div><span>Shipping</span><span>${escapeHtml(formatINR(order.shipping_amount))}</span></div>
    <div><span>Total GST</span><span>${escapeHtml(formatINR(order.tax_amount))}</span></div>
    <div class="grand"><span>Grand Total</span><span>${escapeHtml(formatINR(order.total_amount))}</span></div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
