import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";
import { verifyShiprocketWebhookToken } from "@/lib/shipping/shiprocket";
import { checkRateLimit } from "@/lib/security/rate-limit";

describe("Payment Signatures, Webhooks & Rate Limiting Security", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.RAZORPAY_KEY_SECRET = "test_rzp_secret_123456";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_rzp_webhook_secret";
    process.env.SHIPROCKET_WEBHOOK_TOKEN = "test_shiprocket_token";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("verifies valid Razorpay payment HMAC-SHA256 signatures and rejects tampering", () => {
    const orderId = "order_Test12345";
    const paymentId = "pay_Test98765";
    const validSig = crypto
      .createHmac("sha256", "test_rzp_secret_123456")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
      })
    ).toBe(true);

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: "pay_Tampered000",
        razorpaySignature: validSig,
      })
    ).toBe(false);

    expect(
      verifyRazorpayPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: "invalid_signature",
      })
    ).toBe(false);
  });

  it("verifies raw-body Razorpay webhook signature and rejects modified payload", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: { id: "evt_1" } });
    const sig = crypto
      .createHmac("sha256", "test_rzp_webhook_secret")
      .update(rawBody)
      .digest("hex");

    expect(verifyRazorpayWebhookSignature(rawBody, sig)).toBe(true);
    expect(verifyRazorpayWebhookSignature(`${rawBody} `, sig)).toBe(false);
    expect(verifyRazorpayWebhookSignature(rawBody, null)).toBe(false);
  });

  it("verifies Shiprocket webhook token strictly", () => {
    expect(verifyShiprocketWebhookToken("test_shiprocket_token")).toBe(true);
    expect(verifyShiprocketWebhookToken("wrong_token")).toBe(false);
    expect(verifyShiprocketWebhookToken(null)).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });
});
