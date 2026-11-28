import Link from "next/link";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import {
  getActiveBrands,
  getActiveCategories,
  getApprovedSellers,
  searchCatalogProducts,
} from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "All Products",
  description:
    "Browse verified multi-vendor and Daily Drop Assured products with filters for category, brand, seller, price, rating, and availability.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const category = typeof sp.category === "string" ? sp.category : undefined;
  const subcategory = typeof sp.subcategory === "string" ? sp.subcategory : undefined;
  const brand = typeof sp.brand === "string" ? sp.brand : undefined;
  const seller = typeof sp.seller === "string" ? sp.seller : undefined;
  const minPrice = typeof sp.minPrice === "string" && sp.minPrice ? Number(sp.minPrice) : undefined;
  const maxPrice = typeof sp.maxPrice === "string" && sp.maxPrice ? Number(sp.maxPrice) : undefined;
  const minRating = typeof sp.minRating === "string" && sp.minRating ? Number(sp.minRating) : undefined;
  const inStockOnly = sp.inStock === "true";
  const discountedOnly = sp.discounted === "true";
  const sort = (typeof sp.sort === "string" ? sp.sort : "newest") as
    | "newest"
    | "price_asc"
    | "price_desc"
    | "popular"
    | "rating";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const [results, categories, brands, sellers] = await Promise.all([
    searchCatalogProducts({
      q,
      category,
      subcategory,
      brand,
      seller,
      minPrice,
      maxPrice,
      minRating,
      inStockOnly,
      discountedOnly,
      sort,
      page,
      pageSize: 20,
    }),
    getActiveCategories(),
    getActiveBrands(),
    getApprovedSellers(30),
  ]);

  const rootCategories = categories.filter((c) => !c.parent_id);
  const subCategories = category
    ? categories.filter((c) => c.parent_id === category)
    : categories.filter((c) => Boolean(c.parent_id));

  function pageHref(nextPage: number) {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (subcategory) params.set("subcategory", subcategory);
    if (brand) params.set("brand", brand);
    if (seller) params.set("seller", seller);
    if (minPrice !== undefined) params.set("minPrice", String(minPrice));
    if (maxPrice !== undefined) params.set("maxPrice", String(maxPrice));
    if (minRating !== undefined) params.set("minRating", String(minRating));
    if (inStockOnly) params.set("inStock", "true");
    if (discountedOnly) params.set("discounted", "true");
    if (sort) params.set("sort", sort);
    params.set("page", String(nextPage));
    return `/products?${params.toString()}`;
  }

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="font-serif text-3xl font-semibold text-ink">
              {q ? `Results for "${q}"` : "Marketplace Catalog"}
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              Showing {results.products.length} of {results.total} approved listings
            </p>
          </div>
          <Link href="/products" className="text-sm font-medium text-accent hover:underline">
            Clear all filters
          </Link>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Filters Sidebar */}
          <aside className="lg:col-span-3">
            <form
              method="GET"
              action="/products"
              className="dd-card space-y-5 p-5"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Search
                </label>
                <input
                  type="text"
                  name="q"
                  defaultValue={q ?? ""}
                  placeholder="Keyword or SKU..."
                  className="dd-input mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Category
                </label>
                <select
                  name="category"
                  defaultValue={category ?? ""}
                  className="dd-input mt-1.5"
                >
                  <option value="">All Categories</option>
                  {rootCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {subCategories.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                    Subcategory
                  </label>
                  <select
                    name="subcategory"
                    defaultValue={subcategory ?? ""}
                    className="dd-input mt-1.5"
                  >
                    <option value="">All Subcategories</option>
                    {subCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Brand
                </label>
                <select name="brand" defaultValue={brand ?? ""} className="dd-input mt-1.5">
                  <option value="">All Brands</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Seller
                </label>
                <select name="seller" defaultValue={seller ?? ""} className="dd-input mt-1.5">
                  <option value="">All Verified Sellers</option>
                  {sellers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.store_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Price Range (₹)
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    name="minPrice"
                    min={0}
                    defaultValue={minPrice ?? ""}
                    placeholder="Min"
                    className="dd-input"
                  />
                  <input
                    type="number"
                    name="maxPrice"
                    min={0}
                    defaultValue={maxPrice ?? ""}
                    placeholder="Max"
                    className="dd-input"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Minimum Rating
                </label>
                <select
                  name="minRating"
                  defaultValue={minRating ?? ""}
                  className="dd-input mt-1.5"
                >
                  <option value="">Any rating</option>
                  <option value="4">4★ &amp; above</option>
                  <option value="3">3★ &amp; above</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink">
                  Sort By
                </label>
                <select name="sort" defaultValue={sort} className="dd-input mt-1.5">
                  <option value="newest">Newest Arrivals</option>
                  <option value="popular">Popularity</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="rating">Customer Rating</option>
                </select>
              </div>

              <div className="space-y-2 pt-1 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="inStock"
                    value="true"
                    defaultChecked={inStockOnly}
                    className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  />
                  <span>In stock only</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    name="discounted"
                    value="true"
                    defaultChecked={discountedOnly}
                    className="h-4 w-4 rounded border-border text-accent focus:ring-accent"
                  />
                  <span>On discount</span>
                </label>
              </div>

              <button type="submit" className="dd-btn-primary w-full">
                Apply Filters
              </button>
            </form>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            {results.products.length === 0 ? (
              <EmptyState
                variant={q ? "search" : "catalog"}
                title="No matching products found"
                description="Try clearing some filters or check back as Daily Drop and approved sellers publish new inventory."
                actionLabel="Reset Filters"
                actionHref="/products"
              />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:gap-6">
                  {results.products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                {results.totalPages > 1 && (
                  <div className="mt-10 flex items-center justify-center gap-2">
                    {page > 1 && (
                      <Link href={pageHref(page - 1)} className="dd-btn-secondary">
                        Previous
                      </Link>
                    )}
                    <span className="px-4 text-sm text-ink-muted">
                      Page {page} of {results.totalPages}
                    </span>
                    {page < results.totalPages && (
                      <Link href={pageHref(page + 1)} className="dd-btn-secondary">
                        Next
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
