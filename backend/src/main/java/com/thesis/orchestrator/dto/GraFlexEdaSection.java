package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.List;
import java.util.Map;

/**
 * One section of a GraFlex EDA (data-quality) report, e.g. "Overview" or "Schema
 * violations". {@code values} holds scalar findings (counts, ranges); {@code tables} holds
 * tabular findings (one list of row-maps per named table); {@code notes} holds any remarks
 * (e.g. "this entity declares no event_time column"). Plots are not included — the
 * data-quality view surfaces numbers and tables, not charts.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexEdaSection(
        String title,
        Map<String, Object> values,
        Map<String, List<Map<String, Object>>> tables,
        List<String> notes) {
}
