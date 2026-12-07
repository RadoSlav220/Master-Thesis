package com.thesis.orchestrator.controller;

import com.thesis.orchestrator.dto.CleanCommitRequest;
import com.thesis.orchestrator.dto.DatasetDownload;
import com.thesis.orchestrator.dto.DatasetRequest;
import com.thesis.orchestrator.dto.DatasetResponse;
import com.thesis.orchestrator.dto.DatasetStatsResponse;
import com.thesis.orchestrator.dto.DatasetUpdateRequest;
import com.thesis.orchestrator.dto.GraFlexEdaReport;
import com.thesis.orchestrator.dto.GraFlexPipelinePreview;
import com.thesis.orchestrator.dto.GraFlexPipelineRecipe;
import com.thesis.orchestrator.dto.GraFlexPipelineResult;
import com.thesis.orchestrator.dto.GraFlexPipelineStep;
import com.thesis.orchestrator.dto.MeasurementResponse;
import com.thesis.orchestrator.dto.StationResponse;
import com.thesis.orchestrator.service.DatasetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/datasets")
@RequiredArgsConstructor
public class DatasetController {

    private final DatasetService datasetService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DatasetResponse create(@Valid @RequestBody DatasetRequest request) {
        return datasetService.create(request);
    }

    @PostMapping(value = "/upload-stations", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public DatasetResponse uploadStations(
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam("name") String name,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam("mapping") String mapping,
            @RequestParam(value = "renames", required = false) String renames) {
        return datasetService.uploadStations(files, name, description, mapping, renames);
    }

    @GetMapping("/{id}/stations")
    public List<StationResponse> getStations(@PathVariable UUID id) {
        return datasetService.getStations(id);
    }

    @GetMapping("/{id}/measurements")
    public List<MeasurementResponse> getMeasurements(
            @PathVariable UUID id,
            @RequestParam(value = "limit", defaultValue = "500") int limit,
            @RequestParam(value = "version", defaultValue = "raw") String version) {
        return datasetService.getMeasurements(id, limit, version);
    }

    @GetMapping("/{id}/stats")
    public DatasetStatsResponse getStats(@PathVariable UUID id) {
        return datasetService.getStats(id);
    }

    /** Lists the cleaning steps GraFlex offers (global; drives the step dialog). */
    @GetMapping("/cleaning/steps")
    public List<GraFlexPipelineStep> cleaningSteps() {
        return datasetService.listCleaningSteps();
    }

    /** Previews a cleaning recipe (writes nothing): returns a sample + per-step deltas. */
    @PostMapping("/{id}/clean/preview")
    public GraFlexPipelinePreview previewClean(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> config) {
        return datasetService.previewClean(id, config);
    }

    /** Analyzes a cleaning recipe (writes nothing): EDA on the potential cleaned result. */
    @PostMapping("/{id}/clean/analyze")
    public GraFlexEdaReport analyzeClean(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> config) {
        return datasetService.analyzeClean(id, config);
    }

    /** Commits a cleaning recipe: writes the cleaned version (and optionally saves the recipe). */
    @PostMapping("/{id}/clean")
    public GraFlexPipelineResult clean(
            @PathVariable UUID id,
            @RequestBody CleanCommitRequest request) {
        return datasetService.commitClean(id, request.config(), request.configName());
    }

    /** Returns the cleaning recipe last committed for the dataset, or {@code null} if none. */
    @GetMapping("/{id}/clean/recipe")
    public GraFlexPipelineRecipe cleaningRecipe(@PathVariable UUID id) {
        return datasetService.getCleaningRecipe(id);
    }

    /** Lists the feature-engineering steps GraFlex offers (global; drives the step dialog). */
    @GetMapping("/feature/steps")
    public List<GraFlexPipelineStep> featureSteps() {
        return datasetService.listFeatureSteps();
    }

    /** Previews a feature recipe (writes nothing): returns a sample + per-step deltas. */
    @PostMapping("/{id}/features/preview")
    public GraFlexPipelinePreview previewFeatures(
            @PathVariable UUID id,
            @RequestBody Map<String, Object> config) {
        return datasetService.previewFeatures(id, config);
    }

    /** Commits a feature recipe: writes the features version (and optionally saves the recipe). */
    @PostMapping("/{id}/features")
    public GraFlexPipelineResult features(
            @PathVariable UUID id,
            @RequestBody CleanCommitRequest request) {
        return datasetService.commitFeatures(id, request.config(), request.configName());
    }

    /** Returns the feature recipe last committed for the dataset, or {@code null} if none. */
    @GetMapping("/{id}/features/recipe")
    public GraFlexPipelineRecipe featureRecipe(@PathVariable UUID id) {
        return datasetService.getFeatureRecipe(id);
    }

    /** Runs a read-only EDA (data-quality) report against the {@code raw} or {@code cleaned} version. */
    @GetMapping("/{id}/eda")
    public GraFlexEdaReport eda(
            @PathVariable UUID id,
            @RequestParam(value = "version", defaultValue = "raw") String version) {
        return datasetService.runEda(id, version);
    }

    @GetMapping
    public List<DatasetResponse> getAll() {
        return datasetService.getAll();
    }

    @GetMapping("/{id}")
    public DatasetResponse getById(@PathVariable UUID id) {
        return datasetService.getById(id);
    }

    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> download(@PathVariable UUID id) {
        DatasetDownload download = datasetService.download(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(download.filename()).build().toString())
                .contentType(MediaType.parseMediaType(download.contentType()))
                .body(download.content());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        datasetService.delete(id);
    }

    @PutMapping("/{id}")
    public DatasetResponse update(@PathVariable UUID id, @Valid @RequestBody DatasetUpdateRequest request) {
        return datasetService.update(id, request);
    }
}
