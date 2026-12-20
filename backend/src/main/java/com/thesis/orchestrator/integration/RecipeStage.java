package com.thesis.orchestrator.integration;

import com.thesis.orchestrator.exception.NotFoundException;

import java.util.Arrays;

/**
 * A pipeline stage with a reusable-recipe library in GraFlex. {@code pathName} is how the
 * platform's API names it ({@code /cleaning/recipes}, {@code /features/recipes}); {@code graflexPath}
 * is GraFlex's library route for it.
 */
public enum RecipeStage {
    CLEANING("cleaning", "cleaning-recipes"),
    FEATURES("features", "feature-recipes");

    private final String pathName;
    private final String graflexPath;

    RecipeStage(String pathName, String graflexPath) {
        this.pathName = pathName;
        this.graflexPath = graflexPath;
    }

    public String graflexPath() {
        return graflexPath;
    }

    /** Resolves a stage from its platform path name; 404 for anything else. */
    public static RecipeStage fromPath(String pathName) {
        return Arrays.stream(values())
                .filter(stage -> stage.pathName.equals(pathName))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("No recipe library for stage '" + pathName + "'"));
    }
}
