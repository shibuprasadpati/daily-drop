import { notFound } from "next/navigation";
import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getActiveBrands, getActiveCategories } from "@/lib/data/catalog";
import { ProductEditorForm } from "@/components/catalog/ProductEditorForm";

export const dynamic = "force-dynamic";

export default async function SellerEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const [{ data: product }, categories, brands] = await Promise.all([
    supabase
      .from("products")
      .select(
        `
        *,
        images:product_images(*),
        variants:product_variants(*, inventory(*))
      `
      )
      .eq("id", id)
      .eq("seller_id", ctx.seller.id)
      .maybeSingle(),
    getActiveCategories(),
    getActiveBrands(),
  ]);

  if (!product) notFound();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Edit Product: {product.title}
        </h1>
      </div>
      <ProductEditorForm
        mode="seller"
        sellerId={ctx.seller.id}
        categories={categories}
        brands={brands}
        submitEndpoint={`/api/seller/products/${product.id}`}
        method="PATCH"
        redirectPath="/seller/products"
        initialData={{
          id: product.id,
          title: product.title,
          slug: product.slug,
          short_description: product.short_description ?? "",
          description: product.description,
          category_id: product.category_id,
          subcategory_id: product.subcategory_id ?? "",
          brand_id: product.brand_id ?? "",
          sku: product.sku,
          hsn_sac_code: product.hsn_sac_code ?? "",
          gst_rate: Number(product.gst_rate),
          mrp: Number(product.mrp),
          selling_price: Number(product.selling_price),
          discounted_price: product.discounted_price ? String(product.discounted_price) : "",
          weight_grams: product.weight_grams,
          length_cm: Number(product.length_cm),
          breadth_cm: Number(product.breadth_cm),
          height_cm: Number(product.height_cm),
          is_returnable: product.is_returnable,
          return_window_days: product.return_window_days,
          approval_status: product.approval_status,
          seo_title: product.seo_title ?? "",
          seo_description: product.seo_description ?? "",
          specifications: product.specifications ?? {},
          images: product.images ?? [],
          variants: ((product.variants ?? []) as Array<{
            id: string;
            title: string;
            sku: string;
            size: string | null;
            color: string | null;
            color_hex: string | null;
            material: string | null;
            mrp: number;
            selling_price: number;
            discounted_price: number | null;
            inventory?: { stock_quantity: number; low_stock_threshold: number } | Array<{ stock_quantity: number; low_stock_threshold: number }>;
          }>).map((v) => {
            const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
            return {
              id: v.id,
              title: v.title,
              sku: v.sku,
              size: v.size ?? "",
              color: v.color ?? "",
              color_hex: v.color_hex ?? "",
              material: v.material ?? "",
              mrp: Number(v.mrp),
              selling_price: Number(v.selling_price),
              discounted_price: v.discounted_price ? String(v.discounted_price) : "",
              stock_quantity: inv?.stock_quantity ?? 0,
              low_stock_threshold: inv?.low_stock_threshold ?? 5,
            };
          }),
        }}
      />
    </div>
  );
}
