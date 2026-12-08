package com.ecommerce.config;

import com.ecommerce.model.Category;
import com.ecommerce.model.Product;
import com.ecommerce.model.User;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Opt-in demo data and admin bootstrap.
 *
 * <ul>
 *   <li>The admin account is provisioned only when ADMIN_EMAIL and ADMIN_PASSWORD are set.
 *       An existing account is never modified.</li>
 *   <li>Catalog seed runs only when SEED_DEMO_DATA=true. It is idempotent: categories are
 *       matched by slug and products by name, existing records are left untouched.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements ApplicationRunner {

    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.seed.enabled:false}")
    private boolean seedEnabled;

    @Value("${app.admin.email:}")
    private String adminEmail;

    @Value("${app.admin.password:}")
    private String adminPassword;

    @Value("${app.admin.first-name:Studio}")
    private String adminFirstName;

    @Value("${app.admin.last-name:Admin}")
    private String adminLastName;

    @Override
    public void run(ApplicationArguments args) {
        bootstrapAdmin();
        if (seedEnabled) {
            seedCatalog();
        }
    }

    private void bootstrapAdmin() {
        if (!StringUtils.hasText(adminEmail) || !StringUtils.hasText(adminPassword)) {
            log.info("Admin bootstrap skipped (set ADMIN_EMAIL and ADMIN_PASSWORD to provision an administrator)");
            return;
        }
        String email = adminEmail.trim().toLowerCase();
        User existing = userRepository.findByEmail(email).orElse(null);
        if (existing != null) {
            if (existing.getRoles() != null && existing.getRoles().contains(User.Role.ADMIN)) {
                log.info("Admin account {} already exists; leaving it unchanged", email);
            } else {
                log.warn("Account {} already exists without ADMIN role; leaving it unchanged", email);
            }
            return;
        }
        if (adminPassword.length() < 8) {
            log.warn("ADMIN_PASSWORD is shorter than 8 characters; refusing to provision admin {}", email);
            return;
        }

        Set<User.Role> roles = new HashSet<>();
        roles.add(User.Role.USER);
        roles.add(User.Role.ADMIN);

        User admin = User.builder()
                .firstName(StringUtils.hasText(adminFirstName) ? adminFirstName.trim() : "Studio")
                .lastName(StringUtils.hasText(adminLastName) ? adminLastName.trim() : "Admin")
                .email(email)
                .password(passwordEncoder.encode(adminPassword))
                .roles(roles)
                .active(true)
                .build();
        userRepository.save(admin);
        log.info("Provisioned administrator account {}", email);
    }

    private void seedCatalog() {
        List<CategorySeed> categories = categorySeeds();
        List<String> created = new ArrayList<>();
        for (CategorySeed seed : categories) {
            if (categoryRepository.findBySlug(seed.slug()).isPresent()) {
                continue;
            }
            Category category = Category.builder()
                    .name(seed.name())
                    .slug(seed.slug())
                    .description(seed.description())
                    .image("/images/categories/" + seed.slug() + ".svg")
                    .displayOrder(seed.displayOrder())
                    .active(true)
                    .build();
            categoryRepository.save(category);
            created.add("category:" + seed.slug());
        }

        int productsCreated = 0;
        for (ProductSeed seed : productSeeds()) {
            if (productRepository.existsByNameIgnoreCase(seed.name())) {
                continue;
            }
            Category category = categoryRepository.findBySlug(seed.categorySlug()).orElse(null);
            if (category == null) {
                log.warn("Skipping product {} because category {} is missing", seed.name(), seed.categorySlug());
                continue;
            }
            BigDecimal price = seed.price().setScale(2, RoundingMode.HALF_UP);
            BigDecimal salePrice = seed.salePrice() == null ? null : seed.salePrice().setScale(2, RoundingMode.HALF_UP);
            int discountPercentage = 0;
            if (salePrice != null) {
                discountPercentage = price.subtract(salePrice)
                        .multiply(BigDecimal.valueOf(100))
                        .divide(price, 0, RoundingMode.HALF_UP)
                        .intValue();
            }

            Product product = Product.builder()
                    .name(seed.name())
                    .description(seed.description())
                    .brand(seed.brand())
                    .price(price)
                    .discountPrice(salePrice)
                    .discountPercentage(discountPercentage)
                    .categoryId(category.getId())
                    .categoryName(category.getName())
                    .images(List.of(seed.image()))
                    .stockQuantity(seed.stock())
                    .active(true)
                    .featured(seed.featured())
                    .tags(seed.tags())
                    .specs(seed.specs())
                    .build();
            productRepository.save(product);
            productsCreated++;
        }

        log.info("Catalog seed complete: {} new categories, {} new products (existing records untouched)",
                created.size(), productsCreated);
    }

    private record CategorySeed(String name, String slug, String description, int displayOrder) {
    }

    private record ProductSeed(
            String name,
            String categorySlug,
            String brand,
            BigDecimal price,
            BigDecimal salePrice,
            int stock,
            boolean featured,
            List<String> tags,
            String description,
            Product.ProductSpecs specs,
            String image
    ) {
    }

    private static Product.ProductSpecs specs(String material, String dimensions, String weight, String color, String warranty) {
        return Product.ProductSpecs.builder()
                .material(material)
                .dimensions(dimensions)
                .weight(weight)
                .color(color)
                .warranty(warranty)
                .build();
    }

    private List<CategorySeed> categorySeeds() {
        return List.of(
                new CategorySeed("Lighting", "lighting",
                        "Warm, low-glare lamps for slowing down at the end of the day.", 1),
                new CategorySeed("Ceramics", "ceramics",
                        "Hand-thrown stoneware and glass for the table and the windowsill.", 2),
                new CategorySeed("Desk", "desk",
                        "Quiet tools that make daily work feel considered.", 3),
                new CategorySeed("Textiles", "textiles",
                        "Washed linen and cotton woven for everyday comfort.", 4)
        );
    }

    private List<ProductSeed> productSeeds() {
        return List.of(
                new ProductSeed(
                        "Cove Table Lamp", "lighting", "Halo Works",
                        new BigDecimal("4850"), new BigDecimal("3880"), 14, true,
                        List.of("lamp", "lighting", "bedside"),
                        "A low, pool-of-light bedside lamp with an opal glass shade and a hand-finished steel base. The dimmer wheel sits under the stem, where your hand naturally finds it.",
                        specs("Powder-coated steel, opal glass", "Diameter 26 cm x height 42 cm", "1.8 kg",
                                "Forest green / warm ivory", "2-year limited warranty"),
                        "/images/products/cove-table-lamp.svg"),
                new ProductSeed(
                        "Nook Wall Sconce", "lighting", "Halo Works",
                        new BigDecimal("3200"), null, 3, false,
                        List.of("sconce", "lighting", "wall"),
                        "A compact wall light for hallways, headboards and reading corners. Brushed brass body with a frosted glass diffuser that turns light softly upwards and down.",
                        specs("Brushed brass, frosted glass", "Width 12 cm x height 28 cm x depth 16 cm", "0.9 kg",
                                "Aged brass", "2-year limited warranty"),
                        "/images/products/nook-wall-sconce.svg"),
                new ProductSeed(
                        "Halo Desk Light", "lighting", "Halo Works",
                        new BigDecimal("5600"), null, 9, true,
                        List.of("desk lamp", "lighting", "study"),
                        "A slim task light with an anodised arm and a warm, flicker-free LED panel. Tilts through 90 degrees and tucks flat when the desk is cleared for dinner.",
                        specs("Anodised aluminium, braided linen cord", "Width 18 cm x height 38 cm", "1.2 kg",
                                "Chalk white", "2-year limited warranty"),
                        "/images/products/halo-desk-light.svg"),
                new ProductSeed(
                        "Ridge Stoneware Mug", "ceramics", "Koda Studio",
                        new BigDecimal("480"), null, 60, false,
                        List.of("mug", "stoneware", "tableware"),
                        "Thrown in small batches with a tactile ridged wall and a speckled oat glaze. Holds 320 ml, keeps coffee warm and sits comfortably in both hands.",
                        specs("Speckled stoneware, food-safe glaze", "Diameter 8.5 cm x height 9.5 cm, 320 ml", "340 g",
                                "Oat / moss", "6-month glaze guarantee"),
                        "/images/products/ridge-stoneware-mug.svg"),
                new ProductSeed(
                        "Dune Carafe", "ceramics", "Koda Studio",
                        new BigDecimal("1950"), null, 18, true,
                        List.of("carafe", "glass", "tableware"),
                        "A hand-blown smoke glass carafe with a cork stopper that doubles as a tumbler rest. Generous enough for the dinner table, slim enough for the bedside.",
                        specs("Hand-blown glass, cork stopper", "Diameter 9 cm x height 24 cm, 1 L", "620 g",
                                "Smoke grey", "1-year limited warranty"),
                        "/images/products/dune-carafe.svg"),
                new ProductSeed(
                        "Rim Planter", "ceramics", "Koda Studio",
                        new BigDecimal("1250"), new BigDecimal("1000"), 22, false,
                        List.of("planter", "ceramic", "plants"),
                        "An unglazed terracotta planter with a sealed glazed interior and a matching drip saucer. The clay breathes, so roots stay healthy between waterings.",
                        specs("Terracotta, unglazed exterior", "Diameter 16 cm x height 15 cm", "1.1 kg",
                                "Burnt clay", "1-year limited warranty"),
                        "/images/products/rim-planter.svg"),
                new ProductSeed(
                        "Walnut Desk Tray", "desk", "Grain & Brass",
                        new BigDecimal("2750"), null, 16, true,
                        List.of("desk", "organisation", "walnut", "tray"),
                        "A solid walnut catch-all for keys, pens and the small things that drift across a desk. Milled from a single board and finished with food-safe oil.",
                        specs("Solid walnut, natural oil finish", "Width 30 cm x depth 18 cm x height 2.5 cm", "720 g",
                                "Warm walnut", "2-year limited warranty"),
                        "/images/products/walnut-desk-tray.svg"),
                new ProductSeed(
                        "Linen Desk Mat", "desk", "Grain & Brass",
                        new BigDecimal("1480"), null, 25, false,
                        List.of("desk", "mat", "linen"),
                        "A soft landing for keyboard and notebook alike. Washed Belgian linen over a natural cork base keeps it flat and quiet on any surface.",
                        specs("Washed Belgian linen, cork backing", "Width 70 cm x depth 40 cm", "480 g",
                                "Moss / sand", "1-year limited warranty"),
                        "/images/products/linen-desk-mat.svg"),
                new ProductSeed(
                        "Field Notebook Set", "desk", "Grain & Brass",
                        new BigDecimal("890"), null, 40, false,
                        List.of("notebook", "stationery", "desk"),
                        "Three pocket notebooks for lists, sketches and the thoughts you do not want to lose. Recycled cotton paper that takes fountain ink without feathering.",
                        specs("Recycled cotton paper, linen cover", "A5, 3 notebooks x 64 pages", "390 g",
                                "Forest / kraft", "None"),
                        "/images/products/field-notebook-set.svg"),
                new ProductSeed(
                        "Washed Linen Throw", "textiles", "North Loom",
                        new BigDecimal("3650"), null, 12, true,
                        List.of("throw", "linen", "textiles", "bedroom"),
                        "Stonewashed European flax that arrives already soft and only gets better. Woven in an oat ground with a single forest stripe and finished with hand-knotted fringe.",
                        specs("100% European flax linen", "130 x 180 cm", "1.3 kg",
                                "Oat stripe", "2-year limited warranty"),
                        "/images/products/washed-linen-throw.svg"),
                new ProductSeed(
                        "Boucle Cushion Cover", "textiles", "North Loom",
                        new BigDecimal("1590"), null, 30, false,
                        List.of("cushion", "textiles", "living room"),
                        "A chalk-white cushion cover in nubby cotton boucle with a hidden zip. Layer it with linen on a sofa or reading chair. Insert not included.",
                        specs("Cotton boucle, hidden zip", "45 x 45 cm", "350 g",
                                "Chalk", "1-year limited warranty"),
                        "/images/products/boucle-cushion-cover.svg"),
                new ProductSeed(
                        "Cotton Table Runner", "textiles", "North Loom",
                        new BigDecimal("1150"), null, 20, false,
                        List.of("table runner", "linen", "tableware"),
                        "A handloom cotton runner with a woven forest stripe at each end. Long enough for a table of six and easy to wash after Sunday lunch.",
                        specs("Handloom cotton", "40 x 180 cm", "410 g",
                                "Ecru / forest stripe", "1-year limited warranty"),
                        "/images/products/cotton-table-runner.svg")
        );
    }
}
