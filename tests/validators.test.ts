import { describe, expect, it } from "vitest";
import {
  addressSchema,
  couponSchema,
  gstinSchema,
  ifscSchema,
  indianPhoneSchema,
  indianPincodeSchema,
  panSchema,
  productFormSchema,
  sellerOnboardingSchema,
} from "@/lib/validators/india";

describe("India Commerce Validators", () => {
  it("validates 10-digit Indian mobile numbers", () => {
    expect(indianPhoneSchema.safeParse("9876543210").success).toBe(true);
    expect(indianPhoneSchema.safeParse("5876543210").success).toBe(false);
    expect(indianPhoneSchema.safeParse("98765").success).toBe(false);
  });

  it("validates 6-digit Indian PIN codes", () => {
    expect(indianPincodeSchema.safeParse("400001").success).toBe(true);
    expect(indianPincodeSchema.safeParse("011001").success).toBe(false);
    expect(indianPincodeSchema.safeParse("40001").success).toBe(false);
  });

  it("validates PAN, GSTIN, and IFSC formats", () => {
    expect(panSchema.safeParse("ABCDE1234F").success).toBe(true);
    expect(panSchema.safeParse("12345ABCDE").success).toBe(false);

    expect(gstinSchema.safeParse("27ABCDE1234F1Z5").success).toBe(true);
    expect(gstinSchema.safeParse("INVALIDGSTIN").success).toBe(false);

    expect(ifscSchema.safeParse("HDFC0001234").success).toBe(true);
    expect(ifscSchema.safeParse("HDFC1001234").success).toBe(false);
  });

  it("rejects product where selling_price > mrp or discounted_price > selling_price", () => {
    const base = {
      title: "Handloom Cotton Kurta",
      description: "Crafted from pure breathable cotton for Indian summers.",
      category_id: "11111111-1111-4111-8111-111111111111",
      sku: "KURTA-001",
      gst_rate: 5,
      mrp: 1500,
      selling_price: 1800,
    };
    expect(productFormSchema.safeParse(base).success).toBe(false);

    expect(
      productFormSchema.safeParse({
        ...base,
        selling_price: 1200,
        discounted_price: 1300,
      }).success
    ).toBe(false);

    expect(
      productFormSchema.safeParse({
        ...base,
        selling_price: 1200,
        discounted_price: 999,
      }).success
    ).toBe(true);
  });

  it("enforces GSTIN when seller marks is_gst_registered true", () => {
    const baseSeller = {
      full_name: "Rohan Mehta",
      email: "rohan@mehtacrafts.in",
      phone: "9876543210",
      store_name: "Mehta Crafts",
      legal_name: "Mehta Crafts Proprietorship",
      business_type: "proprietorship",
      business_address: "14 Linking Road, Bandra West",
      city: "Mumbai",
      state: "Maharashtra",
      pincode: "400050",
      pan_number: "ABCDE1234F",
      is_gst_registered: true,
      gstin: "",
      account_holder_name: "Rohan Mehta",
      account_number: "123456789012",
      ifsc_code: "HDFC0001234",
      bank_name: "HDFC Bank",
    };

    expect(sellerOnboardingSchema.safeParse(baseSeller).success).toBe(false);
    expect(
      sellerOnboardingSchema.safeParse({
        ...baseSeller,
        gstin: "27ABCDE1234F1Z5",
      }).success
    ).toBe(true);
  });

  it("validates Indian address & coupon schemas", () => {
    expect(
      addressSchema.safeParse({
        full_name: "Priya Nair",
        phone: "9820012345",
        address_line1: "402 Palm Grove, Indiranagar",
        city: "Bengaluru",
        state: "Karnataka",
        pincode: "560038",
      }).success
    ).toBe(true);

    expect(
      couponSchema.safeParse({
        code: "DIWALI15",
        title: "Festive 15% Off",
        discount_type: "percentage",
        discount_value: 15,
        min_order_amount: 999,
      }).success
    ).toBe(true);
  });
});
