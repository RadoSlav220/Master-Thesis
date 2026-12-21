package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * A recipe step that names columns the reference dataset does not have. GraFlex steps skip
 * missing columns silently, so a recipe reused on a dataset with different columns would
 * otherwise do less than it says without a word.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexColumnWarning(
        int position,
        @JsonProperty("step_type") String stepType,
        @JsonProperty("missing_columns") List<String> missingColumns) {
}
