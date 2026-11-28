import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sellerOnboardingSchema } from "@/lib/validators/india";
import { maskAccountNumber, slugify } from "@/lib/utils/format";

export async function POST(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Supabase service is not configured yet." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in or register an account first before applying as a seller." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = sellerOnboardingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid seller registration data" },
      { status: 400 }
    );
  }

  const { data: existingSeller } = await admin
    .from("seller_profiles")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingSeller) {
    return NextResponse.json(
      { error: "A seller application already exists for this account." },
      { status: 409 }
    );
  }

  const d = parsed.data;
  const baseSlug = slugify(d.store_name) || `store-${user.id.slice(0, 6)}`;
  const storeSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: seller, error: sellerErr } = await admin
    .from("seller_profiles")
    .insert({
      user_id: user.id,
      store_name: d.store_name,
      store_slug: storeSlug,
      legal_name: d.legal_name,
      email: d.email,
      phone: d.phone,
      business_type: d.business_type,
      business_address: d.business_address,
      city: d.city,
      state: d.state,
      pincode: d.pincode,
      pan_number: d.pan_number,
      gstin: d.is_gst_registered && d.gstin ? d.gstin : null,
      is_gst_registered: d.is_gst_registered,
      store_description: d.store_description || null,
      status: "pending_approval",
    })
    .select("id")
    .single();

  if (sellerErr || !seller) {
    return NextResponse.json(
      { error: sellerErr?.message || "Failed to create seller application" },
      { status: 500 }
    );
  }

  const masked = maskAccountNumber(d.account_number);
  await admin.from("seller_bank_accounts").insert({
    seller_id: seller.id,
    account_holder_name: d.account_holder_name,
    account_number_last4: masked.last4,
    account_number_protected: masked.masked,
    ifsc_code: d.ifsc_code,
    bank_name: d.bank_name,
    branch_name: d.branch_name || null,
    account_type: d.account_type,
    verification_status: "pending",
    is_primary: true,
  });

  // Record uploaded KYC document metadata if provided
  const docs = Array.isArray((body as { documents?: unknown })?.documents)
    ? ((body as {
        documents: Array<{
          document_type: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
        }>;
      }).documents ?? [])
    : [];

  if (docs.length > 0) {
    await admin.from("seller_documents").insert(
      docs.map((doc) => ({
        seller_id: seller.id,
        document_type: doc.document_type,
        storage_path: doc.storage_path,
        file_name: doc.file_name,
        mime_type: doc.mime_type,
        verification_status: "pending",
      }))
    );
  }

  // Assign 'seller' role in user_roles (never 'admin')
  await admin
    .from("user_roles")
    .upsert({ user_id: user.id, role: "seller" }, { onConflict: "user_id,role" });

  // Update profile full_name if empty
  await admin
    .from("profiles")
    .update({ full_name: d.full_name, phone: d.phone })
    .eq("id", user.id);

  return NextResponse.json({ sellerId: seller.id, status: "pending_approval" }, { status: 201 });
}
