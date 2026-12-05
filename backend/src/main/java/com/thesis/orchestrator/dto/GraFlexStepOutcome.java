package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * What one cleaning step did to the frame it was given, from GraFlex's per-step record.
 * Lets the UI show a step-by-step delta (rows in &rarr; out, columns added/dropped) so a
 * recipe that silently halves the row count is visible before it is committed.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexStepOutcome(
        int position,
        @JsonProperty("step_type") String stepType,
        @JsonProperty("rows_in") long rowsIn,
        @JsonProperty("rows_out") long rowsOut,
        @JsonProperty("columns_added") List<String> columnsAdded,
        @JsonProperty("columns_dropped") List<String> columnsDropped,
        @JsonProperty("duration_seconds") double durationSeconds) {
}
