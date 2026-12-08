package com.ecommerce.service;

import com.ecommerce.dto.request.OrderRequest;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ForbiddenException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.model.Cart;
import com.ecommerce.model.Order;
import com.ecommerce.model.Product;
import com.ecommerce.model.User;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final CartService cartService;
    private final UserService userService;
    private final PaymentService paymentService;
    private final MongoTemplate mongoTemplate;

    private final ConcurrentHashMap<String, ReentrantLock> locks = new ConcurrentHashMap<>();

    private static final Set<Order.OrderStatus> CANCELABLE_STATUSES = EnumSet.of(
            Order.OrderStatus.PENDING,
            Order.OrderStatus.CONFIRMED,
            Order.OrderStatus.PROCESSING
    );

    private record Line(Product product, int quantity, BigDecimal unitPrice, BigDecimal lineSubtotal) {
    }

    public OrderResponse createOrder(OrderRequest request) {
        User user = userService.getCurrentUser();
        String paymentMethod = request.getPaymentMethod() == null
                ? ""
                : request.getPaymentMethod().trim().toUpperCase(Locale.ROOT);
        if (!"COD".equals(paymentMethod)) {
            throw new BadRequestException("This demo supports cash on delivery (simulated) only");
        }
        if (request.getShippingAddress() == null) {
            throw new BadRequestException("Shipping address is required");
        }

        String clientRequestId = normalizeRequestId(request.getClientRequestId());
        ReentrantLock lock = lockFor("cart:" + user.getId());
        lock.lock();
        try {
            if (clientRequestId != null) {
                Optional<Order> existing = orderRepository.findByUserIdAndClientRequestId(user.getId(), clientRequestId);
                if (existing.isPresent()) {
                    return OrderResponse.fromOrder(existing.get());
                }
            }

            Cart cart = cartService.getCartEntity();
            if (cart.getItems() == null || cart.getItems().isEmpty()) {
                throw new BadRequestException("Your bag is empty");
            }

            // Validate every line against the live product collection before touching inventory.
            List<Line> lines = new ArrayList<>();
            Set<String> seenProducts = new HashSet<>();
            for (Cart.CartItem cartItem : cart.getItems()) {
                if (cartItem.getQuantity() <= 0) {
                    throw new BadRequestException("Invalid quantity in your bag. Please review your bag.");
                }
                if (cartItem.getProductId() == null || !seenProducts.add(cartItem.getProductId())) {
                    throw new BadRequestException("Your bag contains duplicate items. Please refresh your bag.");
                }
                Product product = productRepository.findById(cartItem.getProductId())
                        .orElseThrow(() -> new BadRequestException(
                                "An item in your bag is no longer available. Please remove it to continue."));
                if (!product.isActive()) {
                    throw new BadRequestException(product.getName()
                            + " is no longer available. Please remove it from your bag.");
                }
                if (product.getStockQuantity() < cartItem.getQuantity()) {
                    throw new BadRequestException("Only " + Math.max(product.getStockQuantity(), 0)
                            + " of " + product.getName() + " left in stock. Please update your bag.");
                }
                BigDecimal unitPrice = OrderPricing.effectivePrice(product);
                BigDecimal lineSubtotal = OrderPricing.lineTotal(unitPrice, cartItem.getQuantity());
                lines.add(new Line(product, cartItem.getQuantity(), unitPrice, lineSubtotal));
            }

            BigDecimal subtotal = lines.stream()
                    .map(Line::lineSubtotal)
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            OrderPricing.Totals totals = OrderPricing.calculate(subtotal);

            List<Line> decremented = new ArrayList<>();
            Order savedOrder = null;
            try {
                for (Line line : lines) {
                    if (!tryDecrementStock(line.product().getId(), line.quantity())) {
                        throw new BadRequestException("Stock changed for " + line.product().getName()
                                + ". Please review your bag and try again.");
                    }
                    decremented.add(line);
                }

                List<Order.OrderItem> orderItems = lines.stream()
                        .map(line -> Order.OrderItem.builder()
                                .productId(line.product().getId())
                                .productName(line.product().getName())
                                .productImage(firstImage(line.product()))
                                .price(line.unitPrice())
                                .quantity(line.quantity())
                                .subtotal(line.lineSubtotal())
                                .build())
                        .toList();

                Order.ShippingAddress address = Order.ShippingAddress.builder()
                        .fullName(request.getShippingAddress().getFullName().trim())
                        .phone(request.getShippingAddress().getPhone().trim())
                        .street(request.getShippingAddress().getStreet().trim())
                        .city(request.getShippingAddress().getCity().trim())
                        .state(request.getShippingAddress().getState().trim())
                        .zipCode(request.getShippingAddress().getZipCode().trim())
                        .country(request.getShippingAddress().getCountry().trim())
                        .build();

                String userName = ((user.getFirstName() == null ? "" : user.getFirstName()) + " "
                        + (user.getLastName() == null ? "" : user.getLastName())).trim();

                Order order = Order.builder()
                        .orderNumber(generateOrderNumber())
                        .userId(user.getId())
                        .userName(userName.isEmpty() ? "Customer" : userName)
                        .userEmail(user.getEmail())
                        .items(orderItems)
                        .shippingAddress(address)
                        .subtotal(totals.subtotal())
                        .shippingCost(totals.shippingCost())
                        .tax(totals.tax())
                        .totalAmount(totals.total())
                        .status(Order.OrderStatus.PENDING)
                        .paymentStatus(Order.PaymentStatus.PENDING)
                        .paymentMethod("COD")
                        .clientRequestId(clientRequestId)
                        .notes(StringUtils.hasText(request.getNotes()) ? request.getNotes().trim() : null)
                        .build();

                savedOrder = orderRepository.save(order);
                paymentService.createCodPaymentIntent(savedOrder);

                // Cart is cleared only after inventory, order and payment records are all written.
                cartService.clearCart();
                return OrderResponse.fromOrder(savedOrder);
            } catch (DuplicateKeyException e) {
                restoreStock(decremented);
                cleanupFailedOrder(savedOrder);
                if (clientRequestId != null) {
                    Optional<Order> existing = orderRepository.findByUserIdAndClientRequestId(user.getId(), clientRequestId);
                    if (existing.isPresent()) {
                        return OrderResponse.fromOrder(existing.get());
                    }
                }
                throw new BadRequestException("This order has already been submitted");
            } catch (RuntimeException e) {
                restoreStock(decremented);
                cleanupFailedOrder(savedOrder);
                throw e;
            }
        } finally {
            lock.unlock();
        }
    }

    public Page<OrderResponse> getUserOrders(Pageable pageable) {
        User user = userService.getCurrentUser();
        return orderRepository.findByUserId(user.getId(), pageable)
                .map(OrderResponse::fromOrder);
    }

    public OrderResponse getOrderById(String orderId) {
        User user = userService.getCurrentUser();
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (!Objects.equals(order.getUserId(), user.getId()) && !isAdmin(user)) {
            throw new ForbiddenException("You do not have access to this order");
        }
        return OrderResponse.fromOrder(order);
    }

    public OrderResponse cancelOrder(String orderId) {
        User user = userService.getCurrentUser();
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (!Objects.equals(order.getUserId(), user.getId())) {
            throw new ForbiddenException("You do not have access to this order");
        }

        ReentrantLock lock = lockFor("order:" + orderId);
        lock.lock();
        try {
            return cancelOrderLocked(orderId);
        } finally {
            lock.unlock();
        }
    }

    private OrderResponse cancelOrderLocked(String orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (!CANCELABLE_STATUSES.contains(order.getStatus())) {
            throw new BadRequestException("This order can no longer be cancelled");
        }

        // Atomically claim the transition so two concurrent cancels cannot both restore stock.
        Query claim = Query.query(Criteria.where("_id").is(orderId).and("status").in(CANCELABLE_STATUSES));
        Update update = new Update()
                .set("status", Order.OrderStatus.CANCELLED)
                .set("updatedAt", LocalDateTime.now());
        Order updated = mongoTemplate.findAndModify(claim, update,
                FindAndModifyOptions.options().returnNew(true), Order.class);
        if (updated == null) {
            throw new BadRequestException("This order can no longer be cancelled");
        }

        try {
            restoreOrderStock(updated);
        } catch (RuntimeException e) {
            revertStatusAfterFailedRestore(updated, order.getStatus());
            throw e;
        }
        return OrderResponse.fromOrder(updated);
    }

    private void revertStatusAfterFailedRestore(Order order, Order.OrderStatus previousStatus) {
        try {
            mongoTemplate.updateFirst(
                    Query.query(Criteria.where("_id").is(order.getId())),
                    new Update()
                            .set("status", previousStatus)
                            .set("updatedAt", LocalDateTime.now()),
                    Order.class);
        } catch (RuntimeException e) {
            log.error("Could not revert order {} status after stock restore failure", order.getId(), e);
        }
    }

    // Admin methods
    public Page<OrderResponse> getAllOrders(Pageable pageable) {
        return orderRepository.findAll(pageable).map(OrderResponse::fromOrder);
    }

    public Page<OrderResponse> searchAdminOrders(String query, Order.OrderStatus status, Pageable pageable) {
        Query mongoQuery = new Query();
        List<Criteria> filters = new ArrayList<>();
        if (status != null) {
            filters.add(Criteria.where("status").is(status));
        }
        if (StringUtils.hasText(query)) {
            String regex = java.util.regex.Pattern.quote(query.trim());
            filters.add(new Criteria().orOperator(
                    Criteria.where("orderNumber").regex(regex, "i"),
                    Criteria.where("userEmail").regex(regex, "i"),
                    Criteria.where("userName").regex(regex, "i")
            ));
        }
        if (!filters.isEmpty()) {
            mongoQuery.addCriteria(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        }
        long total = mongoTemplate.count(mongoQuery, Order.class);
        List<Order> orders = mongoTemplate.find(mongoQuery.with(pageable), Order.class);
        List<OrderResponse> content = orders.stream().map(OrderResponse::fromOrder).toList();
        return new PageImpl<>(content, pageable, total);
    }

    public OrderResponse getOrderByIdAdmin(String orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        return OrderResponse.fromOrder(order);
    }

    public Page<OrderResponse> getOrdersByStatus(Order.OrderStatus status, Pageable pageable) {
        return orderRepository.findByStatus(status, pageable).map(OrderResponse::fromOrder);
    }

    public OrderResponse updateOrderStatus(String orderId, String status) {
        Order.OrderStatus newStatus = parseStatus(status);
        ReentrantLock lock = lockFor("order:" + orderId);
        lock.lock();
        try {
            Order order = orderRepository.findById(orderId)
                    .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));

            if (order.getStatus() == newStatus) {
                throw new BadRequestException("Order is already marked " + label(newStatus));
            }
            if (!allowedTransitions(order.getStatus()).contains(newStatus)) {
                throw new BadRequestException("An order marked " + label(order.getStatus())
                        + " cannot be moved to " + label(newStatus));
            }
            if (newStatus == Order.OrderStatus.CANCELLED) {
                return cancelOrderLocked(orderId);
            }

            LocalDateTime now = LocalDateTime.now();
            Order.OrderStatus previousStatus = order.getStatus();
            Order.PaymentStatus previousPaymentStatus = order.getPaymentStatus();

            Update update = new Update()
                    .set("status", newStatus)
                    .set("updatedAt", now);
            if (newStatus == Order.OrderStatus.SHIPPED) {
                update.set("shippedAt", now);
            }
            if (newStatus == Order.OrderStatus.DELIVERED) {
                update.set("deliveredAt", now);
                update.set("paymentStatus", Order.PaymentStatus.COMPLETED);
            }
            if (newStatus == Order.OrderStatus.REFUNDED) {
                update.set("paymentStatus", Order.PaymentStatus.REFUNDED);
            }

            Query claim = Query.query(Criteria.where("_id").is(orderId).and("status").is(previousStatus));
            Order updated = mongoTemplate.findAndModify(claim, update,
                    FindAndModifyOptions.options().returnNew(true), Order.class);
            if (updated == null) {
                throw new BadRequestException("The order changed while updating. Please refresh and try again.");
            }

            if (newStatus == Order.OrderStatus.DELIVERED) {
                try {
                    paymentService.markCodCollected(updated);
                } catch (RuntimeException e) {
                    Update revert = new Update()
                            .set("status", previousStatus)
                            .set("paymentStatus", previousPaymentStatus)
                            .set("deliveredAt", order.getDeliveredAt())
                            .set("updatedAt", LocalDateTime.now());
                    mongoTemplate.updateFirst(Query.query(Criteria.where("_id").is(orderId)), revert, Order.class);
                    throw e;
                }
            }
            if (newStatus == Order.OrderStatus.REFUNDED) {
                paymentService.markRefunded(updated);
            }
            return OrderResponse.fromOrder(updated);
        } finally {
            lock.unlock();
        }
    }

    public OrderResponse updateTrackingNumber(String orderId, String trackingNumber) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", "id", orderId));
        if (trackingNumber != null && trackingNumber.length() > 120) {
            throw new BadRequestException("Tracking number is too long");
        }
        order.setTrackingNumber(trackingNumber == null ? null : trackingNumber.trim());
        order = orderRepository.save(order);
        return OrderResponse.fromOrder(order);
    }

    private Order.OrderStatus parseStatus(String status) {
        if (!StringUtils.hasText(status)) {
            throw new BadRequestException("Order status is required");
        }
        try {
            return Order.OrderStatus.valueOf(status.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Unknown order status: " + status);
        }
    }

    private Set<Order.OrderStatus> allowedTransitions(Order.OrderStatus status) {
        return switch (status) {
            case PENDING -> EnumSet.of(Order.OrderStatus.CONFIRMED, Order.OrderStatus.PROCESSING, Order.OrderStatus.CANCELLED);
            case CONFIRMED -> EnumSet.of(Order.OrderStatus.PROCESSING, Order.OrderStatus.SHIPPED, Order.OrderStatus.CANCELLED);
            case PROCESSING -> EnumSet.of(Order.OrderStatus.SHIPPED, Order.OrderStatus.CANCELLED);
            case SHIPPED -> EnumSet.of(Order.OrderStatus.DELIVERED);
            case DELIVERED -> EnumSet.of(Order.OrderStatus.REFUNDED);
            case CANCELLED, REFUNDED -> EnumSet.noneOf(Order.OrderStatus.class);
        };
    }

    private String label(Order.OrderStatus status) {
        return status.name().charAt(0) + status.name().substring(1).toLowerCase(Locale.ROOT);
    }

    private boolean tryDecrementStock(String productId, int quantity) {
        Query query = Query.query(
                Criteria.where("_id").is(productId)
                        .and("active").is(true)
                        .and("stockQuantity").gte(quantity)
        );
        Update update = new Update().inc("stockQuantity", -quantity);
        Product updated = mongoTemplate.findAndModify(query, update,
                FindAndModifyOptions.options().returnNew(true), Product.class);
        return updated != null;
    }

    private void restoreStock(List<Line> lines) {
        for (Line line : lines) {
            try {
                mongoTemplate.updateFirst(
                        Query.query(Criteria.where("_id").is(line.product().getId())),
                        new Update().inc("stockQuantity", line.quantity()),
                        Product.class);
            } catch (RuntimeException e) {
                log.error("Could not restore stock for product {} while rolling back order",
                        line.product().getId(), e);
            }
        }
    }

    /**
     * Returns ordered items to inventory. If any increment fails, previously
     * restored increments are reversed so partial compensation is not left behind.
     */
    private void restoreOrderStock(Order order) {
        List<Order.OrderItem> restored = new ArrayList<>();
        try {
            for (Order.OrderItem item : order.getItems()) {
                var result = mongoTemplate.updateFirst(
                        Query.query(Criteria.where("_id").is(item.getProductId())),
                        new Update().inc("stockQuantity", item.getQuantity()),
                        Product.class);
                if (result.getMatchedCount() == 0) {
                    throw new IllegalStateException("Product " + item.getProductId() + " no longer exists");
                }
                restored.add(item);
            }
        } catch (RuntimeException e) {
            for (Order.OrderItem item : restored) {
                try {
                    mongoTemplate.updateFirst(
                            Query.query(Criteria.where("_id").is(item.getProductId())),
                            new Update().inc("stockQuantity", -item.getQuantity()),
                            Product.class);
                } catch (RuntimeException compensationError) {
                    log.error("Could not reverse stock restore for product {}", item.getProductId(), compensationError);
                }
            }
            throw new BadRequestException("Could not return items to inventory. Please try again.");
        }
    }

    private void cleanupFailedOrder(Order savedOrder) {
        if (savedOrder == null) {
            return;
        }
        try {
            if (savedOrder.getPaymentId() != null) {
                paymentService.deletePayment(savedOrder.getPaymentId());
            }
        } catch (RuntimeException e) {
            log.warn("Could not clean up payment for failed order {}", savedOrder.getId(), e);
        }
        try {
            if (savedOrder.getId() != null) {
                orderRepository.deleteById(savedOrder.getId());
            }
        } catch (RuntimeException e) {
            log.warn("Could not clean up failed order {}", savedOrder.getId(), e);
        }
    }

    private String generateOrderNumber() {
        String date = LocalDate.now().format(DateTimeFormatter.ofPattern("yyMMdd"));
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6).toUpperCase(Locale.ROOT);
        return "ORD-" + date + "-" + suffix;
    }

    private String normalizeRequestId(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }

    private String firstImage(Product product) {
        return product.getImages() != null && !product.getImages().isEmpty() ? product.getImages().get(0) : null;
    }

    private boolean isAdmin(User user) {
        return user.getRoles() != null && user.getRoles().contains(User.Role.ADMIN);
    }

    private ReentrantLock lockFor(String key) {
        return locks.computeIfAbsent(key, k -> new ReentrantLock());
    }
}
