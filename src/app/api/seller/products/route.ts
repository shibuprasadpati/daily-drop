import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { productFormSchema } from "@/lib/validators/india";
import { slugify } from "@/lib/utils/format";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: seller } = await supabase
    .from("seller_profiles")
    .select("id, status")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!seller || seller.status !== "approved") {
    return NextResponse.json(
      { error: "Only approved sellers can create product listings." },
      { status: 403 }
    );
  }

  const raw = await request.json().catch(() => null);
  const parsed = productFormSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const targetStatus =
    raw?.approval_status === "draft" ? "draft" : "pending_approval";
  const slugBase = slugify(d.slug || d.title) || `product-${Date.now()}`;
  const uniqueSlug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      ownership_type: "SELLER_OWNED",
      seller_id: seller.id,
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
      discounted_price:
        typeof d.discounted_price === "number" ? d.discounted_price : null,
      weight_grams: d.weight_grams,
      length_cm: d.length_cm,
      breadth_cm: d.breadth_cm,
      height_cm: d.height_cm,
      is_returnable: d.is_returnable,
      return_window_days: d.return_window_days,
      approval_status: targetStatus,
      is_published: false,
      is_featured: false,
      specifications: raw?.specifications ?? {},
      seo_title: d.seo_title || null,
      seo_description: d.seo_description || null,
    })
    .select("id")
    .single();

  if (error || !product) {
    return NextResponse.json(
      { error: error?.message || "Failed to create product" },
      { status: 500 }
    );
  }

  const images = Array.isArray(raw?.images) ? raw.images : [];
  if (images.length > 0) {
    await supabase.from("product_images").insert(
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

  const variants = Array.isArray(raw?.variants) && raw.variants.length > 0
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
    const { data: createdVar } = await supabase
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
      await supabase.from("inventory").insert({
        variant_id: createdVar.id,
        product_id: product.id,
        stock_quantity: Math.max(0, Number(v.stock_quantity ?? d.stock_quantity)),
        reserved_quantity: 0,
        low_stock_threshold: Math.max(0, Number(v.low_stock_threshold ?? 5)),
      });
    }
  }

  return NextResponse.json({ id: product.id }, { status: 201 });
}
