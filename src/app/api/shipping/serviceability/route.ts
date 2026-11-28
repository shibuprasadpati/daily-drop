import { NextResponse, type NextRequest } from "next/server";
import { indianPincodeSchema } from "@/lib/validators/india";
import { getServerEnv, isShiprocketConfigured } from "@/lib/env";
import { checkShiprocketServiceability } from "@/lib/shipping/shiprocket";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsedPin = indianPincodeSchema.safeParse(body?.pincode);
  if (!parsedPin.success) {
    return NextResponse.json(
      { serviceable: false, message: parsedPin.error.issues[0]?.message || "Invalid PIN code" },
      { status: 400 }
    );
  }

  const weightKg = Number(body?.weightKg || 0.5);
  const cod = Boolean(body?.cod ?? true);

  if (isShiprocketConfigured()) {
    try {
      const env = getServerEnv();
      const res = await checkShiprocketServiceability({
        pickupPincode: env.shiprocketPickupPincode,
        deliveryPincode: parsedPin.data,
        weightKg,
        cod,
      });

      const couriers = res.data?.available_courier_companies ?? [];
      if (couriers.length === 0) {
        return NextResponse.json({
          serviceable: false,
          message: `Delivery unavailable for PIN ${parsedPin.data} via configured couriers.`,
        });
      }

      const fastest = couriers
        .slice()
        .sort((a, b) => Number(a.estimated_delivery_days) - Number(b.estimated_delivery_days))[0]!;

      return NextResponse.json({
        serviceable: true,
        source: "shiprocket",
        message: `Serviceable to ${parsedPin.data} via ${fastest.courier_name}`,
        estimatedDays: `${fastest.estimated_delivery_days} business days`,
        estimatedRate: fastest.rate,
        codAvailable: couriers.some((c) => c.cod === 1),
      });
    } catch (err) {
      return NextResponse.json({
        serviceable: false,
        message:
          err instanceof Error
            ? `Serviceability check failed: ${err.message}`
            : "Shiprocket check error",
      }, { status: 502 });
    }
  }

  // Fallback when Shiprocket credentials are not yet configured: validate PIN format & read configured shipping rules
  const supabase = await createSupabaseServerClient();
  const { data: setting } = supabase
    ? await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "shipping_config")
        .maybeSingle()
    : { data: null };

  const cfg = (setting?.value ?? {}) as {
    estimated_min_days?: number;
    estimated_max_days?: number;
    cod_enabled?: boolean;
  };

  return NextResponse.json({
    serviceable: true,
    source: "standard_pincode_validation",
    message: `PIN ${parsedPin.data} is valid for Indian delivery (connect Shiprocket for live courier quotes).`,
    estimatedDays: `${cfg.estimated_min_days ?? 3}–${cfg.estimated_max_days ?? 6} business days`,
    codAvailable: cfg.cod_enabled !== false,
  });
}
