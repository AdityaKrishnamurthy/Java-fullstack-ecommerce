package com.ecommerce.service;

import com.ecommerce.dto.request.ProductRequest;
import com.ecommerce.dto.response.ProductResponse;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.model.Category;
import com.ecommerce.model.Product;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final MongoTemplate mongoTemplate;

    public Page<ProductResponse> getAllProducts(Pageable pageable) {
        return productRepository.findByActiveTrue(pageable)
                .map(ProductResponse::fromProduct);
    }

    /**
     * Catalog search with optional filters. Only active products are returned.
     */
    public Page<ProductResponse> searchCatalog(String queryText,
                                               String categoryId,
                                               BigDecimal minPrice,
                                               BigDecimal maxPrice,
                                               Double minRating,
                                               Boolean featured,
                                               Pageable pageable) {
        Query mongoQuery = new Query();
        List<Criteria> filters = new ArrayList<>();
        filters.add(Criteria.where("active").is(true));

        if (StringUtils.hasText(categoryId)) {
            filters.add(Criteria.where("categoryId").is(categoryId));
        }
        if (minPrice != null || maxPrice != null) {
            Criteria price = Criteria.where("price");
            if (minPrice != null) {
                price = price.gte(minPrice);
            }
            if (maxPrice != null) {
                price = price.lte(maxPrice);
            }
            filters.add(price);
        }
        if (minRating != null) {
            filters.add(Criteria.where("averageRating").gte(minRating));
        }
        if (featured != null) {
            filters.add(Criteria.where("featured").is(featured));
        }
        if (StringUtils.hasText(queryText)) {
            String regex = Pattern.quote(queryText.trim());
            filters.add(new Criteria().orOperator(
                    Criteria.where("name").regex(regex, "i"),
                    Criteria.where("brand").regex(regex, "i"),
                    Criteria.where("description").regex(regex, "i"),
                    Criteria.where("tags").regex(regex, "i")
            ));
        }

        mongoQuery.addCriteria(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        long total = mongoTemplate.count(mongoQuery, Product.class);
        List<Product> products = mongoTemplate.find(mongoQuery.with(pageable), Product.class);
        List<ProductResponse> content = products.stream().map(ProductResponse::fromProduct).toList();
        return new PageImpl<>(content, pageable, total);
    }

    public ProductResponse getProductById(String productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));
        if (!product.isActive()) {
            throw new ResourceNotFoundException("Product", "id", productId);
        }
        return ProductResponse.fromProduct(product);
    }

    public ProductResponse getProductByIdAdmin(String productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));
        return ProductResponse.fromProduct(product);
    }

    public Page<ProductResponse> getProductsByCategory(String categoryId, Pageable pageable) {
        return productRepository.findByCategoryIdAndActiveTrue(categoryId, pageable)
                .map(ProductResponse::fromProduct);
    }

    public Page<ProductResponse> getFeaturedProducts(Pageable pageable) {
        return productRepository.findByFeaturedTrueAndActiveTrue(pageable)
                .map(ProductResponse::fromProduct);
    }

    public Page<ProductResponse> searchProducts(String query, Pageable pageable) {
        return productRepository.searchByName(query, pageable)
                .map(ProductResponse::fromProduct);
    }

    public Page<ProductResponse> filterByPrice(BigDecimal minPrice, BigDecimal maxPrice, Pageable pageable) {
        return productRepository.findByPriceRange(minPrice, maxPrice, pageable)
                .map(ProductResponse::fromProduct);
    }

    public Page<ProductResponse> filterByRating(double minRating, Pageable pageable) {
        return productRepository.findByMinRating(minRating, pageable)
                .map(ProductResponse::fromProduct);
    }

    // Admin methods
    public ProductResponse createProduct(ProductRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getCategoryId()));

        BigDecimal price = normalizePrice(request.getPrice());
        BigDecimal discountPrice = normalizeDiscountPrice(request.getDiscountPrice(), price);

        Product product = Product.builder()
                .name(request.getName().trim())
                .description(request.getDescription())
                .brand(request.getBrand())
                .price(price)
                .discountPrice(discountPrice)
                .discountPercentage(calculateDiscountPercentage(price, discountPrice))
                .categoryId(category.getId())
                .categoryName(category.getName())
                .images(request.getImages() == null ? new ArrayList<>() : request.getImages())
                .stockQuantity(request.getStockQuantity())
                .active(request.getActive() == null || request.getActive())
                .featured(Boolean.TRUE.equals(request.getFeatured()))
                .tags(request.getTags() == null ? new ArrayList<>() : request.getTags())
                .specs(buildSpecs(request))
                .build();

        product = productRepository.save(product);
        return ProductResponse.fromProduct(product);
    }

    public ProductResponse updateProduct(String productId, ProductRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", request.getCategoryId()));
        product.setCategoryId(category.getId());
        product.setCategoryName(category.getName());

        BigDecimal price = normalizePrice(request.getPrice());
        BigDecimal discountPrice = normalizeDiscountPrice(request.getDiscountPrice(), price);

        product.setName(request.getName().trim());
        product.setDescription(request.getDescription());
        product.setBrand(request.getBrand());
        product.setPrice(price);
        product.setDiscountPrice(discountPrice);
        product.setDiscountPercentage(calculateDiscountPercentage(price, discountPrice));
        if (request.getImages() != null) {
            product.setImages(request.getImages());
        }
        product.setStockQuantity(request.getStockQuantity());
        if (request.getActive() != null) {
            product.setActive(request.getActive());
        }
        if (request.getFeatured() != null) {
            product.setFeatured(request.getFeatured());
        }
        if (request.getTags() != null) {
            product.setTags(request.getTags());
        }

        Product.ProductSpecs specs = product.getSpecs();
        if (specs == null) {
            specs = new Product.ProductSpecs();
        }
        if (request.getWeight() != null) specs.setWeight(request.getWeight());
        if (request.getDimensions() != null) specs.setDimensions(request.getDimensions());
        if (request.getColor() != null) specs.setColor(request.getColor());
        if (request.getMaterial() != null) specs.setMaterial(request.getMaterial());
        if (request.getWarranty() != null) specs.setWarranty(request.getWarranty());
        product.setSpecs(specs);

        product = productRepository.save(product);
        return ProductResponse.fromProduct(product);
    }

    /**
     * Soft delete: the product is removed from sale but the document is kept so
     * wishlists and historical order references stay valid.
     */
    public void deleteProduct(String productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));
        product.setActive(false);
        productRepository.save(product);
    }

    public void updateProductRating(String productId, double newAverageRating, int reviewCount) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product", "id", productId));
        product.setAverageRating(newAverageRating);
        product.setReviewCount(reviewCount);
        productRepository.save(product);
    }

    public Page<ProductResponse> getAllProductsAdmin(Pageable pageable) {
        return getAllProductsAdmin(null, null, null, pageable);
    }

    public Page<ProductResponse> getAllProductsAdmin(String queryText,
                                                     String categoryId,
                                                     Boolean active,
                                                     Pageable pageable) {
        Query mongoQuery = new Query();
        List<Criteria> filters = new ArrayList<>();
        if (StringUtils.hasText(queryText)) {
            String regex = Pattern.quote(queryText.trim());
            filters.add(new Criteria().orOperator(
                    Criteria.where("name").regex(regex, "i"),
                    Criteria.where("brand").regex(regex, "i"),
                    Criteria.where("description").regex(regex, "i")
            ));
        }
        if (StringUtils.hasText(categoryId)) {
            filters.add(Criteria.where("categoryId").is(categoryId));
        }
        if (active != null) {
            filters.add(Criteria.where("active").is(active));
        }
        if (!filters.isEmpty()) {
            mongoQuery.addCriteria(new Criteria().andOperator(filters.toArray(new Criteria[0])));
        }
        long total = mongoTemplate.count(mongoQuery, Product.class);
        List<Product> products = mongoTemplate.find(mongoQuery.with(pageable), Product.class);
        List<ProductResponse> content = products.stream().map(ProductResponse::fromProduct).toList();
        return new PageImpl<>(content, pageable, total);
    }

    private Product.ProductSpecs buildSpecs(ProductRequest request) {
        if (request.getWeight() == null && request.getDimensions() == null
                && request.getColor() == null && request.getMaterial() == null
                && request.getWarranty() == null) {
            return null;
        }
        return Product.ProductSpecs.builder()
                .weight(request.getWeight())
                .dimensions(request.getDimensions())
                .color(request.getColor())
                .material(request.getMaterial())
                .warranty(request.getWarranty())
                .build();
    }

    private BigDecimal normalizePrice(BigDecimal price) {
        if (price == null) {
            throw new BadRequestException("Price is required");
        }
        BigDecimal normalized = price.setScale(2, RoundingMode.HALF_UP);
        if (normalized.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Price must be greater than zero");
        }
        return normalized;
    }

    private BigDecimal normalizeDiscountPrice(BigDecimal discountPrice, BigDecimal price) {
        if (discountPrice == null) {
            return null;
        }
        BigDecimal normalized = discountPrice.setScale(2, RoundingMode.HALF_UP);
        if (normalized.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Sale price must be greater than zero, or leave it blank");
        }
        if (normalized.compareTo(price) >= 0) {
            throw new BadRequestException("Sale price must be lower than the regular price");
        }
        return normalized;
    }

    private int calculateDiscountPercentage(BigDecimal price, BigDecimal discountPrice) {
        if (discountPrice == null) {
            return 0;
        }
        return price.subtract(discountPrice)
                .multiply(BigDecimal.valueOf(100))
                .divide(price, 0, RoundingMode.HALF_UP)
                .intValue();
    }
}
