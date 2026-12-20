package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * A GraFlex EDA (data-quality) report for one stored version of a dataset's measurement
 * entity: the {@code version} it ran against ({@code raw} before cleaning, {@code cleaned}
 * after), the {@code rowCount}, and the quality {@code sections}. Read-only — running EDA
 * never writes anything. The UI shows it before and after cleaning to see, then confirm,
 * the effect. {@code warnings} is set only when analysing an uncommitted cleaning recipe: the
 * steps that name columns the dataset lacks.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexEdaReport(
        String entity,
        String version,
        @JsonProperty("row_count") long rowCount,
        List<GraFlexEdaSection> sections,
        List<GraFlexColumnWarning> warnings) {
}
