package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.Map;

/**
 * One version of a reusable stage recipe (cleaning or features) from GraFlex's library: its {@code name},
 * {@code version}, content {@code digest}, when it was saved, and its {@code config} (the
 * ordered {@code steps} plus source/target versions, passed through opaquely — its exact
 * shape is GraFlex's). Recipes belong to no dataset; a dataset is only picked to preview one.
 * {@code created} is set only on a save response: whether that save wrote a new version.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
@JsonInclude(JsonInclude.Include.NON_NULL)
public record GraFlexRecipe(
        String name,
        int version,
        String digest,
        @JsonProperty("created_at") String createdAt,
        Map<String, Object> config,
        Boolean created) {
}
