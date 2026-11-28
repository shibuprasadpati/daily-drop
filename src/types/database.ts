export type UserRole = "customer" | "seller" | "admin";

export type AdminPermission =
  | "super_admin"
  | "catalog_manager"
  | "seller_manager"
  | "order_manager"
  | "finance_manager"
  | "marketing_manager"
  | "support_manager"
  | "settings_manager";

export type SellerStatus =
  | "pending_approval"
  | "approved"
  | "rejected"
  | "suspended";

export type OwnershipType = "ADMIN_OWNED" | "SELLER_OWNED";

export type ApprovalStatus =
  | "draft"
  | "pending_approval"
  | "approved"
  | "rejected"
  | "suspended";

export type PaymentMethod = "razorpay" | "cod";

export type PaymentStatus =
  | "pending"
  | "authorized"
  | "paid"
  | "failed"
  | "refunded"
  | "partially_refunded";

export type OrderStatus =
  | "pending_payment"
  | "confirmed"
  | "processing"
  | "partially_shipped"
  | "shipped"
  | "partially_delivered"
  | "delivered"
  | "cancelled"
  | "return_requested"
  | "refunded";

export interface CategoryRecord {
  id: string;
  parent_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  default_gst_rate: number;
  default_return_window_days: number;
  is_returnable: boolean;
  display_order: number;
  is_active: boolean;
  seo_title: string | null;
  seo_description: string | null;
}

export interface BrandRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  is_active: boolean;
  is_featured: boolean;
}

export interface SellerSummary {
  id: string;
  store_name: string;
  store_slug: string;
  city: string;
  state: string;
  logo_url: string | null;
  banner_url: string | null;
  store_description: string | null;
  rating_avg: number;
  rating_count: number;
  is_featured: boolean;
  status: SellerStatus;
}

export interface ProductImageRecord {
  id: string;
  product_id: string;
  storage_path: string;
  public_url: string;
  alt_text: string | null;
  display_order: number;
  is_primary: boolean;
}

export interface ProductVariantRecord {
  id: string;
  product_id: string;
  sku: string;
  title: string;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  material: string | null;
  mrp: number;
  selling_price: number;
  discounted_price: number | null;
  weight_grams: number | null;
  is_active: boolean;
  inventory?: {
    stock_quantity: number;
    reserved_quantity: number;
    low_stock_threshold: number;
  } | null;
}

export interface PublicProduct {
  id: string;
  ownership_type: OwnershipType;
  seller_id: string | null;
  category_id: string;
  subcategory_id: string | null;
  brand_id: string | null;
  title: string;
  slug: string;
  short_description: string | null;
  description: string;
  sku: string;
  hsn_sac_code: string | null;
  gst_rate: number;
  mrp: number;
  selling_price: number;
  discounted_price: number | null;
  is_featured: boolean;
  is_trending: boolean;
  is_new_arrival: boolean;
  is_bestseller: boolean;
  is_returnable: boolean;
  return_window_days: number;
  rating_avg: number;
  rating_count: number;
  sales_count: number;
  specifications: Record<string, string>;
  seo_title: string | null;
  seo_description: string | null;
  created_at: string;
  category?: { id: string; name: string; slug: string } | null;
  brand?: { id: string; name: string; slug: string } | null;
  seller?: { id: string; store_name: string; store_slug: string; city: string; state: string } | null;
  images?: ProductImageRecord[];
  variants?: ProductVariantRecord[];
}

export interface BannerRecord {
  id: string;
  title: string;
  subtitle: string | null;
  cta_label: string | null;
  cta_url: string | null;
  image_url: string;
  mobile_image_url: string | null;
  placement: "hero" | "promo_strip" | "category_spotlight";
  display_order: number;
}
