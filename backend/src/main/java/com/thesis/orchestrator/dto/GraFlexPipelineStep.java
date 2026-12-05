package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.databind.JsonNode;

/**
 * One pipeline step offered by GraFlex (a cleaning or feature-engineering step): its
 * registered {@code name} and the JSON Schema of its parameters. The frontend renders a form
 * per step from {@code schema} rather than hardcoding each step's fields, so a step added in
 * GraFlex needs no UI change. The schema is passed through opaquely as a {@link JsonNode}.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexPipelineStep(String name, JsonNode schema) {
}
