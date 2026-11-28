import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { computeCouponDiscount } from "@/lib/commerce/pricing";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const rl = checkRateLimit(`coupon:${ip}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many coupon attempts" }, { status: 429 });
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const code = String(body?.code || "").trim().toUpperCase();
  if (!code) return NextResponse.json({ error: "Enter a coupon code" }, { status: 400 });

  const { data: coupon } = await admin
    .from("coupons")
    .select("*")
    .eq("code", code)
    .eq("is_active", true)
    .maybeSingle();

  if (!coupon) {
    return NextResponse.json({ error: "Invalid coupon code" }, { status: 404 });
  }

  const now = Date.now();
  if (new Date(coupon.starts_at).getTime() > now) {
    return NextResponse.json({ error: "Coupon is not active yet" }, { status: 400 });
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= now) {
    return NextResponse.json({ error: "Coupon has expired" }, { status: 400 });
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
  }

  const { count: userUses } = await admin
    .from("coupon_redemptions")
    .select("*", { count: "exact", head: true })
    .eq("coupon_id", coupon.id)
    .eq("user_id", user.id);

  if ((userUses ?? 0) >= coupon.per_customer_limit) {
    return NextResponse.json({ error: "Per-customer coupon limit reached" }, { status: 400 });
  }

  const items = Array.isArray(body?.items) ? body.items : [];
  const result = computeCouponDiscount(coupon, items);
  if (!result.eligible) {
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  return NextResponse.json({
    valid: true,
    code: coupon.code,
    title: coupon.title,
    discountAmount: result.discountAmount,
    freeShipping: result.freeShipping,
  });
}
