import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { productFormSchema } from "@/lib/validators/india";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createSupabaseServerClient();
  if (!supabase) return NextResponse.json({ error: "Not configured" }, { status: 503 });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: seller } = await supabase
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!seller) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { data: existing } = await supabase
    .from("products")
    .select("id, seller_id, approval_status")
    .eq("id", id)
    .eq("seller_id", seller.id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const raw = await request.json().catch(() => null);

  // Quick publish toggle (only allowed when already approved)
  if (typeof raw?.toggle_publish === "boolean") {
    if (existing.approval_status !== "approved") {
      return NextResponse.json(
        { error: "Product must be approved by an administrator before publishing." },
        { status: 403 }
      );
    }
    await supabase
      .from("products")
      .update({ is_published: raw.toggle_publish })
      .eq("id", id)
      .eq("seller_id", seller.id);
    return NextResponse.json({ ok: true });
  }

  const parsed = productFormSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const d = parsed.data;
  // Seller edits require re-approval if submitting, or keep current approved status unless draft
  const nextStatus =
    raw?.approval_status === "draft"
      ? "draft"
      : existing.approval_status === "approved"
        ? "approved"
        : "pending_approval";

  const { error } = await supabase
    .from("products")
    .update({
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
      discounted_price:
        typeof d.discounted_price === "number" ? d.discounted_price : null,
      weight_grams: d.weight_grams,
      length_cm: d.length_cm,
      breadth_cm: d.breadth_cm,
      height_cm: d.height_cm,
      is_returnable: d.is_returnable,
      return_window_days: d.return_window_days,
      approval_status: nextStatus,
      is_published: nextStatus === "approved" ? undefined : false,
      specifications: raw?.specifications ?? {},
      seo_title: d.seo_title || null,
      seo_description: d.seo_description || null,
    })
    .eq("id", id)
    .eq("seller_id", seller.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
