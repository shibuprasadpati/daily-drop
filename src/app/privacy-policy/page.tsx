import { StoreShell } from "@/components/layout/StoreShell";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return (
    <StoreShell>
      <div className="dd-container max-w-4xl py-12 space-y-5">
        <h1 className="font-serif text-4xl font-semibold text-ink">Privacy Policy</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Daily Drop collects only the personal, shipping, and statutory KYC information required to fulfill orders, generate GST-compliant tax invoices, verify independent sellers, and prevent payment fraud.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">
          Seller KYC documents and banking verification records are stored in private, access-controlled storage buckets and are never exposed publicly. Payment credentials are processed directly by Razorpay under PCI-DSS compliance and are never stored on Daily Drop servers.
        </p>
      </div>
    </StoreShell>
  );
}
