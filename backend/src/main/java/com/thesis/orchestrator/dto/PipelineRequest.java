package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;

/**
 * Create/update payload for a pipeline. {@code graph} is the DAG ({@code {nodes, edges}}) as a
 * JSON object, opaque to the backend; it may be null when first creating an empty pipeline.
 */
public record PipelineRequest(
        @NotBlank String name,
        String description,
        JsonNode graph
) {
}
