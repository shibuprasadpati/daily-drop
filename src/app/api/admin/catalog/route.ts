import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";
import { slugify } from "@/lib/utils/format";
import { couponSchema } from "@/lib/validators/india";

export async function POST(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const resource = body?.resource as string;

  if (resource === "category" && hasAdminAccess(ctx, "catalog_manager")) {
    const slug = slugify(body.slug || body.name);
    const { data, error } = await admin
      .from("categories")
      .insert({
        name: String(body.name).trim(),
        slug,
        parent_id: body.parent_id || null,
        description: body.description || null,
        image_url: body.image_url || null,
        default_gst_rate: Number(body.default_gst_rate ?? 18),
        default_return_window_days: Number(body.default_return_window_days ?? 7),
        is_returnable: body.is_returnable !== false,
        display_order: Number(body.display_order ?? 0),
        is_active: true,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "create_category",
      entityType: "category",
      entityId: data.id,
      newValues: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (resource === "brand" && hasAdminAccess(ctx, "catalog_manager")) {
    const slug = slugify(body.slug || body.name);
    const { data, error } = await admin
      .from("brands")
      .insert({
        name: String(body.name).trim(),
        slug,
        description: body.description || null,
        logo_url: body.logo_url || null,
        is_featured: Boolean(body.is_featured),
        is_active: true,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "create_brand",
      entityType: "brand",
      entityId: data.id,
      newValues: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (resource === "supplier" && hasAdminAccess(ctx, "catalog_manager")) {
    const { data, error } = await admin
      .from("suppliers")
      .insert({
        name: String(body.name).trim(),
        contact_name: body.contact_name || null,
        email: body.email || null,
        phone: body.phone || null,
        gstin: body.gstin || null,
        city: body.city || null,
        state: body.state || null,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (resource === "banner" && hasAdminAccess(ctx, "marketing_manager")) {
    const { data, error } = await admin
      .from("banners")
      .insert({
        title: String(body.title).trim(),
        subtitle: body.subtitle || null,
        cta_label: body.cta_label || null,
        cta_url: body.cta_url || null,
        image_url: String(body.image_url).trim(),
        placement: body.placement || "hero",
        display_order: Number(body.display_order ?? 0),
        is_active: true,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (resource === "coupon" && hasAdminAccess(ctx, "marketing_manager")) {
    const parsed = couponSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon data" },
        { status: 400 }
      );
    }
    const c = parsed.data;
    const { data, error } = await admin
      .from("coupons")
      .insert({
        code: c.code,
        title: c.title,
        description: c.description || null,
        discount_type: c.discount_type,
        discount_value: c.discount_value,
        max_discount_amount:
          typeof c.max_discount_amount === "number" ? c.max_discount_amount : null,
        min_order_amount: c.min_order_amount,
        scope: c.scope,
        category_id: c.category_id || null,
        seller_id: c.seller_id || null,
        cost_bearer: c.cost_bearer,
        usage_limit: typeof c.usage_limit === "number" ? c.usage_limit : null,
        per_customer_limit: c.per_customer_limit,
        expires_at: c.expires_at ? new Date(c.expires_at).toISOString() : null,
        is_active: c.is_active,
        created_by: ctx.userId,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "create_coupon",
      entityType: "coupon",
      entityId: data.id,
      newValues: data,
    });
    return NextResponse.json({ data }, { status: 201 });
  }

  return NextResponse.json({ error: "Unsupported resource or permission denied" }, { status: 403 });
}

export async function DELETE(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const { searchParams } = new URL(request.url);
  const resource = searchParams.get("resource");
  const id = searchParams.get("id");
  if (!resource || !id) {
    return NextResponse.json({ error: "Missing resource or id" }, { status: 400 });
  }

  const tableMap: Record<string, { table: string; perm: Parameters<typeof hasAdminAccess>[1] }> = {
    category: { table: "categories", perm: "catalog_manager" },
    brand: { table: "brands", perm: "catalog_manager" },
    banner: { table: "banners", perm: "marketing_manager" },
    coupon: { table: "coupons", perm: "marketing_manager" },
  };

  const target = tableMap[resource];
  if (!target || !hasAdminAccess(ctx, target.perm)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await admin.from(target.table).delete().eq("id", id);
  await logAdminAction({
    actorId: ctx.userId,
    actorRole: ctx.adminPermissions.join(","),
    action: `delete_${resource}`,
    entityType: resource,
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
