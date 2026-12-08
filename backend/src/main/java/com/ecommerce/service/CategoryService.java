package com.ecommerce.service;

import com.ecommerce.dto.request.CategoryRequest;
import com.ecommerce.dto.response.CategoryResponse;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.model.Category;
import com.ecommerce.model.Product;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CategoryService {

    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final MongoTemplate mongoTemplate;

    public List<CategoryResponse> getAllCategories() {
        return categoryRepository.findByActiveTrue().stream()
                .sorted(java.util.Comparator.comparingInt(Category::getDisplayOrder).thenComparing(Category::getName))
                .map(CategoryResponse::fromCategory)
                .collect(Collectors.toList());
    }

    public List<CategoryResponse> getAllCategoriesAdmin() {
        return categoryRepository.findAll(Sort.by(Sort.Order.asc("displayOrder"), Sort.Order.asc("name"))).stream()
                .map(CategoryResponse::fromCategory)
                .collect(Collectors.toList());
    }

    public List<CategoryResponse> getRootCategories() {
        return categoryRepository.findByParentIdIsNullAndActiveTrue().stream()
                .sorted(java.util.Comparator.comparingInt(Category::getDisplayOrder).thenComparing(Category::getName))
                .map(CategoryResponse::fromCategory)
                .collect(Collectors.toList());
    }

    public List<CategoryResponse> getSubCategories(String parentId) {
        return categoryRepository.findByParentIdAndActiveTrue(parentId).stream()
                .map(CategoryResponse::fromCategory)
                .collect(Collectors.toList());
    }

    public CategoryResponse getCategoryById(String categoryId) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", categoryId));
        return CategoryResponse.fromCategory(category);
    }

    public CategoryResponse getCategoryBySlug(String slug) {
        Category category = categoryRepository.findBySlug(slug)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "slug", slug));
        return CategoryResponse.fromCategory(category);
    }

    // Admin methods
    public CategoryResponse createCategory(CategoryRequest request) {
        String name = request.getName().trim();
        String slug = generateSlug(name);

        if (categoryRepository.existsBySlug(slug)) {
            throw new BadRequestException("A category with this name already exists");
        }
        String parentId = normalizeParentId(request.getParentId(), null);

        Category category = Category.builder()
                .name(name)
                .description(request.getDescription())
                .image(request.getImage())
                .slug(slug)
                .parentId(parentId)
                .displayOrder(request.getDisplayOrder())
                .active(request.getActive() == null || request.getActive())
                .build();

        category = categoryRepository.save(category);
        return CategoryResponse.fromCategory(category);
    }

    public CategoryResponse updateCategory(String categoryId, CategoryRequest request) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", categoryId));

        String name = request.getName().trim();
        if (!name.equals(category.getName())) {
            String newSlug = generateSlug(name);
            if (categoryRepository.existsBySlug(newSlug) && !newSlug.equals(category.getSlug())) {
                throw new BadRequestException("A category with this name already exists");
            }
            category.setName(name);
            category.setSlug(newSlug);
        }

        category.setDescription(request.getDescription());
        category.setImage(request.getImage());
        category.setParentId(normalizeParentId(request.getParentId(), categoryId));
        category.setDisplayOrder(request.getDisplayOrder());
        if (request.getActive() != null) {
            category.setActive(request.getActive());
        }

        category = categoryRepository.save(category);

        // Keep the denormalised category name on products in sync with renames.
        mongoTemplate.updateMulti(
                Query.query(Criteria.where("categoryId").is(categoryId)),
                new Update().set("categoryName", category.getName()),
                Product.class
        );
        return CategoryResponse.fromCategory(category);
    }

    public void deleteCategory(String categoryId) {
        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Category", "id", categoryId));

        if (!productRepository.findByCategoryId(categoryId).isEmpty()) {
            throw new BadRequestException(
                    "This category still has products assigned to it. Move or reassign those products first.");
        }
        if (!categoryRepository.findByParentIdAndActiveTrue(categoryId).isEmpty()) {
            throw new BadRequestException("This category still has sub-categories. Remove those first.");
        }

        category.setActive(false);
        categoryRepository.save(category);
    }

    private String normalizeParentId(String parentId, String selfId) {
        if (!StringUtils.hasText(parentId)) {
            return null;
        }
        String trimmed = parentId.trim();
        if (trimmed.equals(selfId)) {
            throw new BadRequestException("A category cannot be its own parent");
        }
        if (!categoryRepository.existsById(trimmed)) {
            throw new BadRequestException("Parent category not found");
        }
        return trimmed;
    }

    private String generateSlug(String name) {
        String slug = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", "")
                .replaceAll("\\s+", "-")
                .replaceAll("-+", "-")
                .trim();
        if (slug.isEmpty()) {
            slug = "category-" + UUID.randomUUID().toString().substring(0, 8);
        }
        return slug;
    }
}
