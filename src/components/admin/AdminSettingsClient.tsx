"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminSettingsClient({
  settings,
}: {
  settings: Record<string, Record<string, unknown>>;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [identity, setIdentity] = useState(
    settings.store_identity ?? {
      name: "Daily Drop",
      tagline: "Discover More. Shop Better.",
      support_email: "support@dailydrop.in",
      support_phone: "+91 80000 00000",
      announcement: "Pan-India delivery · Free shipping on orders above ₹999",
    }
  );

  const [tax, setTax] = useState(
    settings.tax_config ?? {
      prices_include_gst: true,
      default_gst_rate: 18,
      default_tds_rate: 0.1,
      default_tcs_rate: 0.5,
      platform_gstin: "",
      legal_entity_name: "Daily Drop Commerce Pvt. Ltd.",
      registered_state: "Maharashtra",
    }
  );

  const [shipping, setShipping] = useState(
    settings.shipping_config ?? {
      free_shipping_threshold: 999,
      standard_shipping_fee: 79,
      cod_enabled: true,
      cod_max_order_value: 25000,
      shiprocket_enabled: true,
    }
  );

  async function saveGroup(key: string, category: string, value: Record<string, unknown>) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, category, value }),
    });
    if (res.ok) {
      toast({ type: "success", title: `${key} saved` });
      router.refresh();
    } else {
      toast({ type: "error", title: "Failed to save settings" });
    }
  }

  return (
    <div className="space-y-6">
      <div className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">Website Identity &amp; Announcement</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            type="text"
            value={String(identity.support_email ?? "")}
            onChange={(e) => setIdentity({ ...identity, support_email: e.target.value })}
            placeholder="Support Email"
            className="dd-input"
          />
          <input
            type="text"
            value={String(identity.support_phone ?? "")}
            onChange={(e) => setIdentity({ ...identity, support_phone: e.target.value })}
            placeholder="Support Phone"
            className="dd-input"
          />
          <input
            type="text"
            value={String(identity.announcement ?? "")}
            onChange={(e) => setIdentity({ ...identity, announcement: e.target.value })}
            placeholder="Top Announcement Bar Text"
            className="dd-input sm:col-span-2"
          />
        </div>
        <button
          type="button"
          onClick={() => saveGroup("store_identity", "general", identity)}
          className="dd-btn-primary text-xs"
        >
          Save Identity Settings
        </button>
      </div>

      <div className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Indian Tax &amp; Statutory Configuration (Subject to CA/Legal Review)
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold">Legal Entity Name</label>
            <input
              type="text"
              value={String(tax.legal_entity_name ?? "")}
              onChange={(e) => setTax({ ...tax, legal_entity_name: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Platform GSTIN</label>
            <input
              type="text"
              value={String(tax.platform_gstin ?? "")}
              onChange={(e) => setTax({ ...tax, platform_gstin: e.target.value.toUpperCase() })}
              className="dd-input mt-1 uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Registered State</label>
            <input
              type="text"
              value={String(tax.registered_state ?? "")}
              onChange={(e) => setTax({ ...tax, registered_state: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">TDS Rate (%)</label>
            <input
              type="number"
              step="0.01"
              value={Number(tax.default_tds_rate ?? 0.1)}
              onChange={(e) => setTax({ ...tax, default_tds_rate: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">TCS Rate (%)</label>
            <input
              type="number"
              step="0.01"
              value={Number(tax.default_tcs_rate ?? 0.5)}
              onChange={(e) => setTax({ ...tax, default_tcs_rate: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={Boolean(tax.prices_include_gst)}
            onChange={(e) => setTax({ ...tax, prices_include_gst: e.target.checked })}
          />
          <span>Catalog prices are GST-inclusive</span>
        </label>
        <button
          type="button"
          onClick={() => saveGroup("tax_config", "tax", tax)}
          className="dd-btn-primary text-xs"
        >
          Save Tax Settings
        </button>
      </div>

      <div className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">Shipping &amp; COD Rules</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold">Free Shipping Above (₹)</label>
            <input
              type="number"
              value={Number(shipping.free_shipping_threshold ?? 999)}
              onChange={(e) => setShipping({ ...shipping, free_shipping_threshold: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Standard Shipping Fee (₹)</label>
            <input
              type="number"
              value={Number(shipping.standard_shipping_fee ?? 79)}
              onChange={(e) => setShipping({ ...shipping, standard_shipping_fee: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold">Max COD Order Value (₹)</label>
            <input
              type="number"
              value={Number(shipping.cod_max_order_value ?? 25000)}
              onChange={(e) => setShipping({ ...shipping, cod_max_order_value: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={() => saveGroup("shipping_config", "shipping", shipping)}
          className="dd-btn-primary text-xs"
        >
          Save Shipping Settings
        </button>
      </div>
    </div>
  );
}
