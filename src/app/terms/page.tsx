import { StoreShell } from "@/components/layout/StoreShell";

export const metadata = { title: "Terms of Use" };

export default function TermsPage() {
  return (
    <StoreShell>
      <div className="dd-container max-w-4xl py-12 space-y-5">
        <h1 className="font-serif text-4xl font-semibold text-ink">Terms of Use</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          By placing an order or registering as a seller on Daily Drop, you agree to abide by applicable Indian e-commerce, consumer protection, and GST regulations.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">
          Orders containing items from multiple sellers are split into seller-specific fulfillment packages. Prices, taxes, and coupon discounts are validated and locked server-side at checkout.
        </p>
      </div>
    </StoreShell>
  );
}
