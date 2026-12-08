package com.ecommerce.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ProductRequest {
    @NotBlank(message = "Product name is required")
    @Size(max = 160, message = "Product name is too long")
    private String name;

    @Size(max = 5000, message = "Description is too long")
    private String description;

    @Size(max = 120, message = "Brand is too long")
    private String brand;

    @NotNull(message = "Price is required")
    @DecimalMin(value = "0.00", message = "Price must be positive")
    private BigDecimal price;

    @DecimalMin(value = "0.00", message = "Sale price must be positive")
    private BigDecimal discountPrice;

    private int discountPercentage;

    @NotBlank(message = "Category ID is required")
    private String categoryId;

    private List<String> images;

    @NotNull(message = "Stock quantity is required")
    @Min(value = 0, message = "Stock quantity must be zero or more")
    private Integer stockQuantity;

    private Boolean active;
    private Boolean featured;
    private List<String> tags;

    private String weight;
    private String dimensions;
    private String color;
    private String material;
    private String warranty;
}
