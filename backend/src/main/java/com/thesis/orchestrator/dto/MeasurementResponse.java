package com.thesis.orchestrator.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.Instant;
import java.util.Map;

/**
 * A single **wide** measurement row exposed to the frontend: a station/timestamp identity
 * plus the per-type numeric readings under {@code values} ({@code {pm2_5: 42.5, no2: 31.2}}),
 * mirroring how GraFlex stores the measurement table.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record MeasurementResponse(
        String stationExternalId,
        Instant timestamp,
        Map<String, Double> values
) {
}
