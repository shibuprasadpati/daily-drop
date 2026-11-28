import Link from "next/link";
import { StoreShell } from "@/components/layout/StoreShell";

export default function NotFound() {
  return (
    <StoreShell>
      <div className="dd-container flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          404
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">
          Page not found
        </h1>
        <p className="mt-2 max-w-md text-sm text-ink-muted">
          The product, category, or store you requested may have been moved or unpublished.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/" className="dd-btn-primary">
            Back to Home
          </Link>
          <Link href="/products" className="dd-btn-secondary">
            Browse Catalog
          </Link>
        </div>
      </div>
    </StoreShell>
  );
}
