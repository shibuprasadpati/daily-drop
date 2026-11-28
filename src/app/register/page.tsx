"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      toast({
        type: "error",
        title: "Supabase not configured",
        description: "Set Supabase environment variables first.",
      });
      return;
    }

    if (phone && !/^[6-9]\d{9}$/.test(phone.trim())) {
      toast({
        type: "error",
        title: "Invalid phone number",
        description: "Enter a valid 10-digit Indian mobile number.",
      });
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${publicEnv.appUrl}/api/auth/callback?next=/account`,
          data: {
            full_name: fullName.trim(),
            phone: phone.trim() || undefined,
          },
        },
      });

      if (error) {
        toast({
          type: "error",
          title: "Registration failed",
          description: error.message,
        });
        return;
      }

      toast({
        type: "success",
        title: "Account created",
        description: "Check your email to verify your Daily Drop account.",
      });
      router.push("/login");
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
            Create Customer Account
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Join Daily Drop for unified multi-seller checkout and order tracking.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                placeholder="Aarav Sharma"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Mobile Number (India)
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="dd-input mt-1.5"
                placeholder="9876543210"
              />
            </div>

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
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">
                Password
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

            <button
              type="submit"
              disabled={loading}
              className="dd-btn-primary w-full py-2.5"
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>
          </form>

          <div className="mt-6 border-t border-border pt-5 text-center text-sm text-ink-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-accent hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
