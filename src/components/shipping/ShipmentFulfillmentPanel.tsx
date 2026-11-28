"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/ToastProvider";

export function ShipmentFulfillmentPanel({
  sellerOrderId,
  existingShipments,
}: {
  sellerOrderId: string;
  existingShipments: Array<{
    id: string;
    fulfillment_mode: string;
    courier_name: string | null;
    tracking_id: string | null;
    tracking_url: string | null;
    awb_code: string | null;
    label_url: string | null;
    manifest_url: string | null;
    status: string;
  }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [mode, setMode] = useState<"self_managed" | "shiprocket">("self_managed");
  const [courierName, setCourierName] = useState("");
  const [trackingId, setTrackingId] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [status, setStatus] = useState("in_transit");
  const [busy, setBusy] = useState(false);

  async function handleSelfShip(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/shipping/self", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seller_order_id: sellerOrderId,
          courier_name: courierName,
          tracking_id: trackingId,
          tracking_url: trackingUrl || null,
          expected_delivery_date: expectedDate || null,
          status,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Shipment update failed", description: json.error });
        return;
      }
      toast({ type: "success", title: "Self-managed shipment saved" });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleShiprocketCreate() {
    setBusy(true);
    try {
      const res = await fetch("/api/shipping/shiprocket/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seller_order_id: sellerOrderId }),
      });
      const json = (await res.json()) as { error?: string; awb_code?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Shiprocket dispatch failed",
          description: json.error || "Verify Shiprocket credentials.",
        });
        return;
      }
      toast({
        type: "success",
        title: "Shiprocket shipment created",
        description: json.awb_code ? `AWB: ${json.awb_code}` : "Shipment queued",
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dd-card space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Fulfillment &amp; Shipment Dispatch
        </h2>
        <div className="flex gap-2 text-xs">
          <button
            type="button"
            onClick={() => setMode("self_managed")}
            className={mode === "self_managed" ? "dd-btn-primary py-1.5 text-xs" : "dd-btn-secondary py-1.5 text-xs"}
          >
            Self-Managed Courier
          </button>
          <button
            type="button"
            onClick={() => setMode("shiprocket")}
            className={mode === "shiprocket" ? "dd-btn-primary py-1.5 text-xs" : "dd-btn-secondary py-1.5 text-xs"}
          >
            Shiprocket API
          </button>
        </div>
      </div>

      {existingShipments.length > 0 && (
        <div className="space-y-2 rounded-xl border border-border bg-canvas p-4 text-xs">
          {existingShipments.map((sh) => (
            <div key={sh.id} className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-ink">
                  {sh.courier_name || sh.fulfillment_mode} · AWB/Tracking:{" "}
                  {sh.awb_code || sh.tracking_id || "Pending"}
                </p>
                <p className="capitalize text-ink-muted">
                  Status: {sh.status.replaceAll("_", " ")}
                </p>
              </div>
              <div className="flex gap-3">
                {sh.label_url && (
                  <a href={sh.label_url} target="_blank" rel="noreferrer" className="text-accent underline">
                    Label PDF
                  </a>
                )}
                {sh.manifest_url && (
                  <a href={sh.manifest_url} target="_blank" rel="noreferrer" className="text-accent underline">
                    Manifest
                  </a>
                )}
                {sh.tracking_url && (
                  <a href={sh.tracking_url} target="_blank" rel="noreferrer" className="text-accent underline">
                    Track
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === "self_managed" ? (
        <form onSubmit={handleSelfShip} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink">Courier Name *</label>
            <input
              type="text"
              required
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              placeholder="e.g. Delhivery / BlueDart"
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Tracking / AWB ID *</label>
            <input
              type="text"
              required
              value={trackingId}
              onChange={(e) => setTrackingId(e.target.value)}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Tracking URL (Optional)</label>
            <input
              type="url"
              value={trackingUrl}
              onChange={(e) => setTrackingUrl(e.target.value)}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Expected Delivery Date</label>
            <input
              type="date"
              value={expectedDate}
              onChange={(e) => setExpectedDate(e.target.value)}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Shipment Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="dd-input mt-1"
            >
              <option value="pickup_scheduled">Pickup Scheduled</option>
              <option value="in_transit">In Transit</option>
              <option value="out_for_delivery">Out for Delivery</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
          <div className="flex items-end">
            <button type="submit" disabled={busy} className="dd-btn-primary w-full">
              {busy ? "Saving..." : "Save Shipment & Notify Customer"}
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-3 text-sm text-ink-muted">
          <p>
            Creates a Shiprocket adhoc order, assigns AWB, schedules courier pickup, and retrieves printable shipping label &amp; manifest URLs server-side.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={handleShiprocketCreate}
            className="dd-btn-accent"
          >
            {busy ? "Connecting to Shiprocket..." : "Create Shiprocket Shipment & AWB"}
          </button>
        </div>
      )}
    </div>
  );
}
