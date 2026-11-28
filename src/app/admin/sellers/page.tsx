import { requireAdmin } from "@/lib/auth/guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AdminSellerActions } from "@/components/admin/AdminSellerActions";

export const dynamic = "force-dynamic";

export default async function AdminSellersPage() {
  await requireAdmin("seller_manager");
  const admin = createSupabaseAdminClient();

  const { data: sellers } = admin
    ? await admin
        .from("seller_profiles")
        .select(
          `
          *,
          documents:seller_documents(id, document_type, storage_path, file_name, verification_status),
          banks:seller_bank_accounts(bank_name, account_number_protected, ifsc_code, verification_status)
        `
        )
        .order("created_at", { ascending: false })
    : { data: [] };

  // Generate short-lived signed URLs for private KYC documents
  const sellersWithUrls = await Promise.all(
    (sellers ?? []).map(async (s) => {
      const docs = (s.documents ?? []) as Array<{
        id: string;
        document_type: string;
        storage_path: string;
        file_name: string;
        verification_status: string;
      }>;
      const signedDocs = await Promise.all(
        docs.map(async (d) => {
          const { data } = admin
            ? await admin.storage
                .from("seller-kyc-private")
                .createSignedUrl(d.storage_path, 600)
            : { data: null };
          return { ...d, signedUrl: data?.signedUrl ?? null };
        })
      );
      return { ...s, signedDocs };
    })
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Seller Onboarding &amp; Store Management
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Review PAN, GSTIN, private KYC documents, and approve or suspend sellers.
        </p>
      </div>

      {sellersWithUrls.length === 0 ? (
        <div className="dd-card p-8 text-center text-sm text-ink-muted">
          No seller applications submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {sellersWithUrls.map((s) => (
            <div key={s.id} className="dd-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-semibold text-ink">
                    {s.store_name}{" "}
                    <span className="text-xs font-normal text-ink-muted">
                      ({s.legal_name})
                    </span>
                  </h2>
                  <p className="text-xs text-ink-muted">
                    {s.email} · +91 {s.phone} · {s.city}, {s.state} — {s.pincode}
                  </p>
                  <p className="mt-1 text-xs text-ink">
                    PAN: <strong>{s.pan_number}</strong> · GSTIN:{" "}
                    <strong>{s.gstin || "Unregistered"}</strong>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold capitalize">
                    {s.status.replaceAll("_", " ")}
                  </span>
                  <AdminSellerActions
                    sellerId={s.id}
                    status={s.status}
                    isFeatured={s.is_featured}
                  />
                </div>
              </div>

              {s.signedDocs.length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-border pt-3 text-xs">
                  {(s.signedDocs as Array<{
                    id: string;
                    document_type: string;
                    file_name: string;
                    signedUrl: string | null;
                  }>).map((doc) =>
                    doc.signedUrl ? (
                      <a
                        key={doc.id}
                        href={doc.signedUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-md border border-border px-2.5 py-1 font-medium text-accent hover:bg-accent-soft"
                      >
                        View {doc.document_type.replaceAll("_", " ")}
                      </a>
                    ) : (
                      <span key={doc.id} className="rounded-md border border-border px-2.5 py-1 text-ink-muted">
                        {doc.file_name}
                      </span>
                    )
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
