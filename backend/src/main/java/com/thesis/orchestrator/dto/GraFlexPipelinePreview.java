package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.util.Map;

/**
 * The result of a pipeline-stage <em>preview</em> (a dry-run that writes nothing), shared by
 * the cleaning and feature-engineering stages: the overall row/column deltas, a bounded
 * {@code sample} of the transformed rows, and the per-step record. The user inspects this,
 * tunes the recipe, and previews again until it looks right — only a commit (not a preview)
 * writes the output version.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexPipelinePreview(
        String entity,
        @JsonProperty("rows_in") long rowsIn,
        @JsonProperty("rows_out") long rowsOut,
        @JsonProperty("columns_in") List<String> columnsIn,
        @JsonProperty("columns_out") List<String> columnsOut,
        List<Map<String, Object>> sample,
        List<GraFlexStepOutcome> steps) {
}
