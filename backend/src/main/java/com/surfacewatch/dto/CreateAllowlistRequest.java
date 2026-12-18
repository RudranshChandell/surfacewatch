package com.surfacewatch.dto;

import com.surfacewatch.model.ScopeType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record CreateAllowlistRequest(
        @NotBlank(message = "target is required")
        String target,
        @NotNull(message = "scopeType is required")
        ScopeType scopeType,
        @NotBlank(message = "owner is required")
        String owner,
        String addedBy,
        Boolean active
) {
}
