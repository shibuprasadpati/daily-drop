import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getCategoryBySlug, searchCatalogProducts } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCategoryBySlug(slug);
  if (!data) return { title: "Category Not Found" };

  return {
    title: data.category.seo_title || data.category.name,
    description:
      data.category.seo_description ||
      data.category.description ||
      `Shop ${data.category.name} on Daily Drop India.`,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const data = await getCategoryBySlug(slug);
  if (!data) notFound();

  const sort = (typeof sp.sort === "string" ? sp.sort : "newest") as
    | "newest"
    | "price_asc"
    | "price_desc"
    | "popular"
    | "rating";
  const page = typeof sp.page === "string" ? Math.max(1, Number(sp.page) || 1) : 1;

  const isSubcategory = Boolean(data.category.parent_id);
  const results = await searchCatalogProducts({
    category: isSubcategory ? undefined : data.category.id,
    subcategory: isSubcategory ? data.category.id : undefined,
    sort,
    page,
    pageSize: 20,
  });

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: "/" },
      { "@type": "ListItem", position: 2, name: data.category.name },
    ],
  };

  return (
    <StoreShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="dd-container py-8 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>{" "}
          / <span className="text-ink">{data.category.name}</span>
        </nav>

        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <h1 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">
            {data.category.name}
          </h1>
          {data.category.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {data.category.description}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span className="rounded-full bg-surface-muted px-3 py-1">
              GST {data.category.default_gst_rate}% Category Standard
            </span>
            <span className="rounded-full bg-surface-muted px-3 py-1">
              {data.category.is_returnable
                ? `${data.category.default_return_window_days}-day return policy`
                : "Non-returnable category"}
            </span>
          </div>

          {data.subcategories.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4">
              {data.subcategories.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/categories/${sub.slug}`}
                  className="rounded-full border border-border bg-canvas px-4 py-1.5 text-xs font-medium text-ink hover:border-accent hover:text-accent"
                >
                  {sub.name}
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between">
          <p className="text-sm text-ink-muted">
            {results.total} product{results.total === 1 ? "" : "s"}
          </p>
          <form method="GET" className="flex items-center gap-2">
            <select name="sort" defaultValue={sort} className="dd-input w-48 py-1.5 text-xs">
              <option value="newest">Newest Arrivals</option>
              <option value="popular">Popularity</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Rating</option>
            </select>
            <button type="submit" className="dd-btn-secondary py-1.5 text-xs">
              Sort
            </button>
          </form>
        </div>

        <div className="mt-6">
          {results.products.length === 0 ? (
            <EmptyState
              variant="catalog"
              title={`No listings in ${data.category.name} yet`}
              description="Approved products assigned to this category will appear here automatically."
              actionLabel="Browse All Products"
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
      </div>
    </StoreShell>
  );
}
