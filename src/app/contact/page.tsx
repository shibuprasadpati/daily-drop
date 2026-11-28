import { StoreShell } from "@/components/layout/StoreShell";
import { getStorefrontSettings } from "@/lib/data/catalog";

export const metadata = { title: "Contact Support" };

export default async function ContactPage() {
  const settings = await getStorefrontSettings();
  return (
    <StoreShell>
      <div className="dd-container max-w-3xl py-12 space-y-6">
        <h1 className="font-serif text-4xl font-semibold text-ink">Contact Daily Drop</h1>
        <p className="text-sm text-ink-muted">
          Need assistance with an order, GST invoice, seller verification, or return? Reach our Indian customer operations desk.
        </p>
        <div className="dd-card space-y-3 p-6 text-sm">
          <p><strong>Support Email:</strong> {settings.support_email}</p>
          <p><strong>Customer Care:</strong> {settings.support_phone}</p>
          <p><strong>Hours:</strong> Monday – Saturday, 9:30 AM – 6:30 PM IST</p>
        </div>
      </div>
    </StoreShell>
  );
}
