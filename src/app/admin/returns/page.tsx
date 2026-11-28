import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminReturnsClient } from "@/components/admin/AdminReturnsClient";

export const dynamic = "force-dynamic";

export default async function AdminReturnsPage() {
  await requireAdmin("order_manager");
  const admin = createSupabaseAdminClient();

  const { data: returns } = admin
    ? await admin
        .from("returns")
        .select(
          `
          *,
          order:orders(order_number, payment_method),
          items:return_items(quantity, refund_amount)
        `
        )
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Returns &amp; Refunds Queue
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Refunds are marked completed only after Razorpay confirms or manual bank settlement is verified.
        </p>
      </div>
      <AdminReturnsClient returns={(returns ?? []) as never[]} />
    </div>
  );
}
