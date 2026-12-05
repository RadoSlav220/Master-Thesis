package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.util.Map;

/**
 * The result of <em>committing</em> a pipeline-stage recipe (cleaning or feature engineering):
 * the written output version's table name, the write result (rows written/inserted/updated),
 * the per-step record, and a reference to the saved recipe when one was named. Unlike a
 * preview, this reflects a write to GraFlex's storage; the source version is left untouched.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexPipelineResult(
        String entity,
        String version,
        Map<String, Object> write,
        List<GraFlexStepOutcome> steps,
        @JsonProperty("saved_config") String savedConfig) {
}
