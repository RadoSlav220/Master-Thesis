package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;
import java.util.Map;

/**
 * The result of a pipeline-stage <em>preview</em> (a dry-run that writes nothing), shared by
 * the cleaning and feature-engineering stages: the overall row/column deltas, a bounded
 * {@code sample} of the transformed rows, and the per-step record. The user inspects this,
 * tunes the recipe, and previews again until it looks right. {@code warnings} lists the steps
 * that name columns the dataset lacks. {@code cleaning} is set on a features preview chained after
 * a saved cleaning recipe: which recipe version ran, and its row counts.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexPipelinePreview(
        String entity,
        @JsonProperty("rows_in") long rowsIn,
        @JsonProperty("rows_out") long rowsOut,
        @JsonProperty("columns_in") List<String> columnsIn,
        @JsonProperty("columns_out") List<String> columnsOut,
        List<Map<String, Object>> sample,
        List<GraFlexStepOutcome> steps,
        List<GraFlexColumnWarning> warnings,
        Map<String, Object> cleaning) {
}
