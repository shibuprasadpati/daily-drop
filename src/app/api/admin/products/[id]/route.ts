import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";
import { productFormSchema } from "@/lib/validators/india";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "catalog_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const raw = await request.json().catch(() => null);
  const parsed = productFormSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { error } = await admin
    .from("products")
    .update({
      supplier_id: d.supplier_id || null,
      category_id: d.category_id,
      subcategory_id: d.subcategory_id || null,
      brand_id: d.brand_id || null,
      title: d.title,
      short_description: d.short_description || null,
      description: d.description,
      hsn_sac_code: d.hsn_sac_code || null,
      gst_rate: d.gst_rate,
      mrp: d.mrp,
      selling_price: d.selling_price,
      discounted_price: typeof d.discounted_price === "number" ? d.discounted_price : null,
      weight_grams: d.weight_grams,
      length_cm: d.length_cm,
      breadth_cm: d.breadth_cm,
      height_cm: d.height_cm,
      is_returnable: d.is_returnable,
      return_window_days: d.return_window_days,
      is_featured: Boolean(raw?.is_featured),
      is_trending: Boolean(raw?.is_trending),
      is_new_arrival: Boolean(raw?.is_new_arrival),
      is_bestseller: Boolean(raw?.is_bestseller),
      approval_status: raw?.approval_status || "approved",
      is_published: Boolean(raw?.is_published),
      specifications: raw?.specifications ?? {},
      seo_title: d.seo_title || null,
      seo_description: d.seo_description || null,
    })
    .eq("id", id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (typeof d.purchase_cost === "number") {
    await admin.from("admin_product_costs").upsert({
      product_id: id,
      purchase_cost: d.purchase_cost,
      updated_by: ctx.userId,
    });
  }

  await logAdminAction({
    actorId: ctx.userId,
    actorRole: ctx.adminPermissions.join(","),
    action: "admin_update_product",
    entityType: "product",
    entityId: id,
    newValues: { title: d.title, approval_status: raw?.approval_status, is_published: raw?.is_published },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx || !hasAdminAccess(ctx, "catalog_manager")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  await admin
    .from("products")
    .update({ is_published: false, approval_status: "suspended" })
    .eq("id", id);

  await logAdminAction({
    actorId: ctx.userId,
    actorRole: ctx.adminPermissions.join(","),
    action: "archive_product",
    entityType: "product",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
