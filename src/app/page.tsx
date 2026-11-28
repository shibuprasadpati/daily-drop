import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ShieldCheck, Truck, IndianRupee, Store, Sparkles } from "lucide-react";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductCard } from "@/components/catalog/ProductCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { getHomepageData } from "@/lib/data/catalog";
import type { PublicProduct } from "@/types/database";

export const dynamic = "force-dynamic";

function ProductShelf({
  title,
  subtitle,
  href,
  products,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  subtitle: string;
  href: string;
  products: PublicProduct[];
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <section className="dd-container py-10 sm:py-12">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {title}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
        </div>
        <Link
          href={href}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
        >
          View all <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {products.length === 0 ? (
        <EmptyState
          variant="catalog"
          title={emptyTitle}
          description={emptyDescription}
          actionLabel="Browse Full Catalog"
          actionHref="/products"
        />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </section>
  );
}

export default async function HomePage() {
  const data = await getHomepageData();
  const heroBanners = data.banners.filter((b) => b.placement === "hero");
  const promoBanners = data.banners.filter((b) => b.placement === "promo_strip");
  const rootCategories = data.categories.filter((c) => !c.parent_id);

  return (
    <StoreShell>
      {/* Hero Promotional Banner */}
      <section className="border-b border-border bg-surface">
        <div className="dd-container py-8 sm:py-12">
          {heroBanners.length > 0 ? (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-surface-muted lg:col-span-8">
                <div className="relative aspect-[16/9] w-full">
                  <Image
                    src={heroBanners[0]!.image_url}
                    alt={heroBanners[0]!.title}
                    fill
                    priority
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
                    <h1 className="font-serif text-3xl font-semibold sm:text-4xl">
                      {heroBanners[0]!.title}
                    </h1>
                    {heroBanners[0]!.subtitle && (
                      <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-base">
                        {heroBanners[0]!.subtitle}
                      </p>
                    )}
                    {heroBanners[0]!.cta_url && (
                      <Link
                        href={heroBanners[0]!.cta_url}
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-ink hover:bg-accent hover:text-white"
                      >
                        {heroBanners[0]!.cta_label || "Shop Now"}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-canvas p-6 lg:col-span-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                    <Sparkles className="h-3.5 w-3.5" />
                    Daily Drop Marketplace
                  </span>
                  <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
                    {data.settings.tagline}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                    Shop Daily Drop Assured exclusives alongside verified Indian
                    independent sellers in one unified checkout.
                  </p>
                </div>
                <div className="space-y-3 border-t border-border pt-4 text-xs text-ink-muted">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-accent" />
                    <span>Verified Sellers &amp; GST Tax Invoices</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <IndianRupee className="h-4 w-4 text-accent" />
                    <span>Razorpay UPI / Cards &amp; Cash on Delivery</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Truck className="h-4 w-4 text-accent" />
                    <span>Pan-India PIN Code Tracking</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid items-center gap-10 rounded-2xl border border-border bg-canvas p-8 sm:p-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
                  Daily Drop India
                </span>
                <h1 className="mt-4 font-serif text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
                  Discover More. Shop Better.
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-muted">
                  A curated Indian multi-vendor marketplace uniting Daily Drop
                  Assured essentials and approved independent sellers — built with
                  transparent GST billing, multi-seller cart splitting, and
                  nationwide delivery.
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link href="/products" className="dd-btn-primary">
                    Explore Marketplace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/seller/register" className="dd-btn-secondary">
                    Start Selling on Daily Drop
                  </Link>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
                <div className="dd-card p-5">
                  <ShieldCheck className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Daily Drop Assured
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Direct platform-sourced products vetted for quality and fast dispatch.
                  </p>
                </div>
                <div className="dd-card p-5">
                  <Store className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Verified Indian Sellers
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    PAN &amp; GSTIN verified independent brands with dedicated storefronts.
                  </p>
                </div>
                <div className="dd-card p-5">
                  <IndianRupee className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Razorpay &amp; COD
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Server-verified UPI, cards, netbanking, and Cash on Delivery.
                  </p>
                </div>
                <div className="dd-card p-5">
                  <Truck className="h-5 w-5 text-accent" />
                  <h3 className="mt-3 text-sm font-semibold text-ink">
                    Multi-Package Tracking
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                    Track every seller shipment individually inside one order history.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Shop by Category */}
      <section className="dd-container py-10 sm:py-12">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Shop by Category
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Curated departments across the Daily Drop catalog.
            </p>
          </div>
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
          >
            All Products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {rootCategories.length === 0 ? (
          <EmptyState
            variant="catalog"
            title="Categories are ready to be published"
            description="No categories have been created yet. Once an administrator adds active categories in the Admin Dashboard, they will appear here automatically."
            actionLabel="Go to Admin Dashboard"
            actionHref="/admin/categories"
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {rootCategories.slice(0, 12).map((cat) => (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group overflow-hidden rounded-xl border border-border bg-surface p-4 text-center transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-soft"
              >
                <div className="relative mx-auto mb-3 aspect-square w-20 overflow-hidden rounded-full bg-surface-muted">
                  {cat.image_url ? (
                    <Image
                      src={cat.image_url}
                      alt={cat.name}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-serif text-xl font-semibold text-accent">
                      {cat.name.slice(0, 1)}
                    </span>
                  )}
                </div>
                <p className="text-sm font-medium text-ink group-hover:text-accent">
                  {cat.name}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Admin Featured Products */}
      <ProductShelf
        title="Daily Drop Assured"
        subtitle="Platform-sourced selections curated and fulfilled directly by Daily Drop."
        href="/products?sort=popular"
        products={data.adminFeatured}
        emptyTitle="No Daily Drop Assured selections published yet"
        emptyDescription="Admin-owned featured products will appear here as soon as they are published from the Admin Catalog."
      />

      {/* Promo Strip Banners (if configured) */}
      {promoBanners.length > 0 && (
        <section className="dd-container py-4">
          <div className="grid gap-4 md:grid-cols-2">
            {promoBanners.slice(0, 2).map((banner) => (
              <Link
                key={banner.id}
                href={banner.cta_url || "/products"}
                className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-soft"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                  Marketplace Spotlight
                </p>
                <h3 className="mt-1 font-serif text-xl font-semibold text-ink group-hover:text-accent">
                  {banner.title}
                </h3>
                {banner.subtitle && (
                  <p className="mt-1 text-sm text-ink-muted">{banner.subtitle}</p>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Trending Products */}
      <ProductShelf
        title="Trending Now"
        subtitle="Popular drops gaining momentum across India."
        href="/products?sort=popular"
        products={data.trending}
        emptyTitle="No trending products yet"
        emptyDescription="Approved products marked as trending will surface here automatically."
      />

      {/* New Arrivals */}
      <ProductShelf
        title="New Arrivals"
        subtitle="Freshly approved additions from Daily Drop and verified sellers."
        href="/products?sort=newest"
        products={data.newArrivals.length > 0 ? data.newArrivals : data.recentlyAdded}
        emptyTitle="Catalog awaiting first drops"
        emptyDescription="Publish products via the Admin Dashboard or an approved Seller Account to showcase new arrivals."
      />

      {/* Best Sellers */}
      {data.bestSellers.length > 0 && (
        <ProductShelf
          title="Best Sellers"
          subtitle="Top-performing essentials backed by real customer orders."
          href="/products?sort=popular"
          products={data.bestSellers}
          emptyTitle="No best sellers yet"
          emptyDescription="Best-selling items appear once verified customer orders are placed."
        />
      )}

      {/* Special Offers */}
      {data.specialOffers.length > 0 && (
        <ProductShelf
          title="Special Offers"
          subtitle="Limited-time price reductions across verified listings."
          href="/products?discounted=true"
          products={data.specialOffers}
          emptyTitle="No active price drops"
          emptyDescription="Discounted listings appear here automatically."
        />
      )}

      {/* Featured Sellers */}
      <section className="dd-container py-10 sm:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink sm:text-3xl">
              Featured Independent Sellers
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Verified Indian businesses approved to sell on Daily Drop.
            </p>
          </div>
          <Link
            href="/seller/register"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:text-accent-hover"
          >
            Open Your Store <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {data.featuredSellers.length === 0 ? (
          <EmptyState
            variant="sellers"
            title="Independent seller stores launching soon"
            description="Register as a seller and complete KYC verification. Approved stores featured by Daily Drop appear here."
            actionLabel="Apply to Sell"
            actionHref="/seller/register"
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.featuredSellers.map((seller) => (
              <Link
                key={seller.id}
                href={`/sellers/${seller.store_slug}`}
                className="dd-card group flex items-start gap-4 p-5 transition-all hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface-muted font-serif text-xl font-semibold text-accent">
                  {seller.store_name.slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold text-ink group-hover:text-accent">
                    {seller.store_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {seller.city}, {seller.state}
                  </p>
                  {seller.store_description && (
                    <p className="mt-2 line-clamp-2 text-xs text-ink-muted">
                      {seller.store_description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recently Added */}
      {data.recentlyAdded.length > 0 && (
        <ProductShelf
          title="Recently Added"
          subtitle="Latest approved listings added to the marketplace."
          href="/products?sort=newest"
          products={data.recentlyAdded}
          emptyTitle="No recent products"
          emptyDescription="Recently published items appear here."
        />
      )}
    </StoreShell>
  );
}
