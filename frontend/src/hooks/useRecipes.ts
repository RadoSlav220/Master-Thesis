import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { recipeApi } from "../api/recipeApi";
import type { PipelineStepSpec, RecipeStage } from "../types";

const key = (stage: RecipeStage) => ["recipes", stage] as const;

/** The latest version of every reusable recipe of a stage. */
export function useRecipes(stage: RecipeStage) {
  return useQuery({ queryKey: key(stage), queryFn: () => recipeApi.list(stage) });
}

/** Every version of one recipe, oldest first; disabled for a not-yet-saved recipe. */
export function useRecipeVersions(stage: RecipeStage, name: string | null) {
  return useQuery({
    queryKey: [...key(stage), name, "versions"],
    queryFn: () => recipeApi.versions(stage, name as string),
    enabled: !!name,
    retry: false,
  });
}

/** Save a recipe (new version, or new recipe with `createOnly`); refreshes the library. */
export function useSaveRecipe(stage: RecipeStage) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { name: string; steps: PipelineStepSpec[]; createOnly: boolean }) =>
      recipeApi.save(stage, vars),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(stage) }),
  });
}

/** Delete a recipe and its whole history; refreshes the library. */
export function useDeleteRecipe(stage: RecipeStage) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => recipeApi.remove(stage, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(stage) }),
  });
}
