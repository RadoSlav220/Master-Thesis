package com.thesis.orchestrator.service;

import com.thesis.orchestrator.dto.GraFlexRecipe;
import com.thesis.orchestrator.dto.SaveRecipeRequest;
import com.thesis.orchestrator.integration.GraFlexClient;
import com.thesis.orchestrator.integration.RecipeStage;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * The libraries of reusable stage recipes (cleaning, features). Recipes live in GraFlex's
 * config registry and belong to no dataset: they are authored once (previewed against any
 * reference dataset) and applied later by pipelines. The platform stores nothing about them
 * itself; this is a thin pass-through to {@link GraFlexClient}.
 */
@Service
@RequiredArgsConstructor
public class RecipeService {

    private final GraFlexClient graFlexClient;

    public List<GraFlexRecipe> list(RecipeStage stage) {
        return graFlexClient.listRecipes(stage);
    }

    public GraFlexRecipe get(RecipeStage stage, String name, String version) {
        return graFlexClient.getRecipe(stage, name, version);
    }

    public List<GraFlexRecipe> versions(RecipeStage stage, String name) {
        return graFlexClient.listRecipeVersions(stage, name);
    }

    public GraFlexRecipe save(RecipeStage stage, SaveRecipeRequest request) {
        return graFlexClient.saveRecipe(stage, request.name(), request.config(), request.createOnly());
    }

    public void delete(RecipeStage stage, String name) {
        graFlexClient.deleteRecipe(stage, name);
    }
}
