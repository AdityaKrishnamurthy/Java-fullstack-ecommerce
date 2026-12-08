package com.ecommerce.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderRequest {
    @NotNull(message = "Shipping address is required")
    @Valid
    private ShippingAddressDto shippingAddress;

    @NotBlank(message = "Payment method is required")
    private String paymentMethod;

    @Size(max = 1000, message = "Notes must be at most 1000 characters")
    private String notes;

    /**
     * Client generated key used to make order submission idempotent. Retries of the
     * same checkout attempt send the same value and receive the original order.
     */
    @Size(max = 100, message = "Request id is too long")
    private String clientRequestId;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ShippingAddressDto {
        @NotBlank(message = "Full name is required")
        @Size(max = 120, message = "Full name is too long")
        private String fullName;

        @NotBlank(message = "Phone is required")
        @Size(max = 30, message = "Phone is too long")
        private String phone;

        @NotBlank(message = "Street is required")
        @Size(max = 250, message = "Street is too long")
        private String street;

        @NotBlank(message = "City is required")
        @Size(max = 120, message = "City is too long")
        private String city;

        @NotBlank(message = "State is required")
        @Size(max = 120, message = "State is too long")
        private String state;

        @NotBlank(message = "Zip code is required")
        @Size(max = 20, message = "Zip code is too long")
        private String zipCode;

        @NotBlank(message = "Country is required")
        @Size(max = 120, message = "Country is too long")
        private String country;
    }
}
