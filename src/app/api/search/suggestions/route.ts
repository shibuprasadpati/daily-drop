import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIpFromHeaders } from "@/lib/security/rate-limit";

export async function GET(request: NextRequest) {
  const ip = getClientIpFromHeaders(request.headers);
  const rl = checkRateLimit(`search:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ suggestions: [] }, { status: 429 });
  }

  const q = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ suggestions: [] });
  }

  const [{ data: products }, { data: categories }, { data: brands }, { data: sellers }] =
    await Promise.all([
      supabase
        .from("products")
        .select("title, slug, sku")
        .eq("is_published", true)
        .eq("approval_status", "approved")
        .ilike("title", `%${q}%`)
        .limit(5),
      supabase
        .from("categories")
        .select("name, slug")
        .eq("is_active", true)
        .ilike("name", `%${q}%`)
        .limit(3),
      supabase
        .from("brands")
        .select("id, name")
        .eq("is_active", true)
        .ilike("name", `%${q}%`)
        .limit(3),
      supabase
        .from("seller_profiles")
        .select("store_name, store_slug")
        .eq("status", "approved")
        .ilike("store_name", `%${q}%`)
        .limit(3),
    ]);

  const suggestions = [
    ...(products ?? []).map((p) => ({
      type: "product" as const,
      label: p.title,
      sublabel: p.sku,
      href: `/products/${p.slug}`,
    })),
    ...(categories ?? []).map((c) => ({
      type: "category" as const,
      label: c.name,
      href: `/categories/${c.slug}`,
    })),
    ...(brands ?? []).map((b) => ({
      type: "brand" as const,
      label: b.name,
      href: `/products?brand=${b.id}`,
    })),
    ...(sellers ?? []).map((s) => ({
      type: "seller" as const,
      label: s.store_name,
      href: `/sellers/${s.store_slug}`,
    })),
  ];

  return NextResponse.json({ suggestions });
}
