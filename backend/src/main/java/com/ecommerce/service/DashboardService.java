package com.ecommerce.service;

import com.ecommerce.dto.response.DashboardStatsResponse;
import com.ecommerce.model.Order;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;

    public DashboardStatsResponse getDashboardStats() {
        // Revenue recognises orders that have moved past the initial pending state,
        // excluding cancelled and refunded orders.
        List<Order> revenueOrders = orderRepository.findByStatusIn(EnumSet.of(
                Order.OrderStatus.CONFIRMED,
                Order.OrderStatus.PROCESSING,
                Order.OrderStatus.SHIPPED,
                Order.OrderStatus.DELIVERED
        ));
        BigDecimal totalRevenue = revenueOrders.stream()
                .map(order -> order.getTotalAmount() == null ? BigDecimal.ZERO : order.getTotalAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long totalOrders = orderRepository.count();
        long totalProducts = productRepository.count();
        long totalUsers = userRepository.count();
        long pendingOrders = orderRepository.countByStatus(Order.OrderStatus.PENDING);
        long completedOrdersCount = orderRepository.countByStatus(Order.OrderStatus.DELIVERED);
        long activeProducts = productRepository.countByActiveTrue();
        long lowStockProducts = productRepository.countByActiveTrueAndStockQuantityLessThan(10);

        return DashboardStatsResponse.builder()
                .totalRevenue(totalRevenue)
                .totalOrders(totalOrders)
                .totalProducts(totalProducts)
                .totalUsers(totalUsers)
                .pendingOrders(pendingOrders)
                .completedOrders(completedOrdersCount)
                .activeProducts(activeProducts)
                .lowStockProducts(lowStockProducts)
                .build();
    }
}
