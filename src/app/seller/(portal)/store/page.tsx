import { requireSeller } from "@/lib/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SellerStoreEditor } from "@/components/seller/SellerStoreEditor";

export const dynamic = "force-dynamic";

export default async function SellerStoreSettingsPage() {
  const ctx = await requireSeller();
  const supabase = await createSupabaseServerClient();

  const { data: seller } = supabase
    ? await supabase
        .from("seller_profiles")
        .select("id, store_name, store_description, shiprocket_pickup_location, email, phone, business_address, city, state, pincode, pan_number, gstin, status")
        .eq("id", ctx.seller.id)
        .maybeSingle()
    : { data: null };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Storefront Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Customize your public storefront description and pickup location.
        </p>
      </div>
      {seller && <SellerStoreEditor seller={seller} />}
    </div>
  );
}
