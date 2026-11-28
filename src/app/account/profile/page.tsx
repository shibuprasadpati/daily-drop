"use client";

import React, { useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

export default function AccountProfilePage() {
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [locale, setLocale] = useState("en-IN");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function load() {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, email, preferred_locale")
        .eq("id", user.id)
        .maybeSingle();

      if (data) {
        setFullName(data.full_name || "");
        setPhone(data.phone || "");
        setEmail(data.email || user.email || "");
        setLocale(data.preferred_locale || "en-IN");
      }
      setLoading(false);
    }
    load();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (phone && !/^[6-9]\d{9}$/.test(phone.trim())) {
      toast({
        type: "error",
        title: "Invalid Indian phone number",
        description: "Enter 10 digits starting with 6-9.",
      });
      return;
    }

    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          preferred_locale: locale,
        })
        .eq("id", user.id);

      if (error) {
        toast({ type: "error", title: "Save failed", description: error.message });
      } else {
        toast({ type: "success", title: "Profile updated" });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Profile Information
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Keep your contact details accurate for order notifications and invoices.
        </p>
      </div>

      <div className="dd-card p-6">
        {loading ? (
          <p className="text-sm text-ink-muted">Loading profile...</p>
        ) : (
          <form onSubmit={handleSave} className="max-w-lg space-y-4">
            <div>
              <label className="block text-xs font-semibold text-ink">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="dd-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={email}
                className="dd-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Mobile Number (India)
              </label>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="dd-input mt-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Language Preference
              </label>
              <select
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                className="dd-input mt-1.5"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hindi (Architecture Ready)</option>
              </select>
            </div>

            <button type="submit" disabled={saving} className="dd-btn-primary">
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
