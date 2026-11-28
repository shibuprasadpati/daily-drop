"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface CategoryRow {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  default_gst_rate: number;
  default_return_window_days: number;
  is_returnable: boolean;
}

export function AdminCategoriesClient({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [gstRate, setGstRate] = useState(18);
  const [returnDays, setReturnDays] = useState(7);
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resource: "category",
          name,
          parent_id: parentId || null,
          description,
          default_gst_rate: gstRate,
          default_return_window_days: returnDays,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({ type: "error", title: "Failed", description: json.error });
        return;
      }
      toast({ type: "success", title: "Category created" });
      setName("");
      setDescription("");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/admin/catalog?resource=category&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    toast({ type: "info", title: "Category deleted" });
    router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <form onSubmit={handleCreate} className="dd-card h-fit space-y-4 p-5 lg:col-span-5">
        <h2 className="font-semibold text-ink">Add Category</h2>
        <div>
          <label className="block text-xs font-semibold">Name *</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="dd-input mt-1"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold">Parent Category (Optional)</label>
          <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="dd-input mt-1">
            <option value="">Top-Level Category</option>
            {categories.filter((c) => !c.parent_id).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold">Default GST %</label>
            <input type="number" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} className="dd-input mt-1" />
          </div>
          <div>
            <label className="block text-xs font-semibold">Return Window (days)</label>
            <input type="number" value={returnDays} onChange={(e) => setReturnDays(Number(e.target.value))} className="dd-input mt-1" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold">Description</label>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="dd-input mt-1" />
        </div>
        <button type="submit" disabled={saving} className="dd-btn-primary w-full">
          {saving ? "Creating..." : "Create Category"}
        </button>
      </form>

      <div className="dd-card divide-y divide-border lg:col-span-7">
        {categories.length === 0 ? (
          <p className="p-6 text-sm text-ink-muted">No categories created yet.</p>
        ) : (
          categories.map((c) => (
            <div key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
              <div>
                <p className="font-medium text-ink">
                  {c.parent_id ? "↳ " : ""}
                  {c.name}
                </p>
                <p className="text-xs text-ink-muted">
                  /{c.slug} · GST {c.default_gst_rate}% · {c.default_return_window_days}d returns
                </p>
              </div>
              <button type="button" onClick={() => handleDelete(c.id)} className="text-danger">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
