package com.ecommerce;

import com.ecommerce.model.Product;
import com.ecommerce.model.User;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end order flow tests against a real MongoDB instance.
 *
 * The connection string is taken from the TEST_MONGODB_URI environment variable
 * (or the test.mongodb.uri system property), falling back to the local
 * mongodb://localhost:27017/stillroom_test database. The test drops data in
 * that database between tests, so never point it at a database you care about.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrderFlowIntegrationTest {

    private static final String DEFAULT_TEST_MONGODB_URI = "mongodb://localhost:27017/stillroom_test";

    @DynamicPropertySource
    static void mongoProperties(DynamicPropertyRegistry registry) {
        String uri = System.getProperty("test.mongodb.uri");
        if (uri == null || uri.isBlank()) {
            uri = System.getenv("TEST_MONGODB_URI");
        }
        if (uri == null || uri.isBlank()) {
            uri = DEFAULT_TEST_MONGODB_URI;
        }
        String resolved = uri;
        registry.add("spring.data.mongodb.uri", () -> resolved);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private MongoTemplate mongoTemplate;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @BeforeEach
    void cleanDatabase() {
        for (String name : mongoTemplate.getCollectionNames()) {
            if (!name.startsWith("system.")) {
                mongoTemplate.remove(new Query(), name);
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /* Order pricing, live product data and stock                          */
    /* ------------------------------------------------------------------ */

    @Test
    void orderUsesLivePriceBeforeChargeAndChargesStockOnce() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Lighting");
        String productId = createProduct(admin, categoryId, "Cove Table Lamp", "1000.00", null, 5);

        String user = registerUser("asha@example.test");
        addToCart(user, productId, 2);

        // Price changes after the item was added to the cart.
        updateProduct(admin, productId, Map.of("price", new BigDecimal("1200.00")));

        MvcResult cartResult = mockMvc.perform(get("/api/cart").header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn();
        JsonNode cart = json(cartResult).path("data");
        assertThat(cart.path("items").get(0).path("price").decimalValue()).isEqualByComparingTo("1200.00");
        assertThat(cart.path("totalPrice").decimalValue()).isEqualByComparingTo("2400.00");
        assertThat(cart.path("taxEstimate").decimalValue()).isEqualByComparingTo("432.00");
        assertThat(cart.path("totalEstimate").decimalValue()).isEqualByComparingTo("2832.00");

        MvcResult orderResult = placeOrder(user, "checkout-live-price");
        assertThat(orderResult.getResponse().getStatus()).isEqualTo(200);
        JsonNode order = json(orderResult).path("data");
        assertThat(order.path("status").asText()).isEqualTo("PENDING");
        assertThat(order.path("paymentStatus").asText()).isEqualTo("PENDING");
        assertThat(order.path("paymentMethod").asText()).isEqualTo("COD");
        assertThat(order.path("subtotal").decimalValue()).isEqualByComparingTo("2400.00");
        assertThat(order.path("shippingCost").decimalValue()).isEqualByComparingTo("0.00");
        assertThat(order.path("tax").decimalValue()).isEqualByComparingTo("432.00");
        assertThat(order.path("totalAmount").decimalValue()).isEqualByComparingTo("2832.00");
        assertThat(order.path("items").get(0).path("price").decimalValue()).isEqualByComparingTo("1200.00");
        assertThat(order.path("items").get(0).path("quantity").asInt()).isEqualTo(2);
        assertThat(order.path("items").get(0).path("subtotal").decimalValue()).isEqualByComparingTo("2400.00");

        assertThat(stockOf(productId)).isEqualTo(3);

        JsonNode emptiedCart = json(mockMvc.perform(get("/api/cart").header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn()).path("data");
        assertThat(emptiedCart.path("items")).isEmpty();
        assertThat(emptiedCart.path("totalItems").asInt()).isZero();

        // Below the free-shipping threshold the flat shipping fee applies.
        String mugId = createProduct(admin, categoryId, "Ridge Stoneware Mug", "480.00", null, 10);
        addToCart(user, mugId, 1);
        MvcResult mugOrderResult = placeOrder(user, "checkout-shipping");
        assertThat(mugOrderResult.getResponse().getStatus()).isEqualTo(200);
        JsonNode mugOrder = json(mugOrderResult).path("data");
        assertThat(mugOrder.path("subtotal").decimalValue()).isEqualByComparingTo("480.00");
        assertThat(mugOrder.path("shippingCost").decimalValue()).isEqualByComparingTo("50.00");
        assertThat(mugOrder.path("tax").decimalValue()).isEqualByComparingTo("86.40");
        assertThat(mugOrder.path("totalAmount").decimalValue()).isEqualByComparingTo("616.40");
        assertThat(stockOf(mugId)).isEqualTo(9);
    }

    @Test
    void duplicateSubmissionReturnsOriginalOrderAndConcurrentRetryChargesOnce() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Desk");
        String productId = createProduct(admin, categoryId, "Walnut Desk Tray", "2000.00", null, 10);
        String user = registerUser("neel@example.test");

        addToCart(user, productId, 2);
        MvcResult first = placeOrder(user, "dup-checkout-1");
        MvcResult retry = placeOrder(user, "dup-checkout-1");
        assertThat(first.getResponse().getStatus()).isEqualTo(200);
        assertThat(retry.getResponse().getStatus()).isEqualTo(200);
        String firstId = json(first).path("data").path("id").asText();
        assertThat(json(retry).path("data").path("id").asText()).isEqualTo(firstId);
        assertThat(stockOf(productId)).isEqualTo(8);
        assertThat(userOrderCount(user)).isEqualTo(1);

        // Orders without an idempotency key must not collide with each other.
        addToCart(user, productId, 1);
        assertThat(placeOrder(user, null).getResponse().getStatus()).isEqualTo(200);
        addToCart(user, productId, 1);
        assertThat(placeOrder(user, null).getResponse().getStatus()).isEqualTo(200);
        assertThat(stockOf(productId)).isEqualTo(6);
        assertThat(userOrderCount(user)).isEqualTo(3);

        // Two concurrent submissions of the same checkout attempt.
        addToCart(user, productId, 2);
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch ready = new CountDownLatch(2);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<MvcResult>> futures = new ArrayList<>();
        try {
            for (int i = 0; i < 2; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    start.await(5, TimeUnit.SECONDS);
                    return placeOrder(user, "concurrent-checkout");
                }));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            List<String> ids = new ArrayList<>();
            for (Future<MvcResult> future : futures) {
                MvcResult result = future.get(20, TimeUnit.SECONDS);
                assertThat(result.getResponse().getStatus()).isEqualTo(200);
                ids.add(json(result).path("data").path("id").asText());
            }
            assertThat(ids.get(0)).isEqualTo(ids.get(1));
        } finally {
            executor.shutdownNow();
        }
        assertThat(stockOf(productId)).isEqualTo(4);
        assertThat(userOrderCount(user)).isEqualTo(4);
    }

    @Test
    void outOfStockOrRemovedItemBlocksOrderWithoutPartialInventoryChanges() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Ceramics");
        String productA = createProduct(admin, categoryId, "Dune Carafe", "1000.00", null, 5);
        String productB = createProduct(admin, categoryId, "Rim Planter", "500.00", null, 2);
        String user = registerUser("mira@example.test");

        addToCart(user, productA, 2);
        addToCart(user, productB, 2);

        // Stock for the second product drops below what is in the cart.
        updateProduct(admin, productB, Map.of("stockQuantity", 1));

        MvcResult blocked = placeOrder(user, "blocked-stock");
        assertThat(blocked.getResponse().getStatus()).isEqualTo(400);
        assertThat(json(blocked).path("message").asText()).contains("Rim Planter");
        assertThat(stockOf(productA)).isEqualTo(5);
        assertThat(stockOf(productB)).isEqualTo(1);
        assertThat(userOrderCount(user)).isZero();

        JsonNode cart = json(mockMvc.perform(get("/api/cart").header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn()).path("data");
        assertThat(cart.path("items")).hasSize(2);

        // Remove the unavailable line and the order succeeds, charging only product A.
        mockMvc.perform(delete("/api/cart/remove/{id}", productB).header("Authorization", bearer(user)))
                .andExpect(status().isOk());
        MvcResult ok = placeOrder(user, "after-removal");
        assertThat(ok.getResponse().getStatus()).isEqualTo(200);
        assertThat(stockOf(productA)).isEqualTo(3);
        assertThat(stockOf(productB)).isEqualTo(1);

        // A product removed from sale after being added to the bag blocks checkout.
        String productC = createProduct(admin, categoryId, "Smoke Tumbler", "600.00", null, 4);
        addToCart(user, productC, 1);
        mockMvc.perform(delete("/api/admin/products/{id}", productC).header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        MvcResult removed = placeOrder(user, "blocked-removed");
        assertThat(removed.getResponse().getStatus()).isEqualTo(400);
        assertThat(stockOf(productC)).isEqualTo(4);
        assertThat(userOrderCount(user)).isEqualTo(1);
    }

    @Test
    void cancellationRestoresStockExactlyOnceAndIsIrreversible() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Textiles");
        String productId = createProduct(admin, categoryId, "Washed Linen Throw", "1500.00", null, 6);
        String user = registerUser("tara@example.test");

        addToCart(user, productId, 2);
        MvcResult placed = placeOrder(user, "cancel-checkout");
        assertThat(placed.getResponse().getStatus()).isEqualTo(200);
        String orderId = json(placed).path("data").path("id").asText();
        assertThat(stockOf(productId)).isEqualTo(4);

        MvcResult cancelled = mockMvc.perform(post("/api/orders/{id}/cancel", orderId)
                        .header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(cancelled).path("data").path("status").asText()).isEqualTo("CANCELLED");
        assertThat(stockOf(productId)).isEqualTo(6);

        mockMvc.perform(post("/api/orders/{id}/cancel", orderId).header("Authorization", bearer(user)))
                .andExpect(status().isBadRequest());
        assertThat(stockOf(productId)).isEqualTo(6);

        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId)
                        .param("status", "CONFIRMED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());
        assertThat(stockOf(productId)).isEqualTo(6);
    }

    /* ------------------------------------------------------------------ */
    /* Ownership, permissions and admin transitions                        */
    /* ------------------------------------------------------------------ */

    @Test
    void ordersAreIsolatedPerUserAndAdminApisRejectNonAdmins() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Lighting");
        String productId = createProduct(admin, categoryId, "Nook Wall Sconce", "1200.00", null, 10);

        String owner = registerUser("owner@example.test");
        String other = registerUser("other@example.test");
        addToCart(owner, productId, 1);
        MvcResult placed = placeOrder(owner, "ownership-checkout");
        String orderId = json(placed).path("data").path("id").asText();

        mockMvc.perform(get("/api/orders/{id}", orderId).header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/orders/{id}/cancel", orderId).header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        MvcResult otherOrders = mockMvc.perform(get("/api/orders").header("Authorization", bearer(other)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(otherOrders).path("data").path("totalElements").asLong()).isZero();

        // Authenticated non-admin users cannot call admin endpoints directly.
        mockMvc.perform(get("/api/admin/dashboard/stats").header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/orders").header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/orders/{id}", orderId).header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "CONFIRMED")
                        .header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").header("Authorization", bearer(other)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/products").contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", bearer(other))
                        .content(objectMapper.writeValueAsString(productRequest(categoryId, "Fake", "10.00", null, 1))))
                .andExpect(status().isForbidden());

        // Anonymous requests are rejected with 401.
        mockMvc.perform(get("/api/orders")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/products")).andExpect(status().isUnauthorized());

        // Admin can read the order and search for it.
        MvcResult adminOrder = mockMvc.perform(get("/api/admin/orders/{id}", orderId)
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(adminOrder).path("data").path("id").asText()).isEqualTo(orderId);
        MvcResult search = mockMvc.perform(get("/api/admin/orders").param("q", "owner@example.test")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(search).path("data").path("totalElements").asLong()).isEqualTo(1);

        // Owner still sees the order and unchanged stock.
        mockMvc.perform(get("/api/orders/{id}", orderId).header("Authorization", bearer(owner)))
                .andExpect(status().isOk());
        assertThat(stockOf(productId)).isEqualTo(9);
    }

    @Test
    void adminStatusTransitionsPaymentStateAndProductArchiveHistory() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Desk");
        String productId = createProduct(admin, categoryId, "Field Notebook Set", "900.00", null, 5);
        String user = registerUser("dev@example.test");

        // Only the demo cash-on-delivery method is accepted.
        addToCart(user, productId, 1);
        Map<String, Object> cardRequest = orderRequest("bad-method", "CARD");
        mockMvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .header("Authorization", bearer(user))
                        .content(objectMapper.writeValueAsString(cardRequest)))
                .andExpect(status().isBadRequest());
        // A rejected checkout leaves the bag and inventory untouched.
        JsonNode cartAfterRejected = json(mockMvc.perform(get("/api/cart").header("Authorization", bearer(user)))
                .andExpect(status().isOk()).andReturn()).path("data");
        assertThat(cartAfterRejected.path("totalItems").asInt()).isEqualTo(1);
        assertThat(stockOf(productId)).isEqualTo(5);

        MvcResult placed = placeOrder(user, "status-checkout");
        assertThat(placed.getResponse().getStatus()).isEqualTo(200);
        String orderId = json(placed).path("data").path("id").asText();
        assertThat(stockOf(productId)).isEqualTo(4);

        // PENDING cannot jump straight to SHIPPED or DELIVERED.
        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "SHIPPED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "BOGUS")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "PROCESSING")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        // PROCESSING cannot skip to DELIVERED.
        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "DELIVERED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/admin/orders/{id}/tracking", orderId).param("trackingNumber", "TRK-123")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk());

        MvcResult shipped = mockMvc.perform(put("/api/admin/orders/{id}/status", orderId)
                        .param("status", "SHIPPED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(shipped).path("data").path("shippedAt").isNull()).isFalse();
        assertThat(json(shipped).path("data").path("paymentStatus").asText()).isEqualTo("PENDING");

        MvcResult delivered = mockMvc.perform(put("/api/admin/orders/{id}/status", orderId)
                        .param("status", "DELIVERED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(delivered).path("data").path("status").asText()).isEqualTo("DELIVERED");
        assertThat(json(delivered).path("data").path("paymentStatus").asText()).isEqualTo("COMPLETED");

        MvcResult refunded = mockMvc.perform(put("/api/admin/orders/{id}/status", orderId)
                        .param("status", "REFUNDED")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(refunded).path("data").path("status").asText()).isEqualTo("REFUNDED");
        assertThat(json(refunded).path("data").path("paymentStatus").asText()).isEqualTo("REFUNDED");

        mockMvc.perform(put("/api/admin/orders/{id}/status", orderId).param("status", "PROCESSING")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());

        // Dashboard revenue counts delivered (recognised) orders.
        MvcResult stats = mockMvc.perform(get("/api/admin/dashboard/stats").header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(stats).path("data").path("totalOrders").asLong()).isEqualTo(1);

        // Removing a product from sale keeps it out of the catalog but preserves order history.
        mockMvc.perform(delete("/api/admin/products/{id}", productId).header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/products/{id}", productId)).andExpect(status().isNotFound());
        MvcResult adminProduct = mockMvc.perform(get("/api/admin/products/{id}", productId)
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(adminProduct).path("data").path("active").asBoolean()).isFalse();
        assertThat(json(adminProduct).path("data").path("stockQuantity").asInt()).isEqualTo(4);

        MvcResult history = mockMvc.perform(get("/api/admin/orders/{id}", orderId)
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(history).path("data").path("items").get(0).path("productName").asText())
                .isEqualTo("Field Notebook Set");
        assertThat(json(history).path("data").path("items").get(0).path("productId").asText())
                .isEqualTo(productId);

        // Archived products remain visible to admins when filtering by status.
        MvcResult archived = mockMvc.perform(get("/api/admin/products").param("active", "false")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(archived).path("data").path("totalElements").asLong()).isEqualTo(1);
    }

    @Test
    void adminCategoryManagementRestrictsDeletionWhileProductsAreAssigned() throws Exception {
        String admin = createAdminToken();
        String categoryId = createCategory(admin, "Ceramics");
        String productId = createProduct(admin, categoryId, "Ridge Stoneware Mug", "480.00", null, 10);

        MvcResult categories = mockMvc.perform(get("/api/admin/categories").header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(categories).path("data")).hasSize(1);
        assertThat(json(categories).path("data").get(0).path("active").asBoolean()).isTrue();

        mockMvc.perform(delete("/api/admin/categories/{id}", categoryId).header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());

        // After the product is removed from sale the category still holds a product record,
        // so it cannot be archived until the product is reassigned or deleted from the catalog.
        mockMvc.perform(delete("/api/admin/products/{id}", productId).header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        mockMvc.perform(delete("/api/admin/categories/{id}", categoryId).header("Authorization", bearer(admin)))
                .andExpect(status().isBadRequest());

        // A new empty category can be archived.
        String emptyCategory = createCategory(admin, "Archive Me");
        mockMvc.perform(delete("/api/admin/categories/{id}", emptyCategory).header("Authorization", bearer(admin)))
                .andExpect(status().isOk());
        MvcResult allCategories = mockMvc.perform(get("/api/admin/categories").header("Authorization", bearer(admin)))
                .andExpect(status().isOk()).andReturn();
        assertThat(json(allCategories).path("data")).hasSize(2);
    }

    /* ------------------------------------------------------------------ */
    /* Helpers                                                             */
    /* ------------------------------------------------------------------ */

    private static String bearer(String token) {
        return "Bearer " + token;
    }

    private JsonNode json(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String createAdminToken() throws Exception {
        userRepository.save(User.builder()
                .firstName("Studio")
                .lastName("Admin")
                .email("admin@stillroom.test")
                .password(passwordEncoder.encode("AdminPass123!"))
                .roles(Set.of(User.Role.USER, User.Role.ADMIN))
                .active(true)
                .build());

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "admin@stillroom.test",
                                "password", "AdminPass123!"))))
                .andExpect(status().isOk()).andReturn();
        return json(result).path("data").path("token").asText();
    }

    private String registerUser(String email) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("firstName", "Test");
        body.put("lastName", "Customer");
        body.put("email", email);
        body.put("password", "Password123!");
        body.put("phone", "9876543210");
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk()).andReturn();
        return json(result).path("data").path("token").asText();
    }

    private String createCategory(String adminToken, String name) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name);
        body.put("description", name + " description");
        body.put("image", "/images/categories/test.svg");
        body.put("displayOrder", 1);
        body.put("active", true);
        MvcResult result = mockMvc.perform(post("/api/admin/categories")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk()).andReturn();
        return json(result).path("data").path("id").asText();
    }

    private Map<String, Object> productRequest(String categoryId, String name, String price, String salePrice, int stock) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", name);
        body.put("description", name + " description");
        body.put("brand", "Stillroom");
        body.put("price", new BigDecimal(price));
        body.put("discountPrice", salePrice == null ? null : new BigDecimal(salePrice));
        body.put("categoryId", categoryId);
        body.put("images", List.of("/images/products/test.svg"));
        body.put("stockQuantity", stock);
        body.put("active", true);
        body.put("featured", false);
        body.put("tags", List.of("test"));
        body.put("weight", "500 g");
        body.put("dimensions", "10 x 10 x 10 cm");
        body.put("color", "Forest");
        body.put("material", "Stoneware");
        body.put("warranty", "1-year limited warranty");
        return body;
    }

    private String createProduct(String adminToken, String categoryId, String name, String price, String salePrice, int stock)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/admin/products")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(productRequest(categoryId, name, price, salePrice, stock))))
                .andExpect(status().isOk()).andReturn();
        return json(result).path("data").path("id").asText();
    }

    @SuppressWarnings("unchecked")
    private void updateProduct(String adminToken, String productId, Map<String, Object> overrides) throws Exception {
        MvcResult current = mockMvc.perform(get("/api/admin/products/{id}", productId)
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk()).andReturn();
        JsonNode data = json(current).path("data");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("name", data.path("name").asText());
        body.put("description", data.path("description").asText());
        body.put("brand", data.path("brand").asText());
        body.put("price", data.path("price").decimalValue());
        body.put("discountPrice", data.path("discountPrice").isNull() ? null : data.path("discountPrice").decimalValue());
        body.put("categoryId", data.path("categoryId").asText());
        body.put("images", objectMapper.convertValue(data.path("images"), List.class));
        body.put("stockQuantity", data.path("stockQuantity").asInt());
        body.put("active", data.path("active").asBoolean());
        body.put("featured", data.path("featured").asBoolean());
        body.put("tags", objectMapper.convertValue(data.path("tags"), List.class));
        JsonNode specs = data.path("specs");
        if (!specs.isNull() && !specs.isMissingNode()) {
            body.put("weight", specs.path("weight").isNull() ? null : specs.path("weight").asText());
            body.put("dimensions", specs.path("dimensions").isNull() ? null : specs.path("dimensions").asText());
            body.put("color", specs.path("color").isNull() ? null : specs.path("color").asText());
            body.put("material", specs.path("material").isNull() ? null : specs.path("material").asText());
            body.put("warranty", specs.path("warranty").isNull() ? null : specs.path("warranty").asText());
        }
        body.putAll(overrides);

        mockMvc.perform(put("/api/admin/products/{id}", productId)
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());
    }

    private void addToCart(String userToken, String productId, int quantity) throws Exception {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("productId", productId);
        body.put("quantity", quantity);
        mockMvc.perform(post("/api/cart/add")
                        .header("Authorization", bearer(userToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(body)))
                .andExpect(status().isOk());
    }

    private Map<String, Object> orderRequest(String clientRequestId, String paymentMethod) {
        Map<String, Object> address = new LinkedHashMap<>();
        address.put("fullName", "Test Customer");
        address.put("phone", "9876543210");
        address.put("street", "12 Cedar Lane");
        address.put("city", "Bengaluru");
        address.put("state", "Karnataka");
        address.put("zipCode", "560001");
        address.put("country", "India");

        Map<String, Object> request = new LinkedHashMap<>();
        request.put("shippingAddress", address);
        request.put("paymentMethod", paymentMethod);
        request.put("notes", "Leave with the neighbour");
        if (clientRequestId != null) {
            request.put("clientRequestId", clientRequestId);
        }
        return request;
    }

    private MvcResult placeOrder(String userToken, String clientRequestId) throws Exception {
        return mockMvc.perform(post("/api/orders")
                        .header("Authorization", bearer(userToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(orderRequest(clientRequestId, "COD"))))
                .andReturn();
    }

    private int stockOf(String productId) {
        return productRepository.findById(productId).map(Product::getStockQuantity)
                .orElseThrow(() -> new AssertionError("Product " + productId + " not found"));
    }

    private long userOrderCount(String userToken) throws Exception {
        MvcResult result = mockMvc.perform(get("/api/orders").header("Authorization", bearer(userToken)))
                .andExpect(status().isOk()).andReturn();
        return json(result).path("data").path("totalElements").asLong();
    }
}
