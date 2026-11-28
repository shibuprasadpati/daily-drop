import { notFound } from "next/navigation";
import { MapPin, ShieldCheck, Star } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getSellerStoreBySlug } from "@/lib/data/catalog";

export const dynamic = "force-dynamic";

export default async function SellerStorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getSellerStoreBySlug(slug);
  if (!data) notFound();

  return (
    <StoreShell>
      <div className="dd-container py-8 sm:py-10">
        <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-muted font-serif text-2xl font-semibold text-accent">
                {data.seller.store_name.slice(0, 1)}
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
                  <ShieldCheck className="h-4 w-4" />
                  Verified Daily Drop Seller
                </div>
                <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
                  {data.seller.store_name}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {data.seller.city}, {data.seller.state}
                  </span>
                  {data.seller.rating_count > 0 && (
                    <span className="inline-flex items-center gap-1 text-ink">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {Number(data.seller.rating_avg).toFixed(1)} ({data.seller.rating_count} reviews)
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
          {data.seller.store_description && (
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-muted">
              {data.seller.store_description}
            </p>
          )}
        </div>

        <div className="mt-8">
          <h2 className="mb-4 font-serif text-2xl font-semibold text-ink">
            Store Catalog ({data.products.length})
          </h2>
          {data.products.length === 0 ? (
            <EmptyState
              variant="catalog"
              title="No published products from this store yet"
              description="Once this verified seller publishes approved listings, they will appear here."
              actionLabel="Browse Marketplace"
              actionHref="/products"
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {data.products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </StoreShell>
  );
}
