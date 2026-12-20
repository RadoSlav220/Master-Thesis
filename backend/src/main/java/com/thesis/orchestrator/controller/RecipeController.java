package com.thesis.orchestrator.controller;

import com.thesis.orchestrator.dto.GraFlexRecipe;
import com.thesis.orchestrator.dto.SaveRecipeRequest;
import com.thesis.orchestrator.integration.RecipeStage;
import com.thesis.orchestrator.service.RecipeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * The reusable recipe libraries, one per stage: {@code /cleaning/recipes} and
 * {@code /features/recipes}. Recipes are named, versioned, and belong to no dataset; to try
 * one against data, preview it via {@code POST /datasets/{id}/clean/preview} or
 * {@code POST /datasets/{id}/features/preview} with any reference dataset.
 */
@RestController
@RequestMapping("/{stage:cleaning|features}/recipes")
@RequiredArgsConstructor
public class RecipeController {

    private final RecipeService recipeService;

    /** Lists the latest version of every recipe, ordered by name. */
    @GetMapping
    public List<GraFlexRecipe> list(@PathVariable String stage) {
        return recipeService.list(RecipeStage.fromPath(stage));
    }

    /** Fetches one version of a recipe ({@code latest} by default); 404 if missing. */
    @GetMapping("/{name}")
    public GraFlexRecipe get(
            @PathVariable String stage,
            @PathVariable String name,
            @RequestParam(defaultValue = "latest") String version) {
        return recipeService.get(RecipeStage.fromPath(stage), name, version);
    }

    /** Lists every version of a recipe, oldest first; 404 if missing. */
    @GetMapping("/{name}/versions")
    public List<GraFlexRecipe> versions(@PathVariable String stage, @PathVariable String name) {
        return recipeService.versions(RecipeStage.fromPath(stage), name);
    }

    /**
     * Saves a recipe: a new version of {@code name} (no new version if unchanged), or with
     * {@code createOnly} a new recipe — 409 if the name is taken.
     */
    @PostMapping
    public GraFlexRecipe save(@PathVariable String stage, @Valid @RequestBody SaveRecipeRequest request) {
        return recipeService.save(RecipeStage.fromPath(stage), request);
    }

    /** Deletes a recipe and its whole history; 404 if missing. */
    @DeleteMapping("/{name}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String stage, @PathVariable String name) {
        recipeService.delete(RecipeStage.fromPath(stage), name);
    }
}
