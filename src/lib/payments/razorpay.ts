import crypto from "crypto";
import Razorpay from "razorpay";
import { getServerEnv, isRazorpayConfigured } from "@/lib/env";

let razorpayInstance: Razorpay | null = null;

function getRazorpayClient(): Razorpay {
  if (!isRazorpayConfigured()) {
    throw new Error(
      "Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
    );
  }
  if (!razorpayInstance) {
    const env = getServerEnv();
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const client = getRazorpayClient();
  const amountPaise = Math.round(params.amountInr * 100);
  if (amountPaise < 100) {
    throw new Error("Razorpay order amount must be at least ₹1.00 (100 paise).");
  }

  return client.orders.create({
    amount: amountPaise,
    currency: "INR",
    receipt: params.receipt,
    notes: params.notes ?? {},
  });
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const env = getServerEnv();
  if (!env.razorpayKeySecret) return false;

  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expected = crypto
    .createHmac("sha256", env.razorpayKeySecret)
    .update(payload)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.razorpaySignature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const env = getServerEnv();
  if (!env.razorpayWebhookSecret || !signatureHeader) return false;

  const expected = crypto
    .createHmac("sha256", env.razorpayWebhookSecret)
    .update(rawBody)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signatureHeader, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountInr: number;
  notes?: Record<string, string>;
}) {
  const client = getRazorpayClient();
  const amountPaise = Math.round(params.amountInr * 100);
  return client.payments.refund(params.paymentId, {
    amount: amountPaise,
    notes: params.notes ?? {},
  });
}
