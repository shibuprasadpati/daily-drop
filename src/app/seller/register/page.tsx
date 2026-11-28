"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { INDIAN_STATES } from "@/lib/validators/india";
import { BrandLogo } from "@/components/ui/Logo";
import { useToast } from "@/components/ui/ToastProvider";

export default function SellerRegisterPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Account creation fields if user is not signed in yet
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [password, setPassword] = useState("");

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    store_name: "",
    legal_name: "",
    business_type: "proprietorship",
    business_address: "",
    city: "",
    state: "Maharashtra",
    pincode: "",
    pan_number: "",
    is_gst_registered: false,
    gstin: "",
    store_description: "",
    account_holder_name: "",
    account_number: "",
    ifsc_code: "",
    bank_name: "",
    branch_name: "",
    account_type: "current",
  });

  const [panDocFile, setPanDocFile] = useState<File | null>(null);
  const [gstDocFile, setGstDocFile] = useState<File | null>(null);
  const [chequeFile, setChequeFile] = useState<File | null>(null);

  useEffect(() => {
    async function check() {
      if (!isSupabaseConfigured()) {
        setCheckingAuth(false);
        return;
      }
      const supabase = createSupabaseBrowserClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setUserId(user.id);
        setForm((f) => ({
          ...f,
          email: f.email || user.email || "",
          full_name: f.full_name || (user.user_metadata?.full_name as string) || "",
        }));
      }
      setCheckingAuth(false);
    }
    check();
  }, []);

  async function handleAccountAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured()) {
      toast({ type: "error", title: "Supabase not configured" });
      return;
    }
    const supabase = createSupabaseBrowserClient();
    if (authMode === "signin") {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.email.trim(),
        password,
      });
      if (error || !data.user) {
        toast({ type: "error", title: "Sign in failed", description: error?.message });
        return;
      }
      setUserId(data.user.id);
      toast({ type: "success", title: "Signed in! Complete your store application below." });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: form.email.trim(),
        password,
        options: {
          emailRedirectTo: `${publicEnv.appUrl}/api/auth/callback?next=/seller/register`,
          data: { full_name: form.full_name.trim(), phone: form.phone.trim() },
        },
      });
      if (error) {
        toast({ type: "error", title: "Registration failed", description: error.message });
        return;
      }
      if (data.user && data.session) {
        setUserId(data.user.id);
        toast({ type: "success", title: "Account ready! Complete KYC details below." });
      } else {
        toast({
          type: "info",
          title: "Verify your email",
          description: "Confirm your email address, then sign in here to submit your seller KYC.",
        });
      }
    }
  }

  async function uploadPrivateDoc(
    uid: string,
    file: File,
    docType: string
  ) {
    const supabase = createSupabaseBrowserClient();
    const ext = file.name.split(".").pop() || "pdf";
    const path = `${uid}/${docType}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("seller-kyc-private")
      .upload(path, file, { upsert: false });

    if (error) {
      throw new Error(`Failed uploading ${docType}: ${error.message}`);
    }
    return {
      document_type: docType,
      storage_path: path,
      file_name: file.name,
      mime_type: file.type || "application/octet-stream",
    };
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSubmitting(true);
    try {
      const documents = [];
      if (panDocFile) {
        documents.push(await uploadPrivateDoc(userId, panDocFile, "pan_card"));
      }
      if (gstDocFile) {
        documents.push(await uploadPrivateDoc(userId, gstDocFile, "gst_certificate"));
      }
      if (chequeFile) {
        documents.push(await uploadPrivateDoc(userId, chequeFile, "cancelled_cheque"));
      }

      const res = await fetch("/api/seller/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, documents }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Application error",
          description: json.error || "Check all KYC and bank fields.",
        });
        return;
      }

      toast({
        type: "success",
        title: "Seller application submitted",
        description: "Your store is pending admin KYC approval.",
      });
      router.push("/seller/dashboard");
      router.refresh();
    } catch (err) {
      toast({
        type: "error",
        title: "Submission failed",
        description: err instanceof Error ? err.message : "Unknown error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandLogo showTagline />
          <Link href="/seller/login" className="text-sm font-medium text-accent hover:underline">
            Already registered? Sign in
          </Link>
        </div>

        <div className="dd-card p-6 sm:p-8">
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Sell on Daily Drop
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Complete Indian seller KYC verification. Admin approval is mandatory before your products go live.
          </p>

          {checkingAuth ? (
            <p className="mt-6 text-sm text-ink-muted">Checking session...</p>
          ) : !userId ? (
            <form onSubmit={handleAccountAuth} className="mt-6 space-y-4 border-t border-border pt-6">
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setAuthMode("signup")}
                  className={authMode === "signup" ? "dd-btn-primary" : "dd-btn-secondary"}
                >
                  New Account
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode("signin")}
                  className={authMode === "signin" ? "dd-btn-primary" : "dd-btn-secondary"}
                >
                  Existing Account
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {authMode === "signup" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-ink">Full Name</label>
                      <input
                        type="text"
                        required
                        value={form.full_name}
                        onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                        className="dd-input mt-1"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-ink">Mobile (India)</label>
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="dd-input mt-1"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-xs font-semibold text-ink">Business Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="dd-input mt-1"
                  />
                </div>
              </div>

              <button type="submit" className="dd-btn-primary">
                {authMode === "signup" ? "Create Account & Continue" : "Sign In & Continue"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmitApplication} className="mt-6 space-y-6 border-t border-border pt-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">Primary Contact Name</label>
                  <input
                    type="text"
                    required
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">10-Digit Business Mobile</label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Business Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Storefront Display Name</label>
                  <input
                    type="text"
                    required
                    value={form.store_name}
                    onChange={(e) => setForm({ ...form, store_name: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Legal Entity Name</label>
                  <input
                    type="text"
                    required
                    value={form.legal_name}
                    onChange={(e) => setForm({ ...form, legal_name: e.target.value })}
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Business Structure</label>
                  <select
                    value={form.business_type}
                    onChange={(e) => setForm({ ...form, business_type: e.target.value })}
                    className="dd-input mt-1"
                  >
                    <option value="individual">Individual</option>
                    <option value="proprietorship">Sole Proprietorship</option>
                    <option value="partnership">Partnership</option>
                    <option value="llp">LLP</option>
                    <option value="private_limited">Private Limited</option>
                    <option value="public_limited">Public Limited</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">Registered Business Address</label>
                  <input
                    type="text"
                    required
                    value={form.business_address}
                    onChange={(e) => setForm({ ...form, business_address: e.target.value })}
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
                      <option key={st} value={st}>{st}</option>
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
                    className="dd-input mt-1"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">PAN Number</label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={form.pan_number}
                    onChange={(e) => setForm({ ...form, pan_number: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                    className="dd-input mt-1 uppercase"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-canvas p-4 space-y-3">
                <label className="flex items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={form.is_gst_registered}
                    onChange={(e) => setForm({ ...form, is_gst_registered: e.target.checked })}
                    className="h-4 w-4 rounded border-border text-accent"
                  />
                  <span>Business is GST Registered</span>
                </label>
                {form.is_gst_registered && (
                  <div>
                    <label className="block text-xs font-semibold text-ink">15-Character GSTIN</label>
                    <input
                      type="text"
                      required
                      maxLength={15}
                      value={form.gstin}
                      onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                      placeholder="27ABCDE1234F1Z5"
                      className="dd-input mt-1 uppercase"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-4 border-t border-border pt-5">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Bank Account Details (For Verified Settlements)
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink">Account Holder Name</label>
                    <input
                      type="text"
                      required
                      value={form.account_holder_name}
                      onChange={(e) => setForm({ ...form, account_holder_name: e.target.value })}
                      className="dd-input mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Bank Account Number</label>
                    <input
                      type="text"
                      required
                      value={form.account_number}
                      onChange={(e) => setForm({ ...form, account_number: e.target.value })}
                      className="dd-input mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">IFSC Code</label>
                    <input
                      type="text"
                      required
                      maxLength={11}
                      value={form.ifsc_code}
                      onChange={(e) => setForm({ ...form, ifsc_code: e.target.value.toUpperCase() })}
                      placeholder="HDFC0001234"
                      className="dd-input mt-1 uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Bank Name</label>
                    <input
                      type="text"
                      required
                      value={form.bank_name}
                      onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                      className="dd-input mt-1"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-5">
                <h2 className="font-serif text-lg font-semibold text-ink">
                  Private KYC Documents (Encrypted Storage)
                </h2>
                <div className="grid gap-4 sm:grid-cols-3 text-xs">
                  <div>
                    <label className="block font-semibold text-ink">PAN Card (PDF/Image)</label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => setPanDocFile(e.target.files?.[0] ?? null)}
                      className="mt-1.5 block w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-ink">GST Certificate (Optional)</label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => setGstDocFile(e.target.files?.[0] ?? null)}
                      className="mt-1.5 block w-full text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-ink">Cancelled Cheque</label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => setChequeFile(e.target.files?.[0] ?? null)}
                      className="mt-1.5 block w-full text-xs"
                    />
                  </div>
                </div>
              </div>

              <button type="submit" disabled={submitting} className="dd-btn-primary w-full py-3">
                {submitting ? "Submitting Application..." : "Submit Seller Application"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
