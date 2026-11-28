"use client";

import React, { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

export default function AccountSettingsPage() {
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast({ type: "error", title: "Password must be at least 8 characters" });
      return;
    }
    setSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast({ type: "error", title: "Error", description: error.message });
      } else {
        toast({ type: "success", title: "Password updated successfully" });
        setPassword("");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl font-semibold text-ink">
          Security &amp; Account Settings
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your password and active authentication session.
        </p>
      </div>

      <form onSubmit={handlePasswordUpdate} className="dd-card max-w-lg space-y-4 p-6">
        <h2 className="font-semibold text-ink">Change Password</h2>
        <div>
          <label className="block text-xs font-semibold text-ink">
            New Password
          </label>
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="dd-input mt-1.5"
            placeholder="Minimum 8 characters"
          />
        </div>
        <button type="submit" disabled={saving} className="dd-btn-primary">
          {saving ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
