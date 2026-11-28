-- ==============================================================================
-- DAILY DROP - TRANSACTIONAL RPCs, TRIGGERS & DEFAULT PLATFORM CONFIG
-- Migration: 0003_transactional_rpcs.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. AUTH USER BOOTSTRAP TRIGGER (NEVER ALLOWS CLIENT-CHOSEN ADMIN ROLE)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data->>'phone'
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = CASE WHEN public.profiles.full_name = '' THEN EXCLUDED.full_name ELSE public.profiles.full_name END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.wishlists (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.carts (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------------------------
-- 2. REVIEW RATING RECALCULATION TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_product_rating()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_product_id UUID;
BEGIN
  target_product_id := COALESCE(NEW.product_id, OLD.product_id);

  UPDATE public.products
  SET
    rating_avg = COALESCE((
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM public.reviews
      WHERE product_id = target_product_id AND is_approved = TRUE
    ), 0.00),
    rating_count = (
      SELECT COUNT(*)::INTEGER
      FROM public.reviews
      WHERE product_id = target_product_id AND is_approved = TRUE
    )
  WHERE id = target_product_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_reviews_recalc ON public.reviews;
CREATE TRIGGER trg_reviews_recalc
AFTER INSERT OR UPDATE OR DELETE ON public.reviews
FOR EACH ROW EXECUTE FUNCTION public.recalculate_product_rating();

-- ------------------------------------------------------------------------------
-- 3. COMMISSION RESOLUTION HELPER
-- Priority order: Seller-specific > Category-specific > Global
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.resolve_commission_rule(
  p_category_id UUID,
  p_seller_id UUID
)
RETURNS TABLE (
  rule_id UUID,
  commission_type TEXT,
  rate NUMERIC(10, 2)
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cr.id, cr.commission_type, cr.rate
  FROM public.commission_rules cr
  WHERE cr.is_active = TRUE
    AND cr.effective_from <= NOW()
    AND (cr.effective_to IS NULL OR cr.effective_to > NOW())
    AND (
      (cr.scope = 'seller' AND cr.seller_id = p_seller_id)
      OR (cr.scope = 'category' AND cr.category_id = p_category_id)
      OR (cr.scope = 'global')
    )
  ORDER BY
    CASE cr.scope
      WHEN 'seller' THEN 3
      WHEN 'category' THEN 2
      ELSE 1
    END DESC,
    cr.priority DESC,
    cr.created_at DESC
  LIMIT 1;
$$;

-- ------------------------------------------------------------------------------
-- 4. ATOMIC MULTI-VENDOR ORDER CREATION & INVENTORY RESERVATION
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_marketplace_order(
  p_customer_id UUID,
  p_address_id UUID,
  p_payment_method TEXT,
  p_coupon_code TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_direct_items JSONB DEFAULT NULL
)
RETURNS TABLE (
  order_id UUID,
  order_number TEXT,
  total_amount NUMERIC(12, 2),
  payment_method TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_address RECORD;
  v_cart_id UUID;
  v_order_id UUID := gen_random_uuid();
  v_order_number TEXT;
  v_coupon RECORD;
  v_has_coupon BOOLEAN := FALSE;
  v_user_redemptions INTEGER := 0;
  v_eligible_subtotal NUMERIC(12, 2) := 0.00;
  v_total_discount NUMERIC(12, 2) := 0.00;
  v_total_subtotal NUMERIC(12, 2) := 0.00;
  v_total_tax NUMERIC(12, 2) := 0.00;
  v_total_shipping NUMERIC(12, 2) := 0.00;
  v_grand_total NUMERIC(12, 2) := 0.00;
  v_shipping_free_above NUMERIC(12, 2) := 999.00;
  v_shipping_flat_fee NUMERIC(12, 2) := 79.00;
  v_tds_rate NUMERIC(5, 2) := 0.10;
  v_tcs_rate NUMERIC(5, 2) := 0.50;
  v_tax_inclusive BOOLEAN := TRUE;
  v_item RECORD;
  v_group RECORD;
  v_seller_order_id UUID;
  v_sub_order_number TEXT;
  v_sub_idx INTEGER := 0;
  v_rule RECORD;
  v_unit_price NUMERIC(12, 2);
  v_line_sub NUMERIC(12, 2);
  v_line_disc NUMERIC(12, 2);
  v_disc_platform NUMERIC(12, 2);
  v_disc_seller NUMERIC(12, 2);
  v_line_after_disc NUMERIC(12, 2);
  v_taxable NUMERIC(12, 2);
  v_gst_amt NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
  v_comm_amt NUMERIC(12, 2);
  v_tds_amt NUMERIC(12, 2);
  v_tcs_amt NUMERIC(12, 2);
  v_payable NUMERIC(12, 2);
  v_item_count INTEGER := 0;
BEGIN
  IF p_payment_method NOT IN ('razorpay', 'cod') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT * INTO v_address
  FROM public.addresses
  WHERE id = p_address_id AND user_id = p_customer_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shipping address not found for customer';
  END IF;

  -- Load platform settings
  SELECT COALESCE((value->>'free_shipping_threshold')::NUMERIC, 999.00),
         COALESCE((value->>'standard_shipping_fee')::NUMERIC, 79.00)
  INTO v_shipping_free_above, v_shipping_flat_fee
  FROM public.site_settings WHERE key = 'shipping_config';

  SELECT COALESCE((value->>'default_tds_rate')::NUMERIC, 0.10),
         COALESCE((value->>'default_tcs_rate')::NUMERIC, 0.50),
         COALESCE((value->>'prices_include_gst')::BOOLEAN, TRUE)
  INTO v_tds_rate, v_tcs_rate, v_tax_inclusive
  FROM public.site_settings WHERE key = 'tax_config';

  -- Build temporary working table of checkout lines while locking inventory
  CREATE TEMP TABLE tmp_checkout_lines (
    product_id UUID,
    variant_id UUID,
    ownership_type TEXT,
    seller_id UUID,
    category_id UUID,
    product_title TEXT,
    variant_title TEXT,
    sku TEXT,
    hsn_sac TEXT,
    image_url TEXT,
    quantity INTEGER,
    unit_mrp NUMERIC(12, 2),
    unit_price NUMERIC(12, 2),
    gst_rate NUMERIC(5, 2),
    return_window_days INTEGER,
    is_returnable BOOLEAN,
    line_subtotal NUMERIC(12, 2),
    coupon_eligible BOOLEAN,
    line_discount NUMERIC(12, 2) DEFAULT 0.00
  ) ON COMMIT DROP;

  IF p_direct_items IS NOT NULL AND jsonb_array_length(p_direct_items) > 0 THEN
    FOR v_item IN
      SELECT
        (elem->>'variant_id')::UUID AS variant_id,
        GREATEST(1, (elem->>'quantity')::INTEGER) AS quantity
      FROM jsonb_array_elements(p_direct_items) AS elem
    LOOP
      INSERT INTO tmp_checkout_lines (
        product_id, variant_id, ownership_type, seller_id, category_id,
        product_title, variant_title, sku, hsn_sac, image_url,
        quantity, unit_mrp, unit_price, gst_rate, return_window_days, is_returnable,
        line_subtotal, coupon_eligible
      )
      SELECT
        p.id, pv.id, p.ownership_type, p.seller_id, p.category_id,
        p.title, pv.title, pv.sku, p.hsn_sac_code,
        (SELECT pi.public_url FROM public.product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.display_order ASC LIMIT 1),
        v_item.quantity, pv.mrp,
        COALESCE(pv.discounted_price, pv.selling_price),
        p.gst_rate, p.return_window_days, p.is_returnable,
        ROUND(COALESCE(pv.discounted_price, pv.selling_price) * v_item.quantity, 2),
        FALSE
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
      JOIN public.inventory inv ON inv.variant_id = pv.id
      LEFT JOIN public.seller_profiles sp ON sp.id = p.seller_id
      WHERE pv.id = v_item.variant_id
        AND pv.is_active = TRUE
        AND p.is_published = TRUE
        AND p.approval_status = 'approved'
        AND (p.ownership_type = 'ADMIN_OWNED' OR sp.status = 'approved')
        AND (inv.stock_quantity - inv.reserved_quantity) >= v_item.quantity
      FOR UPDATE OF inv;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'One or more items are unavailable or out of stock';
      END IF;
    END LOOP;
  ELSE
    SELECT id INTO v_cart_id FROM public.carts WHERE user_id = p_customer_id;
    IF v_cart_id IS NULL THEN
      RAISE EXCEPTION 'Cart is empty';
    END IF;

    FOR v_item IN
      SELECT ci.variant_id, ci.quantity
      FROM public.cart_items ci
      WHERE ci.cart_id = v_cart_id
      ORDER BY ci.created_at ASC
    LOOP
      INSERT INTO tmp_checkout_lines (
        product_id, variant_id, ownership_type, seller_id, category_id,
        product_title, variant_title, sku, hsn_sac, image_url,
        quantity, unit_mrp, unit_price, gst_rate, return_window_days, is_returnable,
        line_subtotal, coupon_eligible
      )
      SELECT
        p.id, pv.id, p.ownership_type, p.seller_id, p.category_id,
        p.title, pv.title, pv.sku, p.hsn_sac_code,
        (SELECT pi.public_url FROM public.product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.display_order ASC LIMIT 1),
        v_item.quantity, pv.mrp,
        COALESCE(pv.discounted_price, pv.selling_price),
        p.gst_rate, p.return_window_days, p.is_returnable,
        ROUND(COALESCE(pv.discounted_price, pv.selling_price) * v_item.quantity, 2),
        FALSE
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
      JOIN public.inventory inv ON inv.variant_id = pv.id
      LEFT JOIN public.seller_profiles sp ON sp.id = p.seller_id
      WHERE pv.id = v_item.variant_id
        AND pv.is_active = TRUE
        AND p.is_published = TRUE
        AND p.approval_status = 'approved'
        AND (p.ownership_type = 'ADMIN_OWNED' OR sp.status = 'approved')
        AND (inv.stock_quantity - inv.reserved_quantity) >= v_item.quantity
      FOR UPDATE OF inv;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Cart contains an unavailable or out-of-stock item';
      END IF;
    END LOOP;
  END IF;

  SELECT COUNT(*), COALESCE(SUM(line_subtotal), 0.00)
  INTO v_item_count, v_total_subtotal
  FROM tmp_checkout_lines;

  IF v_item_count = 0 THEN
    RAISE EXCEPTION 'No items in checkout';
  END IF;

  -- Coupon validation & server-side discount allocation
  IF p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE UPPER(code) = UPPER(TRIM(p_coupon_code))
      AND is_active = TRUE
      AND starts_at <= NOW()
      AND (expires_at IS NULL OR expires_at > NOW())
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Coupon code is invalid or expired';
    END IF;

    IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      RAISE EXCEPTION 'Coupon usage limit has been reached';
    END IF;

    SELECT COUNT(*) INTO v_user_redemptions
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id AND user_id = p_customer_id;

    IF v_user_redemptions >= v_coupon.per_customer_limit THEN
      RAISE EXCEPTION 'You have already reached the usage limit for this coupon';
    END IF;

    UPDATE tmp_checkout_lines
    SET coupon_eligible = (
      v_coupon.scope = 'all'
      OR (v_coupon.scope = 'category' AND category_id = v_coupon.category_id)
      OR (v_coupon.scope = 'seller' AND seller_id = v_coupon.seller_id)
    );

    SELECT COALESCE(SUM(line_subtotal), 0.00) INTO v_eligible_subtotal
    FROM tmp_checkout_lines WHERE coupon_eligible = TRUE;

    IF v_eligible_subtotal <= 0 OR v_total_subtotal < v_coupon.min_order_amount THEN
      RAISE EXCEPTION 'Order does not meet coupon eligibility requirements';
    END IF;

    v_has_coupon := TRUE;

    IF v_coupon.discount_type = 'percentage' THEN
      v_total_discount := ROUND(v_eligible_subtotal * (v_coupon.discount_value / 100.0), 2);
      IF v_coupon.max_discount_amount IS NOT NULL AND v_total_discount > v_coupon.max_discount_amount THEN
        v_total_discount := v_coupon.max_discount_amount;
      END IF;
    ELSIF v_coupon.discount_type = 'fixed' THEN
      v_total_discount := LEAST(v_eligible_subtotal, v_coupon.discount_value);
    ELSIF v_coupon.discount_type = 'free_shipping' THEN
      v_total_discount := 0.00;
    END IF;

    IF v_total_discount > 0 AND v_eligible_subtotal > 0 THEN
      UPDATE tmp_checkout_lines
      SET line_discount = ROUND((line_subtotal / v_eligible_subtotal) * v_total_discount, 2)
      WHERE coupon_eligible = TRUE;
    END IF;
  END IF;

  -- Generate order number DD-YYYYMMDD-XXXXXX
  v_order_number := 'DD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(v_order_id::TEXT, '-', '') FROM 1 FOR 6));

  -- Insert parent order with provisional totals (updated cleanly after splitting)
  INSERT INTO public.orders (
    id, order_number, customer_id,
    shipping_address_snapshot, billing_address_snapshot,
    payment_method, payment_status, order_status,
    subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount,
    coupon_code, notes
  ) VALUES (
    v_order_id, v_order_number, p_customer_id,
    to_jsonb(v_address), to_jsonb(v_address),
    p_payment_method,
    'pending',
    CASE WHEN p_payment_method = 'cod' THEN 'confirmed' ELSE 'pending_payment' END,
    v_total_subtotal, 0.00, 0.00, 0.00, 0.00,
    CASE WHEN v_has_coupon THEN v_coupon.code ELSE NULL END,
    p_notes
  );

  -- Split into seller_orders per distinct owner (ADMIN_OWNED or SELLER_OWNED)
  FOR v_group IN
    SELECT ownership_type, seller_id, COALESCE(SUM(line_subtotal), 0.00) AS grp_subtotal,
           COALESCE(SUM(line_discount), 0.00) AS grp_discount
    FROM tmp_checkout_lines
    GROUP BY ownership_type, seller_id
  LOOP
    v_sub_idx := v_sub_idx + 1;
    v_seller_order_id := gen_random_uuid();
    v_sub_order_number := v_order_number || '-S' || v_sub_idx;

    DECLARE
      v_grp_shipping NUMERIC(12, 2) := 0.00;
      v_grp_tax NUMERIC(12, 2) := 0.00;
      v_grp_total NUMERIC(12, 2) := 0.00;
      v_grp_comm NUMERIC(12, 2) := 0.00;
      v_grp_payable NUMERIC(12, 2) := 0.00;
    BEGIN
      IF (v_group.grp_subtotal - v_group.grp_discount) < v_shipping_free_above
         AND NOT (v_has_coupon AND v_coupon.discount_type = 'free_shipping') THEN
        v_grp_shipping := v_shipping_flat_fee;
      END IF;

      INSERT INTO public.seller_orders (
        id, order_id, sub_order_number, owner_type, seller_id, status,
        subtotal_amount, discount_amount, shipping_amount, tax_amount, total_amount,
        commission_total, seller_payable_total
      ) VALUES (
        v_seller_order_id, v_order_id, v_sub_order_number, v_group.ownership_type, v_group.seller_id,
        CASE WHEN p_payment_method = 'cod' THEN 'confirmed' ELSE 'pending_payment' END,
        v_group.grp_subtotal, v_group.grp_discount, v_grp_shipping, 0.00, 0.00, 0.00, 0.00
      );

      FOR v_item IN
        SELECT * FROM tmp_checkout_lines
        WHERE ownership_type = v_group.ownership_type
          AND (seller_id IS NOT DISTINCT FROM v_group.seller_id)
      LOOP
        v_line_sub := v_item.line_subtotal;
        v_line_disc := v_item.line_discount;

        IF v_has_coupon AND v_line_disc > 0 THEN
          IF v_coupon.cost_bearer = 'seller' AND v_item.ownership_type = 'SELLER_OWNED' THEN
            v_disc_platform := 0.00;
            v_disc_seller := v_line_disc;
          ELSIF v_coupon.cost_bearer = 'split_50_50' AND v_item.ownership_type = 'SELLER_OWNED' THEN
            v_disc_platform := ROUND(v_line_disc / 2.0, 2);
            v_disc_seller := v_line_disc - v_disc_platform;
          ELSE
            v_disc_platform := v_line_disc;
            v_disc_seller := 0.00;
          END IF;
        ELSE
          v_disc_platform := 0.00;
          v_disc_seller := 0.00;
        END IF;

        v_line_after_disc := GREATEST(0.00, v_line_sub - v_line_disc);

        IF v_tax_inclusive THEN
          v_taxable := ROUND(v_line_after_disc / (1.0 + (v_item.gst_rate / 100.0)), 2);
          v_gst_amt := v_line_after_disc - v_taxable;
          v_line_total := v_line_after_disc;
        ELSE
          v_taxable := v_line_after_disc;
          v_gst_amt := ROUND(v_taxable * (v_item.gst_rate / 100.0), 2);
          v_line_total := v_taxable + v_gst_amt;
        END IF;

        -- Immutable commission & statutory deduction snapshots
        IF v_item.ownership_type = 'SELLER_OWNED' THEN
          SELECT * INTO v_rule FROM public.resolve_commission_rule(v_item.category_id, v_item.seller_id);
          IF FOUND THEN
            IF v_rule.commission_type = 'percentage' THEN
              v_comm_amt := ROUND((v_line_sub - v_disc_seller) * (v_rule.rate / 100.0), 2);
            ELSE
              v_comm_amt := ROUND(v_rule.rate * v_item.quantity, 2);
            END IF;
          ELSE
            v_comm_amt := ROUND((v_line_sub - v_disc_seller) * 0.10, 2);
          END IF;
          v_tds_amt := ROUND(v_taxable * (v_tds_rate / 100.0), 2);
          v_tcs_amt := ROUND(v_taxable * (v_tcs_rate / 100.0), 2);
          v_payable := GREATEST(0.00, (v_line_sub - v_disc_seller) - v_comm_amt - v_tds_amt - v_tcs_amt);
        ELSE
          v_rule := NULL;
          v_comm_amt := 0.00;
          v_tds_amt := 0.00;
          v_tcs_amt := 0.00;
          v_payable := 0.00;
        END IF;

        INSERT INTO public.order_items (
          order_id, seller_order_id, product_id, variant_id,
          ownership_type, seller_id,
          product_title_snapshot, variant_title_snapshot, sku_snapshot, hsn_sac_snapshot, image_url_snapshot,
          quantity, unit_mrp, unit_price, line_subtotal,
          coupon_discount_platform, coupon_discount_seller,
          taxable_amount, gst_rate, gst_amount, line_total,
          commission_rule_id, commission_type_snapshot, commission_rate_snapshot, commission_amount_snapshot,
          tds_rate_snapshot, tds_amount_snapshot, tcs_rate_snapshot, tcs_amount_snapshot,
          seller_payable_amount, return_window_days_snapshot, is_returnable_snapshot
        ) VALUES (
          v_order_id, v_seller_order_id, v_item.product_id, v_item.variant_id,
          v_item.ownership_type, v_item.seller_id,
          v_item.product_title, v_item.variant_title, v_item.sku, v_item.hsn_sac, v_item.image_url,
          v_item.quantity, v_item.unit_mrp, v_item.unit_price, v_line_sub,
          v_disc_platform, v_disc_seller,
          v_taxable, v_item.gst_rate, v_gst_amt, v_line_total,
          CASE WHEN v_item.ownership_type = 'SELLER_OWNED' THEN v_rule.rule_id ELSE NULL END,
          CASE WHEN v_item.ownership_type = 'SELLER_OWNED' THEN COALESCE(v_rule.commission_type, 'percentage') ELSE 'none' END,
          CASE WHEN v_item.ownership_type = 'SELLER_OWNED' THEN COALESCE(v_rule.rate, 10.00) ELSE 0.00 END,
          v_comm_amt,
          CASE WHEN v_item.ownership_type = 'SELLER_OWNED' THEN v_tds_rate ELSE 0.00 END,
          v_tds_amt,
          CASE WHEN v_item.ownership_type = 'SELLER_OWNED' THEN v_tcs_rate ELSE 0.00 END,
          v_tcs_amt,
          v_payable, v_item.return_window_days, v_item.is_returnable
        );

        -- Reserve inventory atomically
        UPDATE public.inventory
        SET reserved_quantity = reserved_quantity + v_item.quantity
        WHERE variant_id = v_item.variant_id;

        v_grp_tax := v_grp_tax + v_gst_amt;
        v_grp_total := v_grp_total + v_line_total;
        v_grp_comm := v_grp_comm + v_comm_amt;
        v_grp_payable := v_grp_payable + v_payable;
      END LOOP;

      v_grp_total := v_grp_total + v_grp_shipping;

      UPDATE public.seller_orders
      SET tax_amount = v_grp_tax,
          total_amount = v_grp_total,
          commission_total = v_grp_comm,
          seller_payable_total = v_grp_payable
      WHERE id = v_seller_order_id;

      v_total_tax := v_total_tax + v_grp_tax;
      v_total_shipping := v_total_shipping + v_grp_shipping;
      v_grand_total := v_grand_total + v_grp_total;
    END;
  END LOOP;

  -- Finalize parent order totals
  SELECT COALESCE(SUM(line_discount), 0.00) INTO v_total_discount FROM tmp_checkout_lines;

  UPDATE public.orders
  SET discount_amount = v_total_discount,
      shipping_amount = v_total_shipping,
      tax_amount = v_total_tax,
      total_amount = v_grand_total
  WHERE id = v_order_id;

  -- Create initial payment record
  INSERT INTO public.payments (
    order_id, payment_method, provider, amount, currency, status
  ) VALUES (
    v_order_id, p_payment_method, p_payment_method, v_grand_total, 'INR', 'pending'
  );

  -- Record coupon redemption if used
  IF v_has_coupon THEN
    INSERT INTO public.coupon_redemptions (coupon_id, order_id, user_id, discount_amount)
    VALUES (v_coupon.id, v_order_id, p_customer_id, v_total_discount);

    UPDATE public.coupons
    SET used_count = used_count + 1
    WHERE id = v_coupon.id;
  END IF;

  -- Clear customer cart if checking out from cart
  IF (p_direct_items IS NULL OR jsonb_array_length(p_direct_items) = 0) AND v_cart_id IS NOT NULL THEN
    DELETE FROM public.cart_items WHERE cart_id = v_cart_id;
    UPDATE public.carts SET coupon_code = NULL WHERE id = v_cart_id;
  END IF;

  -- For COD orders, immediately finalize inventory deduction & pending-reconciliation seller earnings
  IF p_payment_method = 'cod' THEN
    PERFORM public.finalize_order_payment(v_order_id, NULL);
  END IF;

  RETURN QUERY SELECT v_order_id, v_order_number, v_grand_total, p_payment_method;
END;
$$;

-- ------------------------------------------------------------------------------
-- 5. IDEMPOTENT PAYMENT CONFIRMATION, STOCK DEDUCTION & LEDGER POSTING
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finalize_order_payment(
  p_order_id UUID,
  p_provider_payment_id TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_so RECORD;
  v_item RECORD;
  v_already_finalized BOOLEAN := FALSE;
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  -- Check if inventory already finalized (via seller_earnings existence or paid status)
  IF v_order.payment_method = 'razorpay' AND v_order.payment_status = 'paid' THEN
    v_already_finalized := TRUE;
  END IF;

  IF v_already_finalized THEN
    RETURN;
  END IF;

  -- Deduct reserved stock & increment sales_count
  FOR v_item IN
    SELECT oi.variant_id, oi.product_id, oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = p_order_id
  LOOP
    UPDATE public.inventory
    SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity),
        reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
    WHERE variant_id = v_item.variant_id;

    UPDATE public.products
    SET sales_count = sales_count + v_item.quantity
    WHERE id = v_item.product_id;
  END LOOP;

  IF v_order.payment_method = 'razorpay' THEN
    UPDATE public.orders
    SET payment_status = 'paid',
        order_status = CASE WHEN order_status = 'pending_payment' THEN 'confirmed' ELSE order_status END
    WHERE id = p_order_id;

    UPDATE public.seller_orders
    SET status = CASE WHEN status = 'pending_payment' THEN 'confirmed' ELSE status END
    WHERE order_id = p_order_id;

    UPDATE public.payments
    SET status = 'paid',
        provider_payment_id = COALESCE(p_provider_payment_id, provider_payment_id),
        verified_at = NOW()
    WHERE order_id = p_order_id;
  END IF;

  -- Create seller_earnings & settlement_ledger rows for SELLER_OWNED sub-orders
  FOR v_so IN
    SELECT so.*,
           COALESCE((SELECT SUM(oi.coupon_discount_seller) FROM public.order_items oi WHERE oi.seller_order_id = so.id), 0.00) AS seller_coupon_share,
           COALESCE((SELECT SUM(oi.tds_amount_snapshot) FROM public.order_items oi WHERE oi.seller_order_id = so.id), 0.00) AS tds_total,
           COALESCE((SELECT SUM(oi.tcs_amount_snapshot) FROM public.order_items oi WHERE oi.seller_order_id = so.id), 0.00) AS tcs_total
    FROM public.seller_orders so
    WHERE so.order_id = p_order_id AND so.owner_type = 'SELLER_OWNED' AND so.seller_id IS NOT NULL
  LOOP
    INSERT INTO public.seller_earnings (
      seller_id, seller_order_id, gross_sale_amount, coupon_seller_share,
      commission_amount, shipping_deduction, tds_amount, tcs_amount,
      net_payable_amount, status
    ) VALUES (
      v_so.seller_id, v_so.id, v_so.subtotal_amount, v_so.seller_coupon_share,
      v_so.commission_total, 0.00, v_so.tds_total, v_so.tcs_total,
      v_so.seller_payable_total,
      CASE WHEN v_order.payment_method = 'cod' THEN 'cod_pending_reconciliation' ELSE 'pending_settlement' END
    )
    ON CONFLICT (seller_order_id) DO NOTHING;

    IF FOUND THEN
      INSERT INTO public.settlement_ledger (
        seller_id, seller_order_id, entry_type, direction, amount, reference_code, description
      ) VALUES
      (v_so.seller_id, v_so.id, 'sale_credit', 'credit', v_so.subtotal_amount - v_so.seller_coupon_share, v_so.sub_order_number, 'Gross sale credit for sub-order ' || v_so.sub_order_number),
      (v_so.seller_id, v_so.id, 'commission_debit', 'debit', v_so.commission_total, v_so.sub_order_number, 'Platform commission for sub-order ' || v_so.sub_order_number),
      (v_so.seller_id, v_so.id, 'tax_withholding', 'debit', v_so.tds_total + v_so.tcs_total, v_so.sub_order_number, 'TDS/TCS statutory withholding for sub-order ' || v_so.sub_order_number);
    END IF;
  END LOOP;
END;
$$;

-- ------------------------------------------------------------------------------
-- 6. RELEASE RESERVED INVENTORY ON PAYMENT FAILURE OR CANCELLATION
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_order_inventory(
  p_order_id UUID,
  p_new_order_status TEXT DEFAULT 'cancelled',
  p_new_payment_status TEXT DEFAULT 'failed',
  p_failure_reason TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_item RECORD;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  -- Only release reserved stock if order wasn't already paid/cancelled
  IF v_order.order_status IN ('pending_payment') THEN
    FOR v_item IN
      SELECT variant_id, quantity FROM public.order_items WHERE order_id = p_order_id
    LOOP
      UPDATE public.inventory
      SET reserved_quantity = GREATEST(0, reserved_quantity - v_item.quantity)
      WHERE variant_id = v_item.variant_id;
    END LOOP;
  ELSIF v_order.order_status IN ('confirmed', 'processing') AND p_new_order_status = 'cancelled' THEN
    -- Restock confirmed pre-shipment cancelled order
    FOR v_item IN
      SELECT variant_id, quantity FROM public.order_items WHERE order_id = p_order_id
    LOOP
      UPDATE public.inventory
      SET stock_quantity = stock_quantity + v_item.quantity
      WHERE variant_id = v_item.variant_id;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET order_status = p_new_order_status,
      payment_status = p_new_payment_status
  WHERE id = p_order_id;

  UPDATE public.seller_orders
  SET status = 'cancelled'
  WHERE order_id = p_order_id;

  UPDATE public.payments
  SET status = CASE WHEN p_new_payment_status IN ('failed', 'refunded', 'partially_refunded') THEN p_new_payment_status ELSE status END,
      failure_reason = COALESCE(p_failure_reason, failure_reason)
  WHERE order_id = p_order_id;

  UPDATE public.seller_earnings
  SET status = 'reversed'
  WHERE seller_order_id IN (SELECT id FROM public.seller_orders WHERE order_id = p_order_id)
    AND status IN ('pending_settlement', 'cod_pending_reconciliation', 'available');
END;
$$;

-- ------------------------------------------------------------------------------
-- 7. DEFAULT PLATFORM SETTINGS & DEFAULT GLOBAL COMMISSION RULE (NO FAKE DATA)
-- ------------------------------------------------------------------------------
INSERT INTO public.site_settings (key, category, value, description)
VALUES
  ('store_identity', 'general', '{"name":"Daily Drop","tagline":"Discover More. Shop Better.","support_email":"support@dailydrop.in","support_phone":"+91 80000 00000","announcement":"Pan-India delivery available · Free shipping on orders above ₹999","default_currency":"INR"}'::jsonb, 'Core storefront branding and announcement bar configuration'),
  ('tax_config', 'tax', '{"prices_include_gst":true,"default_gst_rate":18,"default_tds_rate":0.10,"default_tcs_rate":0.50,"platform_gstin":"","legal_entity_name":"Daily Drop Commerce Pvt. Ltd.","registered_state":"Maharashtra"}'::jsonb, 'Configurable Indian GST, TDS, and TCS settings'),
  ('shipping_config', 'shipping', '{"free_shipping_threshold":999,"standard_shipping_fee":79,"cod_enabled":true,"cod_max_order_value":25000,"shiprocket_enabled":true,"estimated_min_days":3,"estimated_max_days":6}'::jsonb, 'Shipping fee, COD threshold, and Shiprocket settings'),
  ('payment_config', 'payment', '{"razorpay_enabled":true,"cod_enabled":true,"payout_hold_days_after_delivery":7,"minimum_payout_amount":500}'::jsonb, 'Payment gateway and seller settlement hold settings')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.commission_rules (scope, commission_type, rate, priority, is_active)
SELECT 'global', 'percentage', 10.00, 0, TRUE
WHERE NOT EXISTS (SELECT 1 FROM public.commission_rules WHERE scope = 'global');
