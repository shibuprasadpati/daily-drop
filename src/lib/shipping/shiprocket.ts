import { getServerEnv, isShiprocketConfigured } from "@/lib/env";

interface CachedToken {
  token: string;
  expiresAt: number;
}

let tokenCache: CachedToken | null = null;

async function getShiprocketToken(): Promise<string> {
  if (!isShiprocketConfigured()) {
    throw new Error(
      "Shiprocket credentials are not configured. Set SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD."
    );
  }

  if (tokenCache && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }

  const env = getServerEnv();
  const res = await fetch(`${env.shiprocketBaseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: env.shiprocketEmail,
      password: env.shiprocketPassword,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Shiprocket authentication failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    throw new Error("Shiprocket authentication did not return a token.");
  }

  // Shiprocket tokens typically last 10 days; cache conservatively for 24h
  tokenCache = {
    token: data.token,
    expiresAt: Date.now() + 24 * 60 * 60 * 1000,
  };
  return data.token;
}

async function shiprocketRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const env = getServerEnv();
  const token = await getShiprocketToken();

  const res = await fetch(`${env.shiprocketBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Shiprocket API error (${res.status} ${path}): ${body}`);
  }

  return (await res.json()) as T;
}

export interface ServiceabilityCourier {
  courier_company_id: number;
  courier_name: string;
  rate: number;
  estimated_delivery_days: string;
  etd: string;
  cod: number;
}

export async function checkShiprocketServiceability(params: {
  pickupPincode: string;
  deliveryPincode: string;
  weightKg: number;
  cod: boolean;
}) {
  const qs = new URLSearchParams({
    pickup_postcode: params.pickupPincode,
    delivery_postcode: params.deliveryPincode,
    weight: String(Math.max(0.1, params.weightKg)),
    cod: params.cod ? "1" : "0",
  });

  return shiprocketRequest<{
    status: number;
    data?: {
      available_courier_companies?: ServiceabilityCourier[];
    };
  }>(`/courier/serviceability/?${qs.toString()}`, { method: "GET" });
}

export interface CreateShiprocketOrderPayload {
  order_id: string;
  order_date: string;
  pickup_location: string;
  billing_customer_name: string;
  billing_last_name: string;
  billing_address: string;
  billing_city: string;
  billing_pincode: string;
  billing_state: string;
  billing_country: "India";
  billing_email: string;
  billing_phone: string;
  shipping_is_billing: boolean;
  order_items: Array<{
    name: string;
    sku: string;
    units: number;
    selling_price: number;
    hsn?: string;
  }>;
  payment_method: "Prepaid" | "COD";
  sub_total: number;
  length: number;
  breadth: number;
  height: number;
  weight: number;
}

export async function createShiprocketOrder(payload: CreateShiprocketOrderPayload) {
  return shiprocketRequest<{
    order_id: number;
    shipment_id: number;
    status: string;
    status_code: number;
  }>("/orders/create/adhoc", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function assignShiprocketAwb(params: {
  shipmentId: number;
  courierId?: number;
}) {
  return shiprocketRequest<{
    awb_assign_status: number;
    response?: {
      data?: {
        awb_code?: string;
        courier_name?: string;
        courier_company_id?: number;
      };
    };
  }>("/courier/assign/awb", {
    method: "POST",
    body: JSON.stringify({
      shipment_id: params.shipmentId,
      ...(params.courierId ? { courier_id: params.courierId } : {}),
    }),
  });
}

export async function generateShiprocketPickup(shipmentId: number) {
  return shiprocketRequest<{
    pickup_status: number;
    response?: { pickup_scheduled_date?: string };
  }>("/courier/generate/pickup", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });
}

export async function generateShiprocketLabel(shipmentId: number) {
  return shiprocketRequest<{
    label_created: number;
    label_url?: string;
  }>("/courier/generate/label", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });
}

export async function generateShiprocketManifest(shipmentId: number) {
  return shiprocketRequest<{
    status: number;
    manifest_url?: string;
  }>("/manifests/generate", {
    method: "POST",
    body: JSON.stringify({ shipment_id: [shipmentId] }),
  });
}

export async function trackShiprocketAwb(awbCode: string) {
  return shiprocketRequest<Record<string, unknown>>(
    `/courier/track/awb/${encodeURIComponent(awbCode)}`,
    { method: "GET" }
  );
}

export async function cancelShiprocketOrder(shiprocketOrderIds: number[]) {
  return shiprocketRequest<{ status: number; message?: string }>(
    "/orders/cancel",
    {
      method: "POST",
      body: JSON.stringify({ ids: shiprocketOrderIds }),
    }
  );
}

export function verifyShiprocketWebhookToken(tokenHeader: string | null): boolean {
  const env = getServerEnv();
  if (!env.shiprocketWebhookToken) return false;
  return tokenHeader === env.shiprocketWebhookToken;
}
