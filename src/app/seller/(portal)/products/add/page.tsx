import { requireSeller } from "@/lib/auth/guards";
import { getActiveBrands, getActiveCategories } from "@/lib/data/catalog";
import { ProductEditorForm } from "@/components/catalog/ProductEditorForm";

export const dynamic = "force-dynamic";

export default async function SellerAddProductPage() {
  const ctx = await requireSeller();
  const [categories, brands] = await Promise.all([
    getActiveCategories(),
    getActiveBrands(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Add New Product
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create a new product listing for Daily Drop catalog review.
        </p>
      </div>
      <ProductEditorForm
        mode="seller"
        sellerId={ctx.seller.id}
        categories={categories}
        brands={brands}
        submitEndpoint="/api/seller/products"
        method="POST"
        redirectPath="/seller/products"
      />
    </div>
  );
}
