import type { MetadataRoute } from "next";
import { publicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = publicEnv.appUrl;
  const staticRoutes: MetadataRoute.Sitemap = [
    "",
    "/products",
    "/search",
    "/about",
    "/contact",
    "/privacy-policy",
    "/terms",
    "/shipping-policy",
    "/return-policy",
    "/seller/register",
  ].map((path) => ({
    url: `${base}${path}`,
    changeFrequency: "daily",
    priority: path === "" ? 1 : 0.7,
  }));

  const supabase = await createSupabaseServerClient();
  if (!supabase) return staticRoutes;

  const [{ data: products }, { data: categories }, { data: sellers }] =
    await Promise.all([
      supabase
        .from("products")
        .select("slug, updated_at")
        .eq("is_published", true)
        .eq("approval_status", "approved")
        .limit(500),
      supabase.from("categories").select("slug, updated_at").eq("is_active", true),
      supabase
        .from("seller_profiles")
        .select("store_slug, updated_at")
        .eq("status", "approved"),
    ]);

  return [
    ...staticRoutes,
    ...(categories ?? []).map((c) => ({
      url: `${base}/categories/${c.slug}`,
      lastModified: c.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...(products ?? []).map((p) => ({
      url: `${base}/products/${p.slug}`,
      lastModified: p.updated_at,
      changeFrequency: "daily" as const,
      priority: 0.9,
    })),
    ...(sellers ?? []).map((s) => ({
      url: `${base}/sellers/${s.store_slug}`,
      lastModified: s.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
  ];
}
