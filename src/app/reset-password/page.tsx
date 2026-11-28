"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

export default function ResetPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast({ type: "error", title: "Password must be at least 8 characters" });
      return;
    }
    if (password !== confirm) {
      toast({ type: "error", title: "Passwords do not match" });
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        toast({ type: "error", title: "Update failed", description: error.message });
        return;
      }
      toast({ type: "success", title: "Password updated" });
      router.push("/account");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-canvas px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <BrandLogo showTagline size="lg" />
        </div>
        <div className="dd-card p-7 sm:p-8">
          <h1 className="font-serif text-2xl font-semibold text-ink">
            Set New Password
          </h1>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="dd-input mt-1.5"
              />
            </div>
            <button type="submit" disabled={loading} className="dd-btn-primary w-full">
              {loading ? "Saving..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
