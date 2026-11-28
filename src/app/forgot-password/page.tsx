"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) return;

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${publicEnv.appUrl}/api/auth/callback?next=/reset-password`,
      });
      if (error) {
        toast({ type: "error", title: "Reset failed", description: error.message });
        return;
      }
      setSent(true);
      toast({
        type: "success",
        title: "Reset email dispatched",
        description: "Follow the link in your inbox to set a new password.",
      });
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
            Reset your password
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Enter your registered email and we will send a recovery link.
          </p>

          {sent ? (
            <div className="mt-6 rounded-xl bg-surface-muted p-4 text-sm text-ink">
              Recovery link sent to <strong>{email}</strong>. Check your inbox or spam folder.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="dd-input mt-1.5"
                />
              </div>
              <button type="submit" disabled={loading} className="dd-btn-primary w-full">
                {loading ? "Sending..." : "Send Reset Link"}
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-border pt-4 text-center text-sm">
            <Link href="/login" className="font-medium text-accent hover:underline">
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
