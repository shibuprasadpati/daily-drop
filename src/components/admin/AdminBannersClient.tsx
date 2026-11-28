"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminBannersClient({
  banners,
}: {
  banners: Array<{ id: string; title: string; placement: string; image_url: string }>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [ctaLabel, setCtaLabel] = useState("Shop Now");
  const [ctaUrl, setCtaUrl] = useState("/products");
  const [imageUrl, setImageUrl] = useState("");
  const [placement, setPlacement] = useState("hero");

  async function uploadBanner(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const supabase = createSupabaseBrowserClient();
    const path = `banners/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from("catalog-public").upload(path, file);
    if (error) {
      toast({ type: "error", title: "Upload failed", description: error.message });
      return;
    }
    const { data } = supabase.storage.from("catalog-public").getPublicUrl(path);
    setImageUrl(data.publicUrl);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        resource: "banner",
        title,
        subtitle,
        cta_label: ctaLabel,
        cta_url: ctaUrl,
        image_url: imageUrl,
        placement,
      }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Banner published" });
      setTitle("");
      setSubtitle("");
      setImageUrl("");
      router.refresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCreate} className="dd-card space-y-4 p-5 lg:col-span-5">
        <h2 className="font-semibold text-ink">Create Banner</h2>
        <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Banner Headline" className="dd-input" />
        <input type="text" value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtitle" className="dd-input" />
        <select value={placement} onChange={(e) => setPlacement(e.target.value)} className="dd-input">
          <option value="hero">Hero Banner</option>
          <option value="promo_strip">Promo Strip</option>
          <option value="category_spotlight">Category Spotlight</option>
        </select>
        <input type="text" value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="CTA Label" className="dd-input" />
        <input type="text" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} placeholder="CTA URL" className="dd-input" />
        <div>
          <label className="block text-xs font-semibold">Upload Banner Image or Paste URL</label>
          <input type="file" accept="image/*" onChange={uploadBanner} className="mt-1 block text-xs" />
          <input type="url" required value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." className="dd-input mt-2" />
        </div>
        <button type="submit" className="dd-btn-primary w-full">Save Banner</button>
      </form>

      <div className="dd-card divide-y divide-border lg:col-span-7">
        {banners.map((b) => (
          <div key={b.id} className="flex items-center justify-between p-4 text-sm">
            <div>
              <p className="font-medium text-ink">{b.title}</p>
              <p className="text-xs text-ink-muted">{b.placement}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch(`/api/admin/catalog?resource=banner&id=${b.id}`, { method: "DELETE" });
                router.refresh();
              }}
              className="text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
