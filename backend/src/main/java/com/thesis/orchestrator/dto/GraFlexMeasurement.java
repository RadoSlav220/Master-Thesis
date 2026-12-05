package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.util.Map;

/**
 * One measurement row as GraFlex returns it from the measurement read endpoint, in the
 * **wide** shape it stores: a station/timestamp identity plus a map of the per-type
 * numeric readings ({@code {pm2_5: 42.5, no2: 31.2, ...}}), missing cells omitted.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record GraFlexMeasurement(
        String stationExternalId,
        String timestamp,
        Map<String, Double> values) {
}
