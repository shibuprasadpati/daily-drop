import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUserContext, hasAdminAccess } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { logAdminAction } from "@/lib/security/audit";
import { productFormSchema } from "@/lib/validators/india";
import { slugify } from "@/lib/utils/format";

export async function POST(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!hasAdminAccess(ctx, "catalog_manager") || !ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const raw = await request.json().catch(() => null);
  const parsed = productFormSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const slugBase = slugify(d.slug || d.title) || `dd-${Date.now()}`;
  const uniqueSlug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: product, error } = await admin
    .from("products")
    .insert({
      ownership_type: "ADMIN_OWNED",
      seller_id: null,
      supplier_id: d.supplier_id || null,
      category_id: d.category_id,
      subcategory_id: d.subcategory_id || null,
      brand_id: d.brand_id || null,
      title: d.title,
      slug: uniqueSlug,
      short_description: d.short_description || null,
      description: d.description,
      sku: d.sku.toUpperCase(),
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
      is_new_arrival: Boolean(raw?.is_new_arrival ?? true),
      is_bestseller: Boolean(raw?.is_bestseller),
      approval_status: raw?.approval_status || "approved",
      is_published: Boolean(raw?.is_published ?? true),
      specifications: raw?.specifications ?? {},
      seo_title: d.seo_title || null,
      seo_description: d.seo_description || null,
    })
    .select("id")
    .single();

  if (error || !product) {
    return NextResponse.json(
      { error: error?.message || "Failed to create admin product" },
      { status: 500 }
    );
  }

  // Store purchase cost strictly in isolated admin_product_costs table
  if (typeof d.purchase_cost === "number") {
    await admin.from("admin_product_costs").upsert({
      product_id: product.id,
      purchase_cost: d.purchase_cost,
      updated_by: ctx.userId,
    });
  }

  const images = Array.isArray(raw?.images) ? raw.images : [];
  if (images.length > 0) {
    await admin.from("product_images").insert(
      images.map((img: { storage_path: string; public_url: string; alt_text?: string; is_primary?: boolean }, idx: number) => ({
        product_id: product.id,
        storage_path: img.storage_path,
        public_url: img.public_url,
        alt_text: img.alt_text || d.title,
        display_order: idx,
        is_primary: Boolean(img.is_primary ?? idx === 0),
      }))
    );
  }

  const variants =
    Array.isArray(raw?.variants) && raw.variants.length > 0
      ? raw.variants
      : [
          {
            title: "Standard",
            sku: `${d.sku.toUpperCase()}-STD`,
            mrp: d.mrp,
            selling_price: d.selling_price,
            discounted_price: typeof d.discounted_price === "number" ? d.discounted_price : null,
            stock_quantity: d.stock_quantity,
            low_stock_threshold: d.low_stock_threshold,
          },
        ];

  for (const v of variants) {
    const { data: createdVar } = await admin
      .from("product_variants")
      .insert({
        product_id: product.id,
        sku: String(v.sku || `${d.sku}-${Date.now()}`).toUpperCase(),
        title: v.title || "Standard",
        size: v.size || null,
        color: v.color || null,
        color_hex: v.color_hex || null,
        material: v.material || null,
        mrp: Number(v.mrp ?? d.mrp),
        selling_price: Number(v.selling_price ?? d.selling_price),
        discounted_price: v.discounted_price ? Number(v.discounted_price) : null,
        weight_grams: d.weight_grams,
        is_active: true,
      })
      .select("id")
      .single();

    if (createdVar) {
      await admin.from("inventory").insert({
        variant_id: createdVar.id,
        product_id: product.id,
        stock_quantity: Math.max(0, Number(v.stock_quantity ?? d.stock_quantity)),
        reserved_quantity: 0,
        low_stock_threshold: Math.max(0, Number(v.low_stock_threshold ?? 5)),
      });
    }
  }

  await logAdminAction({
    actorId: ctx.userId,
    actorRole: ctx.adminPermissions.join(","),
    action: "create_admin_product",
    entityType: "product",
    entityId: product.id,
    newValues: { title: d.title, sku: d.sku },
  });

  return NextResponse.json({ id: product.id }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const ctx = await getCurrentUserContext();
  if (!hasAdminAccess(ctx, "catalog_manager") || !ctx) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const body = await request.json().catch(() => null);
  const productId = body?.product_id as string | undefined;
  if (!productId) {
    return NextResponse.json({ error: "Missing product_id" }, { status: 400 });
  }

  // Approval workflow action
  if (typeof body?.approval_action === "string") {
    const action = body.approval_action as "approved" | "rejected" | "suspended";
    const isPublished = action === "approved";

    const { error } = await admin
      .from("products")
      .update({
        approval_status: action,
        is_published: isPublished,
      })
      .eq("id", productId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await admin.from("product_approvals").insert({
      product_id: productId,
      action,
      reviewed_by: ctx.userId,
      notes: typeof body?.notes === "string" ? body.notes : null,
    });

    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: `product_${action}`,
      entityType: "product",
      entityId: productId,
      newValues: { approval_status: action, is_published: isPublished },
    });

    return NextResponse.json({ ok: true });
  }

  // Flag toggles (publish / feature / trending)
  const updates: Record<string, unknown> = {};
  if (typeof body?.is_published === "boolean") updates.is_published = body.is_published;
  if (typeof body?.is_featured === "boolean") updates.is_featured = body.is_featured;
  if (typeof body?.is_trending === "boolean") updates.is_trending = body.is_trending;

  if (Object.keys(updates).length > 0) {
    await admin.from("products").update(updates).eq("id", productId);
    await logAdminAction({
      actorId: ctx.userId,
      actorRole: ctx.adminPermissions.join(","),
      action: "update_product_flags",
      entityType: "product",
      entityId: productId,
      newValues: updates,
    });
  }

  return NextResponse.json({ ok: true });
}
