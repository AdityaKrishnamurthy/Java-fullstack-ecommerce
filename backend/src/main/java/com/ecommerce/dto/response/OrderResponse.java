package com.ecommerce.dto.response;

import com.ecommerce.model.Order;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderResponse {
    private String id;
    private String orderNumber;
    private String userId;
    private String userName;
    private String userEmail;
    private String orderStatus; // Alias for status
    private List<OrderItemDto> items;
    private ShippingAddressDto shippingAddress;
    private BigDecimal subtotal;
    private BigDecimal shippingCost;
    private BigDecimal tax;
    private BigDecimal totalAmount;
    private String status;
    private String paymentStatus;
    private String paymentMethod;
    private String clientRequestId;
    private String trackingNumber;
    private String notes;
    private LocalDateTime createdAt;
    private LocalDateTime shippedAt;
    private LocalDateTime deliveredAt;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class OrderItemDto {
        private String productId;
        private String productName;
        private String productImage;
        private BigDecimal price;
        private int quantity;
        private BigDecimal subtotal;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ShippingAddressDto {
        private String fullName;
        private String phone;
        private String street;
        private String city;
        private String state;
        private String zipCode;
        private String country;
    }

    public static OrderResponse fromOrder(Order order) {
        List<Order.OrderItem> orderItems = order.getItems() == null
                ? Collections.emptyList()
                : order.getItems();

        List<OrderItemDto> itemDtos = orderItems.stream()
                .map(item -> OrderItemDto.builder()
                        .productId(item.getProductId())
                        .productName(item.getProductName())
                        .productImage(item.getProductImage())
                        .price(item.getPrice())
                        .quantity(item.getQuantity())
                        .subtotal(item.getSubtotal())
                        .build())
                .collect(Collectors.toList());

        ShippingAddressDto addressDto = null;
        if (order.getShippingAddress() != null) {
            addressDto = ShippingAddressDto.builder()
                    .fullName(order.getShippingAddress().getFullName())
                    .phone(order.getShippingAddress().getPhone())
                    .street(order.getShippingAddress().getStreet())
                    .city(order.getShippingAddress().getCity())
                    .state(order.getShippingAddress().getState())
                    .zipCode(order.getShippingAddress().getZipCode())
                    .country(order.getShippingAddress().getCountry())
                    .build();
        }

        String status = order.getStatus() == null ? Order.OrderStatus.PENDING.name() : order.getStatus().name();
        String paymentStatus = order.getPaymentStatus() == null
                ? Order.PaymentStatus.PENDING.name()
                : order.getPaymentStatus().name();
        String orderNumber = order.getOrderNumber();
        if (orderNumber == null && order.getId() != null) {
            orderNumber = order.getId().substring(0, Math.min(8, order.getId().length())).toUpperCase();
        }

        return OrderResponse.builder()
                .id(order.getId())
                .orderNumber(orderNumber)
                .userId(order.getUserId())
                .userName(order.getUserName())
                .userEmail(order.getUserEmail())
                .orderStatus(status)
                .items(itemDtos)
                .shippingAddress(addressDto)
                .subtotal(order.getSubtotal())
                .shippingCost(order.getShippingCost())
                .tax(order.getTax())
                .totalAmount(order.getTotalAmount())
                .status(status)
                .paymentStatus(paymentStatus)
                .paymentMethod(order.getPaymentMethod())
                .clientRequestId(order.getClientRequestId())
                .trackingNumber(order.getTrackingNumber())
                .notes(order.getNotes())
                .createdAt(order.getCreatedAt())
                .shippedAt(order.getShippedAt())
                .deliveredAt(order.getDeliveredAt())
                .build();
    }
}
