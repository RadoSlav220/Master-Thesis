package com.thesis.orchestrator.integration;

import com.sun.net.httpserver.HttpServer;
import com.thesis.orchestrator.dto.GraFlexRecipe;
import com.thesis.orchestrator.exception.ConflictException;
import com.thesis.orchestrator.exception.DatasetAnalysisException;
import com.thesis.orchestrator.exception.InvalidDataException;
import com.thesis.orchestrator.exception.NotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Exercises {@link GraFlexClient}'s recipe-library calls against a stub GraFlex (a local
 * HTTP server), covering request shape, name encoding, and status → exception mapping.
 */
class GraFlexClientRecipeTest {

    private HttpServer server;
    private GraFlexClient client;
    private final List<String> requests = new CopyOnWriteArrayList<>();
    private final List<String> bodies = new CopyOnWriteArrayList<>();
    private volatile int status = 200;
    private volatile String response = "{}";

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            requests.add(exchange.getRequestMethod() + " " + exchange.getRequestURI().getRawPath()
                    + "?" + exchange.getRequestURI().getRawQuery());
            bodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = response.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            if (status == 204) {
                exchange.sendResponseHeaders(204, -1);
            } else {
                exchange.sendResponseHeaders(status, bytes.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(bytes);
                }
            }
            exchange.close();
        });
        server.start();
        client = new GraFlexClient(RestClient.builder(), "http://127.0.0.1:" + server.getAddress().getPort());
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void listsRecipes() {
        response = """
                [{"name":"basic","version":2,"digest":"abc","created_at":"2026-12-20T10:00:00+00:00",
                  "config":{"steps":[{"type":"drop_duplicate_rows","config":{}}]}}]
                """;

        List<GraFlexRecipe> recipes = client.listRecipes(RecipeStage.CLEANING);

        assertThat(recipes).singleElement().satisfies(recipe -> {
            assertThat(recipe.name()).isEqualTo("basic");
            assertThat(recipe.version()).isEqualTo(2);
            assertThat(recipe.createdAt()).startsWith("2026-12-20");
            assertThat(recipe.config()).containsKey("steps");
        });
        assertThat(requests).containsExactly("GET /cleaning-recipes?project_id=default");
    }

    @Test
    void encodesTheRecipeNameInThePath() {
        response = "{\"name\":\"my recipe\",\"version\":1,\"digest\":\"d\",\"config\":{\"steps\":[]}}";

        client.getRecipe(RecipeStage.CLEANING, "my recipe", "latest");

        assertThat(requests).containsExactly("GET /cleaning-recipes/my%20recipe?version=latest&project_id=default");
    }

    @Test
    void sendsSaveBodyInGraFlexShape() {
        response = "{\"name\":\"basic\",\"version\":1,\"digest\":\"d\",\"config\":{\"steps\":[]},\"created\":true}";

        GraFlexRecipe saved = client.saveRecipe(RecipeStage.CLEANING, "basic", Map.of("steps", List.of()), true);

        assertThat(saved.created()).isTrue();
        assertThat(requests).containsExactly("POST /cleaning-recipes?project_id=default");
        assertThat(bodies.getFirst()).contains("\"create_only\":true").contains("\"name\":\"basic\"");
    }

    @Test
    void deletesARecipe() {
        status = 204;

        client.deleteRecipe(RecipeStage.CLEANING, "basic");

        assertThat(requests).containsExactly("DELETE /cleaning-recipes/basic?project_id=default");
    }

    @Test
    void routesFeatureRecipesToTheFeatureLibrary() {
        response = "[]";

        client.listRecipes(RecipeStage.FEATURES);
        client.deleteRecipe(RecipeStage.FEATURES, "lags");

        assertThat(requests).containsExactly(
                "GET /feature-recipes?project_id=default",
                "DELETE /feature-recipes/lags?project_id=default");
    }

    @Test
    void sendsTheChainedCleaningRecipeWithAFeaturePreview() {
        response = "{\"entity\":\"m\",\"rows_in\":1,\"rows_out\":1,\"columns_in\":[],\"columns_out\":[],"
                + "\"sample\":[],\"steps\":[],\"warnings\":[],\"cleaning\":{\"name\":\"basic\",\"version\":2}}";

        var preview = client.previewFeatures("m", Map.of("steps", List.of()), Map.of("name", "basic", "version", "2"));

        assertThat(preview.cleaning()).containsEntry("name", "basic");
        assertThat(bodies.getFirst()).contains("\"cleaning_recipe\":{").contains("\"name\":\"basic\"");
    }

    @Test
    void passesTrainingSchemaAndValidationThrough() {
        response = "{\"valid\":false,\"errors\":[{\"loc\":\"network\",\"message\":\"m\"}],\"warnings\":[]}";

        var result = client.validateTraining(new com.fasterxml.jackson.databind.ObjectMapper().createObjectNode());

        assertThat(result.get("valid").asBoolean()).isFalse();
        assertThat(requests).containsExactly("POST /training/validate?null");
    }

    @Test
    void mapsGraFlexStatusesToPlatformExceptions() {
        response = "{\"detail\":\"nope\"}";

        status = 404;
        assertThatThrownBy(() -> client.getRecipe(RecipeStage.CLEANING, "x", "latest"))
                .isInstanceOf(NotFoundException.class).hasMessage("nope");

        status = 409;
        assertThatThrownBy(() -> client.saveRecipe(RecipeStage.CLEANING, "x", Map.of(), true))
                .isInstanceOf(ConflictException.class).hasMessage("nope");

        status = 400;
        assertThatThrownBy(() -> client.saveRecipe(RecipeStage.CLEANING, "x", Map.of(), false))
                .isInstanceOf(InvalidDataException.class).hasMessageContaining("nope");

        status = 500;
        assertThatThrownBy(() -> client.listRecipes(RecipeStage.CLEANING))
                .isInstanceOf(DatasetAnalysisException.class);
    }
}
