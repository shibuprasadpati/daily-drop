import { describe, expect, it } from "vitest";
import {
  calculateGstBreakdown,
  calculateItemFinancials,
  computeCouponDiscount,
} from "@/lib/commerce/pricing";

describe("GST, Multi-Vendor Commissions & Coupon Pricing Engine", () => {
  it("computes GST-inclusive and GST-exclusive breakdowns accurately in INR", () => {
    const inclusive = calculateGstBreakdown({
      amountAfterDiscount: 1180,
      gstRate: 18,
      pricesIncludeGst: true,
    });
    expect(inclusive.taxableAmount).toBe(1000);
    expect(inclusive.gstAmount).toBe(180);
    expect(inclusive.lineTotal).toBe(1180);

    const exclusive = calculateGstBreakdown({
      amountAfterDiscount: 1000,
      gstRate: 18,
      pricesIncludeGst: false,
    });
    expect(exclusive.taxableAmount).toBe(1000);
    expect(exclusive.gstAmount).toBe(180);
    expect(exclusive.lineTotal).toBe(1180);
  });

  it("calculates zero commission for ADMIN_OWNED and accurate commission + TDS/TCS for SELLER_OWNED", () => {
    const adminItem = calculateItemFinancials({
      ownershipType: "ADMIN_OWNED",
      lineSubtotal: 2000,
      sellerCouponShare: 0,
      quantity: 2,
      rule: { commissionType: "percentage", rate: 10 },
      gstRate: 18,
      tdsRate: 0.1,
      tcsRate: 0.5,
      pricesIncludeGst: true,
    });
    expect(adminItem.commissionAmount).toBe(0);
    expect(adminItem.sellerPayableAmount).toBe(0);

    const sellerPct = calculateItemFinancials({
      ownershipType: "SELLER_OWNED",
      lineSubtotal: 1180,
      sellerCouponShare: 0,
      quantity: 1,
      rule: { commissionType: "percentage", rate: 10 },
      gstRate: 18,
      tdsRate: 0.1,
      tcsRate: 0.5,
      pricesIncludeGst: true,
    });
    // Commission = 10% of 1180 = 118; taxable = 1000; TDS = 1; TCS = 5
    expect(sellerPct.commissionAmount).toBe(118);
    expect(sellerPct.tdsAmount).toBe(1);
    expect(sellerPct.tcsAmount).toBe(5);
    expect(sellerPct.sellerPayableAmount).toBe(1056);

    const sellerFixed = calculateItemFinancials({
      ownershipType: "SELLER_OWNED",
      lineSubtotal: 2360,
      sellerCouponShare: 0,
      quantity: 2,
      rule: { commissionType: "fixed", rate: 50 },
      gstRate: 18,
      tdsRate: 0.1,
      tcsRate: 0.5,
      pricesIncludeGst: true,
    });
    // Fixed ₹50 * 2 = ₹100; taxable = 2000; TDS = 2; TCS = 10
    expect(sellerFixed.commissionAmount).toBe(100);
    expect(sellerFixed.sellerPayableAmount).toBe(2248);
  });

  it("enforces coupon scopes, min order values, and max discount caps", () => {
    const items = [
      {
        lineSubtotal: 1000,
        categoryId: "cat-1",
        sellerId: "seller-1",
        ownershipType: "SELLER_OWNED" as const,
      },
      {
        lineSubtotal: 500,
        categoryId: "cat-2",
        sellerId: null,
        ownershipType: "ADMIN_OWNED" as const,
      },
    ];

    const capped = computeCouponDiscount(
      {
        discount_type: "percentage",
        discount_value: 20,
        max_discount_amount: 150,
        min_order_amount: 1000,
        scope: "seller",
        category_id: null,
        seller_id: "seller-1",
        cost_bearer: "seller",
      },
      items
    );
    expect(capped.eligible).toBe(true);
    // 20% of seller-1's 1000 = 200, capped at 150
    expect(capped.discountAmount).toBe(150);

    const tooLow = computeCouponDiscount(
      {
        discount_type: "fixed",
        discount_value: 200,
        max_discount_amount: null,
        min_order_amount: 2000,
        scope: "all",
        category_id: null,
        seller_id: null,
        cost_bearer: "platform",
      },
      items
    );
    expect(tooLow.eligible).toBe(false);
  });
});
