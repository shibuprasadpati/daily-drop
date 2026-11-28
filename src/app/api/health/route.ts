import { NextResponse } from "next/server";
import { isRazorpayConfigured, isShiprocketConfigured, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "daily-drop",
    integrations: {
      supabase: isSupabaseConfigured(),
      razorpay: isRazorpayConfigured(),
      shiprocket: isShiprocketConfigured(),
    },
    timestamp: new Date().toISOString(),
  });
}
