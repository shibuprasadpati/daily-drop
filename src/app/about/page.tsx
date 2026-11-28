import { StoreShell } from "@/components/layout/StoreShell";

export const metadata = { title: "About Daily Drop" };

export default function AboutPage() {
  return (
    <StoreShell>
      <div className="dd-container max-w-4xl py-12 space-y-6">
        <h1 className="font-serif text-4xl font-semibold text-ink">About Daily Drop</h1>
        <p className="text-base leading-relaxed text-ink-muted">
          Daily Drop (Discover More. Shop Better.) is an Indian multi-vendor e-commerce
          marketplace built to combine direct platform-assured sourcing with verified
          independent Indian brands and sellers.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="dd-card p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">Daily Drop Assured</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Curated essentials sourced from vetted suppliers and fulfilled directly by Daily Drop with strict quality checks.
            </p>
          </div>
          <div className="dd-card p-6">
            <h2 className="font-serif text-xl font-semibold text-ink">Verified Seller Network</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Every independent seller undergoes PAN, address, and GSTIN/banking verification prior to listing products on the storefront.
            </p>
          </div>
        </div>
      </div>
    </StoreShell>
  );
}
