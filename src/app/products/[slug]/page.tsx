import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoreShell } from "@/components/layout/StoreShell";
import { ProductDetailClient } from "@/components/catalog/ProductDetailClient";
import { ProductCard } from "@/components/catalog/ProductCard";
import { getProductBySlug } from "@/lib/data/catalog";
import { publicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProductBySlug(slug);
  if (!data) return { title: "Product Not Found" };

  const primaryImg = data.product.images?.[0]?.public_url;
  return {
    title: data.product.seo_title || data.product.title,
    description:
      data.product.seo_description ||
      data.product.short_description ||
      data.product.description.slice(0, 155),
    alternates: {
      canonical: `${publicEnv.appUrl}/products/${data.product.slug}`,
    },
    openGraph: {
      title: data.product.title,
      description: data.product.short_description || data.product.title,
      images: primaryImg ? [primaryImg] : undefined,
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getProductBySlug(slug);
  if (!data) notFound();

  const effectivePrice =
    data.product.discounted_price ?? data.product.selling_price;

  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: data.product.title,
    sku: data.product.sku,
    description: data.product.short_description || data.product.description,
    image: (data.product.images ?? []).map((i) => i.public_url),
    brand: data.product.brand
      ? { "@type": "Brand", name: data.product.brand.name }
      : undefined,
    offers: {
      "@type": "Offer",
      priceCurrency: "INR",
      price: effectivePrice,
      availability: "https://schema.org/InStock",
      url: `${publicEnv.appUrl}/products/${data.product.slug}`,
    },
  };

  return (
    <StoreShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <div className="dd-container py-8 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-6 text-xs text-ink-muted">
          <Link href="/" className="hover:text-ink">
            Home
          </Link>{" "}
          /{" "}
          {data.product.category && (
            <>
              <Link
                href={`/categories/${data.product.category.slug}`}
                className="hover:text-ink"
              >
                {data.product.category.name}
              </Link>{" "}
              /{" "}
            </>
          )}
          <span className="text-ink">{data.product.title}</span>
        </nav>

        <ProductDetailClient
          product={data.product}
          reviews={data.reviews as never[]}
        />

        {data.related.length > 0 && (
          <section className="mt-14 border-t border-border pt-10">
            <h2 className="mb-6 font-serif text-2xl font-semibold text-ink">
              Related Products
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:gap-6">
              {data.related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </StoreShell>
  );
}
