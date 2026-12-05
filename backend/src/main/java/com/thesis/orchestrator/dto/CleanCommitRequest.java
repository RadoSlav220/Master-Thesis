package com.thesis.orchestrator.dto;

import java.util.Map;

/**
 * The body of a cleaning <em>commit</em>: the cleaning recipe ({@code config}, forwarded
 * opaquely to GraFlex as {@code {steps: [...]}}) and an optional {@code configName} to save
 * the recipe under as a reusable config.
 */
public record CleanCommitRequest(Map<String, Object> config, String configName) {
}
