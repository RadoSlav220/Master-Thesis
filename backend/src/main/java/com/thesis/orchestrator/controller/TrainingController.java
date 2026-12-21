package com.thesis.orchestrator.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.thesis.orchestrator.integration.GraFlexClient;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The training-config description and validation GraFlex offers, passed through as-is. The
 * Pipelines tab builds its training forms from {@code /training/schema} (nothing about blocks
 * or components is hardcoded in the platform) and checks a config with
 * {@code /training/validate}. Nothing here runs training.
 */
@RestController
@RequestMapping("/training")
@RequiredArgsConstructor
public class TrainingController {

    private final GraFlexClient graFlexClient;

    /** Block/split JSON Schemas, the component catalog, component fields and block references. */
    @GetMapping("/schema")
    public JsonNode schema() {
        return graFlexClient.trainingSchema();
    }

    /** Validates {@code {network, optimisation, split}}: {@code {valid, errors, warnings}}. */
    @PostMapping("/validate")
    public JsonNode validate(@RequestBody JsonNode request) {
        return graFlexClient.validateTraining(request);
    }
}
