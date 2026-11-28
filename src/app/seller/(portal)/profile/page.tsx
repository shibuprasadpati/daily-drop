import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function SellerProfilePage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const [{ data: seller }, { data: docs }, { data: banks }] = supabase
    ? await Promise.all([
        supabase.from("seller_profiles").select("*").eq("id", ctx.seller.id).maybeSingle(),
        supabase.from("seller_documents").select("*").eq("seller_id", ctx.seller.id),
        supabase.from("seller_bank_accounts").select("*").eq("seller_id", ctx.seller.id),
      ])
    : [{ data: null }, { data: [] }, { data: [] }];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Business KYC &amp; Bank Details
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Verified legal, tax, and payout account information.
        </p>
      </div>

      {seller && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="dd-card space-y-2 p-5 text-sm">
            <h2 className="font-semibold text-ink">Business Entity</h2>
            <p><strong>Legal Name:</strong> {seller.legal_name}</p>
            <p><strong>Store Name:</strong> {seller.store_name}</p>
            <p><strong>PAN:</strong> {seller.pan_number}</p>
            <p><strong>GSTIN:</strong> {seller.gstin || "Not GST Registered"}</p>
            <p>
              <strong>Address:</strong> {seller.business_address}, {seller.city}, {seller.state} — {seller.pincode}
            </p>
          </div>

          <div className="dd-card space-y-3 p-5 text-sm">
            <h2 className="font-semibold text-ink">Settlement Bank Accounts</h2>
            {(banks ?? []).map((b) => (
              <div key={b.id} className="rounded-lg border border-border p-3 text-xs">
                <p className="font-semibold text-ink">{b.bank_name}</p>
                <p>Account: {b.account_number_protected} · IFSC: {b.ifsc_code}</p>
                <p className="mt-1 capitalize text-ink-muted">
                  Status: {b.verification_status}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="dd-card p-5">
        <h2 className="font-semibold text-ink">Uploaded Verification Documents</h2>
        <div className="mt-3 space-y-2 text-xs">
          {(docs ?? []).length === 0 ? (
            <p className="text-ink-muted">No documents uploaded.</p>
          ) : (
            (docs ?? []).map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                <span>
                  <strong className="uppercase">{d.document_type.replaceAll("_", " ")}</strong> — {d.file_name}
                </span>
                <span className="capitalize font-medium">{d.verification_status}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
