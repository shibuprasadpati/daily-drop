import { requireSeller } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function SellerSettingsPage() {
  const ctx = await requireSeller();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Seller Account Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Signed in as {ctx.email} · Store ID: {ctx.seller.id}
        </p>
      </div>
      <div className="dd-card p-6 text-sm text-ink-muted">
        To update sensitive KYC details (PAN, GSTIN, or payout bank accounts), contact Daily Drop Seller Compliance for re-verification.
      </div>
    </div>
  );
}
