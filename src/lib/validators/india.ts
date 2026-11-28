import { z } from "zod";

export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
] as const;

export const indianPhoneSchema = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number starting with 6-9");

export const indianPincodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit Indian PIN code");

export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, "Enter a valid 10-character PAN (e.g. ABCDE1234F)");

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
    "Enter a valid 15-character GSTIN"
  );

export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid 11-character IFSC code");

export const addressSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  phone: indianPhoneSchema,
  address_line1: z.string().trim().min(5, "Street/house address is required").max(200),
  address_line2: z.string().trim().max(200).optional().or(z.literal("")),
  landmark: z.string().trim().max(120).optional().or(z.literal("")),
  city: z.string().trim().min(2, "City is required").max(80),
  state: z.enum(INDIAN_STATES, { message: "Select a valid Indian state or UT" }),
  pincode: indianPincodeSchema,
  address_type: z.enum(["home", "work", "other"]).default("home"),
  is_default: z.boolean().default(false),
});

export const sellerOnboardingSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email("Valid business email is required"),
  phone: indianPhoneSchema,
  store_name: z.string().trim().min(3, "Store name must be at least 3 characters").max(80),
  legal_name: z.string().trim().min(2, "Legal business name is required").max(120),
  business_type: z.enum([
    "individual",
    "proprietorship",
    "partnership",
    "llp",
    "private_limited",
    "public_limited",
  ]),
  business_address: z.string().trim().min(10, "Complete business address is required").max(300),
  city: z.string().trim().min(2).max(80),
  state: z.enum(INDIAN_STATES),
  pincode: indianPincodeSchema,
  pan_number: panSchema,
  is_gst_registered: z.boolean().default(false),
  gstin: z.string().trim().toUpperCase().optional().or(z.literal("")),
  store_description: z.string().trim().max(600).optional().or(z.literal("")),
  account_holder_name: z.string().trim().min(2).max(120),
  account_number: z.string().trim().regex(/^\d{9,18}$/, "Bank account number must be 9 to 18 digits"),
  ifsc_code: ifscSchema,
  bank_name: z.string().trim().min(2).max(100),
  branch_name: z.string().trim().max(100).optional().or(z.literal("")),
  account_type: z.enum(["savings", "current"]).default("current"),
}).superRefine((val, ctx) => {
  if (val.is_gst_registered) {
    const parsed = gstinSchema.safeParse(val.gstin);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["gstin"],
        message: "Valid 15-character GSTIN is required when GST registered",
      });
    }
  }
});

export const productFormSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(180),
  slug: z.string().trim().min(3).max(200).optional(),
  short_description: z.string().trim().max(300).optional().or(z.literal("")),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(8000),
  category_id: z.string().uuid("Select a category"),
  subcategory_id: z.string().uuid().optional().or(z.literal("")),
  brand_id: z.string().uuid().optional().or(z.literal("")),
  sku: z.string().trim().min(2, "SKU is required").max(64),
  hsn_sac_code: z.string().trim().max(16).optional().or(z.literal("")),
  gst_rate: z.coerce.number().min(0).max(28).default(18),
  mrp: z.coerce.number().positive("MRP must be greater than 0"),
  selling_price: z.coerce.number().positive("Selling price must be greater than 0"),
  discounted_price: z.union([z.coerce.number().nonnegative(), z.literal(""), z.null()]).optional(),
  purchase_cost: z.union([z.coerce.number().nonnegative(), z.literal(""), z.null()]).optional(),
  supplier_id: z.string().uuid().optional().or(z.literal("")),
  stock_quantity: z.coerce.number().int().min(0).default(0),
  low_stock_threshold: z.coerce.number().int().min(0).default(5),
  weight_grams: z.coerce.number().int().min(10).default(500),
  length_cm: z.coerce.number().positive().default(20),
  breadth_cm: z.coerce.number().positive().default(15),
  height_cm: z.coerce.number().positive().default(10),
  is_returnable: z.boolean().default(true),
  return_window_days: z.coerce.number().int().min(0).max(60).default(7),
  size: z.string().trim().max(40).optional().or(z.literal("")),
  color: z.string().trim().max(40).optional().or(z.literal("")),
  color_hex: z.string().trim().max(16).optional().or(z.literal("")),
  material: z.string().trim().max(60).optional().or(z.literal("")),
  seo_title: z.string().trim().max(160).optional().or(z.literal("")),
  seo_description: z.string().trim().max(300).optional().or(z.literal("")),
}).superRefine((data, ctx) => {
  if (data.selling_price > data.mrp) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["selling_price"],
      message: "Selling price cannot exceed MRP",
    });
  }
  if (
    typeof data.discounted_price === "number" &&
    data.discounted_price > data.selling_price
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["discounted_price"],
      message: "Discounted price cannot exceed selling price",
    });
  }
});

export const couponSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(32).regex(/^[A-Z0-9_-]+$/),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  discount_type: z.enum(["percentage", "fixed", "free_shipping"]),
  discount_value: z.coerce.number().min(0),
  max_discount_amount: z.union([z.coerce.number().positive(), z.literal(""), z.null()]).optional(),
  min_order_amount: z.coerce.number().min(0).default(0),
  scope: z.enum(["all", "category", "seller"]).default("all"),
  category_id: z.string().uuid().optional().or(z.literal("")),
  seller_id: z.string().uuid().optional().or(z.literal("")),
  cost_bearer: z.enum(["platform", "seller", "split_50_50"]).default("platform"),
  usage_limit: z.union([z.coerce.number().int().positive(), z.literal(""), z.null()]).optional(),
  per_customer_limit: z.coerce.number().int().positive().default(1),
  expires_at: z.string().optional().or(z.literal("")),
  is_active: z.boolean().default(true),
});

export const checkoutSchema = z.object({
  address_id: z.string().uuid("Select a delivery address"),
  payment_method: z.enum(["razorpay", "cod"]),
  coupon_code: z.string().trim().max(32).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  direct_items: z
    .array(
      z.object({
        variant_id: z.string().uuid(),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .optional(),
});
