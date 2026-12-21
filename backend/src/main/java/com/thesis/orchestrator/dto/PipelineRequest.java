package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

/**
 * Create/update payload for a pipeline. {@code graph} is the pipeline spec (inputs + training
 * stage) as a JSON object, opaque to the backend; it may be null when first creating an empty pipeline.
 */
public record PipelineRequest(
        @NotBlank String name,
        String description,
        JsonNode graph
) {
}
