package com.ecommerce.service;

import com.ecommerce.model.Product;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Single source of truth for order and cart money calculations.
 */
public final class OrderPricing {

    public static final BigDecimal TAX_RATE = new BigDecimal("0.18");
    public static final BigDecimal FREE_SHIPPING_THRESHOLD = new BigDecimal("500");
    public static final BigDecimal SHIPPING_COST = new BigDecimal("50");
    public static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);

    private OrderPricing() {
    }

    public record Totals(BigDecimal subtotal, BigDecimal shippingCost, BigDecimal tax, BigDecimal total) {
    }

    public static BigDecimal effectivePrice(Product product) {
        if (product == null) {
            return ZERO;
        }
        return effectivePrice(product.getPrice(), product.getDiscountPrice());
    }

    public static BigDecimal effectivePrice(BigDecimal price, BigDecimal discountPrice) {
        BigDecimal regular = price == null ? BigDecimal.ZERO : price;
        if (discountPrice != null
                && discountPrice.compareTo(BigDecimal.ZERO) > 0
                && discountPrice.compareTo(regular) < 0) {
            return discountPrice.setScale(2, RoundingMode.HALF_UP);
        }
        return regular.setScale(2, RoundingMode.HALF_UP);
    }

    public static BigDecimal lineTotal(BigDecimal unitPrice, int quantity) {
        return unitPrice.multiply(BigDecimal.valueOf(quantity)).setScale(2, RoundingMode.HALF_UP);
    }

    public static Totals calculate(BigDecimal subtotal) {
        BigDecimal safeSubtotal = (subtotal == null ? BigDecimal.ZERO : subtotal).setScale(2, RoundingMode.HALF_UP);
        BigDecimal shipping = safeSubtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0
                ? ZERO
                : SHIPPING_COST.setScale(2, RoundingMode.HALF_UP);
        BigDecimal tax = safeSubtotal.multiply(TAX_RATE).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = safeSubtotal.add(shipping).add(tax).setScale(2, RoundingMode.HALF_UP);
        return new Totals(safeSubtotal, shipping, tax, total);
    }
}
