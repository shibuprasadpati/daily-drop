"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Plus, Trash2, Upload } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/ToastProvider";

interface CategoryOption {
  id: string;
  name: string;
  parent_id: string | null;
}

interface BrandOption {
  id: string;
  name: string;
}

interface SupplierOption {
  id: string;
  name: string;
}

interface VariantDraft {
  id?: string;
  title: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  material: string;
  mrp: number;
  selling_price: number;
  discounted_price: string;
  stock_quantity: number;
  low_stock_threshold: number;
}

interface ImageDraft {
  storage_path: string;
  public_url: string;
  alt_text: string;
  is_primary: boolean;
}

export interface ProductEditorInitialData {
  id?: string;
  ownership_type?: "ADMIN_OWNED" | "SELLER_OWNED";
  title?: string;
  slug?: string;
  short_description?: string;
  description?: string;
  category_id?: string;
  subcategory_id?: string;
  brand_id?: string;
  supplier_id?: string;
  purchase_cost?: string;
  sku?: string;
  hsn_sac_code?: string;
  gst_rate?: number;
  mrp?: number;
  selling_price?: number;
  discounted_price?: string;
  weight_grams?: number;
  length_cm?: number;
  breadth_cm?: number;
  height_cm?: number;
  is_returnable?: boolean;
  return_window_days?: number;
  is_featured?: boolean;
  is_trending?: boolean;
  is_new_arrival?: boolean;
  is_bestseller?: boolean;
  is_published?: boolean;
  approval_status?: string;
  seo_title?: string;
  seo_description?: string;
  specifications?: Record<string, string>;
  images?: ImageDraft[];
  variants?: VariantDraft[];
}

export function ProductEditorForm({
  mode,
  sellerId,
  categories,
  brands,
  suppliers = [],
  initialData,
  submitEndpoint,
  method = "POST",
  redirectPath,
}: {
  mode: "seller" | "admin";
  sellerId?: string;
  categories: CategoryOption[];
  brands: BrandOption[];
  suppliers?: SupplierOption[];
  initialData?: ProductEditorInitialData;
  submitEndpoint: string;
  method?: "POST" | "PATCH";
  redirectPath: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const rootCategories = categories.filter((c) => !c.parent_id);

  const [form, setForm] = useState({
    title: initialData?.title ?? "",
    slug: initialData?.slug ?? "",
    short_description: initialData?.short_description ?? "",
    description: initialData?.description ?? "",
    category_id: initialData?.category_id ?? rootCategories[0]?.id ?? "",
    subcategory_id: initialData?.subcategory_id ?? "",
    brand_id: initialData?.brand_id ?? "",
    supplier_id: initialData?.supplier_id ?? "",
    purchase_cost: initialData?.purchase_cost ?? "",
    sku: initialData?.sku ?? "",
    hsn_sac_code: initialData?.hsn_sac_code ?? "",
    gst_rate: initialData?.gst_rate ?? 18,
    mrp: initialData?.mrp ?? 999,
    selling_price: initialData?.selling_price ?? 799,
    discounted_price: initialData?.discounted_price ?? "",
    weight_grams: initialData?.weight_grams ?? 500,
    length_cm: initialData?.length_cm ?? 20,
    breadth_cm: initialData?.breadth_cm ?? 15,
    height_cm: initialData?.height_cm ?? 10,
    is_returnable: initialData?.is_returnable ?? true,
    return_window_days: initialData?.return_window_days ?? 7,
    is_featured: initialData?.is_featured ?? false,
    is_trending: initialData?.is_trending ?? false,
    is_new_arrival: initialData?.is_new_arrival ?? true,
    is_bestseller: initialData?.is_bestseller ?? false,
    is_published: initialData?.is_published ?? (mode === "admin"),
    approval_status: initialData?.approval_status ?? (mode === "admin" ? "approved" : "pending_approval"),
    seo_title: initialData?.seo_title ?? "",
    seo_description: initialData?.seo_description ?? "",
  });

  const [images, setImages] = useState<ImageDraft[]>(initialData?.images ?? []);
  const [variants, setVariants] = useState<VariantDraft[]>(
    initialData?.variants && initialData.variants.length > 0
      ? initialData.variants
      : [
          {
            title: "Standard",
            sku: initialData?.sku ? `${initialData.sku}-STD` : "",
            size: "",
            color: "",
            color_hex: "",
            material: "",
            mrp: initialData?.mrp ?? 999,
            selling_price: initialData?.selling_price ?? 799,
            discounted_price: initialData?.discounted_price ?? "",
            stock_quantity: 10,
            low_stock_threshold: 5,
          },
        ]
  );

  const [specs, setSpecs] = useState<Array<{ key: string; value: string }>>(
    Object.entries(initialData?.specifications ?? {}).map(([key, value]) => ({
      key,
      value,
    }))
  );

  const subCategories = categories.filter((c) => c.parent_id === form.category_id);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const folder = mode === "admin" ? "admin-catalog" : sellerId || "seller";
      const uploaded: ImageDraft[] = [];

      for (const file of Array.from(files)) {
        const ext = file.name.split(".").pop() || "jpg";
        const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await supabase.storage
          .from("catalog-public")
          .upload(path, file, { upsert: false });

        if (error) {
          toast({
            type: "error",
            title: "Image upload failed",
            description: error.message,
          });
          continue;
        }

        const { data: urlData } = supabase.storage
          .from("catalog-public")
          .getPublicUrl(path);

        uploaded.push({
          storage_path: path,
          public_url: urlData.publicUrl,
          alt_text: form.title || file.name,
          is_primary: images.length === 0 && uploaded.length === 0,
        });
      }

      setImages((prev) => [...prev, ...uploaded]);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent, submitAction: "draft" | "submit") {
    e.preventDefault();
    setSaving(true);
    try {
      const specRecord: Record<string, string> = {};
      for (const s of specs) {
        if (s.key.trim() && s.value.trim()) {
          specRecord[s.key.trim()] = s.value.trim();
        }
      }

      const payload = {
        ...form,
        approval_status:
          mode === "seller"
            ? submitAction === "draft"
              ? "draft"
              : "pending_approval"
            : form.approval_status,
        is_published: mode === "admin" ? form.is_published : false,
        specifications: specRecord,
        images,
        variants: variants.map((v) => ({
          ...v,
          sku: v.sku.trim() || `${form.sku.trim()}-${v.title.trim().replace(/\s+/g, "-").toUpperCase()}`,
          discounted_price: v.discounted_price ? Number(v.discounted_price) : null,
        })),
      };

      const res = await fetch(submitEndpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast({
          type: "error",
          title: "Save failed",
          description: json.error || "Please verify all required product fields.",
        });
        return;
      }

      toast({
        type: "success",
        title:
          mode === "seller" && submitAction === "submit"
            ? "Submitted for admin approval"
            : "Product saved",
      });
      router.push(redirectPath);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => handleSubmit(e, "submit")} className="space-y-6">
      {/* Core Info */}
      <div className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Product Details
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Product Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Master SKU *</label>
            <input
              type="text"
              required
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
              className="dd-input mt-1 uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">URL Slug (Optional)</label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="auto-generated-from-title"
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Category *</label>
            <select
              required
              value={form.category_id}
              onChange={(e) =>
                setForm({ ...form, category_id: e.target.value, subcategory_id: "" })
              }
              className="dd-input mt-1"
            >
              <option value="">Select category</option>
              {rootCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Subcategory</label>
            <select
              value={form.subcategory_id}
              onChange={(e) => setForm({ ...form, subcategory_id: e.target.value })}
              className="dd-input mt-1"
            >
              <option value="">None</option>
              {subCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Brand</label>
            <select
              value={form.brand_id}
              onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
              className="dd-input mt-1"
            >
              <option value="">Unbranded / Store Brand</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">HSN / SAC Code</label>
            <input
              type="text"
              value={form.hsn_sac_code}
              onChange={(e) => setForm({ ...form, hsn_sac_code: e.target.value })}
              placeholder="e.g. 6109"
              className="dd-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Short Summary</label>
            <input
              type="text"
              value={form.short_description}
              onChange={(e) => setForm({ ...form, short_description: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-ink">Full Description *</label>
            <textarea
              rows={5}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
        </div>
      </div>

      {/* Pricing & GST */}
      <div className="dd-card space-y-4 p-6">
        <h2 className="font-serif text-lg font-semibold text-ink">
          Pricing, GST &amp; Shipping Dimensions
        </h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-ink">MRP (₹) *</label>
            <input
              type="number"
              step="0.01"
              required
              value={form.mrp}
              onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Selling Price (₹) *</label>
            <input
              type="number"
              step="0.01"
              required
              value={form.selling_price}
              onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Offer Price (₹)</label>
            <input
              type="number"
              step="0.01"
              value={form.discounted_price}
              onChange={(e) => setForm({ ...form, discounted_price: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">GST Rate (%)</label>
            <select
              value={form.gst_rate}
              onChange={(e) => setForm({ ...form, gst_rate: Number(e.target.value) })}
              className="dd-input mt-1"
            >
              <option value={0}>0% (Exempt)</option>
              <option value={5}>5% GST</option>
              <option value={12}>12% GST</option>
              <option value={18}>18% GST</option>
              <option value={28}>28% GST</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Weight (grams)</label>
            <input
              type="number"
              min={10}
              value={form.weight_grams}
              onChange={(e) => setForm({ ...form, weight_grams: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Length (cm)</label>
            <input
              type="number"
              step="0.1"
              value={form.length_cm}
              onChange={(e) => setForm({ ...form, length_cm: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Breadth (cm)</label>
            <input
              type="number"
              step="0.1"
              value={form.breadth_cm}
              onChange={(e) => setForm({ ...form, breadth_cm: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">Height (cm)</label>
            <input
              type="number"
              step="0.1"
              value={form.height_cm}
              onChange={(e) => setForm({ ...form, height_cm: Number(e.target.value) })}
              className="dd-input mt-1"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-2 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_returnable}
              onChange={(e) => setForm({ ...form, is_returnable: e.target.checked })}
              className="h-4 w-4 rounded border-border text-accent"
            />
            <span>Returnable</span>
          </label>
          {form.is_returnable && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-ink-muted">Return Window (days):</span>
              <input
                type="number"
                min={0}
                max={60}
                value={form.return_window_days}
                onChange={(e) => setForm({ ...form, return_window_days: Number(e.target.value) })}
                className="dd-input w-20 py-1 text-xs"
              />
            </div>
          )}
        </div>
      </div>

      {/* Admin-Only Controls (Purchase Cost, Supplier, Merchandising, Publish) */}
      {mode === "admin" && (
        <div className="dd-card space-y-4 border-accent/40 p-6">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Admin Ownership, Supplier Cost &amp; Merchandising
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-ink">Supplier (Private)</label>
              <select
                value={form.supplier_id}
                onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                className="dd-input mt-1"
              >
                <option value="">None / Direct</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Purchase Cost (₹, Admin-Only)</label>
              <input
                type="number"
                step="0.01"
                value={form.purchase_cost}
                onChange={(e) => setForm({ ...form, purchase_cost: e.target.value })}
                placeholder="Never shown to customers"
                className="dd-input mt-1"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Approval Status</label>
              <select
                value={form.approval_status}
                onChange={(e) => setForm({ ...form, approval_status: e.target.value })}
                className="dd-input mt-1"
              >
                <option value="approved">Approved</option>
                <option value="pending_approval">Pending Approval</option>
                <option value="draft">Draft</option>
                <option value="rejected">Rejected</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
              <span>Published on Storefront</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
              <span>Featured</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.is_trending} onChange={(e) => setForm({ ...form, is_trending: e.target.checked })} />
              <span>Trending</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.is_new_arrival} onChange={(e) => setForm({ ...form, is_new_arrival: e.target.checked })} />
              <span>New Arrival</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.is_bestseller} onChange={(e) => setForm({ ...form, is_bestseller: e.target.checked })} />
              <span>Best Seller</span>
            </label>
          </div>
        </div>
      )}

      {/* Images */}
      <div className="dd-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">Product Images</h2>
          <label className="dd-btn-secondary cursor-pointer text-xs">
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Upload Images"}
            <input
              type="file"
              multiple
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
            {images.map((img, idx) => (
              <div key={img.storage_path} className="relative overflow-hidden rounded-xl border border-border">
                <div className="relative aspect-square">
                  <Image src={img.public_url} alt={img.alt_text} fill className="object-cover" />
                </div>
                <div className="flex items-center justify-between bg-surface px-2 py-1 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setImages((prev) =>
                        prev.map((item, i) => ({ ...item, is_primary: i === idx }))
                      )
                    }
                    className={img.is_primary ? "font-semibold text-accent" : "text-ink-muted"}
                  >
                    {img.is_primary ? "Primary" : "Set Primary"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Variants & Stock */}
      <div className="dd-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Variants &amp; Inventory
          </h2>
          <button
            type="button"
            onClick={() =>
              setVariants((prev) => [
                ...prev,
                {
                  title: `Option ${prev.length + 1}`,
                  sku: "",
                  size: "",
                  color: "",
                  color_hex: "",
                  material: "",
                  mrp: form.mrp,
                  selling_price: form.selling_price,
                  discounted_price: form.discounted_price,
                  stock_quantity: 10,
                  low_stock_threshold: 5,
                },
              ])
            }
            className="dd-btn-secondary py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Variant
          </button>
        </div>

        <div className="space-y-3">
          {variants.map((variant, idx) => (
            <div key={idx} className="grid gap-3 rounded-xl border border-border bg-canvas p-4 sm:grid-cols-6">
              <div>
                <label className="block text-[11px] font-semibold">Variant Name *</label>
                <input
                  type="text"
                  required
                  value={variant.title}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((v, i) => (i === idx ? { ...v, title: e.target.value } : v))
                    )
                  }
                  className="dd-input mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold">Size</label>
                <input
                  type="text"
                  value={variant.size}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((v, i) => (i === idx ? { ...v, size: e.target.value } : v))
                    )
                  }
                  className="dd-input mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold">Color</label>
                <input
                  type="text"
                  value={variant.color}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((v, i) => (i === idx ? { ...v, color: e.target.value } : v))
                    )
                  }
                  className="dd-input mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold">Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={variant.selling_price}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((v, i) =>
                        i === idx ? { ...v, selling_price: Number(e.target.value) } : v
                      )
                    )
                  }
                  className="dd-input mt-1 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold">Stock Qty</label>
                <input
                  type="number"
                  min={0}
                  value={variant.stock_quantity}
                  onChange={(e) =>
                    setVariants((prev) =>
                      prev.map((v, i) =>
                        i === idx ? { ...v, stock_quantity: Number(e.target.value) } : v
                      )
                    )
                  }
                  className="dd-input mt-1 text-xs"
                />
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold">Variant SKU</label>
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((v, i) => (i === idx ? { ...v, sku: e.target.value } : v))
                      )
                    }
                    className="dd-input mt-1 text-xs"
                  />
                </div>
                {variants.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="rounded p-2 text-danger hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Specifications & SEO */}
      <div className="dd-card space-y-4 p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-semibold text-ink">
            Specifications &amp; SEO
          </h2>
          <button
            type="button"
            onClick={() => setSpecs((prev) => [...prev, { key: "", value: "" }])}
            className="dd-btn-secondary py-1.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" /> Add Spec
          </button>
        </div>

        {specs.map((spec, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={spec.key}
              onChange={(e) =>
                setSpecs((prev) =>
                  prev.map((s, i) => (i === idx ? { ...s, key: e.target.value } : s))
                )
              }
              placeholder="Attribute (e.g. Fabric)"
              className="dd-input col-span-5 text-xs"
            />
            <input
              type="text"
              value={spec.value}
              onChange={(e) =>
                setSpecs((prev) =>
                  prev.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                )
              }
              placeholder="Value (e.g. 100% Cotton)"
              className="dd-input col-span-6 text-xs"
            />
            <button
              type="button"
              onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
              className="col-span-1 flex items-center justify-center text-danger"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}

        <div className="grid gap-4 border-t border-border pt-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-ink">SEO Title</label>
            <input
              type="text"
              value={form.seo_title}
              onChange={(e) => setForm({ ...form, seo_title: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-ink">SEO Meta Description</label>
            <input
              type="text"
              value={form.seo_description}
              onChange={(e) => setForm({ ...form, seo_description: e.target.value })}
              className="dd-input mt-1"
            />
          </div>
        </div>
      </div>

      {/* Submit Bar */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {mode === "seller" && (
          <button
            type="button"
            disabled={saving}
            onClick={(e) => handleSubmit(e, "draft")}
            className="dd-btn-secondary"
          >
            Save as Draft
          </button>
        )}
        <button type="submit" disabled={saving} className="dd-btn-primary">
          {saving
            ? "Saving..."
            : mode === "seller"
              ? "Submit for Admin Approval"
              : "Save Product"}
        </button>
      </div>
    </form>
  );
}
