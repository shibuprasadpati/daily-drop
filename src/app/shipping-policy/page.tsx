import { StoreShell } from "@/components/layout/StoreShell";

export const metadata = { title: "Shipping Policy" };

export default function ShippingPolicyPage() {
  return (
    <StoreShell>
      <div className="dd-container max-w-4xl py-12 space-y-5">
        <h1 className="font-serif text-4xl font-semibold text-ink">Shipping Policy</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Daily Drop delivers across serviceable Indian PIN codes through Shiprocket courier partners and verified self-managed logistics.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">
          Multi-vendor orders may arrive in separate packages, each with its own AWB tracking number visible in your order history. Standard delivery takes 3–7 business days depending on origin and destination PIN codes.
        </p>
      </div>
    </StoreShell>
  );
}
