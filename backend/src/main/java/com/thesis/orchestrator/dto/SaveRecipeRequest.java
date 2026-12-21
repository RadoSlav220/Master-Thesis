package com.thesis.orchestrator.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.util.Map;

/**
 * Saves a reusable stage recipe (cleaning or features): its {@code name}, its {@code config} (forwarded
 * opaquely to GraFlex as {@code {steps: [...]}}), and {@code createOnly} — refuse with 409
 * if the name is taken ("Save as…") instead of saving a new version of it ("Save").
 */
public record SaveRecipeRequest(
        @NotBlank String name,
        @NotNull Map<String, Object> config,
        boolean createOnly) {
}
