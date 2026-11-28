import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { checkoutSchema } from "@/lib/validators/india";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";
import { sendTransactionalEmail } from "@/lib/email/mailer";
import { formatINR } from "@/lib/utils/format";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const rl = checkRateLimit(`checkout:${ip}`, 12, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Please wait a moment." },
      { status: 429 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Database not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid checkout details" },
      { status: 400 }
    );
  }

  // Enforce COD order ceiling from site_settings if COD chosen
  if (parsed.data.payment_method === "cod") {
    const { data: shipSetting } = await admin
      .from("site_settings")
      .select("value")
      .eq("key", "shipping_config")
      .maybeSingle();

    const cfg = (shipSetting?.value ?? {}) as {
      cod_enabled?: boolean;
      cod_max_order_value?: number;
    };
    if (cfg.cod_enabled === false) {
      return NextResponse.json(
        { error: "Cash on Delivery is currently disabled." },
        { status: 400 }
      );
    }
  }

  const { data: rpcData, error } = await admin.rpc("create_marketplace_order", {
    p_customer_id: user.id,
    p_address_id: parsed.data.address_id,
    p_payment_method: parsed.data.payment_method,
    p_coupon_code: parsed.data.coupon_code || null,
    p_notes: parsed.data.notes || null,
    p_direct_items: parsed.data.direct_items ?? null,
  });

  if (error || !rpcData || !Array.isArray(rpcData) || rpcData.length === 0) {
    return NextResponse.json(
      { error: error?.message || "Order creation failed" },
      { status: 400 }
    );
  }

  const created = rpcData[0] as {
    order_id: string;
    order_number: string;
    total_amount: number;
    payment_method: string;
  };

  if (created.payment_method === "cod" && user.email) {
    await sendTransactionalEmail({
      to: user.email,
      subject: `Daily Drop Order Confirmed: ${created.order_number}`,
      html: `<p>Thank you for shopping with Daily Drop.</p><p>Your Cash on Delivery order <strong>${created.order_number}</strong> for <strong>${formatINR(created.total_amount)}</strong> has been confirmed.</p>`,
    });
  }

  return NextResponse.json(created, { status: 201 });
}
