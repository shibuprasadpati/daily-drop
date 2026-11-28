import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  BannerRecord,
  BrandRecord,
  CategoryRecord,
  PublicProduct,
  SellerSummary,
} from "@/types/database";

const SAFE_PRODUCT_SELECT = `
  id, ownership_type, seller_id, category_id, subcategory_id, brand_id,
  title, slug, short_description, description, sku, hsn_sac_code, gst_rate,
  mrp, selling_price, discounted_price, is_featured, is_trending,
  is_new_arrival, is_bestseller, is_returnable, return_window_days,
  rating_avg, rating_count, sales_count, specifications,
  seo_title, seo_description, created_at,
  category:categories!products_category_id_fkey(id, name, slug),
  brand:brands(id, name, slug),
  seller:seller_profiles(id, store_name, store_slug, city, state),
  images:product_images(id, product_id, storage_path, public_url, alt_text, display_order, is_primary),
  variants:product_variants(
    id, product_id, sku, title, size, color, color_hex, material,
    mrp, selling_price, discounted_price, weight_grams, is_active,
    inventory(stock_quantity, reserved_quantity, low_stock_threshold)
  )
`;

export interface StorefrontSettings {
  name: string;
  tagline: string;
  support_email: string;
  support_phone: string;
  announcement: string;
}

const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  name: "Daily Drop",
  tagline: "Discover More. Shop Better.",
  support_email: "support@dailydrop.in",
  support_phone: "+91 80000 00000",
  announcement: "Pan-India delivery · Free shipping on orders above ₹999",
};

export async function getStorefrontSettings(): Promise<StorefrontSettings> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return DEFAULT_STOREFRONT_SETTINGS;

  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "store_identity")
    .maybeSingle();

  if (!data?.value) return DEFAULT_STOREFRONT_SETTINGS;
  return { ...DEFAULT_STOREFRONT_SETTINGS, ...(data.value as Partial<StorefrontSettings>) };
}

export async function getActiveCategories(): Promise<CategoryRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("categories")
    .select(
      "id, parent_id, name, slug, description, image_url, default_gst_rate, default_return_window_days, is_returnable, display_order, is_active, seo_title, seo_description"
    )
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true });

  return (data ?? []) as CategoryRecord[];
}

export async function getActiveBrands(): Promise<BrandRecord[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("brands")
    .select("id, name, slug, description, logo_url, is_active, is_featured")
    .eq("is_active", true)
    .order("name", { ascending: true });

  return (data ?? []) as BrandRecord[];
}

export async function getApprovedSellers(limit = 12): Promise<SellerSummary[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data } = await supabase
    .from("seller_profiles")
    .select(
      "id, store_name, store_slug, city, state, logo_url, banner_url, store_description, rating_avg, rating_count, is_featured, status"
    )
    .eq("status", "approved")
    .order("is_featured", { ascending: false })
    .order("rating_avg", { ascending: false })
    .limit(limit);

  return (data ?? []) as SellerSummary[];
}

export async function getHomepageData() {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return {
      settings: DEFAULT_STOREFRONT_SETTINGS,
      banners: [] as BannerRecord[],
      categories: [] as CategoryRecord[],
      trending: [] as PublicProduct[],
      newArrivals: [] as PublicProduct[],
      bestSellers: [] as PublicProduct[],
      adminFeatured: [] as PublicProduct[],
      recentlyAdded: [] as PublicProduct[],
      specialOffers: [] as PublicProduct[],
      featuredSellers: [] as SellerSummary[],
    };
  }

  const baseQuery = () =>
    supabase
      .from("products")
      .select(SAFE_PRODUCT_SELECT)
      .eq("is_published", true)
      .eq("approval_status", "approved");

  const [
    settings,
    bannersRes,
    categories,
    trendingRes,
    newArrivalsRes,
    bestSellersRes,
    adminFeaturedRes,
    recentRes,
    offersRes,
    sellersRes,
  ] = await Promise.all([
    getStorefrontSettings(),
    supabase
      .from("banners")
      .select("id, title, subtitle, cta_label, cta_url, image_url, mobile_image_url, placement, display_order")
      .eq("is_active", true)
      .order("display_order", { ascending: true }),
    getActiveCategories(),
    baseQuery().eq("is_trending", true).order("sales_count", { ascending: false }).limit(8),
    baseQuery().eq("is_new_arrival", true).order("created_at", { ascending: false }).limit(8),
    baseQuery().eq("is_bestseller", true).order("sales_count", { ascending: false }).limit(8),
    baseQuery().eq("ownership_type", "ADMIN_OWNED").eq("is_featured", true).order("created_at", { ascending: false }).limit(8),
    baseQuery().order("created_at", { ascending: false }).limit(8),
    baseQuery().not("discounted_price", "is", null).order("created_at", { ascending: false }).limit(8),
    supabase
      .from("seller_profiles")
      .select("id, store_name, store_slug, city, state, logo_url, banner_url, store_description, rating_avg, rating_count, is_featured, status")
      .eq("status", "approved")
      .eq("is_featured", true)
      .limit(6),
  ]);

  return {
    settings,
    banners: (bannersRes.data ?? []) as BannerRecord[],
    categories,
    trending: (trendingRes.data ?? []) as unknown as PublicProduct[],
    newArrivals: (newArrivalsRes.data ?? []) as unknown as PublicProduct[],
    bestSellers: (bestSellersRes.data ?? []) as unknown as PublicProduct[],
    adminFeatured: (adminFeaturedRes.data ?? []) as unknown as PublicProduct[],
    recentlyAdded: (recentRes.data ?? []) as unknown as PublicProduct[],
    specialOffers: (offersRes.data ?? []) as unknown as PublicProduct[],
    featuredSellers: (sellersRes.data ?? []) as SellerSummary[],
  };
}

export interface ProductSearchParams {
  q?: string;
  category?: string;
  subcategory?: string;
  brand?: string;
  seller?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  inStockOnly?: boolean;
  discountedOnly?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "popular" | "rating";
  page?: number;
  pageSize?: number;
}

export async function searchCatalogProducts(params: ProductSearchParams) {
  const supabase = await createSupabaseServerClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, params.pageSize ?? 20));

  if (!supabase) {
    return {
      products: [] as PublicProduct[],
      total: 0,
      page,
      pageSize,
      totalPages: 0,
    };
  }

  let query = supabase
    .from("products")
    .select(SAFE_PRODUCT_SELECT, { count: "exact" })
    .eq("is_published", true)
    .eq("approval_status", "approved");

  if (params.q?.trim()) {
    const term = params.q.trim();
    query = query.or(`title.ilike.%${term}%,short_description.ilike.%${term}%,sku.ilike.%${term}%`);
  }

  if (params.category) {
    query = query.eq("category_id", params.category);
  }

  if (params.subcategory) {
    query = query.eq("subcategory_id", params.subcategory);
  }

  if (params.brand) {
    query = query.eq("brand_id", params.brand);
  }

  if (params.seller) {
    query = query.eq("seller_id", params.seller);
  }

  if (typeof params.minPrice === "number" && !Number.isNaN(params.minPrice)) {
    query = query.gte("selling_price", params.minPrice);
  }

  if (typeof params.maxPrice === "number" && !Number.isNaN(params.maxPrice)) {
    query = query.lte("selling_price", params.maxPrice);
  }

  if (typeof params.minRating === "number" && !Number.isNaN(params.minRating)) {
    query = query.gte("rating_avg", params.minRating);
  }

  if (params.discountedOnly) {
    query = query.not("discounted_price", "is", null);
  }

  switch (params.sort) {
    case "price_asc":
      query = query.order("selling_price", { ascending: true });
      break;
    case "price_desc":
      query = query.order("selling_price", { ascending: false });
      break;
    case "popular":
      query = query.order("sales_count", { ascending: false });
      break;
    case "rating":
      query = query.order("rating_avg", { ascending: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count } = await query;
  let products = (data ?? []) as unknown as PublicProduct[];

  if (params.inStockOnly) {
    products = products.filter((p) =>
      (p.variants ?? []).some((v) => {
        const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
        return v.is_active && inv && inv.stock_quantity - inv.reserved_quantity > 0;
      })
    );
  }

  const total = count ?? products.length;

  return {
    products,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getProductBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("products")
    .select(SAFE_PRODUCT_SELECT)
    .eq("slug", slug)
    .eq("is_published", true)
    .eq("approval_status", "approved")
    .maybeSingle();

  if (!data) return null;

  const product = data as unknown as PublicProduct;

  const [{ data: reviews }, { data: related }] = await Promise.all([
    supabase
      .from("reviews")
      .select("id, rating, title, body, is_verified_purchase, created_at, profile:profiles(full_name)")
      .eq("product_id", product.id)
      .eq("is_approved", true)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("products")
      .select(SAFE_PRODUCT_SELECT)
      .eq("category_id", product.category_id)
      .eq("is_published", true)
      .eq("approval_status", "approved")
      .neq("id", product.id)
      .limit(4),
  ]);

  return {
    product,
    reviews: reviews ?? [],
    related: (related ?? []) as unknown as PublicProduct[],
  };
}

export async function getCategoryBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: category } = await supabase
    .from("categories")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (!category) return null;

  const { data: subcategories } = await supabase
    .from("categories")
    .select("*")
    .eq("parent_id", category.id)
    .eq("is_active", true)
    .order("display_order", { ascending: true });

  return {
    category: category as CategoryRecord,
    subcategories: (subcategories ?? []) as CategoryRecord[],
  };
}

export async function getSellerStoreBySlug(slug: string) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data: seller } = await supabase
    .from("seller_profiles")
    .select(
      "id, store_name, store_slug, city, state, logo_url, banner_url, store_description, rating_avg, rating_count, is_featured, status"
    )
    .eq("store_slug", slug)
    .eq("status", "approved")
    .maybeSingle();

  if (!seller) return null;

  const { data: products } = await supabase
    .from("products")
    .select(SAFE_PRODUCT_SELECT)
    .eq("seller_id", seller.id)
    .eq("is_published", true)
    .eq("approval_status", "approved")
    .order("created_at", { ascending: false })
    .limit(40);

  return {
    seller: seller as SellerSummary,
    products: (products ?? []) as unknown as PublicProduct[],
  };
}
