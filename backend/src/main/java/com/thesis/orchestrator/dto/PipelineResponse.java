package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.orchestrator.domain.Pipeline;

import java.time.Instant;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record PipelineResponse(
        UUID id,
        String name,
        String description,
        JsonNode graph,
        Instant createdAt,
        Instant updatedAt
) {
    public static PipelineResponse from(Pipeline pipeline, ObjectMapper mapper) {
        return new PipelineResponse(
                pipeline.getId(),
                pipeline.getName(),
                pipeline.getDescription(),
                parseGraph(pipeline.getGraph(), mapper),
                pipeline.getCreatedAt(),
                pipeline.getUpdatedAt()
        );
    }

    /** Deserializes the stored graph JSON into a tree; null when absent or unparseable. */
    private static JsonNode parseGraph(String json, ObjectMapper mapper) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return mapper.readTree(json);
        } catch (JsonProcessingException ex) {
            return null;
        }
    }
}
