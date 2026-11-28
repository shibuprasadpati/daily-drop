"use client";

import React, { useEffect, useState } from "react";
import { Trash2, MapPin } from "lucide-react";
import { INDIAN_STATES } from "@/lib/validators/india";
import { useToast } from "@/components/ui/ToastProvider";

interface AddressItem {
  id: string;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  pincode: string;
  address_type: string;
  is_default: boolean;
}

export default function AccountAddressesPage() {
  const { toast } = useToast();
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    address_line1: "",
    address_line2: "",
    landmark: "",
    city: "",
    state: "Maharashtra",
    pincode: "",
    address_type: "home",
    is_default: true,
  });

  async function loadAddresses() {
    setLoading(true);
    const res = await fetch("/api/addresses");
    if (res.ok) {
      const json = (await res.json()) as { addresses?: AddressItem[] };
      setAddresses(json.addresses ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadAddresses();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Address invalid",
          description: json.error || "Check all Indian address fields.",
        });
        return;
      }
      toast({ type: "success", title: "Address added" });
      setForm({
        full_name: "",
        phone: "",
        address_line1: "",
        address_line2: "",
        landmark: "",
        city: "",
        state: "Maharashtra",
        pincode: "",
        address_type: "home",
        is_default: false,
      });
      await loadAddresses();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/addresses?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      toast({ type: "info", title: "Address removed" });
      await loadAddresses();
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Delivery Addresses
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage Indian shipping and GST billing addresses.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {loading ? (
          <p className="text-sm text-ink-muted">Loading addresses...</p>
        ) : addresses.length === 0 ? (
          <div className="col-span-2 rounded-xl border border-dashed border-border bg-surface p-6 text-sm text-ink-muted">
            No addresses saved yet. Add your primary delivery address below.
          </div>
        ) : (
          addresses.map((addr) => (
            <div key={addr.id} className="dd-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent">
                    <MapPin className="h-3.5 w-3.5" />
                    {addr.address_type}
                    {addr.is_default ? " · Default" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(addr.id)}
                    aria-label="Delete address"
                    className="rounded p-1 text-ink-muted hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-2 font-semibold text-ink">{addr.full_name}</p>
                <p className="mt-1 text-sm text-ink-muted">
                  {addr.address_line1}
                  {addr.address_line2 ? `, ${addr.address_line2}` : ""}
                  {addr.landmark ? `, Near ${addr.landmark}` : ""}
                </p>
                <p className="text-sm text-ink-muted">
                  {addr.city}, {addr.state} — {addr.pincode}
                </p>
                <p className="mt-1 text-xs text-ink-muted">Phone: +91 {addr.phone}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleCreate} className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Add New Indian Address
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink">Recipient Name</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">10-Digit Mobile</label>
            <input
              type="tel"
              required
              maxLength={10}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="9876543210"
              className="dd-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Address Line 1</label>
            <input
              type="text"
              required
              value={form.address_line1}
              onChange={(e) => setForm({ ...form, address_line1: e.target.value })}
              placeholder="House/Flat No., Building, Street"
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Address Line 2 (Optional)</label>
            <input
              type="text"
              value={form.address_line2}
              onChange={(e) => setForm({ ...form, address_line2: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Landmark (Optional)</label>
            <input
              type="text"
              value={form.landmark}
              onChange={(e) => setForm({ ...form, landmark: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">City</label>
            <input
              type="text"
              required
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">State / UT</label>
            <select
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
              className="dd-input mt-1"
            >
              {INDIAN_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">6-Digit PIN Code</label>
            <input
              type="text"
              required
              maxLength={6}
              value={form.pincode}
              onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              placeholder="400001"
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Address Type</label>
            <select
              value={form.address_type}
              onChange={(e) => setForm({ ...form, address_type: e.target.value })}
              className="dd-input mt-1"
            >
              <option value="home">Home</option>
              <option value="work">Work</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_default}
            onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
            className="h-4 w-4 rounded border-border text-accent"
          />
          <span>Set as default delivery address</span>
        </label>

        <button type="submit" disabled={saving} className="dd-btn-primary">
          {saving ? "Saving..." : "Save Address"}
        </button>
      </form>
    </div>
  );
}
