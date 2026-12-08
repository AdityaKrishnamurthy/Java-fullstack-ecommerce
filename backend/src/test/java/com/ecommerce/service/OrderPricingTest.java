package com.ecommerce.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class OrderPricingTest {

    @Test
    void appliesShippingBelowFreeThreshold() {
        OrderPricing.Totals totals = OrderPricing.calculate(new BigDecimal("480"));

        assertThat(totals.subtotal()).isEqualByComparingTo("480.00");
        assertThat(totals.shippingCost()).isEqualByComparingTo("50.00");
        assertThat(totals.tax()).isEqualByComparingTo("86.40");
        assertThat(totals.total()).isEqualByComparingTo("616.40");
    }

    @Test
    void shippingIsFreeAtAndAboveThreshold() {
        OrderPricing.Totals atThreshold = OrderPricing.calculate(new BigDecimal("500"));
        assertThat(atThreshold.shippingCost()).isEqualByComparingTo("0.00");

        OrderPricing.Totals aboveThreshold = OrderPricing.calculate(new BigDecimal("2400"));
        assertThat(aboveThreshold.shippingCost()).isEqualByComparingTo("0.00");
        assertThat(aboveThreshold.tax()).isEqualByComparingTo("432.00");
        assertThat(aboveThreshold.total()).isEqualByComparingTo("2832.00");
    }

    @Test
    void roundsTaxAndTotalsToTwoDecimals() {
        OrderPricing.Totals totals = OrderPricing.calculate(new BigDecimal("333.33"));

        assertThat(totals.tax()).isEqualByComparingTo("60.00");
        assertThat(totals.total()).isEqualByComparingTo("443.33");
    }

    @Test
    void effectivePriceUsesSalePriceOnlyWhenLower() {
        assertThat(OrderPricing.effectivePrice(new BigDecimal("1000"), new BigDecimal("850")))
                .isEqualByComparingTo("850.00");
        assertThat(OrderPricing.effectivePrice(new BigDecimal("1000"), new BigDecimal("1000")))
                .isEqualByComparingTo("1000.00");
        assertThat(OrderPricing.effectivePrice(new BigDecimal("1000"), null))
                .isEqualByComparingTo("1000.00");
        assertThat(OrderPricing.effectivePrice(new BigDecimal("1000"), BigDecimal.ZERO))
                .isEqualByComparingTo("1000.00");
    }

    @Test
    void lineTotalMultipliesUnitPrice() {
        assertThat(OrderPricing.lineTotal(new BigDecimal("1200.00"), 3))
                .isEqualByComparingTo("3600.00");
    }
}
