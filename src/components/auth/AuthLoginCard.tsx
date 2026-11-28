"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

function LoginFormInner({
  portalTitle = "Sign in to Daily Drop",
  portalSubtitle = "Access your orders, saved addresses, and wishlist.",
  defaultNext = "/account",
  registerHref = "/register",
  registerLabel = "Create a customer account",
}: {
  portalTitle?: string;
  portalSubtitle?: string;
  defaultNext?: string;
  registerHref?: string;
  registerLabel?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const nextPath = searchParams.get("next") || defaultNext;
  const safeNext = nextPath.startsWith("/") ? nextPath : defaultNext;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      toast({
        type: "error",
        title: "Supabase not configured",
        description: "Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
      });
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        toast({
          type: "error",
          title: "Sign in failed",
          description: error.message,
        });
        return;
      }

      toast({ type: "success", title: "Signed in successfully" });
      router.push(safeNext);
      router.refresh();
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
            {portalTitle}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">{portalSubtitle}</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-ink">
                Email Address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="dd-input mt-1.5"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-accent hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="dd-input mt-1.5"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="dd-btn-primary w-full py-2.5"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <div className="mt-6 border-t border-border pt-5 text-center text-sm text-ink-muted">
            New to Daily Drop?{" "}
            <Link href={registerHref} className="font-medium text-accent hover:underline">
              {registerLabel}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuthLoginCard(props: Parameters<typeof LoginFormInner>[0]) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading...</div>}>
      <LoginFormInner {...props} />
    </Suspense>
  );
}
