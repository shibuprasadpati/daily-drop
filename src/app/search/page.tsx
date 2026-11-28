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
  title: "Search Marketplace",
  description: "Search products, categories, brands, and verified sellers across Daily Drop.",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const sort = (typeof sp.sort === "string" ? sp.sort : "popular") as
    | "newest"
    | "price_asc"
    | "price_desc"
    | "popular"
    | "rating";

  const [results, categories, brands, sellers] = await Promise.all([
    searchCatalogProducts({ q, sort, pageSize: 24 }),
    getActiveCategories(),
    getActiveBrands(),
    getApprovedSellers(30),
  ]);

  const lower = q.toLowerCase();
  const matchingCategories = lower
    ? categories.filter((c) => c.name.toLowerCase().includes(lower))
    : [];
  const matchingBrands = lower
    ? brands.filter((b) => b.name.toLowerCase().includes(lower))
    : [];
  const matchingSellers = lower
    ? sellers.filter((s) => s.store_name.toLowerCase().includes(lower))
    : [];

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="mb-8 rounded-2xl border border-border bg-surface p-6">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            {q ? `Search: "${q}"` : "Search Daily Drop"}
          </h1>
          <form method="GET" action="/search" className="mt-4 flex flex-wrap gap-3">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search products, SKU, brands, categories, or sellers..."
              className="dd-input max-w-xl flex-1"
            />
            <select name="sort" defaultValue={sort} className="dd-input w-48">
              <option value="popular">Popularity</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button type="submit" className="dd-btn-primary">
              Search
            </button>
          </form>
        </div>

        {(matchingCategories.length > 0 ||
          matchingBrands.length > 0 ||
          matchingSellers.length > 0) && (
          <div className="mb-8 grid gap-4 md:grid-cols-3">
            {matchingCategories.length > 0 && (
              <div className="dd-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Matching Categories
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {matchingCategories.map((c) => (
                    <Link
                      key={c.id}
                      href={`/categories/${c.slug}`}
                      className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-ink hover:text-accent"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {matchingBrands.length > 0 && (
              <div className="dd-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Matching Brands
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {matchingBrands.map((b) => (
                    <Link
                      key={b.id}
                      href={`/products?brand=${b.id}`}
                      className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-ink hover:text-accent"
                    >
                      {b.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {matchingSellers.length > 0 && (
              <div className="dd-card p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Matching Sellers
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {matchingSellers.map((s) => (
                    <Link
                      key={s.id}
                      href={`/sellers/${s.store_slug}`}
                      className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-ink hover:text-accent"
                    >
                      {s.store_name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {results.products.length === 0 ? (
          <EmptyState
            variant="search"
            title={q ? `No products found for "${q}"` : "Enter a keyword to search"}
            description="Try searching by product title, SKU, brand, or browse all available filters."
            actionLabel="Browse Catalog with Filters"
            actionHref="/products"
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
            {results.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </StoreShell>
  );
}
