package com.ecommerce.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoryRequest {
    @NotBlank(message = "Category name is required")
    @Size(max = 120, message = "Category name is too long")
    private String name;

    @Size(max = 1000, message = "Description is too long")
    private String description;

    private String image;
    private String parentId;

    @Min(value = 0, message = "Display order must be zero or more")
    private int displayOrder;

    private Boolean active;
}
