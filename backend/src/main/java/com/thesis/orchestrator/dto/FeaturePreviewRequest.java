package com.thesis.orchestrator.dto;

import java.util.Map;

/**
 * Previews a feature recipe ({@code config}, forwarded opaquely as {@code {steps: [...]}})
 * against a reference dataset. {@code cleaningRecipe} ({@code {name, version}}) names the
 * saved cleaning recipe to run over the raw data first, in memory; null reads the stored
 * cleaned version instead.
 */
public record FeaturePreviewRequest(Map<String, Object> config, Map<String, Object> cleaningRecipe) {
}
