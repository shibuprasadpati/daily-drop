export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  siteName: process.env.NEXT_PUBLIC_SITE_NAME || "Daily Drop",
  defaultLocale: process.env.NEXT_PUBLIC_DEFAULT_LOCALE || "en-IN",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "",
} as const;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    publicEnv.supabaseUrl &&
      publicEnv.supabaseAnonKey &&
      !publicEnv.supabaseUrl.includes("your-project-ref")
  );
}

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must only be called on the server.");
  }

  return {
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || publicEnv.razorpayKeyId,
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
    shiprocketBaseUrl:
      process.env.SHIPROCKET_API_BASE_URL ||
      "https://apiv2.shiprocket.in/v1/external",
    shiprocketEmail: process.env.SHIPROCKET_EMAIL || "",
    shiprocketPassword: process.env.SHIPROCKET_PASSWORD || "",
    shiprocketWebhookToken: process.env.SHIPROCKET_WEBHOOK_TOKEN || "",
    shiprocketPickupPincode: process.env.SHIPROCKET_PICKUP_PINCODE || "400001",
    shiprocketPickupLocation:
      process.env.SHIPROCKET_PICKUP_LOCATION || "Primary",
    emailProvider: process.env.EMAIL_PROVIDER || "disabled",
    emailFrom: process.env.EMAIL_FROM || "Daily Drop <noreply@dailydrop.in>",
    resendApiKey: process.env.RESEND_API_KEY || "",
    emailWebhookUrl: process.env.EMAIL_WEBHOOK_URL || "",
    emailWebhookSecret: process.env.EMAIL_WEBHOOK_SECRET || "",
    internalCronSecret: process.env.INTERNAL_CRON_SECRET || "",
  };
}

export function isRazorpayConfigured(): boolean {
  const s = getServerEnv();
  return Boolean(s.razorpayKeyId && s.razorpayKeySecret && !s.razorpayKeySecret.includes("your-"));
}

export function isShiprocketConfigured(): boolean {
  const s = getServerEnv();
  return Boolean(
    s.shiprocketEmail &&
      s.shiprocketPassword &&
      !s.shiprocketEmail.includes("your-shiprocket")
  );
}
