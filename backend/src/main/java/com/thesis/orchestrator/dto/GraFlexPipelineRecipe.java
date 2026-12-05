package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.Map;

/**
 * The pipeline-stage recipe (cleaning or feature engineering) last committed for a GraFlex
 * measurement entity: the name it was saved under and its {@code config} — the ordered
 * {@code steps} plus the source/target versions. Lets the platform show "the applied steps"
 * after a reload, since every commit now persists its recipe. The {@code config} is passed
 * through opaquely as a map (its exact shape is GraFlex's), so the frontend reads
 * {@code config.steps} directly. {@code null} when the entity has no saved recipe yet.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexPipelineRecipe(
        String entity,
        String name,
        Map<String, Object> config) {
}
