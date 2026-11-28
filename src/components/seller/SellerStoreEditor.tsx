"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

export function SellerStoreEditor({
  seller,
}: {
  seller: {
    id: string;
    store_name: string;
    store_description: string | null;
    shiprocket_pickup_location: string | null;
  };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [storeName, setStoreName] = useState(seller.store_name);
  const [description, setDescription] = useState(seller.store_description || "");
  const [pickupLocation, setPickupLocation] = useState(
    seller.shiprocket_pickup_location || "Primary"
  );
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from("seller_profiles")
        .update({
          store_name: storeName.trim(),
          store_description: description.trim() || null,
          shiprocket_pickup_location: pickupLocation.trim() || "Primary",
        })
        .eq("id", seller.id);

      if (error) {
        toast({ type: "error", title: "Save failed", description: error.message });
      } else {
        toast({ type: "success", title: "Storefront updated" });
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="dd-card max-w-2xl space-y-4 p-6">
      <div>
        <label className="block text-xs font-semibold text-ink">Store Name</label>
        <input
          type="text"
          required
          value={storeName}
          onChange={(e) => setStoreName(e.target.value)}
          className="dd-input mt-1"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-ink">Store Description</label>
        <textarea
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="dd-input mt-1"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-ink">
          Shiprocket Pickup Location Name
        </label>
        <input
          type="text"
          value={pickupLocation}
          onChange={(e) => setPickupLocation(e.target.value)}
          className="dd-input mt-1"
        />
      </div>
      <button type="submit" disabled={saving} className="dd-btn-primary">
        {saving ? "Saving..." : "Save Storefront"}
      </button>
    </form>
  );
}
