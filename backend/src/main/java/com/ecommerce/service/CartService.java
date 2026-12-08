package com.ecommerce.service;

import com.ecommerce.dto.request.CartItemRequest;
import com.ecommerce.dto.response.CartResponse;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.model.Cart;
import com.ecommerce.model.Product;
import com.ecommerce.model.User;
import com.ecommerce.repository.CartRepository;
import com.ecommerce.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.Objects;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CartService {

    private final CartRepository cartRepository;
    private final ProductRepository productRepository;
    private final UserService userService;

    public CartResponse getCart() {
        User user = userService.getCurrentUser();
        Cart cart = getOrCreateCart(user.getId());
        if (reconcile(cart)) {
            cart = cartRepository.save(cart);
        }
        return toResponse(cart);
    }

    public CartResponse addToCart(CartItemRequest request) {
        User user = userService.getCurrentUser();
        Cart cart = getOrCreateCart(user.getId());

        if (request.getQuantity() < 1) {
            throw new BadRequestException("Quantity must be at least 1");
        }

        Product product = productRepository.findById(request.getProductId())
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", request.getProductId()));

        if (!product.isActive()) {
            throw new BadRequestException("This product is no longer available");
        }
        if (product.getStockQuantity() < request.getQuantity()) {
            throw new BadRequestException("Only " + Math.max(product.getStockQuantity(), 0) + " left in stock");
        }

        Optional<Cart.CartItem> existingItem = cart.getItems().stream()
                .filter(item -> item.getProductId().equals(request.getProductId()))
                .findFirst();

        int newQuantity = request.getQuantity();
        if (existingItem.isPresent()) {
            newQuantity += existingItem.get().getQuantity();
            if (product.getStockQuantity() < newQuantity) {
                throw new BadRequestException("Only " + product.getStockQuantity() + " left in stock");
            }
        }

        BigDecimal price = OrderPricing.effectivePrice(product);
        String productImage = firstImage(product);

        if (existingItem.isPresent()) {
            Cart.CartItem item = existingItem.get();
            item.setQuantity(newQuantity);
            applyProductSnapshot(item, product, price, productImage);
        } else {
            Cart.CartItem newItem = Cart.CartItem.builder()
                    .productId(product.getId())
                    .quantity(newQuantity)
                    .build();
            applyProductSnapshot(newItem, product, price, productImage);
            cart.getItems().add(newItem);
        }

        cart.recalculateTotals();
        cart = cartRepository.save(cart);
        return toResponse(cart);
    }

    public CartResponse updateCartItem(String productId, int quantity) {
        User user = userService.getCurrentUser();
        Cart cart = getOrCreateCart(user.getId());

        Cart.CartItem item = cart.getItems().stream()
                .filter(i -> i.getProductId().equals(productId))
                .findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Item not found in cart"));

        if (quantity <= 0) {
            cart.getItems().remove(item);
        } else {
            Product product = productRepository.findById(productId)
                    .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));
            if (!product.isActive()) {
                throw new BadRequestException("This product is no longer available");
            }
            if (product.getStockQuantity() < quantity) {
                throw new BadRequestException("Only " + Math.max(product.getStockQuantity(), 0) + " left in stock");
            }
            BigDecimal price = OrderPricing.effectivePrice(product);
            item.setQuantity(quantity);
            applyProductSnapshot(item, product, price, firstImage(product));
        }

        reconcile(cart);
        cart.recalculateTotals();
        cart = cartRepository.save(cart);
        return toResponse(cart);
    }

    public CartResponse removeFromCart(String productId) {
        User user = userService.getCurrentUser();
        Cart cart = getOrCreateCart(user.getId());
        cart.getItems().removeIf(item -> item.getProductId().equals(productId));
        reconcile(cart);
        cart.recalculateTotals();
        cart = cartRepository.save(cart);
        return toResponse(cart);
    }

    public void clearCart() {
        User user = userService.getCurrentUser();
        Cart cart = cartRepository.findByUserId(user.getId()).orElse(null);
        if (cart != null) {
            cart.getItems().clear();
            cart.recalculateTotals();
            cartRepository.save(cart);
        }
    }

    public Cart getCartEntity() {
        User user = userService.getCurrentUser();
        return cartRepository.findByUserId(user.getId())
                .orElseThrow(() -> new BadRequestException("Your bag is empty"));
    }

    private Cart getOrCreateCart(String userId) {
        return cartRepository.findByUserId(userId)
                .orElseGet(() -> {
                    Cart newCart = Cart.builder()
                            .userId(userId)
                            .items(new ArrayList<>())
                            .totalPrice(BigDecimal.ZERO)
                            .totalItems(0)
                            .build();
                    return cartRepository.save(newCart);
                });
    }

    /**
     * Refreshes every line from the product collection so the cart always shows
     * current names, images, prices and stock information. Removed products are
     * dropped; out-of-stock or archived lines stay visible with available=false.
     */
    private boolean reconcile(Cart cart) {
        boolean changed = false;
        Iterator<Cart.CartItem> iterator = cart.getItems().iterator();
        while (iterator.hasNext()) {
            Cart.CartItem item = iterator.next();
            Product product = item.getProductId() == null
                    ? null
                    : productRepository.findById(item.getProductId()).orElse(null);
            if (product == null) {
                iterator.remove();
                changed = true;
                continue;
            }

            BigDecimal unitPrice = OrderPricing.effectivePrice(product);
            String image = firstImage(product);
            int stock = Math.max(product.getStockQuantity(), 0);
            boolean available = product.isActive() && stock > 0;

            int quantity = Math.max(item.getQuantity(), 1);
            if (available && quantity > stock) {
                quantity = stock;
            }

            if (item.getQuantity() != quantity
                    || !Objects.equals(item.getPrice(), unitPrice)
                    || !Objects.equals(item.getProductName(), product.getName())
                    || !Objects.equals(item.getProductImage(), image)
                    || !Objects.equals(item.getStockQuantity(), stock)
                    || !Objects.equals(item.getAvailable(), available)) {
                changed = true;
            }

            item.setProductName(product.getName());
            item.setProductImage(image);
            item.setPrice(unitPrice);
            item.setQuantity(quantity);
            item.setSubtotal(OrderPricing.lineTotal(unitPrice, quantity));
            item.setStockQuantity(stock);
            item.setAvailable(available);
        }

        int oldTotalItems = cart.getTotalItems();
        BigDecimal oldTotalPrice = cart.getTotalPrice();
        cart.recalculateTotals();
        if (oldTotalItems != cart.getTotalItems() || !Objects.equals(oldTotalPrice, cart.getTotalPrice())) {
            changed = true;
        }
        return changed;
    }

    private void applyProductSnapshot(Cart.CartItem item, Product product, BigDecimal price, String image) {
        item.setProductName(product.getName());
        item.setProductImage(image);
        item.setPrice(price);
        item.setSubtotal(OrderPricing.lineTotal(price, item.getQuantity()));
        item.setStockQuantity(Math.max(product.getStockQuantity(), 0));
        item.setAvailable(product.isActive() && product.getStockQuantity() > 0);
    }

    private String firstImage(Product product) {
        return product.getImages() != null && !product.getImages().isEmpty() ? product.getImages().get(0) : null;
    }

    private CartResponse toResponse(Cart cart) {
        OrderPricing.Totals totals = OrderPricing.calculate(cart.getTotalPrice());
        return CartResponse.fromCart(cart, totals.shippingCost(), totals.tax(), totals.total());
    }
}
