export interface CommissionInput {
  ownershipType: "ADMIN_OWNED" | "SELLER_OWNED";
  lineSubtotal: number;
  sellerCouponShare: number;
  quantity: number;
  rule: {
    commissionType: "percentage" | "fixed";
    rate: number;
  } | null;
  gstRate: number;
  tdsRate: number;
  tcsRate: number;
  pricesIncludeGst: boolean;
}

export interface CommissionBreakdown {
  taxableAmount: number;
  gstAmount: number;
  lineTotal: number;
  commissionAmount: number;
  tdsAmount: number;
  tcsAmount: number;
  sellerPayableAmount: number;
}

export function roundINR(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateGstBreakdown(params: {
  amountAfterDiscount: number;
  gstRate: number;
  pricesIncludeGst: boolean;
}) {
  const safeAmount = Math.max(0, params.amountAfterDiscount);
  const rate = Math.max(0, params.gstRate);

  if (params.pricesIncludeGst) {
    const taxableAmount = roundINR(safeAmount / (1 + rate / 100));
    const gstAmount = roundINR(safeAmount - taxableAmount);
    return {
      taxableAmount,
      gstAmount,
      lineTotal: roundINR(safeAmount),
    };
  }

  const taxableAmount = roundINR(safeAmount);
  const gstAmount = roundINR(taxableAmount * (rate / 100));
  return {
    taxableAmount,
    gstAmount,
    lineTotal: roundINR(taxableAmount + gstAmount),
  };
}

export function calculateItemFinancials(
  input: CommissionInput,
  platformCouponShare = 0
): CommissionBreakdown {
  const totalDiscount = platformCouponShare + input.sellerCouponShare;
  const afterDiscount = Math.max(0, input.lineSubtotal - totalDiscount);

  const gst = calculateGstBreakdown({
    amountAfterDiscount: afterDiscount,
    gstRate: input.gstRate,
    pricesIncludeGst: input.pricesIncludeGst,
  });

  if (input.ownershipType === "ADMIN_OWNED") {
    return {
      ...gst,
      commissionAmount: 0,
      tdsAmount: 0,
      tcsAmount: 0,
      sellerPayableAmount: 0,
    };
  }

  const netSellerBase = Math.max(0, input.lineSubtotal - input.sellerCouponShare);
  const rule = input.rule ?? { commissionType: "percentage" as const, rate: 10 };
  const commissionAmount =
    rule.commissionType === "percentage"
      ? roundINR(netSellerBase * (rule.rate / 100))
      : roundINR(rule.rate * input.quantity);

  const tdsAmount = roundINR(gst.taxableAmount * (input.tdsRate / 100));
  const tcsAmount = roundINR(gst.taxableAmount * (input.tcsRate / 100));
  const sellerPayableAmount = roundINR(
    Math.max(0, netSellerBase - commissionAmount - tdsAmount - tcsAmount)
  );

  return {
    ...gst,
    commissionAmount,
    tdsAmount,
    tcsAmount,
    sellerPayableAmount,
  };
}

export interface CouponCandidate {
  discount_type: "percentage" | "fixed" | "free_shipping";
  discount_value: number;
  max_discount_amount: number | null;
  min_order_amount: number;
  scope: "all" | "category" | "seller";
  category_id: string | null;
  seller_id: string | null;
  cost_bearer: "platform" | "seller" | "split_50_50";
}

export function computeCouponDiscount(
  coupon: CouponCandidate,
  items: Array<{
    lineSubtotal: number;
    categoryId: string;
    sellerId: string | null;
    ownershipType: "ADMIN_OWNED" | "SELLER_OWNED";
  }>
): {
  eligible: boolean;
  reason?: string;
  discountAmount: number;
  freeShipping: boolean;
} {
  const orderSubtotal = roundINR(
    items.reduce((sum, item) => sum + item.lineSubtotal, 0)
  );

  if (orderSubtotal < coupon.min_order_amount) {
    return {
      eligible: false,
      reason: `Minimum order value of ₹${coupon.min_order_amount} required.`,
      discountAmount: 0,
      freeShipping: false,
    };
  }

  const eligibleSubtotal = roundINR(
    items
      .filter((item) => {
        if (coupon.scope === "all") return true;
        if (coupon.scope === "category") return item.categoryId === coupon.category_id;
        if (coupon.scope === "seller") return item.sellerId === coupon.seller_id;
        return false;
      })
      .reduce((sum, item) => sum + item.lineSubtotal, 0)
  );

  if (eligibleSubtotal <= 0) {
    return {
      eligible: false,
      reason: "No items in your bag qualify for this coupon.",
      discountAmount: 0,
      freeShipping: false,
    };
  }

  if (coupon.discount_type === "free_shipping") {
    return {
      eligible: true,
      discountAmount: 0,
      freeShipping: true,
    };
  }

  let discount =
    coupon.discount_type === "percentage"
      ? roundINR(eligibleSubtotal * (coupon.discount_value / 100))
      : roundINR(Math.min(eligibleSubtotal, coupon.discount_value));

  if (
    coupon.discount_type === "percentage" &&
    coupon.max_discount_amount !== null &&
    discount > coupon.max_discount_amount
  ) {
    discount = roundINR(coupon.max_discount_amount);
  }

  return {
    eligible: true,
    discountAmount: discount,
    freeShipping: false,
  };
}
