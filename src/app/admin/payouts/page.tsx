import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminPayoutsClient } from "@/components/admin/AdminPayoutsClient";

export const dynamic = "force-dynamic";

export default async function AdminPayoutsPage() {
  await requireAdmin("finance_manager");
  const admin = createSupabaseAdminClient();

  const { data: payouts } = admin
    ? await admin
        .from("seller_payouts")
        .select(
          `
          *,
          seller:seller_profiles(store_name, pan_number),
          bank:seller_bank_accounts(bank_name, account_number_protected, ifsc_code)
        `
        )
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Seller Payouts &amp; Settlement Ledger
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manual payouts remain pending until bank UTR/IMPS transfer reference is recorded and verified.
        </p>
      </div>
      <AdminPayoutsClient payouts={(payouts ?? []) as never[]} />
    </div>
  );
}
