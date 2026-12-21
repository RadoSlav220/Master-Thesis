package com.thesis.orchestrator.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.orchestrator.dto.GraFlexRecipe;
import com.thesis.orchestrator.dto.GraFlexEdaReport;
import com.thesis.orchestrator.dto.GraFlexMeasurement;
import com.thesis.orchestrator.dto.GraFlexPipelinePreview;
import com.thesis.orchestrator.dto.GraFlexPipelineStep;
import com.thesis.orchestrator.dto.GraFlexStation;
import com.thesis.orchestrator.dto.GraFlexStats;
import com.thesis.orchestrator.dto.GraFlexUploadResponse;
import com.thesis.orchestrator.exception.ConflictException;
import com.thesis.orchestrator.exception.DatasetAnalysisException;
import com.thesis.orchestrator.exception.InvalidDataException;
import com.thesis.orchestrator.exception.NotFoundException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Supplier;

/**
 * Talks to GraFlex, the external data platform that stores and processes dataset rows.
 * A station upload sends the raw CSV files + the user's column-role mapping; GraFlex
 * reshapes, authors its own schemas, and imports the rows into its own database. The
 * platform then reads the data back over HTTP — it never touches GraFlex's database
 * directly. The client is pinned to HTTP/1.1 (the JDK client's HTTP/2 upgrade corrupts
 * multipart to uvicorn).
 */
@Component
public class GraFlexClient {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    /** The GraFlex project every platform call is scoped to. */
    private static final String PROJECT_ID = "default";

    private final RestClient restClient;
    private final String serviceUrl;

    public GraFlexClient(
            RestClient.Builder builder,
            @Value("${graflex.service.url}") String serviceUrl) {
        java.net.http.HttpClient httpClient = java.net.http.HttpClient.newBuilder()
                .version(java.net.http.HttpClient.Version.HTTP_1_1)
                .build();
        this.restClient = builder
                .requestFactory(new JdkClientHttpRequestFactory(httpClient))
                .build();
        this.serviceUrl = serviceUrl;
    }

    /**
     * Uploads the raw station CSV files + a column-role mapping to GraFlex, which
     * reshapes them, authors two entity schemas, and imports the rows. Returns the two
     * entity pointers (name + version) and any warnings.
     *
     * @param files             the raw uploaded CSVs (each a repeated {@code files} part)
     * @param mappingJson       {@code {filename: {column: ROLE}}} as a JSON string
     * @param renamesJson       optional measurement renames JSON; sent only when present
     * @param datasetName       the user-facing dataset name (part of the entity-id stem)
     * @param externalDatasetId the platform dataset id (salts GraFlex's entity ids)
     * @param projectId         the owning GraFlex project
     */
    public GraFlexUploadResponse createDataset(
            List<MultipartFile> files,
            String mappingJson,
            String renamesJson,
            String datasetName,
            UUID externalDatasetId,
            String projectId) {
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        for (MultipartFile file : files) {
            String filename = file.getOriginalFilename();
            ByteArrayResource resource;
            try {
                resource = new ByteArrayResource(file.getBytes()) {
                    @Override
                    public String getFilename() {
                        return filename;
                    }
                };
            } catch (IOException ex) {
                throw new DatasetAnalysisException("Could not read uploaded file: " + ex.getMessage(), ex);
            }
            HttpHeaders partHeaders = new HttpHeaders();
            partHeaders.setContentDisposition(
                    ContentDisposition.formData().name("files").filename(filename).build());
            body.add("files", new HttpEntity<>(resource, partHeaders));
        }
        body.add("mapping", mappingJson);
        body.add("dataset_name", datasetName);
        body.add("external_dataset_id", externalDatasetId.toString());
        body.add("project_id", projectId);
        if (renamesJson != null && !renamesJson.isBlank()) {
            body.add("renames", renamesJson);
        }

        try {
            return restClient.post()
                    .uri(serviceUrl + "/datasets/station-upload")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(GraFlexUploadResponse.class);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().is4xxClientError()) {
                throw new InvalidDataException("Station upload is invalid: " + detailOf(ex));
            }
            throw new DatasetAnalysisException(
                    "GraFlex station upload failed: " + ex.getMessage(), ex);
        } catch (Exception ex) {
            throw new DatasetAnalysisException(
                    "GraFlex station upload failed: " + ex.getMessage(), ex);
        }
    }

    /** Reads a dataset's stations from GraFlex (for the station map). */
    public List<GraFlexStation> readStations(String stationEntity, Integer limit) {
        String uri = serviceUrl + "/datasets/" + stationEntity + "/stations"
                + (limit != null ? "?limit=" + limit : "");
        return getList(uri, new ParameterizedTypeReference<List<GraFlexStation>>() {
        });
    }

    /**
     * Reads a dataset's measurements (wide format) from GraFlex for a given version.
     *
     * @param measurementEntity the GraFlex measurement entity id
     * @param limit             the max rows, or null for all
     * @param version           which stored version to read ({@code raw}/{@code cleaned}/{@code features})
     */
    public List<GraFlexMeasurement> readMeasurements(String measurementEntity, Integer limit, String version) {
        StringBuilder uri = new StringBuilder(serviceUrl)
                .append("/datasets/").append(measurementEntity).append("/measurements");
        List<String> params = new java.util.ArrayList<>();
        if (limit != null) {
            params.add("limit=" + limit);
        }
        if (version != null && !version.isBlank()) {
            params.add("version=" + version);
        }
        if (!params.isEmpty()) {
            uri.append("?").append(String.join("&", params));
        }
        return getList(uri.toString(), new ParameterizedTypeReference<List<GraFlexMeasurement>>() {
        });
    }

    /** Reads a dataset's aggregate counts (stations, measurements) from GraFlex. */
    public GraFlexStats readStats(String stationEntity, String measurementEntity) {
        String uri = serviceUrl + "/datasets/stats"
                + "?stations_entity=" + stationEntity
                + "&measurements_entity=" + measurementEntity;
        try {
            return restClient.get().uri(uri).retrieve().body(GraFlexStats.class);
        } catch (RestClientResponseException ex) {
            throw new DatasetAnalysisException("GraFlex stats read failed: " + detailOf(ex), ex);
        } catch (Exception ex) {
            throw new DatasetAnalysisException("GraFlex stats read failed: " + ex.getMessage(), ex);
        }
    }

    /** Lists the cleaning steps GraFlex offers, each with its parameter JSON Schema. */
    public List<GraFlexPipelineStep> listCleaningSteps() {
        return getList(serviceUrl + "/cleaning-steps",
                new ParameterizedTypeReference<List<GraFlexPipelineStep>>() {
                });
    }

    /**
     * Previews a cleaning recipe against a measurement entity's raw version: GraFlex applies
     * the steps in memory and returns a sample + per-step deltas + column warnings, writing
     * nothing.
     *
     * @param measurementEntity the GraFlex measurement entity to clean
     * @param config            the cleaning config ({@code {steps: [...]}}) as sent to GraFlex
     */
    public GraFlexPipelinePreview previewClean(String measurementEntity, Object config) {
        String uri = serviceUrl + "/entities/" + measurementEntity + "/clean/preview?project_id=default";
        return postJson(uri, Map.of("config", config), GraFlexPipelinePreview.class);
    }

    /**
     * Analyzes a cleaning recipe against a measurement entity's raw version: GraFlex applies
     * the steps in memory and runs a data-quality (EDA) report over the result, writing
     * nothing. Lets the platform show the potential cleaned data's quality while authoring.
     *
     * @param measurementEntity the GraFlex measurement entity to analyse
     * @param config            the cleaning config ({@code {steps: [...]}}) as sent to GraFlex
     */
    public GraFlexEdaReport analyzeClean(String measurementEntity, Object config) {
        String uri = serviceUrl + "/entities/" + measurementEntity + "/clean/analyze?project_id=default";
        return postJson(uri, Map.of("config", config), GraFlexEdaReport.class);
    }

    /** Lists the feature-engineering steps GraFlex offers, each with its parameter JSON Schema. */
    public List<GraFlexPipelineStep> listFeatureSteps() {
        return getList(serviceUrl + "/feature-steps",
                new ParameterizedTypeReference<List<GraFlexPipelineStep>>() {
                });
    }

    /**
     * Previews a feature recipe against a measurement entity, writing nothing. With a
     * {@code cleaningRecipe} GraFlex runs the raw version through that saved cleaning recipe
     * in memory first (no cleaned version needs to exist); returns a sample, per-step deltas,
     * column warnings, and a {@code cleaning} summary.
     *
     * @param measurementEntity the GraFlex measurement entity to engineer features for
     * @param config            the feature config ({@code {steps: [...]}}) as sent to GraFlex
     * @param cleaningRecipe    {@code {name, version}} of the saved cleaning recipe, or null
     */
    public GraFlexPipelinePreview previewFeatures(String measurementEntity, Object config, Object cleaningRecipe) {
        String uri = serviceUrl + "/entities/" + measurementEntity + "/features/preview?project_id=default";
        java.util.HashMap<String, Object> body = new java.util.HashMap<>();
        body.put("config", config);
        body.put("cleaning_recipe", cleaningRecipe);
        return postJson(uri, body, GraFlexPipelinePreview.class);
    }

    /** Lists the latest version of every reusable recipe of {@code stage}, ordered by name. */
    public List<GraFlexRecipe> listRecipes(RecipeStage stage) {
        return recipeCall(() -> restClient.get()
                .uri(serviceUrl + "/" + stage.graflexPath() + "?project_id={project}", PROJECT_ID)
                .retrieve()
                .body(new ParameterizedTypeReference<List<GraFlexRecipe>>() {
                }));
    }

    /**
     * Fetches one version of a reusable recipe.
     *
     * @param name    the recipe name (URL-encoded here)
     * @param version a version number, or {@code latest}
     * @throws NotFoundException if there is no such recipe or version
     */
    public GraFlexRecipe getRecipe(RecipeStage stage, String name, String version) {
        return recipeCall(() -> restClient.get()
                .uri(serviceUrl + "/" + stage.graflexPath() + "/{name}?version={version}&project_id={project}",
                        name, version, PROJECT_ID)
                .retrieve()
                .body(GraFlexRecipe.class));
    }

    /**
     * Lists every version of a reusable recipe, oldest first.
     *
     * @throws NotFoundException if there is no such recipe
     */
    public List<GraFlexRecipe> listRecipeVersions(RecipeStage stage, String name) {
        return recipeCall(() -> restClient.get()
                .uri(serviceUrl + "/" + stage.graflexPath() + "/{name}/versions?project_id={project}",
                        name, PROJECT_ID)
                .retrieve()
                .body(new ParameterizedTypeReference<List<GraFlexRecipe>>() {
                }));
    }

    /**
     * Saves a reusable recipe: a new version, or nothing new if the content is unchanged (the
     * response's {@code created} says which).
     *
     * @param createOnly refuse if the name is taken, instead of versioning that recipe
     * @throws ConflictException    if {@code createOnly} and the name is taken
     * @throws InvalidDataException for an invalid name, unknown step, or invalid step config
     */
    public GraFlexRecipe saveRecipe(RecipeStage stage, String name, Object config, boolean createOnly) {
        Map<String, Object> body = Map.of("name", name, "config", config, "create_only", createOnly);
        return recipeCall(() -> restClient.post()
                .uri(serviceUrl + "/" + stage.graflexPath() + "?project_id={project}", PROJECT_ID)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(GraFlexRecipe.class));
    }

    /**
     * Deletes a reusable recipe and every one of its versions.
     *
     * @throws NotFoundException if there is no such recipe
     */
    public void deleteRecipe(RecipeStage stage, String name) {
        recipeCall(() -> restClient.delete()
                .uri(serviceUrl + "/" + stage.graflexPath() + "/{name}?project_id={project}", name, PROJECT_ID)
                .retrieve()
                .toBodilessEntity());
    }

    /**
     * Describes everything a training config can hold (block and split JSON Schemas, the
     * component catalog, where components and block references sit), passed through as-is.
     */
    public JsonNode trainingSchema() {
        return recipeCall(() -> restClient.get()
                .uri(serviceUrl + "/training/schema")
                .retrieve()
                .body(JsonNode.class));
    }

    /** Validates a training config ({@code {network, optimisation, split}}) without running it. */
    public JsonNode validateTraining(JsonNode request) {
        return recipeCall(() -> restClient.post()
                .uri(serviceUrl + "/training/validate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(request)
                .retrieve()
                .body(JsonNode.class));
    }

    /**
     * Runs a read-only EDA (data-quality) report against one stored version of a measurement
     * entity. Nothing is written. A 4xx from GraFlex (e.g. the cleaned version does not exist
     * yet) surfaces as {@link InvalidDataException}.
     *
     * @param measurementEntity the GraFlex measurement entity to analyse
     * @param version           which version to read ({@code raw}, {@code cleaned}, {@code features})
     */
    public GraFlexEdaReport runEda(String measurementEntity, String version) {
        String uri = serviceUrl + "/entities/" + measurementEntity + "/eda?project_id=default";
        return postJson(uri, Map.of("version", version), GraFlexEdaReport.class);
    }

    /** POSTs a JSON body and maps GraFlex's 4xx/5xx to the shared exceptions. */
    private <T> T postJson(String uri, Object body, Class<T> type) {
        try {
            return restClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(type);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().is4xxClientError()) {
                throw new InvalidDataException("GraFlex rejected the request: " + detailOf(ex));
            }
            throw new DatasetAnalysisException("GraFlex request failed: " + ex.getMessage(), ex);
        } catch (Exception ex) {
            throw new DatasetAnalysisException("GraFlex request failed: " + ex.getMessage(), ex);
        }
    }

    private <T> List<T> getList(String uri, ParameterizedTypeReference<List<T>> type) {
        try {
            return restClient.get().uri(uri).retrieve().body(type);
        } catch (RestClientResponseException ex) {
            throw new DatasetAnalysisException("GraFlex read failed: " + detailOf(ex), ex);
        } catch (Exception ex) {
            throw new DatasetAnalysisException("GraFlex read failed: " + ex.getMessage(), ex);
        }
    }

    /**
     * Runs a recipe-library (or training-config) call, mapping GraFlex's statuses: 404 → {@link NotFoundException},
     * 409 → {@link ConflictException}, other 4xx → {@link InvalidDataException}, anything else
     * → {@link DatasetAnalysisException}.
     */
    private <T> T recipeCall(Supplier<T> call) {
        try {
            return call.get();
        } catch (RestClientResponseException ex) {
            HttpStatusCode status = ex.getStatusCode();
            if (status.value() == HttpStatus.NOT_FOUND.value()) {
                throw new NotFoundException(detailOf(ex));
            }
            if (status.value() == HttpStatus.CONFLICT.value()) {
                throw new ConflictException(detailOf(ex));
            }
            if (status.is4xxClientError()) {
                throw new InvalidDataException("GraFlex rejected the request: " + detailOf(ex));
            }
            throw new DatasetAnalysisException("GraFlex request failed: " + ex.getMessage(), ex);
        } catch (Exception ex) {
            throw new DatasetAnalysisException("GraFlex request failed: " + ex.getMessage(), ex);
        }
    }

    /** Extracts the FastAPI {@code {"detail": ...}} message, falling back to the raw body. */
    private String detailOf(RestClientResponseException ex) {
        try {
            JsonNode body = OBJECT_MAPPER.readTree(ex.getResponseBodyAsString());
            JsonNode detail = body.get("detail");
            if (detail != null && !detail.isNull()) {
                return detail.asText();
            }
        } catch (Exception ignored) {
            // fall through to the raw body
        }
        String raw = ex.getResponseBodyAsString();
        return raw.isBlank() ? ex.getMessage() : raw;
    }
}
