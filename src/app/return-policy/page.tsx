import { StoreShell } from "@/components/layout/StoreShell";

export const metadata = { title: "Return & Refund Policy" };

export default function ReturnPolicyPage() {
  return (
    <StoreShell>
      <div className="dd-container max-w-4xl py-12 space-y-5">
        <h1 className="font-serif text-4xl font-semibold text-ink">Return &amp; Refund Policy</h1>
        <p className="text-sm leading-relaxed text-ink-muted">
          Return eligibility and return windows are configured per category and product (typically 7 days from delivery) and displayed clearly on every product page and order snapshot.
        </p>
        <p className="text-sm leading-relaxed text-ink-muted">
          Refunds for online Razorpay orders are processed back to the original payment source upon verification and are marked completed only after payment gateway confirmation. Cash on Delivery refunds are settled via verified bank transfer.
        </p>
      </div>
    </StoreShell>
  );
}
